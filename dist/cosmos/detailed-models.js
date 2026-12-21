import * as T from './vendor/three.module.min.js';
const tau=2*Math.PI, V=(x,y,z=0)=>new T.Vector3(x,y,z), Y=V(0,1);
const basicSphere=new T.SphereGeometry(.5,24,16), ellipsoid=new T.SphereGeometry(.5,40,24), cube=new T.BoxGeometry(1,1,1);
const cylinders=new Map(), material=new Map();
function mat(color,roughness=.76,metalness=0){
 const key=color+':'+roughness+':'+metalness;
 if(!material.has(key))material.set(key,new T.MeshStandardMaterial({color,roughness,metalness}));
 return material.get(key);
}
function mesh(g,geo,m,x,y,z,sx=1,sy=sx,sz=sx){const p=new T.Mesh(geo,typeof m==='string'?mat(m):m);p.position.set(x,y,z);p.scale.set(sx,sy,sz);g.add(p);return p}
const ball=(g,m,x,y,z,sx,sy=sx,sz=sx)=>mesh(g,basicSphere,m,x,y,z,sx,sy,sz);
const box=(g,m,x,y,z,sx,sy=sx,sz=sx)=>mesh(g,cube,m,x,y,z,sx,sy,sz);
function pin(g,c,a,b,r=.014,r2=r,sides=8){
 const key=r+':'+r2+':'+sides;if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(r2,r,1,sides));
 const d=b.clone().sub(a),obj=mesh(g,cylinders.get(key),c,(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,1,d.length(),1);
 obj.quaternion.setFromUnitVectors(Y,d.normalize());return obj;
}
function line(g,points,color,r,segments=16){
 const curve=new T.CatmullRomCurve3(points);
 const p=new T.Mesh(new T.TubeGeometry(curve,segments,r,5,false),mat(color));g.add(p);return p;
}
function edge(g,a,b,co,opa=.8){const geo=new T.BufferGeometry().setFromPoints([a,b]);g.add(new T.Line(geo,new T.LineBasicMaterial({color:co,transparent:true,opacity:opa})));}
function skin(g,left,seg=0){
 const s=left?-1:1,c='#b76b38',light='#e29455';
 const hip=V(.045+seg*.041,-.033,s*.068),knee=V(.12+seg*.075,-.135,s*.24),ankle=V(-.015+seg*.08,-.257,s*.31),toe=V(-.071+seg*.07,-.265,s*.35);
 pin(g,c,hip,knee,.021,.013);ball(g,light,knee.x,knee.y,knee.z,.031);pin(g,c,knee,ankle,.013,.007);pin(g,light,ankle,toe,.007,.004);ball(g,c,hip.x,hip.y,hip.z,.045);
}
function ant(g){
 ball(g,'#a85838',-.262,.027,0,.45,.306,.336);ball(g,'#c66c45',-.03,-.003,0,.13,.11,.118);ball(g,'#ad5337',.135,-.005,0,.27,.196,.20);
 ball(g,'#cd7441',.354,.027,0,.22,.215,.241);
 for(const s of [-1,1]){
  ball(g,mat('#191824',.26),.391,.086,s*.105,.062,.076,.046);
  ball(g,'#6d532c',.406,.118,s*.125,.016);
  line(g,[V(.411,.107,s*.06),V(.504,.185,s*.096),V(.57,.167,s*.17),V(.63,.094,s*.22)],'#ce8a53',.009,14);
  line(g,[V(.421,-.025,s*.072),V(.495,-.056,s*.088),V(.515,-.041,s*.031)],'#73402d',.015,10);
  for(let k=-1;k<=1;k++)skin(g,s<0,k);
 }
}
function bacterium(g){
 const body=new T.CapsuleGeometry(.179,.62,6,24);
 const cell=mesh(g,body,mat('#49b790',.43),0,0,0);cell.rotation.z=Math.PI*.5;
 for(let i=0;i<56;i++){const a=i*2.399963,x=(i%13-6)*.047,y=.176*Math.cos(a),z=.176*Math.sin(a);
  ball(g,i%5===0?'#a7eeb3':'#61c3a0',x,y,z,.015+(i%5)*.001);
  if(i%2===0)edge(g,V(x,y,z),V(x+.021,y*1.11,z*1.11),'#abffbe',.45);
 }
 for(let s=0;s<4;s++){const pts=[];for(let j=0;j<=16;j++){const v=j/16;pts.push(V(.427+v*.43,.108*Math.sin(v*8+s*1.62)*(1-v*.32),.094*Math.cos(v*8+s*1.62)));}line(g,pts,s%2?'#b9e1a9':'#a9edce',.006,16);}
}
function cuticle(g){
 mesh(g,new T.CylinderGeometry(.275,.289,1.04,32),mat('#8d5035',.68),0,0,0);
 for(let i=0;i<12;i++){
  const pts=[];for(let j=0;j<=36;j++){const a=j/36*tau;pts.push(V(Math.cos(a)*.284,-.47+i*.084+Math.sin(a*3+i*.39)*.017,Math.sin(a)*.284));}
  const tube=line(g,pts,i%3===0?'#cf935e':'#b07653',.010,36);tube.rotation.y=i*.27;
 }
 for(const y of [-.522,.522]){
  mesh(g,new T.CylinderGeometry(.264,.264,.01,32),mat('#d9a27d'),0,y,0);mesh(g,new T.CylinderGeometry(.10,.10,.014,22),mat('#694548'),0,y,0);
 }
}
function character(g){
 const top='#31b5b5', denim='#40669d', skin='#f0b786', dark='#433654', sole='#eee3df';
 ball(g,top,0,.09,0,.294,.363,.157);ball(g,top,0,-.065,0,.244,.16,.15);
 ball(g,skin,0,.355,0,.295,.285,.245);
 ball(g,'#412d35',0,.424,-.019,.302,.178,.25);
 ball(g,'#513642',0,.342,-.068,.277,.233,.153);
 for(const s of [-1,1]){
  ball(g,skin,s*.144,.339,-.004,.059,.088,.067);
  ball(g,'#38283d',s*.057,.356,.115,.031,.040,.016);
  ball(g,'#ffece2',s*.052,.362,.122,.009,.010,.008);
  pin(g,top,V(s*.126,.188,0),V(s*.192,.081,0),.060,.050,12);
  pin(g,skin,V(s*.192,.081,0),V(s*.232,-.049,.025),.043,.032,12);
  ball(g,skin,s*.234,-.075,.027,.073,.076,.061);
  pin(g,denim,V(s*.067,-.092,0),V(s*.084,-.411,0),.067,.051,12);
  ball(g,dark,s*.088,-.451,.045,.135,.096,.221);
  ball(g,sole,s*.088,-.481,.051,.135,.026,.218);
 }
 ball(g,'#f5bd98',0,.325,.122,.046,.048,.049);
 line(g,[V(-.047,.294,.116),V(0,.274,.124),V(.047,.294,.116)],'#9b554f',.008,8);
 box(g,'#81cfcb',0,.10,.077,.077,.067,.006);
}
function house(g){
 box(g,'#e0b28d',0,-.02,0,.77,.864,.56);box(g,'#9d6571',0,.437,0,.82,.052,.61);box(g,'#dcc3a0',0,-.476,0,.83,.045,.626);
 for(const s of [-1,1]){box(g,'#c89181',0,.48,s*.283,.805,.049,.033);box(g,'#c89181',s*.383,.48,0,.035,.049,.592);}
 const frame='#e9d5a7',glass=mat('#364f68',.24,.13);
 for(const s of [-1,1]){
  for(let i=-1;i<=1;i++)for(let r=0;r<3;r++){
   let x=i*.224,y=.284-r*.244;
   if(!(s===1&&i===0&&r===2)){box(g,frame,x,y,s*.287,.172,.145,.018);box(g,glass,x,y,s*.3,.137,.111,.008);box(g,frame,x,y,s*.31,.012,.101,.005);}
  }
  for(const z of [-.145,.145])for(let r=0;r<3;r++){
   let y=.282-r*.24;box(g,frame,s*.393,y,z,.018,.14,.16);box(g,glass,s*.406,y,z,.008,.109,.120);
  }
 }
 box(g,'#544453',0,-.303,.312,.129,.303,.036);
 box(g,'#e4c3a0',0,-.452,.349,.14,.03,.12);
 const stairs='#69798d';
 for(let j=0;j<13;j++){let y=-.443+j*.061,x=j<7?.20+j*.024:.35-(j-7)*.024;box(g,stairs,x,y,-.357,.095,.021,.113);}
 for(const z of [-.42,-.305]){pin(g,stairs,V(.17,-.388,z),V(.36,.022,z),.008);pin(g,stairs,V(.36,.022,z),V(.21,.373,z),.008);}
 box(g,'#a3a4ad',.21,.291,-.353,.153,.017,.114);
 box(g,mat('#394c67',.30),-.147,.478,.014,.198,.019,.130).rotation.z=-.16;
}
function track(g){
 box(g,'#606f54',0,-.021,0,1.03,.058,.53);
 box(g,'#b95b54',0,.012,0,1,.013,.423);
 for(let i=-3;i<=3;i++)box(g,'#f3e3cf',0,.021,i*.065,1,.004,.004);
 for(const x of [-.47,.47])box(g,'#f3e3cf',x,.023,0,.008,.005,.417);
 for(let j=0;j<6;j++){
  let z=(j-2.5)*.065;box(g,'#355369',-.415,.026,z,.044,.007,.018);box(g,'#b5c5c2',-.424,.033,z,.017,.008,.023);
 }
}
function water(g){
 const a=104.5*Math.PI/360, o=V(0,.13,0),l=V(-Math.sin(a)*.38,.13-Math.cos(a)*.38,0),r=V(Math.sin(a)*.38,.13-Math.cos(a)*.38,0);
 for(const h of [l,r])pin(g,'#9ab6c3',o,h,.057,.042,14);
 mesh(g,ellipsoid,mat('#ce4a57',.38),o.x,o.y,o.z,.51);
 for(const h of [l,r])mesh(g,ellipsoid,mat('#eaf2fb',.31),h.x,h.y,h.z,.304);
}
function ping(g){
 mesh(g,ellipsoid,mat('#f2ba5b',.67),0,0,0);
 const ring=new T.TorusGeometry(.498,.0034,6,64);const m=mesh(g,ring,mat('#f5cb89',.75),0,0,0);m.rotation.x=Math.PI/2;
}
export function modelDetail(card,fallback){
 switch(card.art){
  case 'water':case 'germ':case 'hair':case 'ant':case 'ball':case 'kid':case 'building':case 'track':{
   const g=new T.Group();
   ({water,germ:bacterium,hair:cuticle,ant,ball:ping,kid:character,building:house,track})[card.art](g);
   return g;
  }
  default:return fallback(card);
 }
}

let rseed=9146;const rand=()=>{rseed=(1664525*rseed+1013904223)>>>0;return rseed/4294967296};
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),rad=ctx.createRadialGradient(32,32,1,32,32,30);rad.addColorStop(0,'#ffffff');rad.addColorStop(.20,'#ffffffd9');rad.addColorStop(.46,'#ffffff52');rad.addColorStop(1,'#ffffff00');ctx.fillStyle=rad;ctx.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;}
let dotTex=null;
function dots(g,n,where,colors,size,opacity=.8){
 const vertices=new Float32Array(n*3),col=new Float32Array(n*3),tmp=new T.Color();
 for(let i=0;i<n;i++){const [x,y,z,a]=where(i);vertices.set([x,y,z],i*3);tmp.set(colors[i%colors.length]).multiplyScalar(a??(.34+rand()*.66)).toArray(col,i*3)}
 const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(vertices,3)).setAttribute('color',new T.BufferAttribute(col,3));
 const p=new T.Points(geo,new T.PointsMaterial({size,map:dotTex??=glowTexture(),vertexColors:true,blending:T.AdditiveBlending,opacity,transparent:true,depthWrite:false}));g.add(p);return p;
}
function globeDot(rad){const u=rand()*2-1, a=rand()*tau,v=Math.sqrt(1-u*u);return [Math.cos(a)*v*rad,u*rad,Math.sin(a)*v*rad];}
function probability(g){dots(g,1650,()=>globeDot(Math.min(.54,-Math.log(Math.max(1e-8,rand()*rand()*rand()))*.061)),['#7e90ff','#aed5ff','#cc9dff'],.022,.58);ball(g,'#fdca9a',0,0,0,.092);}
function charge(g){dots(g,860,i=>{let v=globeDot((rand()**.72)*.48);const r=Math.hypot(...v);return [...v,.39+(1-r)*rand()*.59]},['#f785bb','#cdb7ff','#ffbf89','#75bcff'],.026,.67);}
function spiralDisk(g,barred=true,N=2800){
 const colors=barred?['#c6d9ff','#a8beff','#ffa8c5','#ffe4ac']:['#d8d9ff','#af9be9','#ffa39f','#fbd49b'];
 dots(g,N,i=>{const f=rand(),r=.50*f**.92,core=i%6===0;const arm=i%2*Math.PI;
  if(core){const q=globeDot(r*.28);return [q[0]*1.43,q[1]*.65,q[2],.66+rand()*.33]}
  let a=arm+Math.log(.095+r)*2.5+(rand()-.5)*(.38+r*1.6);
  if(barred&&r<.14)return [(rand()-.5)*.31,(rand()-.5)*.034,(rand()-.5)*.11,.67+rand()*.25];
  return [Math.cos(a)*r,(rand()-.5)*(.045*(1-r)),Math.sin(a)*r,.39+rand()*.58];
 },colors,.012,barred?.82:.70);
 if(barred){const star=mesh(g,basicSphere,new T.MeshBasicMaterial({color:'#fff5bc'}),.255,.01,.08,.02);star.userData.modelSun=true; }
}
function localGroup(g){
 const p=(x,y,z,s,turn,main)=>{const sub=new T.Group();g.add(sub);sub.position.set(x,y,z);sub.rotation.set(turn,turn*.31,0);sub.scale.setScalar(s);if(main)spiralDisk(sub,main===1,700);else dots(sub,108,()=>globeDot(.45*rand()**.48),['#d4c4ff','#c2d9ff','#f6d0af'],.036,.72);};
 p(-.23,.04,.03,.32,.72,1);p(.21,-.04,-.01,.43,1.20,2);p(.32,-.17,.065,.16,1.2,2);for(let j=0;j<12;j++){const [x,y,z]=globeDot(.24+rand()*.23);p(x,y,z,.056+rand()*.065,j*.31,0);}
}
const base=new Map();
export function upgradeCelestial(card,fallback){
 const type=card.art;
 let g;
 if(['atom','proton','galaxy','andromeda','group'].includes(type)){g=new T.Group();if(type==='atom')probability(g);else if(type==='proton')charge(g);else if(type==='group')localGroup(g);else spiralDisk(g,type==='galaxy');return g;}
 if(type==='electron'){
  g=new T.Group();mesh(g,basicSphere,new T.MeshBasicMaterial({color:'#d9f8ff'}),0,0,0,.046);
  for(const rot of [0,Math.PI/2]){let o=mesh(g,new T.TorusGeometry(.247,.003,5,48),new T.MeshBasicMaterial({color:'#619cca',transparent:true,opacity:.6}),0,0,0);o.rotation.y=rot}
  return g;
 }
 g=fallback(card);
 if(['jupiter','sun','moon','earth'].includes(type)){
  const surface=g.children.find(o=>o.isMesh&&o.geometry.type==='SphereGeometry');
  if(surface)surface.userData.surfaceTexture=type;
  if(type==='jupiter'||type==='sun'){
   const file=type==='jupiter'?'jupiter-cassini':'sun-euv';let tex=base.get(file);
   if(!tex){tex=new T.TextureLoader().load('imagery/'+file+'.webp');tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;base.set(file,tex);}
   if(surface){surface.material.map=tex;surface.material.needsUpdate=true;}
  }
  if(type==='moon'&&surface){
   const key='moon-relief';let tex=base.get(key);if(!tex){tex=new T.TextureLoader().load('imagery/moon-relief.webp');base.set(key,tex);}
   surface.material.bumpMap=tex;surface.material.bumpScale=.012;surface.material.needsUpdate=true;
  }
 }
 return g;
}

