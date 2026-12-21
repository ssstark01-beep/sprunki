export function installLab(onOpen){
 const $=id=>document.getElementById(id),dlg=$('scaleLab'), btn=$('scaleLabButton'), meters=$('measurementPlay');
 const tests=[
  {small:'月球',large:'地球',ratio:12756/3475,big:'earth',tiny:'moon',line:'用一颗颗月球排过地球最宽的地方。'},
  {small:'地球',large:'木星',ratio:142984/12756,big:'jupiter',tiny:'earth',line:'把地球排成一条直线，看看几个地球能横跨木星。'},
  {small:'木星',large:'太阳',ratio:1392700/142984,big:'sun',tiny:'jupiter',line:'想象把木星当成尺子，量一量太阳有多宽。'}
 ];
 let round=1,n=0,prediction=0,won=false,drag=null,ind=-1;const good=new Set();
 function update(){
  const t=tests[round]; const est=Math.round(t.ratio);
  const volume=Math.round(t.ratio**3).toLocaleString('zh-CN');
  $('labVolume').textContent='如果都近似看成球，'+t.large+'宽约 '+t.ratio.toFixed(1)+' 倍，体积却约是 '+volume+' 倍。体积按长、宽、高一起变大来估算，不是把小球整颗塞进去。';
  const c=$('labChoices');c.replaceChildren();for(const guess of [Math.max(2,est-2),est,est+3]){
   const b=document.createElement('button');b.textContent='约 '+guess+' 个';b.setAttribute('aria-pressed',String(prediction===guess));b.onclick=()=>{prediction=guess;update()};c.append(b);
  }
  const host=$('labTarget');host.dataset.planet=t.big;host.setAttribute('aria-label',t.large+'直径比较线，已摆 '+n+' 个'+t.small);
  const row=$('labRow');row.replaceChildren();for(let i=0;i<n;i++){const x=document.createElement('i');x.className='labToken '+t.tiny;x.style.width=(100/t.ratio)+'%';row.append(x);}
  $('labTitle').textContent=t.small+'当尺子';
  $('labLead').textContent=t.line;
  $('labEarth').className='labToken '+t.tiny; $('labPut').setAttribute('aria-label','放入一颗'+t.small);
  $('labCount').textContent='已摆 '+n+' 个'+t.small;
  $('labLess').disabled=n===0;$('labPut').disabled=n>=Math.ceil(t.ratio)+1;$('labCheck').disabled=n===0;
  $('labBadge').textContent='完成 '+good.size+' / '+tests.length+' 个测量';
 }
 function add(){const t=tests[round];if(n>=Math.ceil(t.ratio)+1)return;n++;won=false;$('labResult').textContent='';update();}
 function load(i){round=i;n=0;prediction=0;won=false;$('labResult').textContent='';update();document.querySelectorAll('[data-lab]').forEach(b=>b.setAttribute('aria-current',String(+b.dataset.lab===i)));}
 btn.onclick=()=>{if(!dlg.open){onOpen?.();load(1);dlg.showModal();}};
 document.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>load(+b.dataset.lab));
 $('labPut').onclick=()=>add();$('labLess').onclick=()=>{if(n>0)n--;won=false;$('labResult').textContent='';update()};
 $('labCheck').onclick=()=>{const t=tests[round],r=Math.round(t.ratio);const out=$('labResult');
  if(n===r){won=true;good.add(round);update();out.textContent='量对啦！'+t.large+'直径约是'+t.small+'的 '+t.ratio.toFixed(1)+' 倍，算成整颗约 '+r+' 颗。'+(prediction&&prediction!==r?' 和你猜的不一样，亲手量一下就知道了！':'');}
  else{out.textContent=n<r?'还有空位，再摆几个试试。':'摆出直径线了，拿掉一点试试。';}
 };
 const source=$('labPut'), ghost=$('labGhost');
 source.addEventListener('pointerdown',e=>{if(e.button>0||source.disabled)return;source.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
 source.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)drag.moved=true;if(!drag.moved)return;ghost.hidden=false;ghost.className='labToken '+tests[round].tiny;ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';});
 source.addEventListener('pointerup',e=>{if(drag?.id!==e.pointerId)return;ghost.hidden=true;let drop=drag.moved;drag=null;if(!drop)return;ind=performance.now();const r=$('labTarget').getBoundingClientRect();if(e.clientX>r.left&&e.clientX<r.right&&e.clientY>r.top&&e.clientY<r.bottom)add();});
 source.addEventListener('click',e=>{if(ind>=0&&performance.now()-ind<320){e.preventDefault();e.stopImmediatePropagation();}},true);
 source.addEventListener('pointercancel',()=>{ghost.hidden=true;drag=null});
 load(round);
}