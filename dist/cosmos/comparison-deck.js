/* The scene's models are recognition aids. Only rulers measure the charted dimension. */
const LY=9.4607e15;
const groups={
 earth:['earth','jupiter','moon','pluto'],
 moon:['moon','earth','ceres','pluto'],
 weblens:['weblens','cosmicruler','taurusvoid','laniakea'],
 universe:['universe','weblens','cosmicruler','laniakea'],
 galaxy:['galaxy','andromeda','lmc','cluster'],
 track:['track','iss','building','bennu'],
 kid:['kid','building','ant','ball'],
};
const format=new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:3});
const count=(n)=>n>=1e8?format.format(n/1e8)+' 亿':n>=1e4?format.format(n/1e4)+' 万':format.format(n);
export const ratioText=(len,base)=>{
 if(!len||!base) return '不计倍数';
 const r=len/base;
 return r===1?'1×（主角）':r>1?'约 '+count(r)+'×':'约 1 / '+count(1/r);
};
export function deckFor(cards,anchor){
 const ids=groups[cards[anchor]?.art];
 if(ids){const group=ids.map(k=>cards.findIndex(c=>c.art===k));if(group.every(i=>i>=0))return group;}
 const others=cards.map((c,i)=>i).filter(i=>i!==anchor).sort((a,b)=>Math.abs(cards[a].pos-cards[anchor].pos)-Math.abs(cards[b].pos-cards[anchor].pos)||a-b).slice(0,3);
 return [anchor,others[2],others[0],others[1]];
}
export function installCompareDeck({cards,onSelect}){
 const board=document.getElementById('comparisonBoard'),grid=document.getElementById('comparisonGrid');
 const subtitle=document.getElementById('comparisonSubtitle');
 const slots=new Map();
 let active=-1,order=[],trueScale=true,geometry=null,tooSmall=0;
 const palette=['#76e5fc','#ffc981','#99ebb7','#c2abff'];
 const localLen=c=>c.len>=LY?count(c.len/LY)+' 光年':c.size;
 function invalidate(){geometry=null;}
 const observer=new ResizeObserver(invalidate);observer.observe(board);
 window.addEventListener('resize',invalidate);
 function drawRulers(){
  const base=cards[active].len, max=Math.max(0,...order.map(i=>cards[i].len||0));
  tooSmall=0;
  for(const [i,e] of slots){
   const c=cards[i], relative=c.len&&max?c.len/max:0;
   const small=relative>0&&relative<.012;
   if(small)tooSmall++;
   const p=trueScale?relative:(relative>0?Math.pow(relative,.36):0);
   e.fill.style.inlineSize=100*p+'%';
   e.ruler.dataset.tiny=String(trueScale&&small);
   e.ruler.dataset.unknown=String(!c.len);
   e.ruler.setAttribute('aria-label',c.len?('与本组最长相比，'+(relative<.012?'短到难画':format.format(relative*100)+'%')):'这项没有测得直径');
   e.button.setAttribute('aria-pressed',String(i===active));
   e.ratio.textContent=ratioText(c.len,base);
   e.measure.textContent=c.len&&!base?localLen(c):c.size;
  }
  subtitle.textContent=(base?'以「'+cards[active].name+'」为 1 倍':'电子未测得直径，只认形')+' · '+(trueScale?'尺条按真实比例':'尺条为易读比例');
  document.getElementById('comparisonLegend').textContent='上面的大图只用来认形；'+(trueScale?'下面的尺条共用一把尺。'+(tooSmall?'太短的用细线标位置。':''):'下面的尺条压缩了差距，倍数不变。');
 }
 function makeSlot(i,position){
  const c=cards[i], button=document.createElement('button'), view=document.createElement('span'), line=document.createElement('span');
  const name=document.createElement('b'), ratio=document.createElement('strong'), measure=document.createElement('small'), ruler=document.createElement('span'), fill=document.createElement('span');
  button.type='button';button.className='compare-slot';button.dataset.compareArt=c.art;button.style.setProperty('--slot-color',palette[position]);button.onclick=()=>onSelect(i);
  view.className='compare-shape';view.setAttribute('aria-hidden','true');
  line.className='compare-names';name.textContent=c.name;ratio.className='compare-factor';line.append(name,ratio);
  measure.className='compare-dimension';ruler.className='compare-ruler';ruler.setAttribute('role','img');
  fill.className='compare-fill';ruler.append(fill);button.append(view,line,measure,ruler);grid.append(button);
  observer.observe(view);
  return [i,{button,view,ratio,measure,ruler,fill}];
 }
 function show(i,accurate,force=false){
  if(i<0)return;
  if(!force&&trueScale===accurate&&active===i)return;
  trueScale=accurate;active=i;
  if(force||!order.includes(i)){
   for(const e of slots.values())observer.unobserve(e.view);
   slots.clear();grid.replaceChildren();order=deckFor(cards,i);
   order.forEach((id,index)=>slots.set(...makeSlot(id,index)));
   invalidate();
  }
  drawRulers();
 }
 function positions(world){
  if(geometry)return geometry;
  const bounds=world.getBoundingClientRect();
  geometry=new Map();
  if(!bounds.width||board.hidden||!board.getClientRects().length)return geometry;
  for(const [i,e] of slots){
   const r=e.view.getBoundingClientRect();
   geometry.set(i,{x:r.left-bounds.left+r.width/2,y:r.top-bounds.top+r.height*.51,px:Math.min(r.width*.77,r.height*.83)});
  }
  return geometry;
 }
 return {show,positions,invalidate};
}
