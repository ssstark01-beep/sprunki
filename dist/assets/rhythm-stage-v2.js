/* Sprunki stage: 3-D reliefs derived from the existing 2-D catalog images.
   The thickness and unseen sides are stage interpretations, not canonical art. */
const VS = `
attribute vec3 p; attribute vec2 uv; attribute float face;
uniform vec2 aspect; uniform vec3 pose; uniform vec4 move; uniform float pivot;
varying mediump vec2 tex; varying mediump float tone; varying mediump float kind;
void main(){
  vec3 v=p; float c=cos(pose.z), s=sin(pose.z);
  v.y-=pivot; v.xy=mat2(c,s,-s,c)*v.xy; v.y+=pivot;
  v.xy*=move.z; v.y+=move.x; v.z+=move.y;
  c=cos(pose.x); s=sin(pose.x); v.xz=mat2(c,-s,s,c)*v.xz;
  c=cos(pose.y); s=sin(pose.y); v.yz=mat2(c,s,-s,c)*v.yz;
  float w=1.0-v.z*0.29;
  gl_Position=vec4((v.xy+vec2(0.,.05))*aspect,v.z*-.48,w);
  tex=uv; kind=face; tone=(face==0.0?1.0:(face==1.0?.48:(.65+mod(face,2.)*.13)));
}`;
const FS = `
precision mediump float;
uniform sampler2D skin; uniform float glow; varying mediump vec2 tex; varying mediump float tone; varying mediump float kind;
void main(){
  vec4 col=texture2D(skin,tex);
  if(col.a<.22 && kind<1.5) discard;
  vec3 pigment=col.rgb*tone+vec3(.29,.15,.37)*glow*.26;
  gl_FragColor=vec4(pigment,1.);
}`;
const necks={clukr:85,durple:88,funbot:86,gray:83,jevin:83,oren:81,pinki:89,raddy:80,simon:83,sky:86,vineria:95,wenda:86};
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const asset=e=>e?.image||'';
function identify(e){return String(e?.id||asset(e).match(/original-([a-z]+)-phase/i)?.[1]||'').toLowerCase()}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n}
function makeGL(canvas){
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return null;
  const make=(type,src)=>{
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){const why=gl.getShaderInfoLog(sh);gl.deleteShader(sh);throw Error(why)}
    return sh
  };
  const prog=gl.createProgram(), vs=make(gl.VERTEX_SHADER,VS),fs=make(gl.FRAGMENT_SHADER,FS);
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
  gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  const U=Object.fromEntries(['aspect','pose','move','pivot','glow'].map(n=>[n,gl.getUniformLocation(prog,n)]));
  const A=['p','uv','face'].map(n=>gl.getAttribLocation(prog,n));
  A.forEach(n=>gl.enableVertexAttribArray(n));
  function texture(img){
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.LINEAR);
    return t
  }
  return {gl,prog,U,A,texture};
}
function silhouette(img){
  const sz=144,c=document.createElement('canvas');c.width=c.height=sz;
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,sz,sz);
  const pixels=ctx.getImageData(0,0,sz,sz), px=pixels.data;
  // Fill only nearly uniform background connected to the frame. Whites inside
  // the artwork (eyes, faces, highlights) stay intact.
  const mark=new Uint8Array(sz*sz),queue=new Uint16Array(sz*sz);let front=0,back=0;
  const bg=[px[0],px[1],px[2]];
  function push(i){if(mark[i])return;const j=i*4;
    if(px[j+3]<24||(Math.abs(px[j]-bg[0])+Math.abs(px[j+1]-bg[1])+Math.abs(px[j+2]-bg[2])<51)){
      mark[i]=1;queue[back++]=i;
    }
  }
  for(let i=0;i<sz;i++){push(i);push((sz-1)*sz+i);push(i*sz);push(i*sz+sz-1)}
  while(front<back){const i=queue[front++],x=i%sz;if(x>0)push(i-1);if(x<sz-1)push(i+1);if(i>=sz)push(i-sz);if(i<sz*(sz-1))push(i+sz)}
  for(let i=0;i<mark.length;i++)if(mark[i])px[i*4+3]=0;
  ctx.putImageData(pixels,0,0);
  return {c,mark};
}
function mesh(mark,cut,head){
  const sz=144,d=3,n=sz/d,mask=new Uint8Array(n*n), data=[];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if((y*d<cut)!==head)continue;
    let count=0;
    for(let dy=0;dy<d;dy++)for(let dx=0;dx<d;dx++)if(!mark[(y*d+dy)*sz+x*d+dx])count++;
    if(count)mask[y*n+x]=1;
  }
  // Pixel-aligned low-poly extrusion. Perimeter quads sample the local color from
  // slightly inside the sprite. Front texture stays fully recognizable.
  const z=head?.115:.14;
  const v=(x,y,Z,u,w,f)=>data.push((x-72)/74,(72-y)/74,Z,u/sz,w/sz,f);
  const quad=(a,b,c,d,f)=>[a,b,c,a,c,d].forEach(([x,y,Z,u=x,w=y])=>v(x,y,Z,u,w,f));
  const cell=(x,y)=>x>=0&&x<n&&y>=0&&y<n&&mask[y*n+x];
  // Merge contiguous front/rear cells into strips to keep draw cost low.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(cell(i,j)){
    let end=i+1;while(cell(end,j))end++;
    const x=i*d,X=end*d,y=j*d,Y=y+d;
    for(const [depth,face] of [[z,0],[-z,1]])quad([x,y,depth],[X,y,depth],[X,Y,depth],[x,Y,depth],face);
    i=end-1;
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)if(cell(i,j)){
    const x=i*d,y=j*d,X=x+d,Y=y+d;
    const a=[x,y,z], b=[X,y,z], c=[X,Y,z], e=[x,Y,z];
    const A=[x,y,-z],B=[X,y,-z],C=[X,Y,-z],E=[x,Y,-z];
    const sides=[[0,-1,a,b,B,A],[1,0,b,c,C,B],[0,1,c,e,E,C],[-1,0,e,a,A,E]];
    let u=x+1.5,w=y+1.5;
    if(mark[Math.floor(w)*sz+Math.floor(u)]) {
      for(let dy=0;dy<d;dy++)for(let dx=0;dx<d;dx++)if(!mark[(y+dy)*sz+x+dx]){u=x+dx+.5;w=y+dy+.5;}
    }
    sides.forEach(([dx,dy,l,m,k,q],index)=>{if(!cell(i+dx,j+dy))quad(...[l,m,k,q].map(v=>[...v,u,w]),2+index)});
  }
  return new Float32Array(data);
}
export function mountStage({root, roster=[], audition}){
  const shell=el('section','rs-shell'),scene=el('div','rs-scene'), canvas=el('canvas','rs-canvas'),pic=el('img','rs-pic'), relief=el('div','rs-relief');
  const name=el('strong','rs-name'), hint=el('span','rs-hint','拖一拖，转动角色'), toolbar=el('div','rs-tools'), choices=el('div','rs-choices');
  pic.alt='';canvas.setAttribute('aria-label','节奏伙伴的立体舞台');canvas.setAttribute('role','img');
  const sheets=Array.from({length:5},(_,i)=>{const sheet=el('canvas','rs-sheet');sheet.width=sheet.height=144;sheet.style.setProperty('--layer',i);relief.append(sheet);return sheet});
  relief.hidden=true;scene.append(el('div','rs-tunnel'),el('div','rs-rays'),el('div','rs-pedestal'),pic,relief,canvas,el('div','rs-ring'),el('div','rs-notes','♪　✧　♫'));
  for(const [action,label,fn] of [['向左转','↶',()=>turn(-.34)],['回到正面','正面',()=>{yaw=0;paint()}],['向右转','↷',()=>turn(.34)]]){
    const b=el('button','rs-turn',label);b.type='button';b.setAttribute('aria-label',action);b.title=action;b.addEventListener('click',fn);toolbar.append(b);
  }
  const top=el('div','rs-top');top.append(el('span','rs-badge','立体舞台'),name);
  shell.append(top,scene,toolbar,choices,hint);root.replaceChildren(shell);
  let platform=null;
  try{platform=makeGL(canvas)}catch{}
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const models=new Map(), catalog=new Map(), buttons=new Map();
  let disposed=false,chosen=null,shown=null,sequence=0,raf=0,t0=0,state='idle',yaw=0,drag=null;
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>paint()):null;
  if(ro)ro.observe(scene);
  function turn(n){ yaw=clamp(yaw+n,-1.24,1.24);paint() }
  scene.addEventListener('pointerdown',e=>{
    drag={id:e.pointerId,x:e.clientX,yaw};scene.setPointerCapture(e.pointerId)
  });
  scene.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId){yaw=clamp(drag.yaw+(e.clientX-drag.x)/135,-1.24,1.24);paint()}
  });
  for(const t of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(t,()=>drag=null);
  function buffer(bytes){
    const gl=platform.gl,b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
    return {b,count:bytes.length/6}
  }
  function drop(m){
    if(!platform||!m?.tex)return;
    const gl=platform.gl;gl.deleteTexture(m.tex);for(const p of m.parts)gl.deleteBuffer(p.b)
  }
  function useFallback(){
    shell.classList.add('rs-flat');canvas.hidden=true;pic.hidden=false;hint.textContent='轻量舞台 · 拖动或点箭头转向';
  }
  if(!platform)useFallback();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(raf)cancelAnimationFrame(raf);raf=0;platform=null;models.clear();useFallback();if(chosen){const e=chosen.entry;chosen=null;motion(e,'idle')}});
  function load(entry){
    const src=asset(entry);if(!src)return;
    if(src===chosen?.src){chosen.entry=entry;return;}
    const token=++sequence;chosen={src,entry};pic.src=src;pic.onerror=()=>{if(!disposed&&sequence===token)pic.hidden=true;};
    pic.onload=()=>{if(!disposed&&sequence===token&&((!platform&&relief.hidden)||(platform&&!shown)))pic.hidden=false;};
    for(const [path,b] of buttons)b.setAttribute('aria-pressed',String(path===src));
    if(models.has(src)){shown=models.get(src);if(platform)pic.hidden=true;paint();return}
    if(!platform){relief.hidden=true;const img=new Image();img.decoding='async';
      img.onload=()=>{if(disposed||token!==sequence||platform)return;try{
        const {c}=silhouette(img);
        for(const sh of sheets){const g=sh.getContext('2d');g.clearRect(0,0,144,144);g.drawImage(c,0,0);}
        relief.hidden=false;pic.hidden=true;paint();
      }catch{}};img.src=src;return;
    }
    shown=null;platform.gl.clear(platform.gl.COLOR_BUFFER_BIT|platform.gl.DEPTH_BUFFER_BIT);pic.hidden=false;
    const img=new Image();img.decoding='async';img.onload=()=>{
      if(disposed||token!==sequence||!platform)return;
      try{
        const {c,mark}=silhouette(img), cut=Math.round(((necks[identify(entry)]||88)/3))*3;
        const m={tex:platform.texture(c),cut,parts:[buffer(mesh(mark,cut,false)),buffer(mesh(mark,cut,true))]};
        if(models.size>=6){const [first,old]=models.entries().next().value;models.delete(first);drop(old)}
        models.set(src,m);shown=m;pic.hidden=true;paint();
      }catch{useFallback()}
    };
    img.onerror=()=>{if(!disposed&&token===sequence&&!shown)useFallback()};
    img.src=src;
  }
  function paint(now=performance.now()){
    if(disposed)return;if(!platform){relief.style.setProperty('--turn',yaw+'rad');return;}if(!shown)return;
    const {gl,U,A}=platform, w=scene.clientWidth,h=scene.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,1.5), pxW=Math.floor(w*dpr),pxH=Math.floor(h*dpr);
    if (pxW!==canvas.width||pxH!==canvas.height){canvas.width=pxW;canvas.height=pxH}
    gl.viewport(0,0,pxW,pxH);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const elapsed=(now-t0)/1000, active=state!=='idle'&&!reduce.matches;
    const up=active&&elapsed<.76?Math.sin(Math.PI*clamp(elapsed/.76,0,1)):0;
    const step=active?Math.sin(elapsed*19)*Math.max(0,1-elapsed/.6):0;
    const evolution=state==='evolve'?up:0, model=shown, k=Math.min(1,w/h);
    gl.uniform2f(U.aspect,.73*h/w*k,.73*k);
    gl.uniform1f(U.glow,up);gl.bindTexture(gl.TEXTURE_2D,model.tex);
    for(let i=0;i<2;i++){
      const p=model.parts[i];gl.bindBuffer(gl.ARRAY_BUFFER,p.b);
      A.forEach((a,j)=>gl.vertexAttribPointer(a,j===0?3:j===1?2:1,gl.FLOAT,false,24,j===0?0:j===1?12:20));
      gl.uniform3f(U.pose,yaw+evolution*.8+step*(i===1?.18:.07),.08-(i===1?step*.13:0),step*(i===1?.15:-.045));
      gl.uniform4f(U.move,up*(i===1?.145:.10),i===1?.008:0,1+up*(i===1?.075:-.028),0);
      gl.uniform1f(U.pivot,(72-model.cut)/74);gl.drawArrays(gl.TRIANGLES,0,p.count);
    }
  }
  function motion(entry,kind='hit'){
    if(disposed||!asset(entry))return;
    if(!['idle','hit','evolve'].includes(kind))kind='hit';
    name.textContent=entry.name||'节奏伙伴';
    if(state===kind&&asset(entry)===chosen?.src&&kind!=='idle'&&performance.now()-t0<72)return;
    load(entry);state=kind;t0=performance.now();
    shell.classList.remove('rs-hit','rs-evolve');
    if(kind!=='idle'){void shell.offsetWidth;shell.classList.add('rs-'+kind)}
    if(raf)cancelAnimationFrame(raf);raf=0;
    function animate(t){raf=0;paint(t);if(!disposed&&platform&&!document.hidden&&t-t0<770&&!reduce.matches)raf=requestAnimationFrame(animate)}
    if(kind!=='idle'&&platform&&!document.hidden&&!reduce.matches)raf=requestAnimationFrame(animate);
    else paint();
  }
  for(const e of roster){if(asset(e)&&!catalog.has(asset(e)))catalog.set(asset(e),e)}
  for(const [src,e] of [...catalog].slice(0,8)){
    const b=el('button','rs-choice',e.name||'伙伴');b.type='button';b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>{yaw=0;motion(e,'evolve');audition?.(e)});buttons.set(src,b);choices.append(b);
  }
  const onVis=()=>{if(!document.hidden){state='idle';paint()}};
  document.addEventListener('visibilitychange',onVis);
  if(roster.length)motion(roster[0],'idle');
  return {motion,destroy(){
    if(disposed)return;disposed=true;sequence++;
    if(raf)cancelAnimationFrame(raf);ro?.disconnect();document.removeEventListener('visibilitychange',onVis);
    for(const m of models.values())drop(m);models.clear();
    if(platform){platform.gl.deleteProgram(platform.prog);platform.gl.getExtension('WEBGL_lose_context')?.loseContext()}
    shell.remove();
  }};
}
