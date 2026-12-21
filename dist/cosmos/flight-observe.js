import * as T from './vendor/three.module.min.js';
import {cards} from './catalog.js';
import {waypointModel,flatWaypoints} from './waypoint-models.js';
import {installLab} from './labs.js';
import {modelDetail,upgradeCelestial} from './detailed-models.js';
import {createInspector} from './model-inspector.js';
import {ProjectedRenderer} from './projected-orbit-renderer.js';
import {logAt,indexAt,lensFrame,place} from './scale-lens.js?v=lens1';
import {installCompareDeck} from './comparison-deck.js?v=room1';
const $=x=>document.getElementById(x), world=$('world'), ui=$('flight'), clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), mix=(a,b,t)=>a+(b-a)*t, smooth=(a,b,t)=>{const v=clamp((t-a)/(b-a),0,1);return v*v*(3-2*v)};
const tau=Math.PI*2, L=cards.length-1, reduce=matchMedia('(prefers-reduced-motion: reduce)'), pointer=new Map();
const indexOfArt=art=>cards.findIndex(c=>c.art===art);
for(const b of document.querySelectorAll('[data-art]')) b.dataset.go=indexOfArt(b.dataset.art);
const zones=['微观世界','身边事物','太阳系','星系与宇宙'];
const requested=indexOfArt(new URLSearchParams(location.search).get('at'));
const start=requested>=0?requested:indexOfArt('earth'), bridgeStart=indexOfArt('track'), bridgeEnd=indexOfArt('moon');
let renderer, gpu=true;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}
catch{renderer=new ProjectedRenderer();gpu=false;}
let lensMode=true;
const compare=installCompareDeck({cards,onSelect:i=>{manual();destination(i)}});
renderer.domElement.setAttribute('aria-hidden','true');world.append(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=T.SRGBColorSpace;
world.dataset.engine='three-r'+T.REVISION;world.dataset.renderer=gpu?'webgl':'projection';
renderer.domElement.addEventListener('webglcontextlost',ev=>{ev.preventDefault();$('fail').hidden=false;});
renderer.domElement.addEventListener('webglcontextrestored',()=>{$('fail').hidden=true;});
const scene=new T.Scene(), view=new T.PerspectiveCamera(46,1,.05,155), temp=new T.Vector3(), ray=new T.Vector3();
const optical=new T.OrthographicCamera(-4,4,4,-4,.05,180);
optical.position.z=36;optical.updateMatrixWorld(true);
const lensHUD=$('lensHud'), lensUnits=$('lensUnits'), lensRuler=$('lensRuler');
let opticalFrame, oldRuler='';
const deckButton=$('viewStyle');
deckButton.onclick=()=>{
 manual();lensMode=!lensMode;ui.dataset.style=lensMode?'lens':'deck';
 deckButton.textContent=lensMode?'四格对比':'连续缩放';
 deckButton.setAttribute('aria-pressed',String(!lensMode));lastExponent=NaN;scaleUI();layout();
};
view.position.set(0,0,9);scene.background=new T.Color('#070c22');
scene.add(new T.AmbientLight('#d4defc',1.06));const sunKey=new T.DirectionalLight('#fff1dd',2.2);sunKey.position.set(-4,4,6);scene.add(sunKey);const rim=new T.DirectionalLight('#7398ff',1.05);rim.position.set(3,1,-3);scene.add(rim);
let seed=753;const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
const texCanvas=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;return tx};
const spark=texCanvas(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.12,'#ffffffee');g.addColorStop(.36,'#ffffff64');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64)});
const fog=texCanvas(256,256,c=>{const g=c.createRadialGradient(128,128,0,128,128,127);g.addColorStop(0,'#fff9');g.addColorStop(.28,'#fff5');g.addColorStop(.66,'#fff2');g.addColorStop(1,'#fff0');c.fillStyle=g;c.fillRect(0,0,256,256)});
function haze(parent,color,x,y,z,s,opacity=.55){let a=new T.Sprite(new T.SpriteMaterial({map:fog,color,opacity,blending:T.AdditiveBlending,depthWrite:false}));a.position.set(x,y,z);a.scale.set(s,s,1);parent.add(a);return a}
const sky=new T.Group();scene.add(sky);
for(let i=0;i<13;i++){const x=(random()-.5)*80,y=(random()-.5)*45;let s=haze(sky,['#464fdb','#8c418d','#435dad','#3f859f'][i%4],x,y,-65,20+26*random(),.38);s.scale.y*=.61;}
const sv=new Float32Array(1900*3), sc=new Float32Array(sv.length), sa=new T.Color();
for(let i=0;i<1900;i++){sv[i*3]=(random()-.5)*84;sv[i*3+1]=(random()-.5)*68;sv[i*3+2]=-4-random()*95;sa.set(['#c5dcff','#79bbff','#ecd2ff','#ffd4a8','#9ac8dc'][i%5]).multiplyScalar(.30+random()*.70);sa.toArray(sc,i*3)}
// A light secondary star field for the orthographic view, where the
// perspective star-shell has fewer visible stars. Positions never change on a drag.
const lensStarsXYZ=Array.from({length:318*3},(_,i)=>{
 const n=Math.sin((i+17)*12.9898)*43758.5453;
 return (n-Math.floor(n)-.5)*(i%3===0?24:i%3===1?9:11)-(i%3===2?23:0);
});
const lensStars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lensStarsXYZ,3)),new T.PointsMaterial({color:'#a9c7fa',size:gpu?1.5:.012,sizeAttenuation:false,transparent:true,opacity:.57,depthWrite:false}));
scene.add(lensStars);
const starGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(sv,3)).setAttribute('color',new T.BufferAttribute(sc,3));
const stars=new T.Points(starGeo,new T.PointsMaterial({map:spark,vertexColors:true,transparent:true,blending:T.AdditiveBlending,size:.22,depthWrite:false}));sky.add(stars);
const fast=new Float32Array(135*6), warpGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(fast,3)), warp=new T.LineSegments(warpGeo,new T.LineBasicMaterial({color:'#9ad5ff',transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));warp.frustumCulled=false;scene.add(warp);
const streaks=Array.from({length:135},()=>[(random()-.5)*45,(random()-.5)*30,random()*100]);
function ballMat(color,map=null,emissive=null){return new T.MeshStandardMaterial({color,map,roughness:.82,emissive:emissive||0,emissiveIntensity:emissive?.24:0})}
const sph=new T.SphereGeometry(.5,40,26), sm=new T.SphereGeometry(.5,16,12), box=new T.BoxGeometry(1,1,1);
function part(g,m,geo,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const p=new T.Mesh(geo,m);p.position.set(x,y,z);p.scale.set(sx,sy,sz);g.add(p);return p}
function lineShape(g,pts,color,closed=false){const geo=new T.BufferGeometry().setFromPoints(pts);const m=new T.LineBasicMaterial({color,transparent:true,opacity:.7});const l=closed?new T.LineLoop(geo,m):new T.Line(geo,m);g.add(l);return l}
const textureCache={};
function planetary(type){if(textureCache[type])return textureCache[type];return textureCache[type]=texCanvas(512,256,c=>{
  const im=c.createImageData(512,256), out=im.data;
  for(let y=0;y<256;y++)for(let x=0;x<512;x++){
    const a=x/512*tau,b=y/256*Math.PI;
    const n=Math.sin(a*3.0+Math.sin(b*6))*Math.cos(b*8+a*2)+.54*Math.sin(a*11-b*8)*Math.cos(b*19+a)+.25*Math.sin(a*27+b*13)+.09*Math.sin(a*67-b*43), noise=random()-.5;
    let rgb;
    if(type==='earth'){const land=n>.21+Math.pow(Math.cos(b),8)*.42;const cloud=smooth(.59,.96,Math.sin(a*12+Math.sin(b*10))*Math.cos(b*34+a*3)*.64+Math.sin(b*13-a*4)*.36);rgb=Math.abs(Math.cos(b))>.97?[218,242,255]:land?[68+40*n,126+46*n,70+24*n]:[23,66+19*n,148+28*n];rgb=rgb.map(k=>mix(k,233,cloud*.68));}
    else if(type==='jupiter'){const d=.57+.40*Math.sin(b*24+Math.sin(a*4+b*2)*.44)+.16*Math.cos(b*57+n*.3);let storm=Math.pow((a-3.35)/.38,2)+Math.pow((b-1.82)/.105,2);rgb=storm<1?[184+20*n,92+17*n,65+14*n]:[167+69*d,108+96*d,86+101*d];}
    else if(type==='moon'){let f=146+29*n+noise*16;rgb=[f+6,f+5,f+15];}
    else{let f=185+23*n+noise*19;rgb=[255,f,53+40*n]}
    let i=(y*512+x)*4;out[i]=rgb[0];out[i+1]=rgb[1];out[i+2]=rgb[2];out[i+3]=255;
  }c.putImageData(im,0,0);
  if(type==='moon')for(let k=0;k<112;k++){let x=random()*512,y=random()*256,r=2+random()**2*17;const z=c.createRadialGradient(x-r*.24,y-r*.32,0,x,y,r);z.addColorStop(0,'#53526d90');z.addColorStop(.76,'#84859d40');z.addColorStop(.90,'#d7d2e589');z.addColorStop(1,'#eee0');c.fillStyle=z;c.beginPath();c.ellipse(x,y,r,r*.75,0,0,tau);c.fill();}
})}
function galaxy(g,color,shape='spiral',count=2600){
 let p=new Float32Array(count*3),col=new Float32Array(p.length),c=new T.Color();
 for(let i=0;i<count;i++){let a=random(),b=random(),d=random(),r=.5*Math.pow(a,1.3),angle=(i%4)*Math.PI/2+r*12+(b-.5)*mix(.4,1.85,r*2);let x=Math.cos(angle)*r,z=Math.sin(angle)*r,y=(d-.5)*mix(.095,.027,2*r);if(shape==='web'){const k=i%12, t=a-.5;x=t;y=Math.sin(t*10+k)*.2+(d-.5)*.047;z=Math.sin(t*6+k*2)*.31+(b-.5)*.08;}p.set([x,y,z],i*3);c.set(i%7===0?'#ffe1a7':i%5===0?'#e48cd1':color).multiplyScalar(.47+b*.53).toArray(col,i*3);}
 let geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(p,3)).setAttribute('color',new T.BufferAttribute(col,3));
 let pts=new T.Points(geo,new T.PointsMaterial({map:spark,vertexColors:true,size:shape==='web'?.012:.015,transparent:true,opacity:.86,depthWrite:false,blending:T.AdditiveBlending}));g.add(pts);if(shape!=='web')haze(g,'#ffc179',0,0,0,.52,.68);return pts;
}
function deepCloud(g,kind){
 const colorMap={oort:['#baefff','#7b9dff','#f3b97c'],nebula:['#ff8fa9','#b29eff','#86e7ff'],cluster:['#deebff','#94bafb','#ffd9a6'],comacluster:['#ffd5a7','#bad0ff','#eea1df'],laniakea:['#e2acef','#88deff','#ffd7b3'],weblens:['#abddff','#a18aff','#ffcf9d']};
 const pal=colorMap[kind];const points=kind==='oort'?560:kind==='nebula'?2050:kind==='cluster'?1780:kind==='comacluster'?850:2100;
 const pos=new Float32Array(points*3),col=new Float32Array(pos.length),tmp=new T.Color();
 const emitCenters=Array.from({length:34},(_,i)=>[(random()-.5)*.76,(random()-.5)*.65,(random()-.5)*.68]);
 for(let i=0;i<points;i++){
  const a=random(),b=random(),c=random(),d=random(),ang=a*tau,beta=b*2-1,rXY=Math.sqrt(1-beta*beta);
  let x,y,z;
  if(kind==='oort'){let r=.43+.07*c;x=rXY*Math.cos(ang)*r;y=beta*r;z=rXY*Math.sin(ang)*r;}
  else if(kind==='nebula'){let t=(a-.5)*1.0,k=i%3,s=Math.sin(t*9+k*1.5);x=t;y=s*.21+(c-.5)*.23*(1-Math.abs(t));z=Math.cos(t*9+k*.81)*.17+(d-.5)*.34;}
  else if(kind==='cluster'){let r=.49*Math.pow(c,1.85);x=rXY*Math.cos(ang)*r;y=beta*r;z=rXY*Math.sin(ang)*r;}
  else if(kind==='comacluster'){let center=emitCenters[i%emitCenters.length],r=.027+.055*c*c;x=center[0]+Math.cos(ang)*r;y=center[1]+beta*r;z=center[2]+Math.sin(ang)*r;}
  else {let k=i%13,t=a-.5,s=.11*(k/12-.5);x=t;y=Math.sin(t*7.9+k*.73)*(.12+Math.abs(t)*.22)+(c-.5)*.08+s;z=Math.cos(t*8+k)*.23+(d-.5)*.07;}
  pos.set([x,y,z],i*3);tmp.set(pal[i%pal.length]).multiplyScalar((kind==='nebula'?.25:.37)+d*(kind==='nebula'?.66:.60)).toArray(col,i*3);
 }
 const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)).setAttribute('color',new T.BufferAttribute(col,3));
 g.add(new T.Points(geo,new T.PointsMaterial({map:spark,color:'#ffffff',vertexColors:true,size:kind==='nebula'?.026:kind==='comacluster'?.021:.012,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending})));
 if(kind==='oort'){part(g,new T.MeshBasicMaterial({color:'#ffc175'}),sm,0,0,0,.046);haze(g,'#ffad6a',0,0,0,.26,.68);}
 if(kind==='nebula'){for(let i=0;i<9;i++){let x=(i-4)*.092,y=Math.sin(x*10)*.16;let h=haze(g,pal[i%3],x,y,.02,.33+random()*.14,.28);h.scale.y*=.72;}}
 else if(kind==='cluster')haze(g,'#f2c08a',0,0,0,.50,.42);
 else if(kind==='comacluster'){for(let i=0;i<10;i++){let a=emitCenters[i],s=haze(g,pal[i%3],a[0],a[1],a[2],.20,.40);s.scale.y*=.65;}}
 else if(kind!=='oort'){haze(g,pal[1],-.18,.11,.04,.62,.24);haze(g,pal[0],.22,-.12,0,.50,.26);}
}

function model(card){
 const g=new T.Group(), type=card.art;
 const mat=(hex)=>ballMat(hex), put=(hex,x,y,z,s=1)=>part(g,mat(hex),sm,x,y,z,s), cube=(hex,x,y,z,sx,sy,sz)=>part(g,mat(hex),box,x,y,z,sx,sy,sz);
 if(['earth','jupiter','moon','sun'].includes(type)){
   const light=type==='sun', body=part(g,light?new T.MeshBasicMaterial({map:planetary(type)}):ballMat('#ffffff',planetary(type)),sph);
   if(type==='earth'||type==='moon'){
     const file=type==='earth'?'earth-map':'moon-map';
     new T.TextureLoader().load('imagery/'+file+'.webp',img=>{img.colorSpace=T.SRGBColorSpace;body.material.map=img;body.material.needsUpdate=true;});
   }
   if(type==='earth'){haze(g,'#568bff',0,0,-.005,1.43,.72);body.rotation.z=.21}
   if(light)haze(g,'#ff983c',0,0,0,2.02,.82);
 } else if(type==='electron'){put('#a9eaff',0,0,0,.16);haze(g,'#66b9ff',0,0,0,.87,.9);}
 else if(type==='proton'){put('#ae5af3',0,0,0,.68);for(let i=0;i<3;i++)put(['#ff6dac','#ffc280','#80e0ff'][i],Math.cos(i*tau/3)*.22,Math.sin(i*tau/3)*.22,.1,.42);haze(g,'#de64c4',0,0,0,1.21,.55);}
 else if(type==='atom'){put('#ffd3a0',0,0,0,.13);let arr=[];for(let i=0;i<420;i++){const t=random()*2-1,a=random()*tau,r=.5*random()**1.2;arr.push(r*Math.sqrt(1-t*t)*Math.cos(a),r*t,r*Math.sqrt(1-t*t)*Math.sin(a));}let p=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(arr,3)),new T.PointsMaterial({map:spark,color:'#96bbff',size:.025,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));g.add(p);haze(g,'#607cff',0,0,0,.92,.56);}
 else if(type==='water'){put('#f45e91',0,.10,0,.60);put('#e0f6ff',-.33,-.19,.02,.34);put('#e0f6ff',.33,-.19,.02,.34);}
 else if(type==='germ'){const p=part(g,mat('#55d8a0'),new T.CapsuleGeometry(.18,.64,5,18));p.rotation.z=Math.PI*.38;for(let i=0;i<17;i++){let q=(random()-.5)*.61;put('#aef2c7',q*.94,q*.34,.12+random()*.041,.045);}}
 else if(type==='hair'){const p=part(g,mat('#b25552'),new T.CylinderGeometry(.5,.48,1.2,22));p.rotation.z=-.30;for(let j=0;j<12;j++){let a=j*tau/12;lineShape(g,[new T.Vector3(Math.cos(a)*.49-.16,-.55,Math.sin(a)*.49),new T.Vector3(Math.cos(a)*.49+.16,.55,Math.sin(a)*.49)],'#f5a46a');}}
 else if(type==='ant'){put('#dd784d',-.29,0,0,.43);put('#b95037',.02,0,0,.24);put('#f29761',.29,0,0,.3);for(let s of [-1,1])for(let j=0;j<3;j++){const x=(j-1)*.14;lineShape(g,[new T.Vector3(x,0,0),new T.Vector3(x+.16,.21*s,.11),new T.Vector3(x+.05,.31*s,.08)],'#ffd1a2');}}
 else if(type==='ball'){part(g,mat('#ffbf64'),sph);}
 else if(type==='kid'){put('#ffcc92',0,.34,0,.3);put('#49304e',.01,.415,-.035,.27);cube('#5ae8bf',0,.06,0,.27,.32,.19);for(let s of [-1,1]){let a=cube('#ffbf91',s*.18,.060,0,.08,.22,.09);a.rotation.z=s*.32;cube('#779dff',s*.077,-.29,0,.107,.36,.105);cube('#cbb0ff',s*.077,-.45,.035,.13,.08,.2);put('#3b2a49',s*.059,.35,.138,.037);}}
 else if(type==='building'){cube('#b97f91',0,0,0,.83,.96,.48);cube('#ffbe93',0,.46,0,.90,.08,.54);for(let c=0;c<3;c++)for(let r=0;r<3;r++)cube((r+c)%3===0?'#ffe59f':'#5b73ae',(c-1)*.244,(r-1)*.254,.249,.143,.117,.025);cube('#764c71',0,-.38,.26,.16,.2,.027);}
 else if(type==='track'){const p=cube('#ca666a',0,0,0,1,.025,.45);p.rotation.x=.20;for(let r=-2;r<=2;r++)lineShape(g,[new T.Vector3(-.48,.016,r*.08),new T.Vector3(.48,.016,r*.08)],'#fff3d0');}
 else if(type==='orbit'){for(let j=1;j<7;j++){let ring=[];for(let k=0;k<80;k++){let a=k*tau/80; ring.push(new T.Vector3(Math.cos(a)*j/12,0,Math.sin(a)*j/12));}lineShape(g,ring,'#a2ccff',true);put(['#ffb371','#ffeaba','#9dc5f9'][j%3],Math.cos(j*1.2)*j/12,.01,Math.sin(j*1.2)*j/12,.03);}put('#ffb564',0,0,0,.079);haze(g,'#ffae60',0,0,0,.24,.74);}
 else if(type==='galaxy'||type==='andromeda'){galaxy(g,type==='galaxy'?'#a0b9ff':'#d4a8fa');}
 else if(type==='group'){for(let i=0;i<5;i++){let child=new T.Group();child.scale.setScalar(i<2?.48:.19);child.position.set((i%2?1:-1)*(.14+random()*.17),(random()-.5)*.13,(random()-.5)*.55);child.rotation.y=i*1.7;g.add(child);galaxy(child,i%2?'#a6b7ff':'#ffb2e1','spiral',550);}}
 else if(['oort','nebula','cluster','comacluster','laniakea','weblens'].includes(type))deepCloud(g,type);
 else if(type==='universe'){galaxy(g,'#beb8ff','web',3300);let rr=[];for(let i=0;i<120;i++){let a=i*tau/120;rr.push(new T.Vector3(.5*Math.cos(a),.5*Math.sin(a),0));}lineShape(g,rr,'#7a9bfb',true);haze(g,'#6658b9',0,0,0,1.24,.50)}
 return g;
}
const actors=cards.map((c,i)=>{
 const g=waypointModel(c.art)??modelDetail(c,d=>upgradeCelestial(d,model));scene.add(g);g.visible=false;
 const b=document.createElement('button');b.className='label';b.setAttribute('aria-label',c.name);b.hidden=true;
 const ico=document.createElement('span');ico.className='symbol';ico.setAttribute('aria-hidden','true');ico.textContent=c.icon;const info=document.createElement('small');info.textContent=c.size;
 b.append(ico,c.name,info);b.onclick=()=>{manual();destination(i)};$('labels').append(b);
 return {g,b,ico,i,c}; 
});
let wanted=start,travel=start,previous=start,tourOn=false,at=-1,W=1,H=1,tLast=0,phase=0,speed=0,wheelClock=0;
let lastExponent=NaN;
const route=$('route');route.min=cards[0].pos;route.max=cards[L].pos;route.value=cards[start].pos;
const originalLecture=["这是电子。电子小到现在还没测出直径。你看到的光点，只是帮我们认出它的记号。","这是质子。它和中子常常挤在原子核里。最简单的氢原子，它的原子核只有一个质子。","这是氢原子。中间是质子，外面那团淡蓝色的云，表示电子比较可能出现的地方。","这是水分子。一个氧原子，拉着两个氢原子。无数个这样的搭档，组成了你喝的一滴水。","这是细菌。有些细菌有用，有些会让人生病。普通眼睛看不见它，得请显微镜帮忙。","这是一根头发。我们比的是它有多粗，不是它有多长。它比刚才那种细菌粗几十倍。","这是蚂蚁。它有六条腿。把镜头往回拉，想象一根头发丝摆在小蚂蚁的旁边。","这是乒乓球。它的直径是四厘米。直径就是穿过圆心，从这一边量到另一边的长度。","这是一个一米二高的小朋友。把他的身高当尺子，看看旁边的小楼，大约有几个这样的身高。","这是一栋三层小楼。这里给它的高度是十米。和一个一米二高的小朋友比，大约有八个他那么高。","这是一百米的跑道直道。如果把十栋十米高的小楼放倒，首尾相连，加起来就是这么长。","这是月球。它是地球的天然卫星。如果把地球的直径分成四份，月球的直径大约占一份。","这是地球，也是我们的家。它看起来蓝蓝的，是因为地表大部分被海洋覆盖了。","这是木星，太阳系里最大的行星。它的直径大约是地球的十一倍。你找到那块大红斑了吗？","这是太阳。它是一颗会自己发光的恒星。它的直径大约是地球的一百零九倍。","这是海王星绕太阳走的路线。这里量的是轨道横跨多远，不是在量海王星本身多大。","这是银河系，我们的太阳就在里面。光跑得很快，但跨过银河系也需要大约十万年。","这是仙女座星系。它是银河系的邻居。这两个星系，都有数不清的恒星。","这是本星系群。银河系和仙女座星系都是这个大家庭的成员。这里不只有两座星系哦。","这里是可观测宇宙。它是我们能观测到的范围，不是宇宙的墙。外面还有什么，我们并不全知道。"];
const voice=$('speech'), voiceBtn=$('voice'), replay=$('replay'), inspectBtn=$('inspect'), photoBtn=$('photo'), imgDlg=$('photoDialog');
const lecture=cards.map(c=>c.voiceText||originalLecture[+c.voiceFile]);
let talking=true;try{talking=localStorage.getItem('cosmic-voice-muted')!=='1'}catch{}
let spoken=-1, voiceSeq=0, requestAt=0, endedAt=0, nextTour=0, didPlay=false, showTrue=true, trueMix=1;
let voiceContext=null,voiceBufferSource=null,requestVoice=null,voiceResuming=false,audioAccess=false,audioBlocked=false,audioStatus='waiting';
const voiceCache=new Map();
let inspectMode=false,pitch=0,yaw=0,tilt=0,turn=0,peek=1,peekTo=1,tap=null;
const modelInspector=createInspector({onAim:(a)=>{yaw=a;pitch=0}});
let imgZ=1,imgX=0,imgY=0,imgDrag=null,activePhoto=-1,sliding=false;
const photos={
  [indexOfArt('moon')]:{url:'imagery/moon-map.webp',type:'月球表面地图 · 多次观测拼接',credit:'NASA / GSFC / Arizona State University',source:'https://science.nasa.gov/svs/cgi-moon-kit/',ask:'找一找：像圆碗一样的坑在哪里？',answer:'圆圆的坑是撞击坑。月球表面有很多这样的坑。'},
  [indexOfArt('earth')]:{url:'imagery/earth.webp',type:'蓝色弹珠 · 卫星观测合成',credit:'NASA Earth Observatory / Terra MODIS',source:'https://science.nasa.gov/resource/blue-marble-2002/',ask:'找一找：蓝色和白色分别是什么？',answer:'蓝色主要是海洋。白色常是云，也可能是冰雪。'},
  [indexOfArt('jupiter')]:{url:'imagery/jupiter.webp',type:'哈勃望远镜 · 2024 年 1 月 5 日观测',credit:'NASA, ESA, STScI, Amy Simon (NASA-GSFC)',source:'https://science.nasa.gov/image-detail/hubble-jupiter-5jan2024-stsci-01hpmmsxbevgs2hk67vyvnveg5/',ask:'找一找：点一下木星的大红斑。也可以先放大。',answer:'照片左下方的红橙色椭圆，就是木星上的巨大风暴。'},
  [indexOfArt('andromeda')]:{url:'imagery/andromeda.webp',type:'哈勃望远镜 · 仙女座星系的局部拼图',credit:'NASA, ESA, Benjamin Williams, Zhuo Chen, L. Clifton Johnson; Joseph DePasquale (STScI)',source:'https://science.nasa.gov/asset/hubble/andromeda-galaxy/',ask:'放大看看：星系看起来像一颗星，还是很多颗？',answer:'照片里有很多亮点。仙女座星系里有大量恒星，这张只显示其中的一部分。'},
  [indexOfArt('nebula')]:{url:'imagery/nebula.webp',type:'哈勃望远镜 · 猎户座星云观测拼图',credit:'NASA, ESA, Hubble Space Telescope Orion Treasury Project Team, Massimo Robberto (STScI, ESA)',source:'https://science.nasa.gov/asset/hubble/orion-nebula-3/',ask:'找一找：有些亮星周围，能看到云的形状吗？',answer:'发光的气体和暗色的尘埃交织在一起。星云不是一颗星；有些恒星正在这里形成。'},
  [indexOfArt('cluster')]:{url:'imagery/cluster.webp',type:'哈勃望远镜 · M13 星团核心（不是整个星团）',credit:'NASA, ESA, Hubble Heritage Team (STScI/AURA); C. Bailyn, W. Lewin, A. Sarajedini, W. van Altena',source:'https://science.nasa.gov/asset/hubble/hubble-acswfpc2-image-of-globular-cluster-m13/',ask:'先看看中间，再看看边上：哪里更挤？',answer:'中间的恒星更密。我们看到的是星团的核心，不是完整星团。'},
  [indexOfArt('comacluster')]:{url:'imagery/comacluster.webp',type:'哈勃望远镜 · 后发座星系团的局部拼图',credit:'NASA, ESA, J. Mack (STScI), J. Madrid (ATNF)',source:'https://science.nasa.gov/asset/hubble/coma-cluster-full-mosaic/',ask:'找找形状不同的亮团。它们都长得一样吗？',answer:'不一样。有些是细长的，有些更圆。这是星系团的一部分，不是全部。'},
  [indexOfArt('universe')]:{url:'imagery/deepfield.webp',type:'哈勃极深场 · 只是天空上非常小的一块',credit:'NASA, ESA, G. Illingworth, D. Magee, P. Oesch, R. Bouwens and the HUDF09 Team',source:'https://science.nasa.gov/asset/hubble/hubble-extreme-deep-field-xdf/',ask:'放大看看：那一点点模糊的亮光是什么？',answer:'许多模糊亮点是远方的星系；这片小小的天区里记录了约 5,500 座星系。它并不是整个宇宙的照片。'}
};
function updateSpeechUI(){
 voiceBtn.setAttribute('aria-pressed',String(talking));
 voiceBtn.textContent=!talking?'静音':audioStatus==='playing'?'讲解中':'语音开';
 replay.hidden=!talking&&Boolean(cards[at]?.voiceFile);
 const hint=$('speechHint');
 replay.textContent=cards[at]&&!cards[at].voiceFile?'查看讲解':'重听';
 hint.hidden=!talking||audioAccess;
 hint.textContent=audioBlocked?'点这里听讲解':'切换航点后会自动讲解';
 hint.setAttribute('aria-label',audioBlocked?'点这里开启讲解':'切换航点后会自动讲解，或点这里听当前航点');
 ui.dataset.speech=talking?audioStatus:'muted';
}
function stopVoice(clear=true){
 voiceSeq++;requestVoice?.abort();requestVoice=null;
 if(voiceBufferSource){const o=voiceBufferSource;voiceBufferSource=null;o.onended=null;try{o.stop();o.disconnect()}catch{}}
 if(!voice.paused)voice.pause();
 if(clear){spoken=-1;didPlay=false;endedAt=0}
 audioStatus=talking?'ready':'muted'; updateSpeechUI();
}
function audioError(err,k,p){
 if(p!==voiceSeq||err?.name==='AbortError')return;
 audioStatus='waiting';audioAccess=false;audioBlocked=true;spoken=-1;endedAt=0;updateSpeechUI();
}
function unlockAudio(){
 if(!talking||document.hidden)return false;
 if(!voiceContext){
  const C=window.AudioContext||window.webkitAudioContext;
  if(C)try{voiceContext=new C()}catch{}
 }
 if(!voiceContext){audioAccess=true;updateSpeechUI();return true;}
 if(voiceContext.state==='running'){audioAccess=true;audioBlocked=false;updateSpeechUI();return true;}
 if(voiceResuming)return false;
 voiceResuming=true;
 // Called directly by the original tap, key press, or touch end, before fetching speech.
 voiceContext.resume().then(()=>{
   audioAccess=voiceContext.state==='running';
   audioBlocked=!audioAccess;
 }).catch(()=>{audioAccess=false;audioBlocked=true;}).finally(()=>{voiceResuming=false;updateSpeechUI()});
 return false;
}
async function playVoice(k,gesture=false){
 if(k<0||!talking||document.hidden||document.querySelector('dialog[open]'))return;
 if(!audioAccess&&!gesture)return;
 if(voiceContext&&voiceContext.state!=='running'&&!gesture)return;
 stopVoice(false);const p=voiceSeq;spoken=k;didPlay=false;
 if(!cards[k].voiceFile){
  // Preserve the established recorded voice; do not switch to a different device voice.
  delete ui.dataset.voiceTrack;ui.dataset.voiceMode='text';didPlay=true;endedAt=performance.now()+2100;audioStatus='unavailable';updateSpeechUI();return;
 }
 const src='voice/'+cards[k].voiceFile+'.mp3';audioStatus='loading';ui.dataset.voiceTrack=src;updateSpeechUI();
 try{
   if(voiceContext){
    let buffer=voiceCache.get(src);
    if(!buffer){const abort=new AbortController();requestVoice=abort;const r=await fetch(src,{signal:abort.signal});if(!r.ok)throw Error('audio '+r.status);buffer=await voiceContext.decodeAudioData(await r.arrayBuffer());if(p!==voiceSeq)return;
     if(voiceCache.size>=6)voiceCache.delete(voiceCache.keys().next().value);voiceCache.set(src,buffer);}
    if(p!==voiceSeq||!talking)return;
    requestVoice=null;
    if(voiceContext.state!=='running')throw Error('audio suspended');
    const node=voiceContext.createBufferSource();node.buffer=buffer;node.connect(voiceContext.destination);voiceBufferSource=node;
    node.onended=()=>{if(p!==voiceSeq)return;node.disconnect();voiceBufferSource=null;audioStatus='ready';endedAt=performance.now();updateSpeechUI();};
    node.start();ui.dataset.voiceMode='webaudio';ui.dataset.voiceDuration=String(buffer.duration);
   }else{
    if(voice.getAttribute('src')!==src)voice.setAttribute('src',src);voice.currentTime=0;
    await voice.play();if(p!==voiceSeq)return;ui.dataset.voiceMode='media';
   }
   audioAccess=true;audioBlocked=false;didPlay=true;audioStatus='playing';updateSpeechUI();
 }catch(err){audioError(err,k,p)}
}
voice.addEventListener('ended',()=>{if(!voiceContext&&audioStatus==='playing'){audioStatus='ready';endedAt=performance.now();updateSpeechUI();}});
function rememberVoice(){try{localStorage.setItem('cosmic-voice-muted',talking?'0':'1')}catch{}}
function startHere(){if(!talking)return;requestAt=performance.now()-500;
 if(unlockAudio())playVoice(at,true);else spoken=-1;
}
voiceBtn.onclick=()=>{
 if(talking&&audioAccess){talking=false;rememberVoice();stopVoice();return;}
 talking=true;rememberVoice();startHere();updateSpeechUI();
};
$('speechHint').onclick=startHere;replay.onclick=()=>{if(cards[at]&&!cards[at].voiceFile){$('lectureText').textContent=lecture[at];$('lectureDialog').showModal();}else startHere();};
function useGesture(e){if(!e.isTrusted||!talking)return;if(!audioAccess||voiceContext&&voiceContext.state!=='running')unlockAudio();}
const switchControls='nav button,.label,#smaller,#bigger,#tour,#questGoTo,#questStart,#stopList button';
ui.addEventListener('click',e=>{
 if(e.target.closest?.(switchControls)&&e.isTrusted){useGesture(e);
  // HTML media fallback uses the same direct tap, if Web Audio is unavailable.
  if(!voiceContext&&audioAccess&&!voice.getAttribute('src')){voice.setAttribute('src','voice/ready.mp3');voice.play().catch(()=>{});}
 }
},true);
for(const node of [world,route]){
 node.addEventListener('pointerup',useGesture);node.addEventListener('touchend',useGesture,{passive:true});
}
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)&&!document.querySelector('dialog[open]'))useGesture(e)},true);
function speechTick(ms){
 if(!talking||!audioAccess||document.hidden||pointer.size||sliding||document.querySelector('dialog[open]'))return;
 if(Math.abs(wanted-travel)>.07||ms-requestAt<270)return;
 const idx=Math.round(travel);
 if(idx!==spoken){endedAt=0;playVoice(idx);return;}
 if(tourOn&&didPlay&&['ready','unavailable'].includes(audioStatus)&&endedAt&&ms-endedAt>280&&ms-nextTour>260){
  if(idx>=L){manual();return}nextTour=ms;destination(idx+1);
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice();else requestAt=performance.now()});
updateSpeechUI();
function scaleUI(){ui.dataset.scale=showTrue?'true':'readable';$('scale').textContent=showTrue?'易读比例':'真实比例';$('scale').setAttribute('aria-label',showTrue?'切换到易读比例':'切换到真实比例');$('sizeNote').textContent=showTrue?'真实比例 · 用同一把尺':'易读比例 · 图形已压缩，真实倍数看数字';}
$('scale').onclick=()=>{showTrue=!showTrue;scaleUI();};scaleUI();
inspectBtn.onclick=()=>setInspect(!inspectMode);
function setInspect(on){manual();inspectMode=on;ui.classList.toggle('inspecting',on);modelInspector.visible(on);compare.invalidate();
 inspectBtn.textContent=on?'返回同屏':'3D 观察';inspectBtn.setAttribute('aria-pressed',String(on));$('inspectGuide').hidden=!on;photoBtn.hidden=!photos[at];if(on){pitch=0;tilt=0;yaw=0;turn=0;peek=peekTo=1;}else gesture=null; layout();
}
$('peekOut').onclick=()=>peekTo=clamp(peekTo/1.24,.6,2.5);
$('peekIn').onclick=()=>peekTo=clamp(peekTo*1.24,.6,2.5);
$('peekReset').onclick=()=>{yaw=pitch=0;peekTo=1;};
function photoTransform(){if(imgZ<=1){imgX=0;imgY=0;}const lim=imgZ===1?0:Math.max(65,($('photoScreen').clientWidth||320)*(imgZ-.82)/2);imgX=clamp(imgX,-lim,lim);imgY=clamp(imgY,-lim,lim);$('photoImage').style.transform='translate('+imgX+'px,'+imgY+'px) scale('+imgZ+')';$('magLess').disabled=imgZ===1;$('magMore').disabled=imgZ===3;}
photoBtn.onclick=()=>{const p=photos[at];if(!p)return;manual();stopVoice();activePhoto=at;$('photoResult').hidden=true;$('photoTitle').textContent=cards[at].name;$('photoType').textContent=p.type;
 $('photoImage').onload=()=>{if(activePhoto===L)seenDeepPhoto=true};$('photoImage').src=p.url;$('photoImage').alt=cards[at].name+'，'+p.type;$('photoCredit').textContent=p.credit;$('photoSource').href=p.source;$('photoQuestion').textContent=p.ask;$('photoAnswer').textContent=p.answer;$('photoAnswer').hidden=true;$('showAnswer').textContent='看提示';imgZ=1;imgX=imgY=0;imgDlg.showModal();photoTransform();};
$('showAnswer').onclick=()=>{const p=$('photoAnswer');p.hidden=!p.hidden;$('showAnswer').textContent=p.hidden?'看提示':'收起提示'};
function magnify(step){imgZ=clamp(imgZ+step,1,3);photoTransform();}
$('magMore').onclick=()=>magnify(.5);$('magLess').onclick=()=>magnify(-.5);$('magReset').onclick=()=>{imgZ=1;photoTransform()};
const pc=$('photoScreen');pc.addEventListener('wheel',e=>{e.preventDefault();magnify(e.deltaY<0?.5:-.5)},{passive:false});
pc.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button>0)return;pc.setPointerCapture(e.pointerId);imgDrag={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX-imgX,y:e.clientY-imgY,moved:false}});
pc.addEventListener('pointermove',e=>{if(imgDrag?.id!==e.pointerId)return;if(Math.hypot(e.clientX-imgDrag.sx,e.clientY-imgDrag.sy)>7)imgDrag.moved=true;if(!imgDrag.moved||imgZ<=1)return;imgX=e.clientX-imgDrag.x;imgY=e.clientY-imgDrag.y;photoTransform()});
pc.addEventListener('pointerup',e=>{
 if(imgDrag?.id!==e.pointerId)return;
 const moved=imgDrag.moved;imgDrag=null;
 if(moved||activePhoto!==indexOfArt('jupiter'))return;
 const img=$('photoImage');if(!img.complete||!img.naturalWidth)return;
 const box=img.getBoundingClientRect(), scale=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight),
 w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 const x=(e.clientX-(box.left+(box.width-w)/2))/w,y=(e.clientY-(box.top+(box.height-h)/2))/h;
 const result=$('photoResult');
 result.hidden=false;const hit=Math.hypot((x-.37)/.083,(y-.66)/.062)<1;
 result.textContent=hit?'找到了！那个红橙色椭圆是一场巨大的风暴。':'还差一点。试着找红橙色的椭圆。';
 if(hit){result.classList.add('found')}else result.classList.remove('found');
});
for(const ev of ['pointercancel','lostpointercapture'])pc.addEventListener(ev,()=>imgDrag=null);
imgDlg.addEventListener('close',()=>{requestAt=performance.now();if(talking)spoken=at;});
function gestureInspect(){let a=[...pointer.values()];if(a.length===1)gesture={kind:3,x:a[0].x,y:a[0].y,yaw,pitch};else if(a.length>=2)gesture={kind:4,d:Math.max(5,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)),peek:peekTo};else gesture=null;}

function layout(){
 compare.invalidate();const w=world.clientWidth,h=world.clientHeight;if(!w||!h)return;
 if(w!==W||h!==H){W=w;H=h;view.aspect=W/H;view.updateProjectionMatrix();renderer.setSize(W,H,false);}
 const half=3.82;optical.left=-half*W/H;optical.right=half*W/H;optical.top=half;optical.bottom=-half;optical.updateProjectionMatrix();
 if(!lensMode||inspectMode)return;
 const worldTop=world.getBoundingClientRect().top;
 const head=ui.querySelector('header'),tabs=ui.querySelector('nav'),dock=ui.querySelector('.cockpit'),note=ui.querySelector('.left');
 ui.style.setProperty('--lens-nav-top',Math.max(38,head.getBoundingClientRect().bottom-worldTop+4)+'px');
 ui.style.setProperty('--lens-panel-bottom',Math.ceil(H-(dock.getBoundingClientRect().top-worldTop)+5)+'px');
 const top=Math.min(H*.45,tabs.getBoundingClientRect().bottom-worldTop+1);
 const bottom=Math.max(top+75,note.getBoundingClientRect().top-worldTop-9);
 opticalFrame=lensFrame(W,H,top,bottom);
 const {ry,rx,cy,base}=opticalFrame;
 lensHUD.style.setProperty('--lens-dx',2*rx+'px');
 lensHUD.style.setProperty('--lens-dy',2*ry+'px');
 lensHUD.style.setProperty('--lens-y',cy+'px');
 lensHUD.style.setProperty('--lens-ruler-y',cy+ry+1+'px');
 lensHUD.style.setProperty('--lens-mark',base+'px');
}
const layoutWatch=new ResizeObserver(layout);
for(const el of [world,ui.querySelector('header'),ui.querySelector('.cockpit'),ui.querySelector('.left')])layoutWatch.observe(el);
layout();
const largeAt=i=>cards[clamp(i+1,2,L)].pos;
const maps=(n,f)=>{const i=Math.floor(n);return mix(f(i),f(Math.min(L,i+1)),n-i)};
const format=new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:3});
function facts(i){if(i===at)return;at=i;const c=cards[i];$('chapter').textContent=zones[c.zone]+' · 航点 '+(i+1)+' / '+(L+1);$('object').textContent=c.name;$('measurement').textContent=c.size;$('fact').textContent=c.fact;photoBtn.hidden=!photos[i];replay.title=lecture[i]||'';updateSpeechUI();syncQuest();route.setAttribute('aria-valuetext',c.name);$('smaller').disabled=i===0;$('bigger').disabled=i===L;
 for(const b of document.querySelectorAll('nav button')){const gate=indexOfArt('comacluster'), bridge=i>=bridgeStart&&i<bridgeEnd, active=b.dataset.art==='track'?bridge:b.dataset.art==='weblens'?i>=gate:b.dataset.art==='galaxy'?c.zone===3&&i<gate:!bridge&&cards[+b.dataset.go].zone===c.zone;b.setAttribute('aria-current',String(active));}
 const [first,last]=i<2?[cards[1],cards[2]]:[cards[i-1],cards[i]],q=last.len/first.len;
 $('ratio').textContent= last.name+'的尺度约是'+first.name+'的 '+(q>=1e8?format.format(q/1e8)+' 亿':q>=1e4?format.format(q/1e4)+' 万':format.format(q))+' 倍';
 for(const a of actors)a.b.setAttribute('aria-current',String(a.i===i));
}
function destination(i){const target=clamp(i,0,L);if(Math.abs(target-wanted)>.00009 && talking){requestAt=performance.now();if(audioStatus==='playing'||audioStatus==='loading')stopVoice();if(Math.round(target)!==spoken)spoken=-1;}wanted=target;route.value=logAt(cards,wanted)}
function manual(){if(tourOn){tourOn=false;$('tour').textContent='自动航行';$('tour').setAttribute('aria-pressed','false');}}
$('tour').onclick=()=>{if(tourOn){manual();return}if(inspectMode)setInspect(false);if(wanted>=L-.01){stopVoice();wanted=0;travel=0;previous=0;requestAt=performance.now();}tourOn=true;if(talking){destination(Math.round(wanted));endedAt=didPlay&&audioStatus==='ready'?performance.now():endedAt;}$('tour').textContent='暂停航行';$('tour').setAttribute('aria-pressed','true')};
$('full').onclick=async()=>{if(document.fullscreenElement){await document.exitFullscreen();return}if(ui.classList.contains('immersive')){ui.classList.remove('immersive');syncFull();return}try{await ui.requestFullscreen()}catch{ui.classList.add('immersive');syncFull()}};
function syncFull(){const f=!!document.fullscreenElement||ui.classList.contains('immersive');$('full').setAttribute('aria-pressed',String(f));$('full').textContent=f?'退出全屏':'全屏'}
document.addEventListener('fullscreenchange',syncFull);
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{manual();destination(+b.dataset.go)});
$('smaller').onclick=()=>{manual();destination(Math.round(wanted)-1)};$('bigger').onclick=()=>{manual();destination(Math.round(wanted)+1)};
route.oninput=()=>{manual();destination(indexAt(cards,+route.value))};
route.addEventListener('pointerdown',()=>{sliding=true;stopVoice()});
const endSlider=()=>{if(sliding){sliding=false;requestAt=performance.now()}};
window.addEventListener('pointerup',endSlider);
window.addEventListener('pointercancel',endSlider);
window.addEventListener('blur',endSlider);
route.addEventListener('change',endSlider);
const keys={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:0,End:L};
window.addEventListener('keydown',e=>{if(!(e.key in keys)||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey)return;e.preventDefault();manual();if(inspectMode){if(e.key==='Home'){yaw=pitch=0;peekTo=1;}else if(e.key==='ArrowUp'||e.key==='ArrowDown')pitch=clamp(pitch+keys[e.key]*.16,-1.43,1.43);else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=keys[e.key]*.22;return;}destination(e.key==='Home'||e.key==='End'?keys[e.key]:Math.round(wanted)+keys[e.key])});
world.addEventListener('wheel',e=>{e.preventDefault();manual();if(inspectMode){peekTo=clamp(peekTo*Math.exp(-e.deltaY*.002),.6,2.5);return}destination(shiftLog(wanted,clamp(e.deltaY*(e.deltaMode===1?.045:.0055),-.54,.54)));wheelClock=performance.now()},{passive:false});
let gesture=null;
const shiftLog=(n,delta)=>indexAt(cards,logAt(cards,n)+delta);
function startGesture(){if(inspectMode){gestureInspect();return}let a=[...pointer.values()];if(a.length===1){gesture={kind:1,x:a[0].x,wanted};return}if(a.length>=2)gesture={kind:2,d:Math.max(5,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)),wanted};else gesture=null}
world.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;manual();world.setPointerCapture(e.pointerId);pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});tap=pointer.size===1?{x:e.clientX,y:e.clientY,id:e.pointerId,moved:false}:null;startGesture()});
world.addEventListener('pointermove',e=>{if(!pointer.has(e.pointerId)||!gesture)return;if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap.moved=true;pointer.set(e.pointerId,{x:e.clientX,y:e.clientY});let a=[...pointer.values()];if(gesture.kind===3){yaw=gesture.yaw+(a[0].x-gesture.x)*.014;pitch=clamp(gesture.pitch+(a[0].y-gesture.y)*.012,-1.43,1.43);return}if(gesture.kind===4&&a.length>=2){peekTo=clamp(gesture.peek*Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/gesture.d,.6,2.5);return}if(gesture.kind===1)destination(shiftLog(gesture.wanted,(a[0].x-gesture.x)*3.2/Math.max(W,340)));else if(a.length>=2){let d=Math.max(5,Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y));destination(shiftLog(gesture.wanted,Math.log2(gesture.d/d)*1.6))}});
for(const key of ['pointerup','pointercancel','lostpointercapture'])world.addEventListener(key,e=>{
 if(key==='pointerup'&&tap?.id===e.pointerId&&!tap.moved&&!inspectMode){
   const r=world.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
   const candidates=actors.filter(a=>a.hit&&Math.hypot(x-a.hit[0],y-a.hit[1])<Math.max(26,a.hit[2]*.47)).sort((a,b)=>Math.hypot(x-a.hit[0],y-a.hit[1])-Math.hypot(x-b.hit[0],y-b.hit[1]));
   if(candidates.length){if(candidates[0].i===at)setInspect(true);else destination(candidates[0].i);}
 }
 if(tap?.id===e.pointerId)tap=null;pointer.delete(e.pointerId);if(!pointer.size)requestAt=performance.now();startGesture();
});
const about=$('explain'), quiz=$('quiz');
$('about').onclick=()=>{manual();stopVoice();about.showModal()};document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const qs=[['track','iss'],['earth','moon'],['jupiter','sun'],['andromeda','galaxy'],['dna','water']].map(pair=>pair.map(indexOfArt)), feedback=$('feedback'), adv=$('advance');let round=0,correct=false;
function question(){let a=qs[round];$('choices').replaceChildren();feedback.textContent='';adv.hidden=true;correct=false;
 if(!a){$('question').textContent='探险任务完成！';feedback.textContent='你找出了五组大小关系。';adv.textContent='继续航行';adv.hidden=false;return}
 $('question').textContent='第 '+(round+1)+' 题：谁更大？';adv.textContent=round===4?'看结果':'下一题';
 for(let i of a){let b=document.createElement('button');b.textContent=cards[i].name;b.onclick=()=>{if(correct)return;correct=i===Math.max(...a);feedback.textContent=correct?'答对了！':'再想想，也可以先回观察舱比较一下。';adv.hidden=!correct;if(correct){b.style.background='#296059';destination(i);}};$('choices').append(b)}
}
$('quizLink').onclick=()=>{manual();stopVoice();round=0;question();quiz.showModal()};adv.onclick=()=>{if(round>=qs.length){quiz.close();return}round++;question()};
const shelf=[
 {art:'nebula',label:'恒星出生的地方',hint:'到猎户座星云，看看哪里像发光的云。'},
 {art:'cluster',label:'很多星，还是很多星系？',hint:'去武仙座星团。这里聚在一起的是恒星。'},
 {art:'comacluster',label:'收集一个星系团',hint:'到后发座星系团。这一次，聚在一起的是一座座星系。'},
 {art:'universe',label:'一小块天空的秘密',hint:'到可观测宇宙航点，打开哈勃极深场。照片只是一小片天空。'}
];
const expedition=$('expedition'),eBtn=$('expeditionButton');
let field=false,medals=[];
try{const saved=JSON.parse(localStorage.getItem('cosmic-log-v1')||'[]');if(Array.isArray(saved))medals=saved.filter(a=>shelf.some(t=>t.art===a));}catch{}
const targetSite=()=>shelf.find(e=>!medals.includes(e.art));
function syncQuest(){
 const objective=targetSite(), here=cards[at]?.art, has=medals.length;
 eBtn.textContent='深空任务 '+has+'/'+shelf.length;
 $('questFlag').hidden=!field;
 if(field){$('questText').textContent=objective?(here===objective.art?'到站：'+objective.label:objective.hint):'任务完成！已记录四个深空发现。';
 $('questRecord').hidden=!objective||here!==objective?.art||Math.abs(wanted-travel)>.08;
 $('questGoTo').hidden=!objective||here===objective?.art;}
}
function questList(){
 const list=$('questStops');list.replaceChildren();
 for(const task of shelf){const row=document.createElement('div');row.className='questRow';
 const title=document.createElement('strong');title.textContent=(medals.includes(task.art)?'✓ ':'')+task.label;
 const blurb=document.createElement('p');blurb.textContent=task.hint;row.append(title,blurb);list.append(row);}
 $('questStart').textContent=medals.length===shelf.length?'回到自由探索':medals.length?'继续远征':'出发';
}
eBtn.onclick=()=>{manual();stopVoice();questList();expedition.showModal()};
function questJump(){const o=targetSite();if(!o)return;manual();if(inspectMode)setInspect(false);destination(cards.findIndex(c=>c.art===o.art));syncQuest();}
$('questStart').onclick=()=>{expedition.close();field=!!targetSite();if(field)questJump();syncQuest()};
$('questGoTo').onclick=questJump;
$('questExit').onclick=()=>{field=false;syncQuest()};
$('questRecord').onclick=()=>{const o=targetSite();if(!o||cards[at].art!==o.art||Math.abs(travel-wanted)>.08)return;
 if(o.art==='universe'&&!seenDeepPhoto){photoBtn.click();return;}
 medals.push(o.art);try{localStorage.setItem('cosmic-log-v1',JSON.stringify(medals))}catch{}
 syncQuest();if(targetSite()){$('questText').textContent='发现已记录。'+targetSite().hint;}};
let seenDeepPhoto=false,wasQuestMoving=false;
$('expeditionReset').onclick=()=>{medals=[];field=false;seenDeepPhoto=false;try{localStorage.removeItem('cosmic-log-v1')}catch{}questList();syncQuest()};

let audioRig=null,ambienceOn=false;
$('ambient').onclick=async()=>{const b=$('ambient');
 try{if(!audioRig){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('sound');
 const c=new C(),filter=c.createBiquadFilter(),level=c.createGain();filter.type='lowpass';filter.frequency.value=165;filter.Q.value=.4;filter.connect(level).connect(c.destination);level.gain.value=0;
 for(const [f,amp,type] of [[50,.50,'sine'],[75,.28,'sine'],[100,.22,'triangle'],[150,.10,'sine']]){const o=c.createOscillator(),gain=c.createGain();o.frequency.value=f;o.type=type;gain.gain.value=amp;o.connect(gain).connect(filter);o.start();}audioRig={c,filter,level};}
 await audioRig.c.resume();ambienceOn=!ambienceOn;b.setAttribute('aria-pressed',String(ambienceOn));b.textContent=ambienceOn?'关闭环境音':'开启环境音';if(!ambienceOn)audioRig.level.gain.setTargetAtTime(0,audioRig.c.currentTime,.06);
 }catch{b.textContent='环境音不可用';b.disabled=true;}
};
let soundAt=0;function updateSound(ms,intensity){if(!audioRig||ms-soundAt<65)return;soundAt=ms;const {c,filter,level}=audioRig;
 const levelTarget=ambienceOn&& !document.hidden?(audioStatus==='playing'?.012:.032)+intensity*.019:0;level.gain.setTargetAtTime(levelTarget,c.currentTime,.09);filter.frequency.setTargetAtTime(132+intensity*290,c.currentTime,.12);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audioRig)audioRig.level.gain.setTargetAtTime(0,audioRig.c.currentTime,.08)});

installLab(()=>{manual();stopVoice()});
const skyTint=new T.Color(), tones=['#385ab5','#514097','#3891a4','#8746b2','#5a4fd2'].map(x=>new T.Color(x));
function palMix(k){const u=clamp(k/L*4,0,4),i=Math.floor(u);return skyTint.copy(tones[i]).lerp(tones[Math.min(i+1,4)],u-i);}
const boundPoint=new T.Vector3(), viewBounds=new T.Box3(), workBox=new T.Box3();
const spherical=new Set(['earth','moon','jupiter','neptune','sun','mars','pluto','arcturus','ball']);
function opticalPose(a){
 const type=a.c.art;
 if(spherical.has(type))a.g.rotation.set(.10,a.i*.37,.09);
 else if(['galaxy','andromeda','lmc'].includes(type))a.g.rotation.set(1.08,a.i*.49,-.18);
 else if(flatWaypoints.has(type))a.g.rotation.set(.56,.12,.19);
 else a.g.rotation.set(.14,-.24,.09);
}
function calibre(a){
 a.g.position.set(0,0,0);a.g.scale.setScalar(1);a.g.updateMatrixWorld(true);viewBounds.makeEmpty();
 a.g.traverse(o=>{if(!(o.isMesh||o.isLine||o.isPoints)||!o.geometry)return;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   const box=o.geometry.boundingBox;if(!box||box.isEmpty())return;
   viewBounds.union(workBox.copy(box).applyMatrix4(o.matrixWorld));
 });
 if(viewBounds.isEmpty())return {width:1,height:1,span:1,x:0,y:0};
 viewBounds.getCenter(boundPoint);
 const x=boundPoint.x,y=boundPoint.y;viewBounds.getSize(boundPoint);
 return {width:boundPoint.x,height:boundPoint.y,span:Math.max(.025,boundPoint.x,boundPoint.y),x,y};
}
function opticalDraw(log,i){
 const f=opticalFrame;if(!f)return;
 const u=7.64/H, markers=[];
 for(const a of actors){
  a.hit=null;
  const p=place(a.c,a.i,log,trueMix,f);
  a.g.visible=false;
  if(!p.visible)continue;
  opticalPose(a);
  const cal=a.optical??=calibre(a), factor=p.size/cal.span;
  const rX=cal.width*.5*factor,rY=cal.height*.5*factor;
  a.g.visible=p.x-rX<W && p.x+rX>0 && p.y-rY<H && p.y+rY>0;
  if(a.g.visible){
   a.g.scale.setScalar(factor*u);
   // Bigger foreground shapes go behind the centred objects, not over them.
   a.g.position.set((p.x-W/2-cal.x*factor)*u,(H/2-p.y-cal.y*factor)*u,-Math.min(10,Math.max(0,p.delta)*7));
   if(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H)a.hit=[p.x,p.y,p.size];
  }
  if(a.g.visible&&(p.size>=11||p.marker)&&p.delta<.96){
   const x=clamp(p.x,61,W-61);
   const y=clamp(p.y+Math.min(rY+16,f.ry*.54+15),f.cy-f.ry+12,f.cy+f.ry-12);
   markers.push({a,p,x,y,score:Math.abs(p.delta)});
  }
 }
 const picked=[];
 for(const m of markers.sort((a,b)=>a.score-b.score)){
   if(picked.length>=4||picked.some(o=>Math.abs(m.x-o.x)<(W<620?82:122)&&Math.abs(m.y-o.y)<32))continue;
   picked.push(m);
   const {a,p,x,y}=m;
   a.b.hidden=false;a.b.dataset.id=a.c.art;
   // Expose the rendered ruler span independently of orientation/decorative glow.
   a.b.dataset.span=p.size.toFixed(5);a.b.style.left=x.toFixed(1)+'px';a.b.style.top=y.toFixed(1)+'px';
   const current=String(a.i===i);if(a.b.getAttribute('aria-current')!==current)a.b.setAttribute('aria-current',current);
   a.ico.style.display=p.marker?'inline':'none';
 }
 const selected=new Set(picked.map(x=>x.a));
 for(const a of actors)if(!selected.has(a)&&!a.b.hidden)a.b.hidden=true;
 lensRuler.hidden=log<cards[1].pos-1||trueMix<.999;
 if(!lensRuler.hidden){
  const meters=10**log,n=meters>=1e13?format.format(meters/9.4607e15)+' 光年':meters>=1000?format.format(meters/1000)+' 千米':meters>=1?format.format(meters)+' 米':meters>=.01?format.format(meters*100)+' 厘米':meters>=.001?format.format(meters*1000)+' 毫米':meters>=1e-6?format.format(meters*1e6)+' 微米':meters>=1e-9?format.format(meters*1e9)+' 纳米':meters>=1e-12?format.format(meters*1e12)+' 皮米':format.format(meters*1e15)+' 飞米';
  if(n!==oldRuler){oldRuler=n;lensUnits.textContent=n;}
 }
}
function run(ms){
 const dt=clamp((ms-(tLast||ms))/1000,0,.045);tLast=ms;
 if(document.hidden||$('fail').hidden===false)return;
 if(tourOn&&(!talking||audioBlocked)){destination(wanted+dt*.59);if(wanted>=L)manual();}
 if(reduce.matches || (lensMode&&!inspectMode&&(sliding||pointer.size)))travel=wanted;
 else if(lensMode&&!inspectMode)travel=indexAt(cards,mix(logAt(cards,travel),logAt(cards,wanted),1-Math.exp(-dt*10)));
 else travel=mix(travel,wanted,1-Math.exp(-dt*8.6));if(Math.abs(travel-wanted)<.0007)travel=wanted;
 const i=Math.round(travel);facts(i);speechTick(ms);if(field&&Math.abs(wanted-travel)<.08&&wasQuestMoving){wasQuestMoving=false;syncQuest()}else if(field&&Math.abs(wanted-travel)>.08){wasQuestMoving=true;}
 const damp=reduce.matches?1:1-Math.exp(-dt*9);trueMix=mix(trueMix,showTrue?1:0,damp);if(Math.abs(trueMix-Number(showTrue))<.0005)trueMix=Number(showTrue);turn=mix(turn,yaw,damp);tilt=mix(tilt,pitch,damp);peek=mix(peek,peekTo,damp);
 const speedNow=dt?(travel-previous)/dt:0;previous=travel;speed=mix(speed,speedNow,1-Math.exp(-dt*10));phase+=speed*dt*7.6;
 let t=reduce.matches?0:ms/1000, aspect=W/H, pointY=H*(W<660?.375:.46);
 view.position.set(0,0,9);view.lookAt(0,0,0);view.updateMatrixWorld();
 sky.rotation.z=reduce.matches?0:(travel-start)*.037;
 sky.position.x=reduce.matches?0:Math.sin(travel*.71)*4.8;
 sky.position.y=reduce.matches?0:Math.sin(travel*.39)*2.9;
 const tint=palMix(travel);sky.children.slice(0,13).forEach((obj,i)=>{obj.material.opacity=(i%3===0?.52:.33)*(0.88+0.12*Math.sin(travel*.25+i));obj.material.color.lerp(tint, .012);});
 let intensity=reduce.matches?0:smooth(.23,5,Math.abs(speed));warp.material.opacity=intensity*.58;updateSound(ms,intensity);
 if(intensity>.002){for(let j=0;j<streaks.length;j++){let [x,y,z]=streaks[j],a=((z+phase)%100+100)%100-92,l=(Math.sign(speed)||1)*(.2+intensity*3.4);fast.set([x,y,a,x,y,a-l],j*6)}warpGeo.attributes.position.needsUpdate=true}
 let log=maps(travel,k=>cards[k].pos), ref=maps(travel,largeAt);
 // One ruler in projected screen units. Move every object together as the log camera travels.
 lensStars.visible=Boolean(lensMode&&!inspectMode&&opticalFrame);
 if(lensStars.visible){
  opticalDraw(log,i);
  const exponent=Math.floor(log);
  if(exponent!==lastExponent){lastExponent=exponent;$('distance').textContent='真实尺度导航';}
  renderer.render(scene,optical);return;
 }
 if(!inspectMode)compare.show(Math.round(wanted),showTrue);
 const slots=inspectMode?null:compare.positions(world);
 let base=Math.min(W*.245,H*.43), left=clamp(i-1,0,L-2), right=left+2;
 let center=clamp(travel,1,L-1);
 
 for(const a of actors){
  if(slots){
   const slot=slots.get(a.i);a.b.hidden=true;a.g.visible=!!slot;a.hit=null;
   if(!slot||!slot.px)continue;
   const z=0;ray.set(slot.x*2/W-1,1-slot.y*2/H,.3).unproject(view).sub(view.position).normalize();
   a.g.position.copy(view.position).addScaledVector(ray,(z-view.position.z)/ray.z);
   const u=2*(view.position.z-z)*Math.tan(T.MathUtils.degToRad(view.fov/2))/H;
   a.g.scale.setScalar(Math.max(.0000008,slot.px*u));
   if(['galaxy','andromeda','group','lmc'].includes(a.c.art))a.g.rotation.set(.75,t*.10+a.i*.49,-.24);
   else if(flatWaypoints.has(a.c.art))a.g.rotation.set(.43,.12*Math.sin(t*.25),.08);
   else a.g.rotation.set(.10,t*.13+a.i*.23,.10);
   continue;
  }
  const delta=a.i-center, abs=Math.abs(delta), inSet=a.i>=left&&a.i<=right;
  a.b.hidden=inspectMode||!inSet;
  if(inSet)a.b.setAttribute('aria-current',String(a.i===i));
  a.g.visible=inspectMode?a.i===i:abs<1.75;
  a.hit=null;if(!a.g.visible)continue;
  const f=clamp(delta,-1.57,1.57);
  const spatialX=inspectMode?W*.50:W*(.5+f*(W<620?.274:.278));
  const spatialY=inspectMode?H*(W<650?.405:.46):pointY+Math.sin((a.i+1)*.97)*Math.min(14,H*.022)*abs;
  const depth=-Math.abs(delta)*2.7+Math.sin(delta*2.3)*.62, z=depth-(reduce.matches?0:Math.min(Math.abs(speed)*.14,1.8));
  ray.set(spatialX*2/W-1,1-spatialY*2/H,.3).unproject(view).sub(view.position).normalize();
  const needed=(z-view.position.z)/ray.z;a.g.position.copy(view.position).addScaledVector(ray,needed);
  const trueR=a.c.len?Math.pow(10,clamp(a.c.pos-ref,-46,3)):0;
  const pretty= trueR<=1?.245+.755*Math.pow(trueR,.31):1+Math.log10(trueR)*.49;
  let size=a.c.len?base*mix(pretty,trueR,trueMix):base*.38;
  if(inspectMode)size=Math.min(W*.57,H*(W<650?.36:.49))*peek;
  let grow=inspectMode?1:1-smooth(1.33,1.75,abs);let px=clamp(size,0,inspectMode?Math.max(W,H)*1.5:Math.min(W*.80,H*.73))*grow;
  // In true mode don't draw a fake minimum-size object: its labeled icon is independent.
  if(!inspectMode&&trueMix>.999&&a.c.len&&px<2)a.g.visible=false;
  let unitsPerPixel=2*(view.position.z-z)*Math.tan(T.MathUtils.degToRad(view.fov/2))/H;
  a.g.scale.setScalar(Math.max(.0000008,px*unitsPerPixel));a.hit=[spatialX,spatialY,px];
  if(['galaxy','andromeda','group','lmc'].includes(a.c.art))a.g.rotation.set(1.03+(a.i%2)*.26,t*.14+a.i*.49,-.24);
  else if(flatWaypoints.has(a.c.art))a.g.rotation.set(a.c.art==='iss'||a.c.art==='track'?.91:.66,.14*Math.sin(t*.32),.08);
  else if(['oort','nebula','cluster','comacluster','laniakea','weblens','universe'].includes(a.c.art))a.g.rotation.set(.22,t*.13,.19);
  else a.g.rotation.set(.08,t*(a.c.art==='earth'?.23:.34)+a.i*.27+travel*.22,.10);
  if(inspectMode){a.g.rotation.y=turn+(a.c.art==='galaxy'||a.c.art==='andromeda'?1.15:.2);a.g.rotation.x=tilt+(flatWaypoints.has(a.c.art)||['galaxy','andromeda','group'].includes(a.c.art)?1:.08);}
  if(inSet&&!inspectMode){temp.copy(a.g.position).project(view);let x=(temp.x*.5+.5)*W,y=(.5-temp.y*.5)*H+Math.max(34,Math.min(px*.55+27,H*(W<650?.22:.26)));
    const maxLabelY=H-(W<650?282:220),minLabelY=128;
    y=clamp(y,Math.min(minLabelY,maxLabelY),maxLabelY);a.b.style.left=clamp(x,59,W-59)+'px';a.b.style.top=y+'px';a.ico.style.display=px<23||!a.c.len?'inline':'none';
  }
 }
 if(inspectMode)modelInspector.draw(cards[i],actors[i].g,view,W,H,true);
 const exponent=Math.floor(log);if(exponent!==lastExponent){lastExponent=exponent;$('distance').textContent=log<=cards[0].pos+.02?'电子端不计直径':'尺度导航 · 10^'+exponent+' 米';}
 renderer.render(scene,view);
}
const allStops=$('allStops'), list=$('stopList');
$('openStops').onclick=()=>{manual();stopVoice();allStops.showModal();};
for(const [title,starts,ends] of [['微观和身边',0,bridgeStart],['跑道到月球',bridgeStart,bridgeEnd+1],['行星与太阳系',bridgeEnd+1,indexOfArt('lightday')],['更远的宇宙',indexOfArt('lightday'),L+1]]){
 const section=document.createElement('section'), heading=document.createElement('h3');heading.textContent=title;section.append(heading);
 for(let j=starts;j<ends;j++){const c=cards[j],b=document.createElement('button');b.type='button';b.append(c.name+' ');const small=document.createElement('small');small.textContent=c.size;b.append(small);b.onclick=()=>{allStops.close();if(inspectMode)setInspect(false);destination(j);};section.append(b);}
 list.append(section);
}
const sourceList=$('waypointSources');for(const c of cards){if(!c.source)continue;
 const a=document.createElement('a');a.href=c.source;a.target='_blank';a.rel='noopener';a.textContent=c.sourceLabel;sourceList.append(a);
}
renderer.setAnimationLoop(run);facts(start);
