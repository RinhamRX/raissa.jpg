const todos=[SEM,...CAMERA,...NOSSOS],acha=n=>todos.find(f=>f.n==n);
let img,tex,mini,quando=new Date,filtro=acha("Maresia"),grupo=1,div=40,fmt=0,mold=0;
// data em 7 segmentos, como as câmeras antigas gravavam
const S={0:"abcdef",1:"bc",2:"abged",3:"abgcd",4:"fgbc",5:"afgcd",6:"afgedc",7:"abc",8:"abcdefg",9:"abcdfg"},G={a:[2,1,9,1],b:[10,2,10,9],c:[10,11,10,18],d:[2,19,9,19],e:[1,11,1,18],f:[1,2,1,9],g:[2,10,9,10]};
function carimbo(x,W,H){const z=n=>String(n).padStart(2,0),t=`'${z(quando.getFullYear()%100)} ${z(quando.getMonth()+1)} ${z(quando.getDate())}`,k=Math.min(W,H)*.0026;let p=0;const L=5+15*6+18;
 x.save();x.translate(W-L*k-W*.04,H-20*k-H*.045);x.scale(k,k);x.lineCap="round";x.beginPath();
 const seg=(a,b,c,d)=>{x.moveTo(p+a,b);x.lineTo(p+c,d)};for(const c of t){if(c==" "){p+=9;continue}if(c=="'"){seg(1,0,1,5);p+=5;continue}for(const s of S[c])seg(...G[s]);p+=15}x.strokeStyle="#5a1200aa";x.lineWidth=4.6;x.stroke();x.shadowColor="#ff4d00";x.shadowBlur=5*k;x.strokeStyle="#ffb35c";x.lineWidth=2.3;x.stroke();x.restore()}
const FMT=[["Inteira",0],["1:1",1],["4:5",.8],["Story",9/16]];
function corte(){const r=FMT[fmt][1],R=tex.w/tex.h,p=$("#pos").value/100;if(!r)return[0,0,1,1];return R>r?[(1-r/R)*p,0,r/R,1]:[0,(1-R/r)*p,1,R/r]}
const op=()=>({k:$("#k").value/100,luz:+$("#luz").value,con:+$("#con").value,cor:+$("#cor").value,corte:corte()});
const MOLD=["Sem","Polaroid","Filme"];
// margens da moldura: esquerda, cima, direita, baixo
function margem(W,H){const k=Math.min(W,H);return[[0,0,0,0],[.05,.05,.05,.18],[.12,.03,.12,.03]][mold].map(m=>Math.round(m*k))}
function medida(max){const c=corte(),W=tex.w*c[2],H=tex.h*c[3],m=margem(W,H),z=Math.min(1,max/Math.max(W,H),Math.sqrt(16.5e6/((W+m[0]+m[2])*(H+m[1]+m[3]))));return[Math.round(W*z),Math.round(H*z)]}
function desenha(cv,W,H,o){const[l,t,r,b]=margem(W,H),A=W+l+r,B=H+t+b;if(o.div>=0)o={...o,div:Math.max(0,Math.min(1,(o.div*A-l)/W))};
 const g=Motor.pinta(tex,W,H,filtro,o);cv.width=A;cv.height=B;const x=cv.getContext("2d");x.fillStyle=mold==2?"#120c10":"#fdfbf6";x.fillRect(0,0,A,B);x.drawImage(g,l,t);
 if($("#temData").checked){x.save();x.translate(l,t);carimbo(x,W,H);x.restore()}
 if(mold==2){const f=l*.42,n=Math.round(B/(l*.75)),s=B/n;x.fillStyle="#f4ead9";for(let i=0;i<n;i++)for(const X of[l*.29,A-l*.29-f]){x.beginPath();x.roundRect(X,(i+.5)*s-f*.36,f,f*.72,f*.14);x.fill()}}return[A,B]}
function pinta(){if(!tex||!$("#revelar").classList.contains("on"))return;const[W,H]=desenha($("#tela"),...medida(1500),{...op(),div:div/100}),v=$("#visor"),q=$("#quadro"),cel=innerWidth<861,s=getComputedStyle(v),pd=2*parseFloat(s.paddingLeft);
 const mw=v.clientWidth-pd,mh=cel?innerHeight*.46:v.clientHeight-pd,z=Math.min(mw/W,mh/H);q.style.width=W*z+"px";q.style.height=H*z+"px";
 $("#barra").style.left=div+"%";$("#nomeF").textContent=filtro.n;$("#posL").hidden=!FMT[fmt][1];
 $$("#ajustes input").forEach(i=>i.previousElementSibling.textContent=i.id=="k"?i.value+"%":(i.value>0?"+":"")+i.value);$$("#tira button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.n==filtro.n));$$("#formatos button").forEach((b,i)=>b.setAttribute("aria-pressed",i==fmt));$$("#molduras button").forEach((b,i)=>b.setAttribute("aria-pressed",i==mold))}
function tira(){const l=[SEM,...(grupo?NOSSOS:CAMERA)];$("#tira").innerHTML=l.map(f=>`<button data-n="${f.n}"><canvas width="240" height="180"></canvas>${f.n}</button>`).join("");
 $$("#tira button").forEach((b,i)=>{b.firstChild.getContext("2d").drawImage(Motor.pinta(mini,240,180,l[i]),0,0);b.onclick=()=>{filtro=l[i];pinta()}});$$(".abas button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.g==grupo));pinta()}
function miniatura(i){const c=document.createElement("canvas"),r=Math.max(480/i.naturalWidth,360/i.naturalHeight);c.width=480;c.height=360;c.getContext("2d").drawImage(i,(480-i.naturalWidth*r)/2,(360-i.naturalHeight*r)/2,i.naturalWidth*r,i.naturalHeight*r);return Motor.textura(c)}
async function abre(u,d=new Date){try{img=await carrega(u)}catch{return avisa("Não consegui abrir essa foto. Tente um arquivo JPG ou PNG.")}if(tex){Motor.solta(tex);Motor.solta(mini)}quando=d;tex=Motor.textura(img);mini=miniatura(img);$$("#ajustes input").forEach(i=>i.value=i.id=="k"?100:0);tira()}
let alvo;const pede=a=>{alvo=a;$("#arq").value="";$("#arq").click()},usa=a=>abre(URL.createObjectURL(a),new Date(a.lastModified));
$("#arq").onchange=e=>{const a=e.target.files[0];if(a)alvo(a)};
$("#ajustes").innerHTML=[["k","Força do filtro",0,100,100],["luz","Luz",-50,50,0],["cor","Cor",-50,50,0],["con","Contraste",-50,50,0]].map(([i,n,a,b,v])=>`<label class="aj">${n}<output></output><input type="range" id="${i}" min="${a}" max="${b}" value="${v}"></label>`).join("");
$("#formatos").innerHTML=FMT.map(f=>`<button>${f[0]}</button>`).join("");$$("#formatos button").forEach((b,i)=>b.onclick=()=>{fmt=i;pinta()});
$("#molduras").innerHTML=MOLD.map(n=>`<button>${n}</button>`).join("");$$("#molduras button").forEach((b,i)=>b.onclick=()=>{mold=i;pinta()});
let q=0;$$("#revelar input").forEach(i=>i.oninput=()=>{q=q||requestAnimationFrame(()=>{q=0;pinta()})});
$$(".abas button").forEach(b=>b.onclick=()=>{grupo=+b.dataset.g;tira()});$("#abrir").onclick=()=>pede(usa);$("#nova").onclick=()=>pede(a=>{usa(a);vai("revelar")});
const Q=$("#quadro"),mexe=e=>{const r=Q.getBoundingClientRect();div=Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100));pinta()};Q.onpointerdown=e=>{Q.setPointerCapture(e.pointerId);mexe(e);Q.onpointermove=mexe};Q.onpointerup=Q.onpointercancel=()=>Q.onpointermove=null;
document.ondragover=e=>e.preventDefault();document.ondrop=e=>{e.preventDefault();const a=e.dataTransfer.files[0];if(a){usa(a);vai("revelar")}};
$("#salvar").onclick=async()=>{const c=document.createElement("canvas");desenha(c,...medida(99999),{...op(),div:-1});const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.94)),nome=`Raissa-${filtro.n.replace(/ /g,"-")}.jpg`,f=new File([b],nome,{type:"image/jpeg"});
 const m=document.createElement("canvas"),z=Math.min(1,700/Math.max(c.width,c.height));m.width=c.width*z;m.height=c.height*z;m.getContext("2d").drawImage(c,0,0,m.width,m.height);ALBUM.unshift([null,filtro.n,m]);album();
 if(matchMedia("(pointer:coarse)").matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch{return}}else{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}avisa("Cópia salva. A foto original não mudou.")};
