export const PHASES=[1,2,3];
export const MAX_STAGE=8;
export function swapOrder(ids,a,b){const out=[...ids],i=out.indexOf(a),j=out.indexOf(b);if(i<0||j<0||i===j)return out;[out[i],out[j]]=[out[j],out[i]];return out;}
export const phasePeriod=p=>({1:4.8,2:6.85,3:8})[p]||4.8;
export function stageLayout(ids,aspect,gallery=false){
 const count=ids.length,portrait=aspect<.8,compact=aspect<1.15;
 if(gallery)return {targetY:1.55,width:Math.max(5.1,5.6*aspect),slots:ids.map(id=>({id,x:0,y:0,z:0}))};
 if(!count)return {targetY:1.3,width:Math.max(7.3,6*aspect),slots:[]};
 let cols=portrait?Math.min(2,count):count===4?2:count>6?4:count>4?3:count;
 // One floating character may use its own top tier, like an island.
 let rows=Math.ceil(count/cols),slots=[];
 if(portrait&&count===3){
  slots=[{id:ids[0],x:0,y:3.75,z:-.9},{id:ids[1],x:-1.55,y:0,z:.5},{id:ids[2],x:1.55,y:0,z:.5}];rows=2;
 }else{
  for(let r=0,start=0;r<rows;r++){
   const n=Math.min(cols,count-start),spacing=portrait?3.12:compact?2.7:3.18;
   for(let c=0;c<n;c++){slots.push({id:ids[start++],x:(c-(n-1)/2)*spacing,y:(rows-1-r)*4.10,z:rows>1?(r-(rows-1)/2)*.9:0})}
  }
 }
 let targetY=1.50+(rows-1)*2.05;
 let width=portrait?(cols===1?5.25:6.65):cols===1?Math.max(5.3,5.8*aspect):cols===2?Math.max(7.6,6.2*aspect):Math.max(cols===4?13.2:compact?9.4:11.0,(rows>1?8.6:6.2)*aspect);
 // Ensure vertically stacked figures fit even on wide/short displays.
 if(rows>1)width=Math.max(width,(rows*4.10+2.8)*aspect);
 return {targetY,width,slots};
}
