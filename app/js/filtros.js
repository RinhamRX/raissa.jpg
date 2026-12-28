// Motor dos filtros (WebGL2): funciona no Chrome do PC e no Safari do iPhone.
// e luz, c contraste, s cor, t quente(+)/frio(-), g rosa(+)/verde(-), f preto lavado, so/ho tom da sombra/luz, m força do tom,
// v canto escuro, gr granulado, b brilho sonhador, l clarão do flash
const CAMERA=[
 {n:"Vívido",c:1.12,s:1.45},{n:"Preto e branco",s:0,c:1.12},{n:"Sépia",s:0,so:[.24,.13,.05],ho:[1,.86,.64],m:.75,c:1.03},
 {n:"Sonho",e:.05,c:.94,s:1.08,b:.75},{n:"Vinheta",v:.95,c:1.05},{n:"Salão",e:.12,c:.9,s:.88,g:.05,b:.3,f:.05},{n:"Granulado",s:0,c:1.25,gr:.24}];
const NOSSOS=[
 {n:"Maresia",e:.06,c:1.06,s:1.18,t:-.07,so:[.02,.3,.36],ho:[.93,1,1],m:.24},{n:"Fim de tarde",e:.04,c:1.04,s:1.16,t:.15,g:.03,so:[.32,.1,.24],ho:[1,.86,.6],m:.26},
 {n:"Digital 2003",e:.09,c:1.24,s:1.22,t:-.07,gr:.05,v:.22},{n:"Flash de festa",e:.06,c:1.3,s:1.12,l:.24,v:.9,gr:.08},
 {n:"Flash gelado",e:.08,c:1.2,s:1.02,t:-.22,g:-.03,l:.17,v:.6,gr:.07},{n:"Algodão-doce",e:.09,c:.86,s:.96,g:.08,so:[.44,.38,.72],ho:[1,.85,.93],m:.3,b:.3,f:.05},
 {n:"Filme antigo",c:.92,s:.8,t:.09,f:.12,so:[.17,.23,.21],ho:[1,.93,.78],m:.28,gr:.1,v:.25},{n:"Disco",e:.03,c:1.16,s:1.18,g:.05,so:[.3,.04,.44],ho:[1,.9,.98],m:.2,b:.4,v:.3}];
const SEM={n:"Original"};
const Motor=(()=>{
const cv=document.createElement("canvas"),gl=cv.getContext("webgl2",{preserveDrawingBuffer:true});if(!gl)return null;
const V=`#version 300 es
in vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0,1);}`,
F=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D T;uniform vec4 R;uniform vec2 Z;
uniform float k,div,e,c,s,t,g,f,m,v,gr,b,l,ax,ac,as;uniform vec3 so,ho;
vec3 P(vec4 z){return mix(vec3(1),z.rgb,z.a);} // transparente vira branco
float L(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
float H(vec2 x){vec3 a=fract(vec3(x.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float N(vec2 x){vec2 i=floor(x),u=fract(x);u=u*u*(3.-2.*u);return mix(mix(H(i),H(i+vec2(1,0)),u.x),mix(H(i+vec2(0,1)),H(i+1.),u.x),u.y);}
void main(){vec2 y=vec2(q.x,1.-q.y),w=R.xy+y*R.zw;vec3 a=P(texture(T,w)),x=a;
if(y.x>=div){
 if(b>0.){float d=log2(max(Z.x,Z.y))-6.;vec3 z=vec3(0);for(int i=0;i<8;i++){float r=float(i)*.785398;z+=P(textureLod(T,w+vec2(cos(r),sin(r))*.013,d));}z/=8.;x=mix(x,1.-(1.-x)*(1.-z*.75),b*.6);x=mix(x,z,b*.16);}
 x*=1.+e;x.r*=1.+t*.6;x.b*=1.-t*.7;x.g*=1.-g*.7;x.rb*=1.+g*.25;
 vec2 d=(y-.5)*vec2(Z.x*R.z/(Z.y*R.w),1.);float r=length(d);
 x*=1.+l*exp(-r*r*7.);
 x=(x-.5)*c+.5;x=mix(vec3(L(x)),x,s);x=clamp(x,0.,1.);
 float u=L(x);x=mix(x,mix(so,ho,u)*mix(.55+u*.45,1.,.35)*mix(vec3(1),x/max(u,.04),step(.01,s)),m);
 x=x*(1.-f)+f;x*=1.-v*smoothstep(.22,.98,r)*.85;
 if(gr>0.){vec2 j=y*vec2(Z.x*R.z/(Z.y*R.w),1.)*620.;x+=(N(j)*.6+N(j*2.1+9.)*.4-.5)*gr*1.6*(1.-.45*L(x));}
 x=mix(a,x,k);
 x*=1.+ax;x=(x-.5)*(1.+ac)+.5;x=mix(vec3(L(x)),x,1.+as);
}o=vec4(clamp(x,0.,1.),1);}`;
let pr;
function monta(){pr=gl.createProgram();for(const [t,c] of [[gl.VERTEX_SHADER,V],[gl.FRAGMENT_SHADER,F]]){const h=gl.createShader(t);gl.shaderSource(h,c);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(pr,h)}
gl.linkProgram(pr);gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const at=gl.getAttribLocation(pr,"p");gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0)}
monta();
// a placa de vídeo pode reiniciar (ou o celular pausar a aba): remonta e pede pra quem usa carregar a foto de novo
cv.addEventListener("webglcontextlost",e=>e.preventDefault());cv.addEventListener("webglcontextrestored",()=>{monta();Motor.aoVoltar?.()});
const U=x=>gl.getUniformLocation(pr,x),MAX=gl.getParameter(gl.MAX_TEXTURE_SIZE);
const padrao={e:0,c:1,s:1,t:0,g:0,f:0,m:0,v:0,gr:0,b:0,l:0};
return{
 perdido:()=>gl.isContextLost(),
 textura(img){let w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,z=Math.min(1,MAX/Math.max(w,h),Math.sqrt(16.7e6/(w*h))),fonte=img;
  if(z<1){fonte=document.createElement("canvas");fonte.width=w=Math.floor(w*z);fonte.height=h=Math.floor(h*z);fonte.getContext("2d").drawImage(img,0,0,w,h)}
  const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,fonte);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return{x,w,h}},
 solta(t){gl.deleteTexture(t.x)},
 // corte = [x,y,larg,alt] de 0 a 1
 pinta(t,W,H,filtro,{k=1,div=-1,corte=[0,0,1,1],luz=0,con=0,cor=0}={}){cv.width=W;cv.height=H;gl.viewport(0,0,W,H);gl.bindTexture(gl.TEXTURE_2D,t.x);
  for(const i in padrao)gl.uniform1f(U(i),filtro[i]??padrao[i]);gl.uniform3fv(U("so"),filtro.so||[0,0,0]);gl.uniform3fv(U("ho"),filtro.ho||[1,1,1]);
  gl.uniform4fv(U("R"),corte);gl.uniform2f(U("Z"),t.w,t.h);gl.uniform1f(U("k"),k);gl.uniform1f(U("div"),div);gl.uniform1f(U("ax"),luz/100);gl.uniform1f(U("ac"),con/100);gl.uniform1f(U("as"),cor/50);
  gl.drawArrays(gl.TRIANGLES,0,3);return cv}}})();
