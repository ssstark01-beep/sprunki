import * as T from './vendor/three.module.min.js';
// Low-poly concert set built from real geometry; no raster-only background.
const mat=(color,glow=0)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:glow,roughness:.63,metalness:.12});
const boxGeo=new T.BoxGeometry(1,1,1);
function mesh(geo,material,x,y,z,sx=1,sy=1,sz=1){const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.receiveShadow=true;return m}
function box(group,material,x,y,z,w,h,d){const m=mesh(boxGeo,material,x,y,z,w,h,d);group.add(m);return m}
function cylinder(group,material,x,y,z,r,h,depth=1,segments=32){const m=mesh(new T.CylinderGeometry(r,r,h,segments),material,x,y,z,1,1,depth);group.add(m);return m}
function ring(group,material,r,x,y,z,depth=1){const m=mesh(new T.TorusGeometry(r,.035,5,48),material,x,y,z,1,depth,1);m.rotation.x=Math.PI/2;group.add(m);return m}
function beam(group,material,a,b,width=.10){const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);const m=mesh(boxGeo,material,0,0,0,width,d.length(),width);m.position.copy(p.add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());group.add(m);return m}
export function createConcert(scene){
 const set=new T.Group();scene.add(set);
 const deck=new T.Group();set.add(deck);
 const navy=mat(0x172440),slate=mat(0x35466d),track=mat(0x4385a6,.25),cyan=mat(0x28c5df,.8),purple=mat(0x9672e9,.7),amber=mat(0xfcbc63,.5),dark=mat(0x0f2038);
 cylinder(deck,navy,0,-.31,0,6.7,.53,.71);cylinder(deck,slate,0,-.01,0,6.68,.13,.71);
 ring(deck,track,6.55,0,.07,0,.71);
 ring(deck,cyan,6.66,0,-.16,0,.71);
 // Inlaid circular tracks and the illuminated front edge.
 for(let k=0;k<3;k++)ring(deck,mat(0x4c638c,.15),2.3+k*1.3,0,.075,0,.74);
 const edgeLights=[];
 for(let i=0;i<20;i++){const a=2*Math.PI*i/20,mc=mat(i%3===0?0xf4bc68:i%2?0x5a9cee:0x59dfdc,.6),m=box(deck,mc,6.57*Math.sin(a),-.27,4.62*Math.cos(a),.32,.12,.15);m.rotation.y=a;edgeLights.push(m)}
 // Backstage architecture: trusses, elevated LED pillars and a moving meter.
 const back=new T.Group();set.add(back);
 const truss=mat(0x445375),stanchion=mat(0x263954),backPanels=[];
 for(let x of [-6.9,-3.45,0,3.45,6.9]){
  box(back,stanchion,x,2.15,-3.7,.21,4.25,.24);box(back,track,x,2.15,-3.54,.07,3.7,.07);
  for(let j=0;j<4;j++)box(back,truss,x,0.6+j,.0-3.6,.35,.08,.19);
 }
 beam(back,truss,[-7.05,4.4,-3.7],[7.05,4.4,-3.7],.20);
 beam(back,truss,[-7.05,4.72,-3.7],[7.05,4.72,-3.7],.13);
 for(let i=0;i<14;i++){
  const x=-6.5+i;beam(back,truss,[x,4.4,-3.7],[x+.5,4.72,-3.7],.07);
 }
 for(let i=0;i<11;i++){
  const x=(i-5)*.86,group=new T.Group();group.position.set(x,.35,-3.56);
  back.add(group);box(group,dark,0,1.45,0,.61,2.95,.16);
  const tint=i%3===0?0xa78cf7:i%3===1?0x76c6f6:0x54d8d5,m=mat(tint,.4);
  const bar=box(group,m,0,.38,.14,.20,.75,.08);backPanels.push(bar);
  box(group,mat(tint,.10),0,2.62,.13,.36,.07,.08)
 }
 // Real spotlight heads; meshes remain visible under the software renderer.
 const spotlights=[];
 for(let i=0;i<5;i++){
  const x=(i-2)*3.0,pivot=new T.Group();pivot.position.set(x,4.36,-3.36);back.add(pivot);
  box(pivot,dark,0,-.10,0,.48,.37,.44);
  const tint=[0xffcc8b,0x66c7ff,0xb6a2fb,0x5de6df,0xffaa80][i],lens=mat(tint,.95);
  const lensMesh=mesh(new T.CylinderGeometry(.16,.16,.075,16),lens,0,-.10,.24);lensMesh.rotation.x=Math.PI/2;pivot.add(lensMesh);
  const lamp=new T.SpotLight(tint,.55,15,.65,.8,1.1);lamp.position.set(0,-.02,.29);lamp.castShadow=false;pivot.add(lamp);
  const focus=new T.Object3D();focus.position.set(x*.5,.4,1.2);set.add(focus);lamp.target=focus;
  spotlights.push({pivot,lens,lamp,focus,x});
 }
 const risers=[];
 for(let i=0;i<4;i++){
  const row=new T.Group();set.add(row);row.visible=false;
  cylinder(row,navy,0,-.06,0,1,.42,.51);cylinder(row,slate,0,.17,0,1,.08,.51);
  ring(row,i%2?purple:cyan,.98,0,.18,0,.51);
  const supports=[];for(let k of [-.72,.72])supports.push(box(row,truss,k,-.55,-.31,.10,1.0,.11));
  risers.push({row,supports});
 }
 const stars=new T.Group();set.add(stars);
 const notes=[];
 for(let i=0;i<18;i++){
  const a=2*Math.PI*i/18,rad=8.7+(i%3),geo=new T.OctahedronGeometry(.07+.018*(i%4));
  const m=mesh(geo,mat(i%3===0?0xc5a6ff:0x8ededf,.32),Math.sin(a)*rad,.8+(i%7)*.72,Math.cos(a)*rad);
  stars.add(m);notes.push({m,base:m.position.y,phase:i*.71});
 }
 let targetY=1.3;let prevLayoutKey='',themeId='concert';
 function setTheme(id,palette){themeId=id;[navy,slate,track,cyan,purple].forEach((m,i)=>{m.color.setHex(palette[i]);m.emissive.setHex(palette[i])});back.visible=id==='concert';stars.visible=id==='concert'}
 function updateLayout(layout,isGallery){
  const key=JSON.stringify([layout.slots.map(s=>[s.id,s.x,s.y,s.z]),isGallery]);
  if(key===prevLayoutKey)return;prevLayoutKey=key;targetY=layout.targetY;
  const maxX=Math.max(0,...layout.slots.map(s=>Math.abs(s.x)));
  const maxY=Math.max(0,...layout.slots.map(s=>s.y));
  deck.scale.x=Math.max(1,(maxX+2.2)/5.9);deck.visible=true;
  back.position.y=Math.max(0,maxY*.44);back.scale.x=Math.max(1,(maxX+2.4)/6.1);
  const bands=[...new Set(layout.slots.map(s=>s.y))].filter(y=>y>.05).sort((a,b)=>a-b);
  risers.forEach(({row,supports},i)=>{
   const y=bands[i];row.visible=!isGallery&&y!==undefined;if(!row.visible)return;
   const slots=layout.slots.filter(s=>s.y===y),xs=slots.map(s=>s.x);
   const min=Math.min(...xs),max=Math.max(...xs);
   row.position.set((min+max)/2,y-.22,slots[0].z);
   row.scale.set(Math.max(1.5,(max-min)/2+1.55),1,1.9);
   for(const rail of supports){rail.position.y=-.55;rail.scale.y=.70}
  });
 }
 function tick(time,energy,playing,angle,isGallery,reduced){
  // The rear set fades out of the way for rear/side model inspection.
  back.visible=themeId==='concert'&&!isGallery&&Math.cos(angle)>.32;stars.visible=themeId==='concert';
  const level=playing?Math.max(0,Math.min(1,energy)):0;
  backPanels.forEach((bar,i)=>{
   const v=reduced?0:level*(.48+.48*Math.sin(time*4.1+i*.86));
   const h=.18+v*2.10;bar.scale.y=h;bar.position.y=h*.50+.08;bar.material.emissiveIntensity=.24+v*.9;
  });
  edgeLights.forEach((m,i)=>{const v=reduced?.35:.35+level*(.45+.2*Math.sin(time*3-i*.55));m.material.emissiveIntensity=v});
  spotlights.forEach(({pivot,lens,lamp,focus,x},i)=>{
   pivot.rotation.z=reduced?0:Math.sin(time*.45+i*.67)*(.075+level*.11);lens.emissiveIntensity=.62+level*.85;
   lamp.intensity=isGallery||themeId!=='concert'?0:.33+level*.72;
   focus.position.set(x*.65+(reduced?0:Math.sin(time*.32+i)*.75),Math.max(.45,targetY*.45),.8);
  });
  notes.forEach(({m,base,phase})=>{m.position.y=base+(reduced?0:Math.sin(time*.6+phase)*.10);m.scale.setScalar(.70+(reduced?0:level*.3*Math.sin(time*1.8+phase))+.22)});
 }
 return {updateLayout,tick,setTheme};
}
