// Teste do app inteiro num Chrome sem janela, com perfil próprio (não toca no navegador de ninguém).
// Uso: node app/testes/fluxo.cjs [pasta pros prints]
// Só as páginas de teste: SO_PAGINAS=banco,data-foto node app/testes/fluxo.cjs
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const APP = path.resolve(__dirname, "..");
const endereco = arq => "file:///" + path.join(APP, arq).replace(/\\/g, "/");
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "raissa-teste-"));
const prints = process.argv[2];
const espera = ms => new Promise(r => setTimeout(r, ms));
let falhas = 0;
const confere = (nome, ok, extra = "") => {
  if (!ok) falhas++;
  console.log(`${ok ? "OK    " : "FALHOU"} ${nome}${ok ? "" : " " + JSON.stringify(extra)}`);
};

async function abreNavegador() {
  const proc = spawn(CHROME, ["--headless=new", "--enable-unsafe-swiftshader", "--remote-debugging-port=0", "--no-first-run",
    "--hide-scrollbars", `--user-data-dir=${perfil}`, "--window-size=1440,900", "about:blank"], { stdio: "ignore" });
  const arq = path.join(perfil, "DevToolsActivePort");
  let porta;
  for (let i = 0; i < 100 && !porta; i++) {
    await espera(100);
    try { porta = fs.readFileSync(arq, "utf8").split("\n")[0]; } catch {}
  }
  const abas = await (await fetch(`http://127.0.0.1:${porta}/json`)).json();
  const ws = new WebSocket(abas.find(a => a.type === "page").webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  const pend = new Map(), erros = [];
  let n = 0;
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === "Runtime.exceptionThrown") erros.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  const manda = (method, params = {}) => new Promise(r => { pend.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  await manda("Runtime.enable");
  await manda("Page.enable");
  await manda("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: perfil });
  const roda = async js => {
    const r = await manda("Runtime.evaluate", { expression: `(async()=>{${js}})()`, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.result.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description);
    return r.result.result.value;
  };
  const vai = async url => {
    await manda("Page.navigate", { url: "about:blank" });
    await manda("Page.navigate", { url });
    await espera(1500);
  };
  const tamanho = (width, height, mobile = false) => manda("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const foto = async nome => {
    if (!prints) return;
    fs.mkdirSync(prints, { recursive: true });
    const r = await manda("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(prints, nome + ".png"), Buffer.from(r.result.data, "base64"));
  };
  const fecha = async () => { const fim = new Promise(r => proc.once("exit", r)); await manda("Browser.close").catch(() => {}); await fim; };
  return { roda, vai, tamanho, foto, fecha, erros };
}
// a Browser.close não responde depois de fechar: não esperar pela resposta
const semTravar = p => Promise.race([p, espera(4000)]);

(async () => {
  let c = await abreNavegador();
  const so = process.env.SO_PAGINAS?.split(",");
  for (const t of so || ["banco", "data-foto"]) {
    await c.vai(endereco(`testes/${t}.html`));
    for (let i = 0; i < 20 && !(await c.roda("return /^(PASSOU|FALHOU)$/.test(document.title)")); i++) await espera(250);
    confere(`página de teste ${t}`, (await c.roda("return document.title")) === "PASSOU", await c.roda("return document.querySelector('#saida')?.textContent"));
  }

  if (so) {
    await semTravar(c.fecha());
    process.exit(falhas ? 1 : 0);
  }

  await c.tamanho(1440, 900);
  await c.vai(endereco("index.html"));
  confere("álbum começa vazio, com convite", (await c.roda("return document.querySelector('#pagina').textContent")).includes("Sua primeira foto vai aqui"));
  await c.foto("1-album-vazio");

  const nomes = ["festa", "praia", "gato", "por-do-sol", "flores", "viagem", "retrato", "noite"];
  for (const nome of nomes) {
    await c.roda(`const b=await (async()=>{const [cab,dados]=FOTOS["${nome}"].split(",");return new Blob([Uint8Array.from(atob(dados),x=>x.charCodeAt(0))],{type:"image/jpeg"})})();
      await usa(new File([b],"coração ação.jpg",{type:"image/jpeg",lastModified:Date.now()}));vai("revelar");
      const l=[...CAMERA,...NOSSOS];filtro=l[${nomes.indexOf(nome)}*2%l.length];pinta();await document.querySelector("#salvar").onclick();`);
  }
  confere("8 fotos no banco", (await c.roda("return (await Banco.listaFotos()).length")) === 8);
  confere("botão Salvar volta a funcionar", !(await c.roda("return document.querySelector('#salvar').disabled")));
  await espera(1500);
  confere("8 cópias baixadas", fs.readdirSync(perfil).filter(f => /^Raissa-.*\.jpg$/.test(f)).length === 8, fs.readdirSync(perfil).filter(f => /jpg/.test(f)));

  await c.roda(`const b=await fetch(FOTOS.noite).then(r=>r.blob()).catch(()=>null)||new Blob([Uint8Array.from(atob(FOTOS.noite.split(",")[1]),x=>x.charCodeAt(0))],{type:"image/jpeg"});
    await Banco.guardaMissao("todo-mundo-junto",[b,b,b]);await Banco.guardaMissao("contra-a-luz",[b]);`);
  confere("sem erro no console (1ª vez)", c.erros.length === 0, c.erros);
  await semTravar(c.fecha());

  // fechou o navegador de verdade; abre de novo com o mesmo perfil
  fs.rmSync(path.join(perfil, "DevToolsActivePort"), { force: true });
  c = await abreNavegador();
  await c.tamanho(1440, 900);
  await c.vai(endereco("index.html"));
  confere("fotos continuam depois de fechar", (await c.roda("return document.querySelectorAll('#pagina .foto:not(.vaga)').length")) === 6);
  confere("diz Página 1 de 2", /1 de 2/.test(await c.roda("return document.querySelector('.folhear')?.textContent||''")));
  confere("adesivo ganho no álbum", await c.roda("return typeof adesivosGanhos=='function'&&adesivosGanhos().join()=='globo'&&!!document.querySelector('.ades[src*=globo]')&&!document.querySelector('.ades[src*=borboleta]')"));
  await c.foto("2-album-cheio");
  await c.roda("document.querySelector('#pagina .foto').click()");
  await espera(700);
  confere("abre a foto grande", await c.roda("const d=document.querySelector('#aberta'),i=d.querySelector('img');return d.open&&i.naturalWidth>=1200"));
  await c.foto("3-foto-aberta");
  await c.roda("[...document.querySelectorAll('#aberta button')].find(b=>/Apagar do/.test(b.textContent)).click()");
  await espera(200);
  confere("pede confirmação antes de apagar", await c.roda("return /desfazer/.test(document.querySelector('#aberta').innerText)") && (await c.roda("return (await Banco.listaFotos()).length")) === 8);
  await c.foto("4-confirma-apagar");
  await c.roda("[...document.querySelectorAll('#aberta button')].find(b=>b.textContent.trim()=='Apagar'&&b.offsetParent).click()");
  await espera(700);
  confere("apagou só uma", (await c.roda("return (await Banco.listaFotos()).length")) === 7);
  await c.roda("[...document.querySelectorAll('.folhear button')].at(-1).click()");
  await espera(400);
  confere("página 2 tem a foto que sobra", (await c.roda("return document.querySelectorAll('#pagina .foto:not(.vaga)').length")) === 1);
  await c.foto("5-album-pagina-2");

  await c.roda("vai('missoes');[...document.querySelectorAll('#lista button')][1].click()");
  await espera(400);
  confere("missão completa continua completa", /completa/i.test(await c.roda("return document.querySelector('#mD').textContent")));
  await c.foto("6-missao-completa");
  confere("leitura das missões falhou: colocar foto não apaga as antigas", await c.roda(`const l=Banco.listaMissoes;const it=MISSOES[0],antes=it.fotos;it.fotos=[];missoesLidas=false;Banco.listaMissoes=async()=>{throw Error("teste")};
    await adicionaFoto(it,antes[0]);Banco.listaMissoes=l;const ok=(await l())["contra-a-luz"].length==1;await carregaMissoes();return ok&&MISSOES[0].fotos.length==1`));
  await c.roda("document.querySelector('[aria-label=\"Tirar foto 1\"]').click()");
  await espera(500);
  confere("tirar foto da missão grava e tira o adesivo", await c.roda("return (await Banco.listaMissoes())['todo-mundo-junto'].length==2&&!adesivosGanhos().includes('globo')"));

  // todos os adesivos ganhos: nenhum pode cobrir os botões de virar página
  await c.roda("const b=(await Banco.listaMissoes())['todo-mundo-junto'][0];for(const x of MISSOES)await Banco.guardaMissao(x.id,[b,b,b]);await carregaMissoes();await album(0);vai('album')");
  for (const [w, h] of [[1440, 900], [1280, 720], [375, 812]]) {
    await c.tamanho(w, h, w < 500);
    await espera(300);
    const cobre = await c.roda("const R=e=>e.getBoundingClientRect(),q=[...document.querySelectorAll('.folhear button')].map(R);return [...document.querySelectorAll('.ades')].filter(a=>{const r=R(a);return q.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top)}).map(a=>a.src.split('/').pop())");
    confere(`adesivos não cobrem os botões em ${w}x${h}`, cobre.length === 0, cobre);
    await c.foto(`8-todos-adesivos-${w}`);
  }

  for (const [w, h] of [[1280, 720], [375, 812]]) {
    await c.tamanho(w, h, w < 500);
    for (const t of ["album", "revelar", "dicas", "missoes"]) {
      await c.roda(`vai("${t}")`);
      await espera(250);
      const m = await c.roda("const e=document.documentElement;return [e.scrollWidth-innerWidth,e.scrollHeight-innerHeight]");
      confere(`${t} cabe em ${w}x${h}`, m[0] <= 0 && (w < 500 || m[1] <= 0), m);
      if (w < 500 || t === "album") await c.foto(`7-${w}-${t}`);
    }
  }

  confere("trocar de filtro durante o salvar não troca o nome", await c.roda(`vai("revelar");filtro=acha("Maresia");pinta();const s=document.querySelector("#salvar").onclick();filtro=acha("Disco");await s;return (await Banco.listaFotos())[0].filtro=="Maresia"`));
  // achados da Teca
  await c.roda(`window.gera=async(w,h,tipo,cor)=>{const k=document.createElement("canvas");k.width=w;k.height=h;if(cor){const x=k.getContext("2d");x.fillStyle=cor;x.fillRect(0,0,w,h)}
    return new File([await new Promise(r=>k.toBlob(r,tipo))],"x",{type:tipo})};
    window.meio=async()=>{const i=await createImageBitmap(await Banco.pegaCheia((await Banco.listaFotos())[0].id)),k=document.createElement("canvas");k.width=k.height=1;k.getContext("2d").drawImage(i,i.width/2,i.height/2,1,1,0,0,1,1);return [...k.getContext("2d").getImageData(0,0,1,1).data]};
    document.querySelector("#temData").checked=false;filtro=SEM;vai("revelar")`);
  confere("moldura Filme com foto minúscula não trava", await c.roda('await usa(await gera(4,4,"image/png","red"));mold=2;pinta();mold=0;pinta();return true'));
  await c.roda('await usa(await gera(300,200,"image/png"));await document.querySelector("#salvar").onclick()');
  const branco = await c.roda("return meio()");
  confere("PNG transparente sai branco", branco[0] > 245 && branco[1] > 245 && branco[2] > 245, branco);
  await c.roda(`await usa(await gera(300,200,"image/jpeg","rgb(0,120,220)"));const g=Motor.pinta(tex,10,10,SEM).getContext("webgl2").getExtension("WEBGL_lose_context");
    g.loseContext();await new Promise(r=>setTimeout(r,200));window.nAntes=(await Banco.listaFotos()).length;await document.querySelector("#salvar").onclick();window.nPerdido=(await Banco.listaFotos()).length;
    g.restoreContext();await new Promise(r=>setTimeout(r,400));await document.querySelector("#salvar").onclick()`);
  const azul = await c.roda("return meio()");
  confere("vídeo reiniciou: não salva em branco e volta sozinho", (await c.roda("return nAntes==nPerdido")) && azul[2] > 180 && azul[0] < 60, azul);
  confere("duplo clique no x da missão tira só uma", await c.roda(`const x=MISSOES[1];vai("missoes");missaoAtual=1;missao();const n=x.fotos.length,q=()=>document.querySelector('[aria-label="Tirar foto 1"]').click();
    q();await new Promise(r=>setTimeout(r,150));q();await new Promise(r=>setTimeout(r,300));return x.fotos.length==n-1`));
  await c.roda(`vai("revelar");await usa(new File([new Uint8Array(500)],"nao-e-foto.jpg",{type:"image/jpeg"}));`);
  confere("arquivo que não é foto dá aviso", /Não consegui abrir/.test(await c.roda("return document.querySelector('#aviso').textContent")));
  confere("sem erro no console (2ª vez)", c.erros.length === 0, c.erros);
  await semTravar(c.fecha());
  try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  console.log(falhas ? `${falhas} FALHA(S)` : "TUDO CERTO");
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error("PAROU:", e); process.exit(2); });
