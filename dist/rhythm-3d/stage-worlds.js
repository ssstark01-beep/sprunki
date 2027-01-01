import * as T from './vendor/three.module.min.js';
export const THEMES=Object.freeze({
 concert:{name:'演出厅',icon:'🎛️',gradient:['#222b4d','#485580','#19263e'],fog:0x26304d,deck:[0x172440,0x35466d,0x4385a6,0x28c5df,0x9672e9]},
 beach:{name:'阳光海滩',icon:'🏝️',gradient:['#167bbc','#73d9f0','#f5d28e'],fog:0x90d7e7,deck:[0xae7946,0xf0c67c,0xf5e9b7,0x44dbce,0xffb85f]},
 sky:{name:'天空之城',icon:'☁️',gradient:['#5b91e6','#afd9f8','#e6ecff'],fog:0xb4d5f4,deck:[0x6076b0,0xbccfee,0xe8f7ff,0x85e9ff,0xf4b0e5]},
 space:{name:'星际舞台',icon:'🪐',gradient:['#100d30','#292458','#080f28'],fog:0x1b1942,deck:[0x181a38,0x403b73,0x8176dc,0x6dfcff,0xcc80ff]},
 underwater:{name:'海底世界',icon:'🐠',gradient:['#063d68','#0c7893','#174f68'],fog:0x14607e,deck:[0x185064,0x408d99,0x74c9cb,0x62f8d4,0xf6a2c9]}
});
const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,16,11);
function mat(color,glow=0){return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:glow,roughness:.75,metalness:.03})}
function mesh(g,geo,m,x,y,z,sx=1,sy=1,sz=1){const a=new T.Mesh(geo,m);a.position.set(x,y,z);a.scale.set(sx,sy,sz);g.add(a);return a}
function ball(g,m,x,y,z,sx,sy=sx,sz=sx){return mesh(g,sphereGeo,m,x,y,z,sx,sy,sz)}
function box(g,m,x,y,z,w,h,d){return mesh(g,boxGeo,m,x,y,z,w,h,d)}
function cyl(g,m,x,y,z,r1,r2,h,s=18){return mesh(g,new T.CylinderGeometry(r1,r2,h,s),m,x,y,z)}
function tube(g,m,a,b,r,sides=8){let p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);let o=cyl(g,m,0,0,0,r,r,d.length(),sides);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
function torus(g,m,r,width,x,y,z,arc=Math.PI*2){return mesh(g,new T.TorusGeometry(r,width,5,40,arc),m,x,y,z)}
function cloud(g,x,y,z,size=1,tint=0xf2f7fb){
 const p=new T.Group();p.position.set(x,y,z);g.add(p);const white=mat(tint,.10);
 for(const [a,b,c,sx,sy,sz] of [[-1,0,0,.95,.48,.47],[-.45,.2,0,.86,.67,.53],[.3,.32,-.08,.82,.80,.58],[.98,.01,0,.86,.48,.45],[.15,-.12,.1,1.38,.42,.50]])ball(p,white,a,b,c,sx,sy,sz);
 p.scale.setScalar(size);return p
}
function palm(g,x,y,z,r=1){
 const root=new T.Group();root.position.set(x,y,z);g.add(root);root.scale.setScalar(r);
 const bark=mat(0x92653c),leaf=mat(0x2d9962);
 const pts=[[0,0,0],[.07,.65,.02],[.23,1.28,.04],[.40,1.91,.06],[.47,2.48,.08]];
 for(let i=0;i<pts.length-1;i++)tube(root,bark,pts[i],pts[i+1],.105-i*.012);
 const crown=new T.Group();crown.position.set(...pts.at(-1));root.add(crown);
 for(let i=0;i<7;i++){
  const a=i*Math.PI*2/7,tip=new T.Vector3(Math.cos(a)*1.15,-.30,Math.sin(a)*1.15),mid=new T.Vector3(tip.x*.44,.28,tip.z*.44),side=new T.Vector3(-Math.sin(a)*.23,0,Math.cos(a)*.23);
  const geom=new T.BufferGeometry(),u=[0,0,0],m=mid.clone().add(side),n=mid.clone().sub(side);
  geom.setAttribute('position',new T.Float32BufferAttribute([...u,...m.toArray(),...tip.toArray(),...u,...tip.toArray(),...n.toArray(),...u,...tip.toArray(),...m.toArray(),...u,...n.toArray(),...tip.toArray()],3));geom.computeVertexNormals();mesh(crown,geom,leaf,0,0,0);
 }
 for(let i=0;i<3;i++){const a=i*2.1;ball(crown,mat(0x7a4f30),Math.cos(a)*.16,-.12,Math.sin(a)*.16,.16)}
 return crown
}
function beach(g){
 const water=mat(0x209eb9,.1),sand=mat(0xe8be75),foam=mat(0xc9ffff,.15),ocean=box(g,water,0,-.78,-5,35,.16,25);
 let waves=[];for(let i=0;i<7;i++){const w=box(g,foam,0,-.66,-3.2-i*1.18,24-i*.75,.025,.10);waves.push(w)}
 for(const [x,z,s] of [[-5.9,-5.0,1.6],[5.7,-5.1,1.7],[-8.5,-9,2.0],[8,-10,2.3]]){
  const isl=cyl(g,sand,x,-.63,z,s*.92,s,.35,20);isl.scale.z=.66;
 }
 const crowns=[palm(g,-4.7,-.43,-5,1.43),palm(g,4.6,-.43,-5.2,1.58),palm(g,-2.8,-.43,-7.3,.90)];
 const sun=ball(g,mat(0xffda83,.60),-2.40,2.95,-10,.93);
 const clouds=[cloud(g,1.25,2.9,-11,.70),cloud(g,-4.9,3.4,-13,.58),cloud(g,4.6,3.6,-12,.66)];
 // Beach umbrellas and tiny striped towels.
 for(const [x,z,col] of [[-6.25,-4.8,0xff7870],[6.1,-4.4,0xffc64d]]){
  const pole=mat(0xf7f0d6);tube(g,pole,[x,-.40,z],[x,1.05,z],.045);
  const canopy=mesh(g,new T.ConeGeometry(.69,.30,10),mat(col),x,1.15,z);canopy.rotation.y=.12;
  box(g,mat(0xfff2d9),x-.35,-.39,z+.42,.5,.04,.8)
 }
 return (time,energy,reduce)=>{for(let i=0;i<waves.length;i++){waves[i].position.z=-3.2-i*1.18+(reduce?0:Math.sin(time*.65+i*.55)*.19);waves[i].scale.z=.08+(reduce?0:.04*Math.sin(time+i))}crowns.forEach((c,i)=>c.rotation.z=reduce?0:Math.sin(time*.6+i)*.075);clouds.forEach((c,i)=>{c.position.x=[1.25,-4.9,4.6][i]+(reduce?0:Math.sin(time*.13+i)*.24)})}
}
function sky(g){
 const puffs=[cloud(g,-4.5,1.0,-5.3,1.08),cloud(g,4.2,1.6,-6.0,1.04),cloud(g,-1.9,2.9,-8,.70),cloud(g,4.3,3.2,-10,.66),cloud(g,-6.0,3.7,-10,.9),cloud(g,1.0,.25,-5.5,.83)];
 const rainbow=new T.Group();rainbow.position.set(0,-.72,-8.1);g.add(rainbow);
 const colors=[0xff8ba8,0xffbb88,0xffeb9a,0xa8e5a0,0x8fd7f2,0xbbadf6];
 colors.forEach((c,i)=>torus(rainbow,mat(c,.12),3.64-i*.22,.135,0,0,0,Math.PI));
 for(const [x,y,z] of [[-6.2,1.7,-7.6],[6.6,3.2,-8]]){
  const soil=mesh(g,new T.ConeGeometry(1.02,1.22,9),mat(0x9b95bf),x,y-.48,z);soil.rotation.z=Math.PI;
  cyl(g,mat(0x83d2a1),x,y+.17,z,1.05,1.07,.2,14);ball(g,mat(0x90c6b1),x-.35,y+.51,z,.45,.65,.45);
 }
 const balloon=new T.Group();balloon.position.set(3.25,2.72,-7.6);g.add(balloon);
 ball(balloon,mat(0xffb779),0,0,0,.37,.48,.36);
 tube(balloon,mat(0xd5bd86),[-.18,-.32,0],[-.11,-.76,0],.018);tube(balloon,mat(0xd5bd86),[.18,-.32,0],[.11,-.76,0],.018);
 box(balloon,mat(0xb68950),0,-.82,0,.26,.20,.24);
 return(time,energy,reduce)=>{puffs.forEach((p,i)=>{let y=[1.0,1.6,2.9,3.2,3.7,.25][i];p.position.y=y+(reduce?0:Math.sin(time*.32+i)*.13)});balloon.position.y=2.72+(reduce?0:Math.sin(time*.55)*.20)}
}
function space(g){
 const starMaterials=[mat(0xe5f7ff,.4),mat(0xe7cfff,.45),mat(0x95ccff,.38)];
 let seed=29;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const stars=[];for(let i=0;i<75;i++){const s=.035+rand()*.075,a=rand()*Math.PI*2,r=9+rand()*9;const m=mesh(g,new T.OctahedronGeometry(s),starMaterials[i%3],Math.sin(a)*r,.2+rand()*12,Math.cos(a)*r);stars.push({m,s,i})}
 const planet=new T.Group();planet.position.set(2.85,2.3,-8);g.add(planet);
 ball(planet,mat(0xad83df,.12),0,0,0,1.42,1.32,1.42);
 for(const [y,r,col] of [[.38,1.35,0xbba4ec],[-.27,1.37,0x8d72c1]]){let a=torus(planet,mat(col,.06),r,.08,0,y,0);a.rotation.x=Math.PI/2}
 const rings=new T.Group();planet.add(rings);rings.rotation.set(.74,.12,-.36);
 for(let i=0;i<4;i++)torus(rings,mat([0xf9c5ab,0xd9a8dc,0x93b9f0,0xb78cde][i],.15),1.82+i*.23,.065,0,0,0);
 const moon=ball(g,mat(0x83abd3,.12),-2.80,1.8,-8.8,1.05);
 for(let i=0;i<8;i++){const a=i*2.4,px=Math.cos(a)*.7,py=Math.sin(a)*.65;ball(g,mat(0x6e8fb1),-2.80+px,1.8+py,-8.8+.82,.10+.04*(i%3),.1,.035)}
 const rockets=new T.Group();rockets.position.set(-1.85,2.0,-7.0);g.add(rockets);rockets.rotation.z=-.34;
 cyl(rockets,mat(0xe6f2ff),0,0,0,.17,.17,.66,12);mesh(rockets,new T.ConeGeometry(.17,.33,12),mat(0xf9a3ae),0,.48,0);
 ball(rockets,mat(0x58c1ef),0,.15,.16,.09,.13,.04);
 for(let x of [-.22,.22])mesh(rockets,new T.ConeGeometry(.14,.28,4),mat(0x9e83e4),x,-.24,0);
 return(time,energy,reduce)=>{rings.rotation.z=-.36+(reduce?0:Math.sin(time*.20)*.09);rockets.position.y=2.0+(reduce?0:Math.sin(time*.7)*.18);stars.forEach(({m,i})=>m.scale.setScalar(reduce?1:.75+.25*Math.sin(time*.68+i*.36)))}
}
function fish(g,x,y,z,s,color){
 const f=new T.Group();g.add(f);f.position.set(x,y,z);f.scale.setScalar(s);
 ball(f,mat(color),0,0,0,.49,.25,.21);
 const tail=mesh(f,new T.ConeGeometry(.25,.38,3),mat(color),-.54,0,0);tail.rotation.z=Math.PI/2;
 ball(f,mat(0x151e31),.28,.06,.18,.045,.047,.025);ball(f,mat(0xffffff),.265,.073,.201,.014,.014,.005);
 return f
}
function coral(g,x,y,z,size,col){
 const p=new T.Group();g.add(p);p.position.set(x,y,z);p.scale.setScalar(size);let m=mat(col,.10);
 const branch=(a,b,r)=>{tube(p,m,a,b,r,7);ball(p,m,...b,r*1.02)};
 branch([0,0,0],[0,.9,0],.13);branch([0,.45,0],[-.48,1.02,0],.09);branch([-.48,1.02,0],[-.45,1.48,0],.07);
 branch([0,.66,0],[.44,1.12,.04],.09);branch([.44,1.12,.04],[.58,1.5,.04],.065);branch([0,.9,0],[.04,1.7,0],.075);return p
}
function underwater(g){
 const bottom=mat(0x275f72);for(const [x,z] of [[-4.7,-5],[4.5,-5],[-1.8,-9],[2.8,-10]])ball(g,bottom,x,-.75,z,1.7,.33,1.25);
 const corals=[coral(g,-4.4,-.8,-5.5,1.80,0xf59fa8),coral(g,4.3,-.8,-4.8,1.72,0xba94eb),coral(g,-6.8,-.8,-7,1.12,0xebbc6f),coral(g,6.6,-.8,-7,1.42,0xf39482)];
 let kelp=[];for(const [x,z] of [[-2.8,-6.6],[-5.6,-6], [3.0,-6.3],[5.85,-7]]){const o=new T.Group();o.position.set(x,-.85,z);g.add(o);let m=mat(0x3ab584);for(let k=0;k<4;k++){let xx=(k-1.5)*.21;const curve=new T.CatmullRomCurve3([new T.Vector3(xx,0,0),new T.Vector3(xx+.12,.65,0),new T.Vector3(xx-.1,1.30,.03),new T.Vector3(xx+.12,1.85+k*.12,0)]);mesh(o,new T.TubeGeometry(curve,9,.055,5,false),m,0,0,0)}kelp.push(o)}
 const fishes=[fish(g,-2.4,3.95,-6.2,.82,0xffcc6e),fish(g,2.1,3.35,-5.5,.65,0xf5a0cc),fish(g,4.1,4.72,-8,.72,0x86d5ed),fish(g,-4.1,2.65,-7,.56,0xf9b78a)];
 const bubbles=[];for(let i=0;i<26;i++){const x=Math.sin(i*2.17)*5.8,y=(i%9)*.62,z=-4.8-(i%4)*.8,r=.045+(i%4)*.025;const b=ball(g,mat(0x9adbe9,.19),x,y,z,r);bubbles.push({b,y,x,i})}
 return(time,energy,reduce)=>{fishes.forEach((f,i)=>{f.position.x=[-2.4,2.1,4.1,-4.1][i]+(reduce?0:Math.sin(time*.34+i)*1.05);f.rotation.y=reduce?0:Math.sin(time*.34+i)*.26});kelp.forEach((p,i)=>p.rotation.z=reduce?0:Math.sin(time*.7+i)*.08);bubbles.forEach(({b,y,x,i})=>{b.position.y=reduce?y:(y+time*.16)%6;b.position.x=x+(reduce?0:Math.sin(time*.5+i)*.13)})}
}
const BUILDERS={beach,sky,space,underwater};
export function createWorlds(scene,isSoftware){
 const worlds=new Map();let active='concert',background=null;
 function get(id){if(id==='concert')return null;if(worlds.has(id))return worlds.get(id);const group=new T.Group();group.name='world-'+id;scene.add(group);const tick=BUILDERS[id](group);group.traverse(o=>{if(o.isMesh)o.userData.worldBackground=true});const item={group,tick};worlds.set(id,item);return item}
 function backgroundFor(id){
  const theme=THEMES[id];scene.fog=new T.Fog(theme.fog,23,53);
  if(isSoftware){scene.background=new T.Color(theme.fog);return}
  if(background)background.dispose();
  const c=document.createElement('canvas');c.width=8;c.height=256;const ctx=c.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,256);theme.gradient.forEach((v,i)=>gradient.addColorStop([0,.47,1][i],v));ctx.fillStyle=gradient;ctx.fillRect(0,0,8,256);
  background=new T.CanvasTexture(c);background.colorSpace=T.SRGBColorSpace;scene.background=background;
 }
 function select(id){if(!THEMES[id])id='concert';active=id;get(id);for(const [key,v] of worlds)v.group.visible=key===id;backgroundFor(id)}
 function updateLayout(layout,isGallery){const item=get(active);if(item)item.group.position.y=isGallery?0:Math.max(0,layout.targetY-1.65)*.55}
 function tick(time,energy,angle,reduced){
  const item=worlds.get(active);if(!item)return;
  // The themed scenery sits beyond the play area. Keep it out of rear-view inspection.
  item.group.visible=Math.cos(angle)>.12;item.tick(time,energy,reduced);
 }
 select('concert');return{select,updateLayout,tick,get active(){return active}};
}
