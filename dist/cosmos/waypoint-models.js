import * as T from './vendor/three.module.min.js';
const tau=Math.PI*2, v=(x,y,z=0)=>new T.Vector3(x,y,z);
const cuboid=new T.BoxGeometry(1,1,1), globe=new T.SphereGeometry(.5,36,24);
const materials=new Map();
function material(color){if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.81}));return materials.get(color);}
function part(g,geo,color,x=0,y=0,z=0,sx=1,sy=sx,sz=sx){const m=new T.Mesh(geo,typeof color==='string'?material(color):color);m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m);return m;}
const box=(g,c,x,y,z,sx,sy,sz)=>part(g,cuboid,c,x,y,z,sx,sy,sz), orb=(g,c,x=0,y=0,z=0,sx=1,sy=sx,sz=sx)=>part(g,globe,c,x,y,z,sx,sy,sz);
function path(g,pts,color,r=.01){const curve=new T.CatmullRomCurve3(pts);return part(g,new T.TubeGeometry(curve,Math.max(pts.length*2,12),r,5,false),color);}
function ring(g,r,y,color,rim=.008){const o=part(g,new T.TorusGeometry(r,rim,7,72),color,0,y,0);o.rotation.x=Math.PI/2;return o;}
function noise(i){let x=Math.sin(i*91.345+19.42)*42578.13;return x-Math.floor(x);}
function ridges(g,key){
 const mt=key==='everest', big=key==='chicxulub', segments=42,rings=15;
 const pos=[],colors=[],indices=[],sand=new T.Color(mt?'#84677b':big?'#8e5a4f':'#b48160'),high=new T.Color(mt?'#dbeaf3':'#e3bf75');
 for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){
   let t=j/rings,a=i*tau/segments,rr=t*.5,h,amp;
   if(mt){amp=.68+.11*Math.cos(a*4)+.10*Math.sin(a*7);h=-.5+(1-t)**1.19*(1+(amp-.68)*Math.sin(t*Math.PI)*1.4);}
   else {const rim=Math.exp(-((t-(big?.82:.88))**2)/(big?.025:.015)); const floor=-.078+(.018*Math.sin(t*25+a*3))*t; h=floor+rim*.13*(.82+.18*Math.sin(5*a))+(big?.021*Math.cos(a*3)*t:0);}
   let taper=Math.sin(Math.PI*t); h+=(noise(j*100+(i%segments))-.5)*.039*taper;
   pos.push(Math.cos(a)*rr,h,Math.sin(a)*rr*(mt?.83:.96));
   const co=sand.clone().lerp(high,mt?Math.min(1,Math.max(0,(h+.04)*2.9)):.22+(.17+.53*(h+.078)*3)*noise(j*100+(i%segments)));colors.push(co.r,co.g,co.b);
   if(j<rings&&i<segments){let k=j*(segments+1)+i;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1)}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
 part(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide})).userData.facetProjection=true;
 if(big){for(const x of [-.24,.24])box(g,'#583a46',x,-.12,.03,.46,.10,.82);ring(g,.41,.068,'#ffce87',.012);}
}
const rocky={
 bennu:['#aaa5a4','#555257',1,.85,.96],
 phobos:['#a9958a','#574d55',1,.67,.81],
 ceres:['#a89b92','#5c5462',1,.94,.98],
 pluto:['#e7bc95','#785d62',1,.99,.99],
 mars:['#c9754c','#7b3946',1,.99,1],
 neptune:['#5386cb','#374f94',1,.98,1],
};
function rock(g,key){
 const [light,shade,xs,ys,zs]=rocky[key], geo=new T.SphereGeometry(.5,32,20), pos=geo.attributes.position;
 const lightC=new T.Color(light),darkC=new T.Color(shade),snow=new T.Color('#f1e6d2'),cols=[], tmp=new T.Vector3();
 for(let i=0;i<pos.count;i++){tmp.fromBufferAttribute(pos,i).multiplyScalar(2);const {x,y,z}=tmp;
   const n=.56*Math.sin(x*11+z*10)*Math.cos(y*13-x*5)+.29*Math.sin(y*22+z*13)+.15*Math.sin(z*61+y*29);
   const rugged=key==='bennu'?.10:key==='phobos'?.13:key==='ceres'?.027:.005;
   const shape=(key==='bennu'?1.10-.21*Math.abs(y):1)+rugged*n;
   pos.setXYZ(i,x*.5*xs*shape,y*.5*ys*shape,z*.5*zs*shape);
   let mix=.43+(.38*n);
   if(key==='neptune')mix=.34+.16*Math.sin(y*29+Math.cos(x*9)*.6)+.08*n;
   const col=lightC.clone().lerp(darkC,mix);
   if(key==='pluto'){const u=x+.08,w=y+.21;const heart=w<.24&&w>-.33&&Math.abs(u)<.36*(w+.37)*2.8&&((u+.16)**2+(w-.03)**2<.074||(u-.15)**2+(w-.015)**2<.064||w<0);if(z>.18&&heart)col.lerp(snow,.73)}
   if(key==='mars'&&Math.abs(y)>.91+.024*n)col.lerp(snow,.78);
   cols.push(col.r,col.g,col.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));geo.computeVertexNormals();geo.computeBoundingBox();
 const b=geo.boundingBox,s=b.getSize(new T.Vector3()), mid=b.getCenter(new T.Vector3());
 geo.translate(-mid.x,-mid.y,-mid.z);geo.scale(1/s.x,1/s.x,1/s.x);
 part(g,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.93})).userData.facetProjection=true;
 if(key==='ceres')orb(g,'#f9e9d0',.13,.11,.464,.092,.049,.013);
}
export const flatWaypoints=new Set(['track','iss','meteor','chicxulub','earthorbit','jupiterorbit','mercuryorbit','orbit']);
export function waypointModel(key){
 const g=new T.Group();
 if(key in rocky){rock(g,key);return g;}
 switch(key){
 case 'dna': {
  for(const phase of [0,Math.PI])path(g,Array.from({length:31},(_,i)=>{let a=i/30*tau*1.34+phase;return v(Math.cos(a)*.468,(i/30-.5)*1.78,Math.sin(a)*.468)}),phase?'#4ce0d8':'#9784fa',.032);
  for(let i=0;i<14;i++){let a=i/13*tau*1.34,y=(i/13-.5)*1.78;path(g,[v(Math.cos(a)*.468,y,Math.sin(a)*.468),v(Math.cos(a)*-.468,y,Math.sin(a)*-.468)],i%2?'#ffd38d':'#ef8cad',.020);}
  break;
 }
 case 'blood': {
  // Revolve a symmetric, biconcave cross section instead of using a flat disk.
  const prof=[];for(const dir of [1,-1])for(let i=0;i<=24;i++){let r=(dir===1?i:24-i)/24;prof.push(new T.Vector2(.5*r,dir*(.042+.063*Math.sin(Math.PI*r)**1.15)*Math.sqrt(Math.max(0,1-r**8))))}
  let m=part(g,new T.LatheGeometry(prof,48),new T.MeshStandardMaterial({color:'#d73551',side:T.DoubleSide,roughness:.71}));m.rotation.x=Math.PI*.50;m.userData.facetProjection=true;break;
 }
 case 'football': {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff1d9';ctx.fillRect(0,0,512,256);
  const centers=[];for(let i=0;i<12;i++){let y=1-2*(i+.5)/12,a=i*2.399963;centers.push(v(Math.sqrt(1-y*y)*Math.cos(a),y,Math.sqrt(1-y*y)*Math.sin(a)))}
  const long=Array.from({length:512},(_,x)=>[Math.cos(x/512*tau),Math.sin(x/512*tau)]);
  for(let y=0;y<256;y++){let b=(y+.5)/256*Math.PI, sb=Math.sin(b),cb=Math.cos(b);for(let x=0;x<512;x++){let [xx,zz]=long[x],d=-1,h=-1;for(const p of centers){let f=(p.x*xx+p.z*zz)*sb+p.y*cb;if(f>d){h=d;d=f}else if(f>h)h=f}if(d>.884||d-h<.010){ctx.fillStyle=d>.884?'#152137':'#99a0a9';ctx.fillRect(x,y,1,1)}}}
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;orb(g,new T.MeshStandardMaterial({map:tex,roughness:.7})).userData.surfaceTexture='football';break;
 }
 case 'whale':{
  orb(g,'#406d8c',-.105,0,0,.64,.228,.285);orb(g,'#7194a5',-.16,-.044,0,.51,.15,.241);orb(g,'#527b98',-.335,.014,0,.33,.196,.27);orb(g,'#406d8c',.245,.02,0,.42,.095,.116);
  for(const s of [-1,1]){const fluke=orb(g,'#426d8b',.424,.02,s*.103,.151,.033,.229);fluke.rotation.y=s*.28;const fin=orb(g,'#3c6384',-.104,-.036,s*.141,.142,.038,.19);fin.rotation.y=s*.55;orb(g,'#142536',-.311,.045,s*.119,.018)}
  const fin=orb(g,'#47738e',.125,.099,0,.085,.131,.030);fin.rotation.z=-.60;for(const m of g.children)m.userData.ellipsoidProjection=true;break;
 }
 case 'iss':{
  box(g,'#d0d8dd',0,.006,0,.98,.021,.028);
  for(let i=-3;i<=3;i++){box(g,'#c7cbd4',i*.067,.012,.12-Math.abs(i)*.031,.073,.044,.13);}
  for(const side of [-1,1])for(let i=0;i<4;i++){
   const x=side*(.203+i*.087);box(g,'#d3af6e',x,0,0,.061,.018,.035);
   for(const s of [-1,1]){box(g,'#284077',x,.006,s*.116,.057,.011,.206);for(let k=0;k<8;k++)box(g,'#b88659',x,.013,s*(.026+k*.023),.056,.002,.0017);}
  }break;
 }
 case 'skytree':{
  for(let j=0;j<3;j++){const a=j*tau/3;path(g,[v(.098*Math.cos(a),-.50,.098*Math.sin(a)),v(.068*Math.cos(a),-.20,.068*Math.sin(a)),v(.039*Math.cos(a),.12,.039*Math.sin(a)),v(.027*Math.cos(a),.34,.027*Math.sin(a))],'#c6d0d9',.009)}
  for(let i=0;i<11;i++){const y=-.47+i*.065;ring(g,.09-i*.0056,y,i%2?'#89a1c6':'#b6c9dc',.0057);}
  for(const [r,y,h] of [[.081,.07,.041],[.049,.21,.027],[.012,.385,.216]])part(g,new T.CylinderGeometry(r,r*.85,h,20),y>.3?'#ffcfb8':'#c8daeb',0,y,0);
  break;
 }
 case 'meteor':case 'everest':case 'chicxulub':ridges(g,key);break;
 case 'earthorbit':case 'jupiterorbit':case 'mercuryorbit': {
  ring(g,.49,0,key==='earthorbit'?'#77dfff':'#ffb983');orb(g,'#ffd994',0,0,0,.064);orb(g,key==='earthorbit'?'#68a4ef':'#e0a476',.377,.001,.309,.059);break;
 }
 case 'lightday':case 'lightmonth':case 'sednafar':case 'andromedagap':case 'cosmicruler':{
  path(g,[v(-.5,0,0),v(.5,0,0)],'#8ad8ed',.011);for(const a of [-1,1])path(g,[v(a*.488,-.075),v(a*.488,.075)],'#dbf7ff',.010);
  orb(g,'#fff8bf',.475,0,0,.06);for(let i=1;i<5;i++)orb(g,'#94dcf3',i*.17-.49,0,0,.023);break;
 }
 case 'goldnano':orb(g,'#dfae49');break;
 case 'microbead':orb(g,'#81b9cd');break;
 case 'sand':rock(g,'phobos');break;
 case 'goldcore':{
  for(let i=0;i<19;i++){const a=i*2.39996,y=1-2*(i+.5)/19,r=.34*Math.sqrt(1-y*y);orb(g,i%2?'#e68e5c':'#a87dc6',r*Math.cos(a),.36*y,r*Math.sin(a),.17);}
  break;
 }
 case 'muonh': {
  orb(g,'#ffd194',0,0,0,.078);
  const pos=[];
  for(let i=0;i<380;i++){let a=noise(i*3)*tau,y=2*noise(i*3+1)-1,r=.5*noise(i*3+2)**1.4,f=r*Math.sqrt(1-y*y);pos.push(f*Math.cos(a),r*y,f*Math.sin(a));}
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));g.add(new T.Points(geo,new T.PointsMaterial({color:'#a6b4ff',size:.013,transparent:true,opacity:.75})));break;
 }
 case 'xwave':path(g,Array.from({length:32},(_,i)=>{let x=i/31, a=x*tau;return v(x-.5,Math.cos(a)*.145)}),'#a6e3f2',.012);break;
 case 'arcturus':orb(g,new T.MeshBasicMaterial({color:'#ff9e53'}));break;
 case 'eagle':case 'tarantula':case 'lmc':case 'taurusvoid':{
   const pos=[],colors=[],t=new T.Color(),voidField=key==='taurusvoid',cloud=key==='lmc';
   const shades=voidField?['#a8baff','#a8baff','#ffd0a7']:key==='tarantula'?['#f4a0d1','#9ca9ff','#ffdbb6']:key==='eagle'?['#9ca2fa','#ecb384','#c4a2f8']:['#acc3ff','#dca7f2','#ffcf91'];
   for(let i=0;i<(voidField?440:1100);i++){
    const a=noise(i*4)*tau, f=noise(i*4+1), b=noise(i*4+2), y=noise(i*4+3)*2-1;
    let rad=(voidField?(i%11===0?.30*f:.405+.08*f):.49*Math.sqrt(f)), x,z, yy;
    if(voidField){const p=Math.sqrt(1-y*y);x=rad*p*Math.cos(a);z=rad*p*Math.sin(a);yy=rad*y}
    else if(cloud){x=rad*Math.cos(a);yy=(b-.5)*.105;z=rad*.68*Math.sin(a)+x*.27}
    else {const spin=a+f*5+(i%4)*.36;x=rad*Math.cos(spin);yy=rad*Math.sin(spin)*.63;z=(b-.5)*.31;}
    pos.push(x,yy,z);t.set(shades[i%3]).multiplyScalar(.58+.40*b);colors.push(t.r,t.g,t.b);
   }
   const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:voidField?.012:.018,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending})));break;
 }
 default:return null;
 }
 return g;
}
