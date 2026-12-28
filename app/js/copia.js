// Cópia de segurança do álbum e das missões em um único arquivo .raissa
const _copia = (() => {
  const ASSINATURA = "RAISSA01"
  const TAMANHO_CABECALHO = 12
  const VERSAO_FORMATO = 1
  const LOTE = 8
  const LIMITE_JSON = 20 * 1024 * 1024
  const REGEX_ID = /^[A-Za-z0-9-]{1,64}$/
  const TIPOS_ACEITOS = new Set([
    "",
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "image/gif"
  ])
  const MSG_VAZIO = "Ainda não tem foto pra guardar."
  const MSG_INVALIDO = "Este arquivo não é uma cópia do Raíssa.jpg ou está com defeito. Nada mudou no seu álbum."

  function erroInvalido() {
    return new Error(MSG_INVALIDO)
  }

  function dataValida(valor) {
    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      return false
    }
    const data = new Date(valor)
    return !Number.isNaN(data.getTime())
  }

  function idValido(valor) {
    return typeof valor === "string" && REGEX_ID.test(valor)
  }

  function filtroValido(valor) {
    return typeof valor === "string" && valor.length <= 60
  }

  function trechoValido(trecho, limiteBytes) {
    if (!Array.isArray(trecho) || trecho.length !== 3) {
      return false
    }
    const inicio = trecho[0]
    const tamanho = trecho[1]
    const tipo = trecho[2]
    if (!Number.isSafeInteger(inicio) || inicio < 0) {
      return false
    }
    if (!Number.isSafeInteger(tamanho) || tamanho <= 0) {
      return false
    }
    if (inicio > limiteBytes || tamanho > limiteBytes - inicio) {
      return false
    }
    if (typeof tipo !== "string" || !TIPOS_ACEITOS.has(tipo)) {
      return false
    }
    return true
  }

  function pegaIdsMissoesConhecidas() {
    if (typeof MISSOES !== "undefined" && Array.isArray(MISSOES)) {
      const conjunto = new Set()
      for (const item of MISSOES) {
        if (item && typeof item.id === "string") {
          conjunto.add(item.id)
        }
      }
      return conjunto
    }
    return null
  }

  function assinaturaConfere(bytes) {
    if (bytes.length < ASSINATURA.length) {
      return false
    }
    for (let i = 0; i < ASSINATURA.length; i++) {
      if (bytes[i] !== ASSINATURA.charCodeAt(i)) {
        return false
      }
    }
    return true
  }

  function validaIndice(indice, bytesDisponiveis) {
    if (!indice || typeof indice !== "object" || Array.isArray(indice)) {
      throw erroInvalido()
    }
    if (indice.versao !== VERSAO_FORMATO) {
      throw erroInvalido()
    }
    if (!dataValida(indice.criada)) {
      throw erroInvalido()
    }
    if (!Array.isArray(indice.fotos) || !Array.isArray(indice.missoes)) {
      throw erroInvalido()
    }

    const idsFotos = new Set()
    for (const foto of indice.fotos) {
      if (!foto || typeof foto !== "object" || Array.isArray(foto)) {
        throw erroInvalido()
      }
      if (!idValido(foto.id) || idsFotos.has(foto.id)) {
        throw erroInvalido()
      }
      idsFotos.add(foto.id)

      if (!filtroValido(foto.filtro)) {
        throw erroInvalido()
      }
      if (!dataValida(foto.quando) || !dataValida(foto.criada)) {
        throw erroInvalido()
      }
      if (!trechoValido(foto.mini, bytesDisponiveis)) {
        throw erroInvalido()
      }
      if (!trechoValido(foto.cheia, bytesDisponiveis)) {
        throw erroInvalido()
      }
    }

    const missoesConhecidas = pegaIdsMissoesConhecidas()
    const idsMissoes = new Set()
    for (const missao of indice.missoes) {
      if (!missao || typeof missao !== "object" || Array.isArray(missao)) {
        throw erroInvalido()
      }
      if (!idValido(missao.id) || idsMissoes.has(missao.id)) {
        throw erroInvalido()
      }
      if (missoesConhecidas !== null && !missoesConhecidas.has(missao.id)) {
        throw erroInvalido()
      }
      idsMissoes.add(missao.id)

      if (!Array.isArray(missao.fotos) || missao.fotos.length > 3) {
        throw erroInvalido()
      }
      for (const trecho of missao.fotos) {
        if (!trechoValido(trecho, bytesDisponiveis)) {
          throw erroInvalido()
        }
      }
    }
  }

  async function extraiBlob(arquivo, inicioBlobs, trecho) {
    const inicio = trecho[0]
    const tamanho = trecho[1]
    const tipo = trecho[2]
    const comeco = inicioBlobs + inicio
    const pedaco = arquivo.slice(comeco, comeco + tamanho)
    const bytes = await pedaco.arrayBuffer()
    if (bytes.byteLength !== tamanho) {
      throw erroInvalido()
    }
    return new Blob([bytes], { type: tipo })
  }

  async function montaCopia() {
    const dados = await Banco.exportaTudo()
    const fotosBanco = Array.isArray(dados.fotos) ? dados.fotos : []
    const missoesBanco = dados.missoes && typeof dados.missoes === "object" ? dados.missoes : {}

    const fotosValidas = []
    for (const foto of fotosBanco) {
      if (foto && foto.mini instanceof Blob && foto.mini.size > 0 && foto.blob instanceof Blob && foto.blob.size > 0) {
        fotosValidas.push(foto)
      }
    }

    const missoesValidas = []
    for (const [id, lista] of Object.entries(missoesBanco)) {
      if (!Array.isArray(lista)) {
        continue
      }
      const blobs = lista.filter((item) => item instanceof Blob && item.size > 0).slice(0, 3)
      if (blobs.length > 0) {
        missoesValidas.push({ id, fotos: blobs })
      }
    }

    if (fotosValidas.length === 0 && missoesValidas.length === 0) {
      throw new Error(MSG_VAZIO)
    }

    const blobs = []
    let deslocamento = 0

    const registraBlob = (blob) => {
      const inicio = deslocamento
      const tamanho = blob.size
      // tipo raro (bmp, avif...) vai em branco: senão a leitura recusaria a cópia inteira
      const tipo = TIPOS_ACEITOS.has(blob.type) ? blob.type : ""
      blobs.push(blob)
      deslocamento += tamanho
      return [inicio, tamanho, tipo]
    }

    const fotosJson = []
    for (const foto of fotosValidas) {
      const criada = typeof foto.criada === "number" && Number.isFinite(foto.criada)
        ? foto.criada
        : Date.now()
      const brutoQuando = foto.quando instanceof Date
        ? foto.quando.getTime()
        : new Date(foto.quando ?? criada).getTime()
      const quando = Number.isFinite(brutoQuando) ? brutoQuando : criada
      const filtro = typeof foto.filtro === "string" ? foto.filtro : ""
      const mini = registraBlob(foto.mini)
      const cheia = registraBlob(foto.blob)
      fotosJson.push({
        id: foto.id,
        filtro,
        quando,
        criada,
        mini,
        cheia
      })
    }

    const missoesJson = []
    for (const missao of missoesValidas) {
      const trechos = []
      for (const blob of missao.fotos) {
        trechos.push(registraBlob(blob))
      }
      missoesJson.push({
        id: missao.id,
        fotos: trechos
      })
    }

    const indice = {
      versao: VERSAO_FORMATO,
      criada: Date.now(),
      fotos: fotosJson,
      missoes: missoesJson
    }

    const jsonBytes = new TextEncoder().encode(JSON.stringify(indice))
    const cabecalho = new Uint8Array(TAMANHO_CABECALHO)
    for (let i = 0; i < ASSINATURA.length; i++) {
      cabecalho[i] = ASSINATURA.charCodeAt(i)
    }
    const vista = new DataView(cabecalho.buffer)
    vista.setUint32(8, jsonBytes.byteLength, true)

    return new Blob([cabecalho, jsonBytes, ...blobs], {
      type: "application/octet-stream"
    })
  }

  function nomeDaCopia(data) {
    const referencia = data instanceof Date ? data : new Date(data)
    const ano = String(referencia.getFullYear()).padStart(4, "0")
    const mes = String(referencia.getMonth() + 1).padStart(2, "0")
    const dia = String(referencia.getDate()).padStart(2, "0")
    return `Raissa-copia-${ano}-${mes}-${dia}.raissa`
  }

  // confere o arquivo inteiro pelo índice, sem carregar as fotos na memória
  async function abreCopia(arquivo) {
    if (!(arquivo instanceof Blob) || arquivo.size < TAMANHO_CABECALHO) {
      throw erroInvalido()
    }

    try {
      const bufCabecalho = await arquivo.slice(0, TAMANHO_CABECALHO).arrayBuffer()
      if (bufCabecalho.byteLength !== TAMANHO_CABECALHO) {
        throw erroInvalido()
      }

      const bytesCabecalho = new Uint8Array(bufCabecalho)
      if (!assinaturaConfere(bytesCabecalho)) {
        throw erroInvalido()
      }

      const tamanhoJson = new DataView(bufCabecalho).getUint32(8, true)
      if (tamanhoJson <= 0 || tamanhoJson > LIMITE_JSON) {
        throw erroInvalido()
      }
      if (tamanhoJson > arquivo.size - TAMANHO_CABECALHO) {
        throw erroInvalido()
      }

      const inicioBlobs = TAMANHO_CABECALHO + tamanhoJson
      const bufJson = await arquivo.slice(TAMANHO_CABECALHO, inicioBlobs).arrayBuffer()
      if (bufJson.byteLength !== tamanhoJson) {
        throw erroInvalido()
      }

      const textoJson = new TextDecoder("utf-8", { fatal: true }).decode(bufJson)
      const indice = JSON.parse(textoJson)
      const bytesDisponiveis = arquivo.size - inicioBlobs

      validaIndice(indice, bytesDisponiveis)
      return { indice, inicioBlobs }
    } catch (_) {
      throw erroInvalido()
    }
  }

  async function pegaLote(arquivo, inicioBlobs, itensFotos, itensMissoes) {
    const fotos = []
    for (const item of itensFotos) {
      const mini = await extraiBlob(arquivo, inicioBlobs, item.mini)
      const blob = await extraiBlob(arquivo, inicioBlobs, item.cheia)
      fotos.push({
        id: item.id,
        filtro: item.filtro,
        quando: new Date(item.quando),
        criada: item.criada,
        mini,
        blob
      })
    }

    const missoes = {}
    for (const item of itensMissoes) {
      const lista = []
      for (const trecho of item.fotos) {
        lista.push(await extraiBlob(arquivo, inicioBlobs, trecho))
      }
      if (lista.length > 0) {
        missoes[item.id] = lista
      }
    }
    return { fotos, missoes }
  }

  async function leCopia(arquivo) {
    const { indice, inicioBlobs } = await abreCopia(arquivo)
    return pegaLote(arquivo, inicioBlobs, indice.fotos, indice.missoes)
  }

  async function restauraCopia(arquivo) {
    // em lotes, pra álbum grande não estourar a memória do celular; se parar no meio, repetir continua de onde parou
    const { indice, inicioBlobs } = await abreCopia(arquivo)
    const total = { fotos: 0, missoes: 0 }
    const soma = async (itensFotos, itensMissoes) => {
      const r = await Banco.importaTudo(await pegaLote(arquivo, inicioBlobs, itensFotos, itensMissoes))
      total.fotos += r.fotos
      total.missoes += r.missoes
    }
    for (let i = 0; i < indice.fotos.length; i += LOTE) {
      await soma(indice.fotos.slice(i, i + LOTE), [])
    }
    for (const missao of indice.missoes) {
      await soma([], [missao])
    }
    return total
  }

  return {
    montaCopia,
    nomeDaCopia,
    leCopia,
    restauraCopia
  }
})()

async function montaCopia() {
  return _copia.montaCopia()
}

function nomeDaCopia(data = new Date()) {
  return _copia.nomeDaCopia(data)
}

async function leCopia(arquivo) {
  return _copia.leCopia(arquivo)
}

async function restauraCopia(arquivo) {
  return _copia.restauraCopia(arquivo)
}
