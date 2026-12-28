// Abre o app sem internet. Cada versão é guardada inteira e usada inteira: a nova baixa por trás e entra na próxima vez que ela abrir.
// As fotos dela não passam por aqui: ficam no banco do navegador.
// O nome da caixa sai do conteúdo dos arquivos: depois de mexer no app, rode "node app/testes/versao.cjs".
const CAIXA="raissa-jpg-0d516d0e09";
const ARQUIVOS=["./","index.html","estilo.css","app.webmanifest",
 ..."fotos filtros comum banco data-foto revelar album copia dicas missoes tela-copia inicio".split(" ").map(n=>`js/${n}.js`),
 ..."camera cereja laco estrela coracao globo margarida borboleta sol oculos angulo-bom angulo-ruim".split(" ").map(n=>`img/${n}.webp`),
 "icones/icone-180.png","icones/icone-192.png","icones/icone-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CAIXA).then(c=>c.addAll(ARQUIVOS.map(a=>new Request(a,{cache:"reload"}))))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith("raissa-jpg-")&&n!==CAIXA).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return;
 e.respondWith(caches.open(CAIXA).then(c=>c.match(e.request,{ignoreSearch:true})).then(g=>g||fetch(e.request)));
});
