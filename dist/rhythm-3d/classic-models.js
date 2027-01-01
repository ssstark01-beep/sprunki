// Original low-poly 3D interpretations of the supplied phase reference images.
// Dark stages use masks, mechanical shapes and color changes rather than gore.
export const MORE_ROLES=[
 {id:'oren',name:'奥伦',en:'Oren',color:'#ff9b43',kind:'beat'},
 {id:'raddy',name:'瑞迪',en:'Raddy',color:'#ff5863',kind:'beat'},
 {id:'clukr',name:'克拉克',en:'Clukr',color:'#c9d2d7',kind:'beat'},
 {id:'vineria',name:'维内莉亚',en:'Vineria',color:'#65ed7a',kind:'beat'},
 {id:'brud',name:'布鲁德',en:'Brud',color:'#af814e',kind:'effect'},
 {id:'garnold',name:'加诺德',en:'Garnold',color:'#ffcd57',kind:'effect'},
 {id:'owakcx',name:'欧瓦克斯',en:'OWAKCX',color:'#b6fa51',kind:'effect'},
 {id:'sky',name:'天空蓝',en:'Sky',color:'#61dfea',kind:'effect'},
 {id:'mr-tree',name:'树先生',en:'Mr. Tree',color:'#58dc6a',kind:'melody'},
 {id:'tunner',name:'塔纳',en:'Tunner',color:'#dfba84',kind:'melody'},
 {id:'mr-fun-computer',name:'快乐电脑',en:'Mr. Fun Computer',color:'#8de9ed',kind:'voice'},
 {id:'wenda',name:'温达',en:'Wenda',color:'#e8ecff',kind:'voice'},
 {id:'pinki',name:'平奇',en:'Pinki',color:'#ff83d6',kind:'voice'},
 {id:'black',name:'布莱克',en:'Black',color:'#a8add0',kind:'voice'},
];
export function makeClassic(id,phase,H){
 const {T,color,emissive,ball,box,mesh,cyl,tube,rounded,smile,mouth,ray,antenna,sleepyEye}=H;
 const dark=phase>1,third=phase===3,root=new T.Group(),body=new T.Group(),head=new T.Group();
 root.add(body);body.add(head);head.position.y=1.93;
 const ink=color(0x15151c),white=color(0xfff9ee),steel=color(0x9ba5b2,.34,.55),shadow=color(0x30313c),pink=color(0xf2a9b9);
 const palette={oren:[0xff8b21,0x9b4c17,0x633314],raddy:[0xf52f37,0x782734,0x521d25],clukr:[0xc2c9ce,0x595d64,0x40434e],vineria:[0x45e347,0x2d6734,0x235d39],brud:[0xa26b2e,0x633e1f,0x53371c],garnold:[0xffc641,0x91782b,0x756526],owakcx:[0xb7f438,0x527629,0x415c26],sky:[0x53e4ed,0x226a75,0x164953],tunner:[0xe7be87,0x8d775a,0x73604a],wenda:[0xf4f4f0,0x767d87,0x505661],pinki:[0xff77cc,0x9b477d,0x773f74],black:[0x1c1d25,0x23232b,0x15151b]};
 const base=color((palette[id]||[0x9b6e38,0x46372b,0x2a2523])[phase-1]),accent=color((palette[id]||[0x8c9f7d,0x5e605f,0x564c46])[phase-1],.45),eyes=[],antennae=[],parts=[];
 let jaw=null,rays=null;
 const stalk=(mat=base)=>body.add(mesh(cyl(.23,.43,1.39),mat,0,.72,0));
 const face=()=>ball(head,base,0,0,0,.75,.72,.57);
 const addEye=(x,y=.06,z=.525,mat=ink,sc=1)=>{
  let e;
  if(!dark&&['clukr','brud','owakcx','wenda','pinki'].includes(id)){
   e=new T.Group();head.add(e);e.position.set(x,y,z);
   ball(e,ink,0,0,0,.28,.27,.095);
   ball(e,white,0,0,.054,.231,.228,.075);
   const dx=id==='brud'?(x<0?.045:-.025):0;
   ball(e,mat,dx,0,.112,.174,.177,.047);ball(e,white,dx-.045,.055,.156,.043,.044,.012);
  }else e=sleepyEye(head,x,y,z,mat,base,dark);
  e.scale.set(sc,sc,sc);eyes.push(e);return e;
 };
 const pair=(z=.525,mat=ink)=>{addEye(-.28,.06,z,mat);addEye(.28,.06,z,mat)};
 const grin=(w=.33)=>jaw=smile(head,ink,0,-.35,.56,w,.07);
 const darkMouth=(w=.38)=>jaw=mouth(head,ink,0,-.26,.585,w,.22);
 const torus=(p,m,r,t,x,y,z,rx=0,ry=0)=>{const q=mesh(new T.TorusGeometry(r,t,8,28),m,x,y,z);q.rotation.set(rx,ry,0);p.add(q);return q};
 const cap=(mat,top,bottom,h,x,y,z)=>{const q=mesh(cyl(top,bottom,h),mat,x,y,z);head.add(q);return q};
 const cone=(mat,x,y,z,dx,dy,r,len)=>ray(head,mat,x,y,z,dx,dy,r,len);
 if(id==='mr-tree'){
   head.position.y=2.21;body.add(mesh(cyl(.29,.50,1.90),base,0,1,0));
   for(let x of [-.16,.16]){const e=new T.Group();body.add(e);e.position.set(x,1.36,.38);ball(e,ink,0,0,0,.10,.10,.06);eyes.push(e)}
   jaw=mouth(body,ink,0,1.09,.39,.25,.18);
   if(!third){const leaf=color(dark?0x515b63:0x27b942);ball(head,leaf,0,.17,0,1.18,.76,.81);ball(head,color(dark?0x636d75:0x62e74c),-.18,.46,.18,.84,.50,.66);if(dark){rounded(body,steel,0,1.04,.43,.41,.53,.045,.06);rounded(body,shadow,0,1.05,.47,.26,.32,.035,.06)}}
   else{for(let i=0;i<7;i++){const a=i*2.399,x=Math.cos(a),z=Math.sin(a);tube(head,base,[0,-.45,0],[x*.82,.35,z*.65],.085);for(let s of [-1,1])tube(head,base,[x*.53,.09,z*.42],[x*.98+s*.23,.83,z*.85+s*.15],.036);tube(head,base,[x*.82,.35,z*.65],[x*1.18,.9,z*.85],.046)}}
 }else if(id==='mr-fun-computer'){
   const wood=color(dark?0x53381f:0xa16b35),screen=color(0x17212b),glow=emissive(dark?0xb0bcc7:0x80fff5,.5);
   box(body,wood,0,1.02,0,1.43,.16,.89);for(let x of [-.57,.57])for(let z of [-.34,.34])box(body,wood,x,.49,z,.105,.95,.11);
   head.position.y=1.83;rounded(head,steel,0,0,0,1.28,.98,.55,.15);rounded(head,screen,0,0,.33,1.12,.83,.085,.11);
   box(body,steel,0,1.23,0,.56,.10,.40);box(body,steel,0,1.40,0,.14,.29,.12);
   for(let x of [-.29,.29]){const e=new T.Group();head.add(e);e.position.set(x,.14,.40);if(third)box(e,glow,0,0,0,.035,.19,.04);else ball(e,glow,0,0,0,.12,.12,.035);eyes.push(e)}
   jaw=dark?smile(head,glow,0,-.18,.41,.45,.10,phase===2):mouth(head,glow,0,-.09,.41,.36,.30);
   if(!dark){for(let i=0;i<4;i++){const mat=color([0xf74946,0x49cc79,0x4d89f7,0xffd64f][i]);const q=mesh(new T.SphereGeometry(.49,10,8,i*Math.PI/2,Math.PI/2,0,Math.PI/2),mat,0,.53,0);head.add(q)}rays=new T.Group();rays.position.y=1.03;head.add(rays);box(rays,color(0xffcf51),0,0,0,.86,.07,.11);tube(head,steel,[0,.6,0],[0,1.02,0],.035)}
   if(third)torus(head,glow,.38,.025,0,0,.45);
 }else{
   stalk();face();
   switch(id){
    case 'black':{
     if(phase!==2){const suit=color(0x272832,.45),band=color(0x464653);cap(suit,.65,.68,.09,0,.63,0);const q=cap(suit,.48,.54,.55,0,.91,0);q.scale.z=.78;cap(band,.535,.555,.10,0,.72,0);if(!dark){box(body,white,0,.91,.25,.15,.35,.05).rotation.z=.10;cone(white,0,-.68,.36,0,-1,.09,.18)}pair();grin()}
     else{ball(head,white,0,.03,.48,.64,.62,.23);for(let x of [-.27,.27]){let e=new T.Group();head.add(e);e.position.set(x,.05,.72);ball(e,ink,0,0,0,.245,.135,.06);eyes.push(e)}jaw=smile(head,ink,0,-.30,.72,.54,.11,true)}
     break;
    }
    case 'oren':{
     const band=color(dark?0x835023:0xfdb462,.42);torus(head,band,.81,.057,0,.12,0);for(let x of [-1,1]){ball(head,band,x*.76,-.06,0,.20,.32,.24);ball(head,base,x*.81,-.06,0,.16,.26,.18);const a=antenna(head,band,base,x*.57,.54,0,.36);if(third&&x>0)a.rotation.z=-.85;antennae.push(a)}for(let i=0;i<3;i++)cone(base,-.22+i*.20,.61,.09,.5,1,.13,.22);pair();if(dark){rounded(body,shadow,0,1.05,.27,.38,.36,.07,.04);darkMouth()}else grin();break;
    }
    case 'raddy':{
     for(let i=0;i<(third?3:5);i++){const x=-.64+i*(third?.27:.32);cone(base,x,.59+(1-Math.abs(x))* .18,0,x*.8,1,.16,.55)}
     if(dark){ball(head,shadow,.36,0,.34,.39,.56,.28);addEye(-.29,.07,.53,third?color(0xbe6062):ink);addEye(.30,.07,.59,ink,.86);darkMouth();const mast=mesh(cyl(.037,.042,third?3.05:1.24),color(0x715c49),0,third?1.02:2.83,-.38);body.add(mast);if(third){rounded(body,steel,0,.96,.27,.42,.36,.07,.045);head.rotation.z=-.08}}else{pair();grin()}break;
    }
    case 'clukr':{
     const cymbal=color(dark?0x71737c:0xbecbd1,.25,.55);rays=new T.Group();rays.position.y=.65;head.add(rays);const plate=mesh(cyl(.92,1.04,.09),cymbal,0,0,0);rays.add(plate);const dome=mesh(cyl(.18,.37,.13),steel,0,.09,0);rays.add(dome);tube(rays,steel,[0,.13,0],[0,.63,0],.045);if(!third){tube(rays,steel,[0,.63,0],[-.12,.56,0],.039);tube(rays,steel,[0,.63,0],[.12,.56,0],.039)}pair();dark?darkMouth():grin();break;
    }
    case 'vineria':{
     const leaf=color(dark?0x184729:0x199940),vine=color(dark?0x485226:0x6adf4d);for(let i=0;i<9;i++){const a=i*Math.PI/8,xx=Math.cos(a)*.64,yy=Math.sin(a)*.55;const leafMesh=ball(head,leaf,xx,yy-.12,-.10,.19,.52,.18);leafMesh.rotation.z=(i-4)*.20;if(!dark&&i%2===0){for(let p=0;p<5;p++){const t=p*Math.PI*2/5;ball(head,color([0xef83ef,0xfb9bf1,0xd284ff][i%3]),xx+Math.cos(t)*.10,yy+Math.sin(t)*.10,.41,.082)}ball(head,color(0xffdb42),xx,yy,.47,.063)}}
     const cv=new T.CatmullRomCurve3([new T.Vector3(.1,.55,0),new T.Vector3(.24,.84,0),new T.Vector3(.05,1.15,0),new T.Vector3(.29,1.43,0)]);head.add(mesh(new T.TubeGeometry(cv,12,.065,8,false),vine));if(dark){for(const x of third?[-.67]:[-.59,.59]){ball(head,shadow,x,.77,0,.26);ball(head,ink,x,.77,.22,.18,.18,.10)}darkMouth();addEye(-.27,.06,.53,ink,.83);addEye(.27,.06,.53,ink,.83)}else{pair();grin()}break;
    }
    case 'brud':{
     if(!dark){let bucket=new T.Group();head.add(bucket);bucket.position.set(.24,.62,-.05);bucket.rotation.z=-.38;bucket.add(mesh(cyl(.46,.56,.72),steel,0,.31,0));bucket.add(mesh(cyl(.46,.46,.06),shadow,0,.70,0));bucket.add(mesh(cyl(.57,.57,.06),steel,0,-.05,0));pair();grin()}
     else{ball(head,shadow,.36,.08,.38,.40,.60,.22);addEye(-.28,.045,.55,ink,1.1);const patch=rounded(head,accent,.34,.07,.61,.55,.65,.08,.11);patch.rotation.z=third?-.35:.13;for(let i=0;i<2;i++)cone(base,.53,.45-i*.28,.02,.8,1,.13,.32);darkMouth();if(third){rounded(body,shadow,0,.92,.27,.45,.28,.08,.05);head.position.x=.12}}break;
    }
    case 'garnold':{
     rounded(head,accent,0,.02,.42,1.47,.91,.20,.19);rounded(head,ink,0,.02,.58,1.29,.72,.13,.14);for(let x of [-1,1])ball(head,steel,x*.78,0,0,.11,.18,.18);
     for(let x of [-.31,.31]){const e=new T.Group();head.add(e);e.position.set(x,.06,.665);if(dark){ball(e,third?pink:color(0x74505a),0,0,0,.17,.21,.032);ball(e,ink,0,0,.043,.07,.09,.02)}else box(e,emissive(0x57545a,.08),0,.17,0,.18,.018,.012);eyes.push(e)}jaw=mouth(head,ink,0,-.36,.55,.30,.105);if(third){rounded(body,steel,0,.85,.27,.31,.31,.07,.05);box(body,shadow,0,.85,.34,.13,.18,.04)}break;
    }
    case 'owakcx':{
     for(let i=0;i<6;i++){const x=-.62+i*.24;cone(base,x,.52+((i*7)%5)*.07,0,x*.6,1,.22,i%2?.78:.53)}addEye(-.28,.06,.53,ink,1.07);addEye(.28,.06,.53,ink,.85);if(dark){jaw=mouth(head,ink,0,-.25,.56,.64,.2);for(let i=0;i<4;i++)box(head,white,-.21+i*.14,-.27,.61,.095,.07,.04);if(third)ball(head,shadow,-.28,.06,.66,.29,.29,.05)}else grin(.50);break;
    }
    case 'sky':{
     for(let x of [-1,1]){ball(head,base,x*.58,.54,-.02,.27,.27,.18);ball(head,shadeSky(dark,color),x*.58,.54,.13,.17,.17,.05)}
     const a=antenna(head,base,accent,0,.62,-.08,.27);antennae.push(a,antenna(head,base,base,.15,.62,-.12,.13));if(dark){for(let x of [-1,1]){tube(head,steel,[x*.46,.22,0],[x*.94,.63,-.03],.04);tube(head,steel,[x*.53,-.15,0],[x*.95,-.35,0],.04)}if(third){ball(head,shadow,.71,.16,.38,.26,.26,.16);tube(body,steel,[.1,.95,.04],[.58,1.04,.03],.04)}darkMouth()}else grin();pair();break;
    }
    case 'tunner':{
     const hat=color(dark?0x523b22:0x9b602d);cap(hat,.94,.99,.09,0,.53,0);cap(hat,.58,.68,third?.29:.50,0,third?.72:.82,0);if(dark)ball(head,white,.03,.68,.60,.08,.08,.04);for(let x of [-1,1]){const e=ball(head,base,x*.65,-.25,-.03,.21,.46,.20);e.rotation.z=x*.12}pair();dark?darkMouth():grin();break;
    }
    case 'wenda':{
     for(let x of [-1,1]){cone(base,x*.51,.62,-.02,x*.25,1,.38,.82);cone(base,x*.78,-.02,0,x,0,.22,.45);cone(base,x*.67,-.28,0,x,-.25,.14,.37)}pair();if(third){ball(head,shadow,0,-.28,.48,.56,.26,.16);darkMouth(.64)}else grin(.47);break;
    }
    case 'pinki':{
     const inside=color(dark?0x5e3c64:0xf49bd2);for(let x of [-1,1]){if(third&&x>0){cone(base,.47,.59,0,.7,1,.24,.48);continue}const p=new T.Group();p.position.set(x*.40,.56,0);head.add(p);ball(p,base,0,.39,0,.22,.61,.19);ball(p,inside,0,.42,.15,.12,.45,.05);p.rotation.z=x*-.10;parts.push(p)}
     const bow=color(dark?0x8e487e:0xe53cbd);ball(head,bow,-.17,.57,.42,.18,.12,.07);ball(head,bow,.17,.57,.42,.18,.12,.07);ball(head,bow,0,.57,.48,.08,.09,.07);if(dark){for(let x of [-1,1])cone(base,x*.70,-.06,.04,x,0,.20,.42);darkMouth()}else grin();pair();break;
    }
   }
 }
 return {root,body,head,eyes,jaw,rays,antennae:antennae.length>=2?antennae:undefined,parts,base:0,headBase:head.position.y,drive:{level:0,hit:0}};
}
function shadeSky(dark,color){return color(dark?0x304757:0xa1f7f5)}
