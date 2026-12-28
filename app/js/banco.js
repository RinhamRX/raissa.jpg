// Banco local em IndexedDB para fotos reveladas e missões
const Banco = (() => {
  const NOME_BANCO = "raissa-jpg"
  const VERSAO = 1
  const MSG_SEM_ESPACO = "Acabou o espaço pra guardar fotos. Apague algumas do álbum e tente de novo."
  const MSG_SEM_BANCO = "Este navegador não deixa guardar fotos. Abra fora da janela anônima."

  let promessaBanco = null
  let ultimaCriada = 0

  function criaErro(nome, mensagem) {
    const err = new Error(mensagem)
    err.name = nome
    return err
  }

  function traduzErro(err, erroDeAbertura) {
    if (err && (err.name === "SemEspaco" || err.name === "SemBanco")) {
      return err
    }
    if (err && err.name === "QuotaExceededError") {
      return criaErro("SemEspaco", MSG_SEM_ESPACO)
    }
    if (erroDeAbertura) {
      return criaErro("SemBanco", MSG_SEM_BANCO)
    }
    if (err instanceof Error) {
      return err
    }
    return new Error(String(err || "Erro ao acessar o banco local."))
  }

  function geraId() {
    const aleatorio = Math.random().toString(36).slice(2, 10)
    return `${Date.now()}-${aleatorio}`
  }

  function proximaCriada() {
    const agora = Date.now()
    const valor = agora > ultimaCriada ? agora : ultimaCriada + 1
    ultimaCriada = valor
    return valor
  }

  function pegaIndexedDB() {
    try {
      return typeof indexedDB !== "undefined" ? indexedDB : null
    } catch (_) {
      return null
    }
  }

  function abre() {
    if (promessaBanco) {
      return promessaBanco
    }

    const idb = pegaIndexedDB()
    if (!idb) {
      return Promise.reject(criaErro("SemBanco", MSG_SEM_BANCO))
    }

    const tentativa = new Promise((resolve, reject) => {
      const limpa = () => {
        if (promessaBanco === tentativa) {
          promessaBanco = null
        }
      }

      let req
      try {
        req = idb.open(NOME_BANCO, VERSAO)
      } catch (err) {
        reject(traduzErro(err, true))
        return
      }

      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains("fotos")) {
          db.createObjectStore("fotos", { keyPath: "id" })
        }
        if (!db.objectStoreNames.contains("cheias")) {
          db.createObjectStore("cheias", { keyPath: "id" })
        }
        if (!db.objectStoreNames.contains("missoes")) {
          db.createObjectStore("missoes", { keyPath: "id" })
        }
      }

      req.onsuccess = () => {
        const db = req.result
        db.onversionchange = () => {
          db.close()
          limpa()
        }
        db.onclose = () => {
          limpa()
        }
        resolve(db)
      }

      req.onerror = () => {
        limpa()
        reject(traduzErro(req.error, true))
      }
    })

    promessaBanco = tentativa
    // falhou ao abrir: a próxima chamada tenta de novo
    tentativa.catch(() => {
      if (promessaBanco === tentativa) {
        promessaBanco = null
      }
    })
    return tentativa
  }

  async function transacao(lojas, modo, opera) {
    const db = await abre()

    return new Promise((resolve, reject) => {
      let tx
      try {
        tx = db.transaction(lojas, modo)
      } catch (err) {
        if (err && err.name === "InvalidStateError") {
          promessaBanco = null
        }
        reject(traduzErro(err, false))
        return
      }

      let resultado
      let erroPedido = null

      const defineResultado = (valor) => {
        resultado = valor
      }

      tx.oncomplete = () => {
        resolve(resultado)
      }

      tx.onabort = () => {
        reject(traduzErro(tx.error || erroPedido, false))
      }

      tx.onerror = (ev) => {
        erroPedido = tx.error || (ev.target && ev.target.error)
        reject(traduzErro(erroPedido, false))
      }

      try {
        opera(tx, defineResultado)
      } catch (err) {
        try {
          tx.abort()
        } catch (_) {}
        reject(traduzErro(err, false))
      }
    })
  }

  async function guardaFoto({ blob, mini, filtro, quando }) {
    const id = geraId()
    const criada = proximaCriada()
    const dataQuando = quando instanceof Date ? quando : (quando != null ? new Date(quando) : new Date())

    return transacao(["fotos", "cheias"], "readwrite", (tx, defineResultado) => {
      tx.objectStore("fotos").put({
        id,
        filtro,
        quando: dataQuando,
        criada,
        mini
      })
      tx.objectStore("cheias").put({
        id,
        blob
      })
      defineResultado(id)
    })
  }

  async function listaFotos() {
    const fotos = await transacao(["fotos"], "readonly", (tx, defineResultado) => {
      const req = tx.objectStore("fotos").getAll()
      req.onsuccess = () => {
        defineResultado(req.result)
      }
    })
    fotos.sort((a, b) => b.criada - a.criada)
    return fotos
  }

  async function pegaCheia(id) {
    if (id == null) {
      return null
    }
    return transacao(["cheias"], "readonly", (tx, defineResultado) => {
      const req = tx.objectStore("cheias").get(id)
      req.onsuccess = () => {
        const registro = req.result
        defineResultado(registro && registro.blob ? registro.blob : null)
      }
    })
  }

  async function apagaFoto(id) {
    return transacao(["fotos", "cheias"], "readwrite", (tx) => {
      tx.objectStore("fotos").delete(id)
      tx.objectStore("cheias").delete(id)
    })
  }

  async function guardaMissao(id, fotos) {
    if (!Array.isArray(fotos)) {
      throw new Error("As fotos da missão precisam vir numa lista.")
    }
    if (fotos.length > 3) {
      throw new Error("Cada missão aceita no máximo 3 fotos.")
    }

    const lista = fotos.slice()
    return transacao(["missoes"], "readwrite", (tx) => {
      tx.objectStore("missoes").put({
        id,
        fotos: lista
      })
    })
  }

  async function listaMissoes() {
    const registros = await transacao(["missoes"], "readonly", (tx, defineResultado) => {
      const req = tx.objectStore("missoes").getAll()
      req.onsuccess = () => {
        defineResultado(req.result)
      }
    })

    const mapa = {}
    for (const item of registros) {
      mapa[item.id] = item.fotos
    }
    return mapa
  }

  async function pedeEspaco() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        return await navigator.storage.persist()
      }
      return false
    } catch (_) {
      return false
    }
  }

  return {
    guardaFoto,
    listaFotos,
    pegaCheia,
    apagaFoto,
    guardaMissao,
    listaMissoes,
    pedeEspaco
  }
})()
