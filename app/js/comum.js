const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const avisa=t=>{const a=$("#aviso");a.textContent=t;a.classList.add("on");clearTimeout(avisa.t);avisa.t=setTimeout(()=>a.classList.remove("on"),2800)};
const carrega=u=>new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=u});
