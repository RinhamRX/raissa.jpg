// Instala o app por um servidor local, derruba o servidor e confere que ele abre e revela uma foto sem internet.
// Uso: node app/testes/offline.cjs
const http = require("http");
const fs = require("fs");
const path = require("path");
const { abreNavegador, semTravar, espera, APP, perfil } = require("./navegador.cjs");
const { versao, atual } = require("./versao.cjs");
const TIPO = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/manifest+json" };
let falhas = 0;
const confere = (nome, ok, extra = "") => {
  if (!ok) falhas++;
  console.log(`${ok ? "OK    " : "FALHOU"} ${nome}${ok ? "" : " " + JSON.stringify(extra)}`);
};

(async () => {
  confere("versão do sw.js em dia (senão rode versao.cjs)", versao() === atual(), [versao(), atual()]);
  const srv = http.createServer((req, res) => {
    const arq = path.join(APP, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!arq.startsWith(APP + path.sep) || !fs.existsSync(arq)) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": TIPO[path.extname(arq)] || "application/octet-stream", "Cache-Control": "no-store" }).end(fs.readFileSync(arq));
  });
  await new Promise(r => srv.listen(0, "localhost", r));
  const url = `http://localhost:${srv.address().port}/`;
  const c = await abreNavegador();
  await c.vai(url);
  confere("instalou os arquivos", await c.roda("return Promise.race([navigator.serviceWorker.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),8000))])"));
  await espera(800);
  const manifesto = (await c.manda("Page.getAppManifest")).result;
  confere("manifesto sem erro", manifesto.data && !manifesto.errors.length, manifesto.errors);
  const falta = await c.roda("const k=await caches.open((await caches.keys())[0]),r=[];for(const e of document.querySelectorAll('script[src],link[href],img[src]')){const u=e.src||e.href;if(u.startsWith('http')&&!await k.match(u))r.push(u)}return r");
  confere("tudo que a página usa está guardado", falta.length === 0, falta);

  srv.closeAllConnections();
  await new Promise(r => srv.close(r));
  await c.vai(url);
  confere("abre sem internet", (await c.roda("return document.title+document.querySelectorAll('.vaga').length")) === "Raíssa.jpg6");
  confere("revela e guarda sem internet", await c.roda("vai('revelar');filtro=acha('Maresia');pinta();await document.querySelector('#salvar').onclick();return (await Banco.listaFotos()).length==1"));
  confere("sem erro no console", c.erros.length === 0, c.erros);
  await semTravar(c.fecha());
  try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  console.log(falhas ? `${falhas} FALHA(S)` : "TUDO CERTO");
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error("PAROU:", e); process.exit(2); });
