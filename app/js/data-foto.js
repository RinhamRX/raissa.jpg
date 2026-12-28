// Lê a data em que a foto foi tirada (EXIF do JPEG), com recuo seguro.
async function dataDaFoto(arquivo) {
  const LIMITE_BYTES = 256 * 1024;
  const REGEX_DATA = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

  function dataReserva() {
    if (arquivo && typeof arquivo.lastModified === "number" && Number.isFinite(arquivo.lastModified)) {
      const data = new Date(arquivo.lastModified);
      if (!Number.isNaN(data.getTime())) {
        return data;
      }
    }
    return new Date();
  }

  function analisarDataExif(texto) {
    const partes = REGEX_DATA.exec(texto);
    if (!partes) {
      return null;
    }
    const ano = Number(partes[1]);
    const mes = Number(partes[2]);
    const dia = Number(partes[3]);
    const hora = Number(partes[4]);
    const min = Number(partes[5]);
    const seg = Number(partes[6]);
    if (ano < 1 || mes < 1 || mes > 12 || dia < 1 || dia > 31 || hora > 23 || min > 59 || seg > 59) {
      return null;
    }
    const data = new Date(ano, mes - 1, dia, hora, min, seg);
    if (ano < 100) {
      data.setFullYear(ano);
    }
    if (
      data.getFullYear() !== ano ||
      data.getMonth() !== mes - 1 ||
      data.getDate() !== dia ||
      data.getHours() !== hora ||
      data.getMinutes() !== min ||
      data.getSeconds() !== seg
    ) {
      return null;
    }
    return data;
  }

  function lerTextoTag(view, tiffInicio, tiffTam, tipo, contagem, posValor, le) {
    if (tipo !== 2 || contagem < 19) {
      return null;
    }
    const desl = view.getUint32(posValor, le);
    if (desl + contagem > tiffTam) {
      return null;
    }
    let texto = "";
    const inicio = tiffInicio + desl;
    for (let i = 0; i < contagem; i += 1) {
      const byte = view.getUint8(inicio + i);
      if (byte === 0) {
        break;
      }
      texto += String.fromCharCode(byte);
    }
    return texto.trim();
  }

  function lerIfd(view, tiffInicio, tiffTam, ifdDesl, le, tagsAlvo) {
    const achados = {};
    if (ifdDesl + 2 > tiffTam) {
      return achados;
    }
    const total = view.getUint16(tiffInicio + ifdDesl, le);
    let entrada = ifdDesl + 2;
    for (let i = 0; i < total; i += 1) {
      if (entrada + 12 > tiffTam) {
        break;
      }
      const pos = tiffInicio + entrada;
      const tag = view.getUint16(pos, le);
      if (tagsAlvo.includes(tag)) {
        achados[tag] = {
          tipo: view.getUint16(pos + 2, le),
          contagem: view.getUint32(pos + 4, le),
          posValor: pos + 8,
        };
      }
      entrada += 12;
    }
    return achados;
  }

  function lerExif(view, tiffInicio, tiffFim) {
    const tiffTam = tiffFim - tiffInicio;
    if (tiffTam < 8) {
      return null;
    }
    const ordem = view.getUint16(tiffInicio, false);
    if (ordem !== 0x4949 && ordem !== 0x4D4D) {
      return null;
    }
    const le = ordem === 0x4949;
    if (view.getUint16(tiffInicio + 2, le) !== 42) {
      return null;
    }
    const ifd0Desl = view.getUint32(tiffInicio + 4, le);
    const ifd0 = lerIfd(view, tiffInicio, tiffTam, ifd0Desl, le, [0x8769, 0x0132]);

    // Prefere DateTimeOriginal (0x9003) dentro do sub-IFD apontado por 0x8769.
    const ponteiroExif = ifd0[0x8769];
    if (ponteiroExif && (ponteiroExif.tipo === 4 || ponteiroExif.tipo === 13) && ponteiroExif.contagem === 1) {
      const subDesl = view.getUint32(ponteiroExif.posValor, le);
      const subIfd = lerIfd(view, tiffInicio, tiffTam, subDesl, le, [0x9003]);
      const original = subIfd[0x9003];
      if (original) {
        const textoOriginal = lerTextoTag(view, tiffInicio, tiffTam, original.tipo, original.contagem, original.posValor, le);
        const dataOriginal = textoOriginal ? analisarDataExif(textoOriginal) : null;
        if (dataOriginal) {
          return dataOriginal;
        }
      }
    }

    // Sem DateTimeOriginal válido, usa DateTime (0x0132) no IFD0.
    const dataMod = ifd0[0x0132];
    if (dataMod) {
      const textoMod = lerTextoTag(view, tiffInicio, tiffTam, dataMod.tipo, dataMod.contagem, dataMod.posValor, le);
      const data = textoMod ? analisarDataExif(textoMod) : null;
      if (data) {
        return data;
      }
    }
    return null;
  }

  function procurarExifNoJpeg(view) {
    const fim = view.byteLength;
    if (fim < 4 || view.getUint16(0, false) !== 0xFFD8) {
      return null;
    }
    let pos = 2;
    while (pos < fim) {
      if (view.getUint8(pos) !== 0xFF) {
        break;
      }
      while (pos < fim && view.getUint8(pos) === 0xFF) {
        pos += 1;
      }
      if (pos >= fim) {
        break;
      }
      const marcador = view.getUint8(pos);
      pos += 1;
      if (marcador === 0x00 || marcador === 0xD9 || marcador === 0xDA) {
        break;
      }
      if (marcador === 0x01 || (marcador >= 0xD0 && marcador <= 0xD7)) {
        continue;
      }
      if (pos + 2 > fim) {
        break;
      }
      const tam = view.getUint16(pos, false);
      if (tam < 2) {
        break;
      }
      const prox = pos + tam;
      if (prox > fim) {
        break;
      }
      if (
        marcador === 0xE1 &&
        tam >= 8 &&
        view.getUint32(pos + 2, false) === 0x45786966 &&
        view.getUint16(pos + 6, false) === 0x0000
      ) {
        const data = lerExif(view, pos + 8, prox);
        if (data) {
          return data;
        }
      }
      pos = prox;
    }
    return null;
  }

  try {
    if (!arquivo || typeof arquivo.slice !== "function") {
      return dataReserva();
    }
    const pedaco = arquivo.slice(0, LIMITE_BYTES);
    const buffer = await pedaco.arrayBuffer();
    const view = new DataView(buffer);
    const dataExif = procurarExifNoJpeg(view);
    if (dataExif) {
      return dataExif;
    }
  } catch (erro) {
    // Qualquer erro de leitura cai na data reserva.
  }
  return dataReserva();
}
