// Continuous optical-bench projection. Scale is shared by all objects, never rounded to a waypoint.
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const blend=(a,b,x)=>a+(b-a)*x;
const ease=(lo,hi,x)=>{const t=clamp((x-lo)/(hi-lo),0,1);return t*t*(3-2*t)};
export const logAt=(cards,n)=>{
 const i=Math.floor(n),t=n-i;
 return blend(cards[i].pos,cards[Math.min(cards.length-1,i+1)].pos,t);
};
export function indexAt(cards,log){
 if(log<=cards[0].pos)return 0;
 for(let i=1;i<cards.length;i++)if(log<=cards[i].pos)return i-1+(log-cards[i-1].pos)/(cards[i].pos-cards[i-1].pos);
 return cards.length-1;
}
const angles=[-.36,2.78,-2.3,.87,-.94,1.98];
export function lensFrame(w,h,top,bottom){
 const cy=(top+bottom)*.5, cx=w*.5, ry=Math.max(32,(bottom-top)*.45),rx=Math.min(w*.43,ry*1.57);
 return {w,h,cx,cy,rx,ry,base:Math.min(rx*.74,ry*.78)};
}
export function place(c,index,log,truth,f){
 const {cx,cy,rx,ry,base}=f;
 const delta=c.pos-log;
 const adjusted=delta*blend(.58,1,truth);
 const size=c.len?base*10**adjusted:base*.26;
 // Fixed spokes preserve identities as the scale moves. Subpixel items enter
 // near the centre; oversized neighbours drift outward and leave the viewport.
 const phase=angles[index%angles.length]+.12*Math.sin(index*2.23);
 const dx=Math.cos(phase),dy=Math.sin(phase);
 const q=c.len?ease(-1.3,.12,adjusted):.08;
 const offset=.12+.51*q;
 const big=ease(.14,.73,adjusted);
 const spread=Math.max(0,size-base*1.13)*.68*big;
 const x=cx+dx*(rx*offset+spread), y=cy+dy*(ry*offset+spread);
 return {x,y,size,delta,marker:!c.len,visible: c.len ? adjusted<1.58&&size>=1.6 : log<c.pos+.92};
}
