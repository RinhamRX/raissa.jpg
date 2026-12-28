// Confere o app publicado, no tamanho de celular. Uso: node app/testes/no-ar.cjs [pasta pros prints]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { abreNavegador, semTravar, espera, APP, perfil, guardaPrints } = require("./navegador.cjs");
const { atual } = require("./versao.cjs");
const URL_APP = "https://rinhamrx.github.io/raissa-jpg/";
let falhas = 0;
const confere = (nome, ok, extra = "") => {
  if (!ok) falhas++;
  console.log(`${ok ? "OK    " : "FALHOU"} ${nome}${ok ? "" : " " + JSON.stringify(extra)}`);
};
const resumo = b => crypto.createHash("sha256").update(b).digest("hex");

(async () => {
  guardaPrints(process.argv[2]);
  const arquivos = [];
  const anda = p => fs.readdirSync(p, { withFileTypes: true }).forEach(f => (f.isDirectory() ? f.name !== "testes" && anda(path.join(p, f.name)) : arquivos.push(path.join(p, f.name))));
  anda(APP);
  const diferentes = (await Promise.all(arquivos.map(async a => {
    const nome = path.relative(APP, a).replace(/\\/g, "/");
    const r = await fetch(URL_APP + nome, { cache: "no-store" });
    return r.ok && resumo(Buffer.from(await r.arrayBuffer())) === resumo(fs.readFileSync(a)) ? null : nome;
  }))).filter(Boolean);
  confere(`os ${arquivos.length} arquivos no ar são iguais aos daqui`, diferentes.length === 0, diferentes);

  const c = await abreNavegador();
  await c.tamanho(390, 844, true);
  await c.vai(URL_APP);
  await espera(1500);
  confere("abre", (await c.roda("return document.title")) === "Raíssa.jpg");
  confere("instala pra usar sem internet", await c.roda("return Promise.race([navigator.serviceWorker.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),15000))])"));
  confere("versão certa guardada", (await c.roda("return (await caches.keys()).join()")) === atual());
  const m = (await c.manda("Page.getAppManifest")).result;
  confere("manifesto sem erro", m.data && !m.errors.length, m.errors);
  await c.foto("no-ar-album");
  confere("revela e guarda uma foto", await c.roda("vai('revelar');navigator.canShare=()=>false;await document.querySelector('#salvar').onclick();return (await Banco.listaFotos()).length==1"));
  await c.foto("no-ar-revelar");
  const fora = await c.roda("return performance.getEntriesByType('resource').map(r=>r.name).filter(n=>/^http/.test(n)&&!n.startsWith(location.origin))");
  confere("não fala com nenhum outro site", fora.length === 0, fora);
  confere("sem erro no console", c.erros.length === 0, c.erros);
  await semTravar(c.fecha());
  try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  console.log(falhas ? `${falhas} FALHA(S)` : "TUDO CERTO");
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error("PAROU:", e); process.exit(2); });
