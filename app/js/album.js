// álbum
const GIRO=[-1.5,2,-2,1.6,-1.2,2.2];
const ADES_FIXOS=new Set(["laco","oculos","cereja"]);
const ADES=[["laco","4%","-3%",84],["globo","62%","-4%",82],["sol","88%","-4%",78],["borboleta","92%","36%",88],["margarida","-3%","60%",80],["coracao","-3%","",74],["oculos","60%","62%",92],["cereja","92%","90%",74]];
const POR_PAG=6,FMT_DATA=new Intl.DateTimeFormat("pt-BR",{dateStyle:"long"});
let pagAlbum=0,seqAlbum=0,urlsAlbum=[],seqAberta=0,urlAberta=null,abertaAtual=null;

function dataExtenso(d){
 const v=d instanceof Date?d:new Date(d);
 return Number.isNaN(v.getTime())?"":FMT_DATA.format(v);
}

function soltaAlbum(){
 for(const u of urlsAlbum)URL.revokeObjectURL(u);
 urlsAlbum=[];
}

function soltaAberta(){
 if(urlAberta){URL.revokeObjectURL(urlAberta);urlAberta=null}
}

async function abreFoto(foto){
 const id=++seqAberta;
 let blob;
 try{blob=await Banco.pegaCheia(foto.id)}catch(e){return avisa(e.message||"Não consegui abrir essa foto.")}
 if(id!==seqAberta)return;
 if(!blob)return avisa("Não encontrei essa foto no álbum.");
 soltaAberta();
 urlAberta=URL.createObjectURL(blob);
 abertaAtual={foto,blob};
 const imgEl=$("#abImg");
 imgEl.src=urlAberta;
 imgEl.alt=foto.filtro?`Foto com filtro ${foto.filtro}`:"Foto do álbum";
 $("#abFiltro").textContent=foto.filtro||"";
 $("#abData").textContent=dataExtenso(foto.quando);
 $("#abAcoes").hidden=false;
 $("#abConf").hidden=true;
 const dlg=$("#aberta");
 if(!dlg.open)dlg.showModal();
}

async function album(irPara){
 const id=++seqAlbum;
 if(typeof irPara==="number")pagAlbum=irPara;
 let fotos=[];
 try{fotos=await Banco.listaFotos()}catch(e){avisa(e.message||"Não consegui abrir o álbum.")}
 if(id!==seqAlbum)return;
 const totalPags=Math.max(1,Math.ceil(fotos.length/POR_PAG));
 if(pagAlbum>=totalPags)pagAlbum=totalPags-1;
 if(pagAlbum<0)pagAlbum=0;
 const fatia=fotos.slice(pagAlbum*POR_PAG,(pagAlbum+1)*POR_PAG);
 const p=$("#pagina");
 soltaAlbum();
 p.replaceChildren();
 p.classList.toggle("com-folhear",totalPags>1);
 const frag=document.createDocumentFragment();
 for(let i=0;i<POR_PAG;i++){
  if(i<fatia.length){
   const foto=fatia[i];
   const bt=document.createElement("button");
   bt.className=i?"foto":"foto g";
   bt.style.setProperty("--r",`${GIRO[i]}deg`);
   bt.setAttribute("aria-label",`Abrir foto com ${foto.filtro||"filtro"}`);
   const im=document.createElement("img");
   im.className="img";
   im.alt="";
   if(foto.mini){
    const u=URL.createObjectURL(foto.mini);
    urlsAlbum.push(u);
    im.src=u;
   }
   const sp=document.createElement("span");
   sp.textContent=foto.filtro||"";
   bt.append(im,sp);
   bt.onclick=()=>abreFoto(foto);
   frag.append(bt);
  }else if(i===fatia.length){
   const bt=document.createElement("button");
   bt.className=i?"vaga":"vaga g";
   bt.style.setProperty("--r",`${GIRO[i]}deg`);
   bt.textContent=fotos.length?"Colocar foto":"Sua primeira foto vai aqui";
   bt.onclick=()=>$("#nova").click();
   frag.append(bt);
  }else{
   const dv=document.createElement("div");
   dv.className=i?"vaga":"vaga g";
   dv.style.setProperty("--r",`${GIRO[i]}deg`);
   dv.setAttribute("aria-hidden","true");
   frag.append(dv);
  }
 }
 if(totalPags>1){
  const nav=document.createElement("div");
  nav.className="folhear";
  const ant=document.createElement("button");
  ant.className="bt leve";
  ant.textContent="Mais novas";
  ant.disabled=pagAlbum===0;
  ant.onclick=()=>album(pagAlbum-1);
  const info=document.createElement("span");
  info.textContent=`Página ${pagAlbum+1} de ${totalPags}`;
  const prox=document.createElement("button");
  prox.className="bt leve";
  prox.textContent="Mais antigas";
  prox.disabled=pagAlbum>=totalPags-1;
  prox.onclick=()=>album(pagAlbum+1);
  nav.append(ant,info,prox);
  frag.append(nav);
 }
 const ganhos=new Set(typeof adesivosGanhos==="function"?adesivosGanhos():[]);
 for(const[n,x,y,t]of ADES){
  if(!ADES_FIXOS.has(n)&&!ganhos.has(n))continue;
  const ad=document.createElement("img");
  ad.className=n==="coracao"?"ades ades-coracao":"ades";
  ad.src=`img/${n}.webp`;
  ad.alt="";
  ad.style.left=x;
  if(y)ad.style.top=y;
  ad.style.setProperty("--t",`${t}px`);
  frag.append(ad);
 }
 p.append(frag);
}

(()=>{
 const dlg=$("#aberta");
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
 dlg.onclose=()=>{
  soltaAberta();
  $("#abImg").removeAttribute("src");
  abertaAtual=null;
  $("#abAcoes").hidden=false;
  $("#abConf").hidden=true;
 };
 $("#abFechar").onclick=()=>dlg.close();
 $("#abBaixar").onclick=()=>{if(abertaAtual)baixaFoto(abertaAtual.blob,abertaAtual.foto.filtro)};
 $("#abApagar").onclick=()=>{$("#abAcoes").hidden=true;$("#abConf").hidden=false;$("#abNao").focus()};
 $("#abNao").onclick=()=>{$("#abConf").hidden=true;$("#abAcoes").hidden=false;$("#abApagar").focus()};
 $("#abSim").onclick=async()=>{
  const bt=$("#abSim");
  if(!abertaAtual||bt.disabled)return;
  const idFoto=abertaAtual.foto.id;
  bt.disabled=true;
  try{
   await Banco.apagaFoto(idFoto);
   dlg.close();
   await album();
   avisa("Foto apagada do álbum.");
  }catch(e){avisa(e.message||"Não consegui apagar a foto.")}
  finally{bt.disabled=false}
 };
})();
