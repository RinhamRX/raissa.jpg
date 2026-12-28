// Abre um Chrome sem janela, com perfil próprio, e conversa com ele (usado por fluxo.cjs e offline.cjs).
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const APP = path.resolve(__dirname, "..");
const endereco = arq => "file:///" + path.join(APP, arq).replace(/\\/g, "/");
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "raissa-teste-"));
const espera = ms => new Promise(r => setTimeout(r, ms));
let prints;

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
  const escolheArquivo = async (seletor, arquivo) => {
    const raiz = (await manda("DOM.getDocument")).result.root.nodeId;
    const { nodeId } = (await manda("DOM.querySelector", { nodeId: raiz, selector: seletor })).result;
    await manda("DOM.setFileInputFiles", { nodeId, files: [arquivo] });
  };
  const fecha = async () => { const fim = new Promise(r => proc.once("exit", r)); await manda("Browser.close").catch(() => {}); await fim; };
  return { roda, vai, tamanho, foto, fecha, erros, escolheArquivo, manda };
}
// a Browser.close não responde depois de fechar: não esperar pela resposta
const semTravar = p => Promise.race([p, espera(4000)]);

module.exports = { abreNavegador, semTravar, espera, endereco, perfil, APP, guardaPrints: p => (prints = p) };
