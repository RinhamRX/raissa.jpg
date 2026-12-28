// missões
const MISSOES=[
 {id:"contra-a-luz",titulo:"Contra a luz",desc:"Fique de frente pro sol baixinho e deixe alguém virar silhueta.",adesivo:"sol",fotos:[]},
 {id:"todo-mundo-junto",titulo:"Todo mundo junto",desc:"Junte a turma, ligue o flash e chegue perto. Vale careta.",adesivo:"globo",fotos:[]},
 {id:"bem-de-pertinho",titulo:"Bem de pertinho",desc:"Ligue o macro e encha a foto com uma coisa pequena. Flor, anel, textura de tecido.",adesivo:"margarida",fotos:[]},
 {id:"uma-cor-so",titulo:"Uma cor só",desc:"Escolha uma cor de manhã e fotografe só ela o dia inteiro.",adesivo:"coracao",fotos:[]},
 {id:"turista",titulo:"Turista na sua cidade",desc:"Escolha um lugar famoso perto de você e tire três fotos bem diferentes.",adesivo:"borboleta",fotos:[]}
];
let missaoAtual=0,urlsMissao=[],salvandoMissao=false,missoesLidas=false,ultimaTirada=-1e3;

function soltaMissao(){
 for(const u of urlsMissao)URL.revokeObjectURL(u);
 urlsMissao=[];
}

function adesivosGanhos(){
 return MISSOES.filter(item=>item.fotos.length>=3).map(item=>item.adesivo);
}

async function validaImagem(arq){
 const u=URL.createObjectURL(arq);
 try{
  const i=await carrega(u);
  return i.naturalWidth>0&&i.naturalHeight>0;
 }catch{
  return false;
 }finally{
  URL.revokeObjectURL(u);
 }
}

async function carregaMissoes(){
 salvandoMissao=true;
 try{
  const mapa=await Banco.listaMissoes();
  missoesLidas=true;
  for(const item of MISSOES){
   const lista=mapa&&Array.isArray(mapa[item.id])?mapa[item.id]:[];
   item.fotos=lista.filter(Boolean).slice(0,3);
  }
 }catch(e){
  avisa((e&&e.message)||"Não consegui carregar as missões.");
 }finally{
  salvandoMissao=false;
  missao();
 }
}

async function adicionaFoto(item,arq){
 // sem ter lido o que já existe, gravar apagaria as fotos antigas da missão
 if(!missoesLidas)await carregaMissoes();
 if(!missoesLidas)return;
 if(salvandoMissao||item.fotos.length>=3)return;
 salvandoMissao=true;
 try{
  if(!await validaImagem(arq)){
   avisa("Não consegui abrir essa foto. Tente um arquivo JPG ou PNG.");
   return;
  }
  const novas=[...item.fotos,arq];
  await Banco.guardaMissao(item.id,novas);
  const completou=item.fotos.length<3&&novas.length===3;
  item.fotos=novas;
  missao();
  album();
  if(completou)avisa("Você ganhou um adesivo!");
 }catch(e){
  avisa((e&&e.message)||"Não consegui guardar a foto na missão.");
 }finally{
  salvandoMissao=false;
 }
}

async function tiraFoto(item,indice){
 if(salvandoMissao||indice<0||indice>=item.fotos.length)return;
 // no duplo clique, o × da foto seguinte já está debaixo do mouse
 if(performance.now()-ultimaTirada<600)return;
 ultimaTirada=performance.now();
 salvandoMissao=true;
 try{
  const novas=item.fotos.filter((_,k)=>k!==indice);
  await Banco.guardaMissao(item.id,novas);
  item.fotos=novas;
  missao();
  album();
 }catch(e){
  avisa((e&&e.message)||"Não consegui tirar a foto da missão.");
 }finally{
  salvandoMissao=false;
 }
}

function missao(){
 const item=MISSOES[missaoAtual];
 $("#mT").textContent=item.titulo;
 $("#mD").textContent=item.fotos.length>=3?"Missão completa, o adesivo é seu! Clique numa foto pra revelar.":item.desc;

 const filme=$("#filme");
 soltaMissao();
 filme.replaceChildren();
 for(let i=0;i<3;i++){
  const blob=item.fotos[i];
  if(blob){
   const caixa=document.createElement("div");
   caixa.className="foto-m";

   const abrir=document.createElement("button");
   abrir.type="button";
   abrir.className="abrir-m";
   abrir.setAttribute("aria-label",`Revelar foto ${i+1}`);
   const im=document.createElement("img");
   const u=URL.createObjectURL(blob);
   urlsMissao.push(u);
   im.src=u;
   im.alt="";
   abrir.append(im);
   abrir.onclick=()=>{usa(blob);vai("revelar")};

   const tirar=document.createElement("button");
   tirar.type="button";
   tirar.className="tirar-m";
   tirar.setAttribute("aria-label",`Tirar foto ${i+1}`);
   tirar.textContent="×";
   tirar.onclick=()=>tiraFoto(item,i);

   caixa.append(abrir,tirar);
   filme.append(caixa);
  }else{
   const bt=document.createElement("button");
   bt.type="button";
   const b=document.createElement("b");
   b.textContent="+";
   bt.append(b,"Colocar foto");
   bt.onclick=()=>{if(!salvandoMissao)pede(arq=>adicionaFoto(item,arq))};
   filme.append(bt);
  }
 }

 const lista=$("#lista");
 lista.replaceChildren();
 MISSOES.forEach((y,i)=>{
  const li=document.createElement("li");
  const bt=document.createElement("button");
  bt.type="button";
  bt.setAttribute("aria-pressed",String(i===missaoAtual));
  const im=document.createElement("img");
  im.className=y.fotos.length>=3?"":"falta";
  im.src=`img/${y.adesivo}.webp`;
  im.alt="";
  const sm=document.createElement("small");
  sm.textContent=y.fotos.length>=3?"Completa":`${y.fotos.length} de 3 fotos`;
  bt.append(im,y.titulo,sm);
  bt.onclick=()=>{missaoAtual=i;missao()};
  li.append(bt);
  lista.append(li);
 });
}
