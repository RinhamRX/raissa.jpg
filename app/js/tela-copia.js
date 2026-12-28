// tela da cópia de segurança (o formato do arquivo fica em copia.js)
(()=>{
 const dlg=$("#copia"),botoes=[$("#coBaixar"),$("#coTrazer")],diz=t=>$("#coS").textContent=t;
 // um trabalho por vez, e os botões sempre voltam
 const ocupa=async(texto,faz)=>{
  botoes.forEach(b=>b.disabled=true);
  diz(texto);
  try{diz(await faz())}catch(e){diz(e.message||"Não deu certo. Tente de novo.")}
  finally{botoes.forEach(b=>b.disabled=false)}
 };
 const plural=(n,um,mais)=>`${n} ${n==1?um:mais}`;
 $("#abreCopia").onclick=()=>{diz("");dlg.showModal()};
 $("#coFechar").onclick=()=>dlg.close();
 dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
 $("#coBaixar").onclick=()=>ocupa("Juntando as fotos...",async()=>{
  const blob=await montaCopia(),a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=nomeDaCopia();
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  return "Cópia baixada. Guarde o arquivo num pen drive ou na nuvem.";
 });
 $("#coTrazer").onclick=()=>{$("#arqCopia").value="";$("#arqCopia").click()};
 $("#arqCopia").onchange=e=>{
  const arq=e.target.files[0];
  if(!arq)return;
  ocupa("Trazendo as fotos...",async()=>{
   const r=await restauraCopia(arq);
   await carregaMissoes();
   await album(0);
   if(!r.fotos&&!r.missoes)return "Tudo dessa cópia já estava aqui.";
   return `Voltaram ${plural(r.fotos,"foto","fotos")} e ${plural(r.missoes,"missão","missões")}.`;
  });
 };
})();
