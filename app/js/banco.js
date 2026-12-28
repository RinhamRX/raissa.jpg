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

  async function exportaTudo() {
    return transacao(["fotos", "cheias", "missoes"], "readonly", (tx, defineResultado) => {
      let listaFotos = []
      let listaCheias = []
      let listaMissoes = []
      let pendentes = 3

      const termina = () => {
        pendentes -= 1
        if (pendentes > 0) {
          return
        }

        const cheiasPorId = new Map()
        for (const item of listaCheias) {
          if (item && item.blob instanceof Blob) {
            cheiasPorId.set(item.id, item.blob)
          }
        }

        listaFotos.sort((a, b) => b.criada - a.criada)

        const fotos = []
        for (const item of listaFotos) {
          const blob = cheiasPorId.get(item.id)
          if (!(item.mini instanceof Blob) || !blob) {
            continue
          }
          fotos.push({
            id: item.id,
            filtro: item.filtro,
            quando: item.quando,
            criada: item.criada,
            mini: item.mini,
            blob
          })
        }

        const missoes = {}
        for (const item of listaMissoes) {
          if (!Array.isArray(item.fotos)) {
            continue
          }
          const validas = item.fotos.filter((foto) => foto instanceof Blob).slice(0, 3)
          if (validas.length > 0) {
            missoes[item.id] = validas
          }
        }

        defineResultado({ fotos, missoes })
      }

      const reqFotos = tx.objectStore("fotos").getAll()
      reqFotos.onsuccess = () => {
        listaFotos = reqFotos.result || []
        termina()
      }

      const reqCheias = tx.objectStore("cheias").getAll()
      reqCheias.onsuccess = () => {
        listaCheias = reqCheias.result || []
        termina()
      }

      const reqMissoes = tx.objectStore("missoes").getAll()
      reqMissoes.onsuccess = () => {
        listaMissoes = reqMissoes.result || []
        termina()
      }
    })
  }

  async function importaTudo(dados) {
    if (!dados || typeof dados !== "object") {
      throw new Error("Os dados pra importar estão inválidos.")
    }

    const listaFotos = Array.isArray(dados.fotos) ? dados.fotos : []
    const mapaMissoes = dados.missoes && typeof dados.missoes === "object" && !Array.isArray(dados.missoes)
      ? dados.missoes
      : {}
    const entradasMissoes = Object.entries(mapaMissoes)

    for (const [, fotosMissao] of entradasMissoes) {
      if (!Array.isArray(fotosMissao)) {
        throw new Error("As fotos da missão precisam vir numa lista.")
      }
      if (fotosMissao.length > 3) {
        throw new Error("Cada missão aceita no máximo 3 fotos.")
      }
    }

    return transacao(["fotos", "cheias", "missoes"], "readwrite", (tx, defineResultado) => {
      const lojaFotos = tx.objectStore("fotos")
      const lojaCheias = tx.objectStore("cheias")
      const lojaMissoes = tx.objectStore("missoes")

      let chavesFotos = []
      let chavesCheias = []
      let registrosMissoes = []
      let pendentes = 3

      const grava = () => {
        pendentes -= 1
        if (pendentes > 0) {
          return
        }

        try {
          const idsExistentes = new Set(chavesFotos)
          for (const chave of chavesCheias) {
            idsExistentes.add(chave)
          }

          const fotosDaqui = new Map()
          for (const item of registrosMissoes) {
            fotosDaqui.set(item.id, Array.isArray(item.fotos) ? item.fotos.filter(Boolean) : [])
          }

          let fotosEntraram = 0
          for (const foto of listaFotos) {
            if (!foto || idsExistentes.has(foto.id)) {
              continue
            }
            idsExistentes.add(foto.id)

            const dataQuando = foto.quando instanceof Date
              ? foto.quando
              : (foto.quando != null ? new Date(foto.quando) : new Date())
            const criada = typeof foto.criada === "number" && Number.isFinite(foto.criada)
              ? foto.criada
              : proximaCriada()
            if (criada > ultimaCriada) {
              ultimaCriada = criada
            }

            lojaFotos.put({
              id: foto.id,
              filtro: foto.filtro,
              quando: dataQuando,
              criada,
              mini: foto.mini
            })
            lojaCheias.put({
              id: foto.id,
              blob: foto.blob
            })
            fotosEntraram += 1
          }

          let missoesEntraram = 0
          for (const [idMissao, fotosMissao] of entradasMissoes) {
            // as fotos daqui ficam; a cópia só completa as que faltam (mesmo tamanho em bytes = mesma foto)
            const daqui = fotosDaqui.get(idMissao) || []
            const tamanhos = new Set(daqui.map((foto) => foto.size))
            const faltam = fotosMissao.filter((foto) => !tamanhos.has(foto.size)).slice(0, 3 - daqui.length)
            // missão vazia aqui: volta exatamente como estava na cópia
            const novas = daqui.length === 0 ? fotosMissao.slice() : [...daqui, ...faltam]
            if (novas.length === daqui.length) {
              continue
            }
            lojaMissoes.put({
              id: idMissao,
              fotos: novas
            })
            missoesEntraram += 1
          }

          defineResultado({
            fotos: fotosEntraram,
            missoes: missoesEntraram
          })
        } catch (_) {
          try {
            tx.abort()
          } catch (_) {}
        }
      }

      const reqChavesFotos = lojaFotos.getAllKeys()
      reqChavesFotos.onsuccess = () => {
        chavesFotos = reqChavesFotos.result || []
        grava()
      }

      const reqChavesCheias = lojaCheias.getAllKeys()
      reqChavesCheias.onsuccess = () => {
        chavesCheias = reqChavesCheias.result || []
        grava()
      }

      const reqMissoes = lojaMissoes.getAll()
      reqMissoes.onsuccess = () => {
        registrosMissoes = reqMissoes.result || []
        grava()
      }
    })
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
    exportaTudo,
    importaTudo,
    pedeEspaco
  }
})()
