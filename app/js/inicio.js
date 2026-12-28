function vai(t){$$("section").forEach(s=>s.classList.toggle("on",s.id==t));$$("nav button").forEach(b=>b.dataset.t==t?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));history.replaceState(0,"","#"+t);scrollTo(0,0);if(t=="dicas")mostraAba();pinta()}
$$("[data-t]").forEach(b=>b.onclick=()=>vai(b.dataset.t));addEventListener("resize",pinta);
(async()=>{if(!Motor)return avisa("Este navegador não roda os filtros. Abra no Chrome ou no Safari atualizado.");Banco.pedeEspaco();dica();missao();const h=location.hash.slice(1);vai(["revelar","dicas","missoes"].includes(h)?h:"album");await Promise.all([carregaMissoes().then(()=>album()),abre(FOTOS.praia,new Date)]);document.title="Raíssa.jpg"})();
// abre sem internet e instala na tela inicial (só vale num endereço https)
if(location.protocol=="https:"||location.hostname=="localhost")navigator.serviceWorker?.register("sw.js").catch(()=>{});
