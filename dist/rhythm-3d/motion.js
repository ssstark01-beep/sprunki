// Read amplitude envelopes from the project's already supplied sound buffers.
// Nothing is synthesized or inferred from a missing recording.
const RATE=50, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export function analyzeDrive(samples,sampleRate){
 const n=Math.max(2,Math.ceil(samples.length/sampleRate*RATE)),rms=new Float32Array(n);
 for(let i=0;i<n;i++){
  let from=Math.floor(i*sampleRate/RATE),to=Math.min(samples.length,Math.floor((i+1)*sampleRate/RATE)),sum=0;
  for(let j=from;j<to;j++)sum+=samples[j]*samples[j];
  rms[i]=Math.sqrt(sum/Math.max(1,to-from));
 }
 const sorted=Array.from(rms).sort((a,b)=>a-b),ref=Math.max(.001,sorted[Math.floor((n-1)*.9)]);
 const level=new Float32Array(n),hit=new Float32Array(n);
 for(let i=0;i<n;i++){
  let q=(k)=>rms[((k%n)+n)%n]/ref;
  level[i]=clamp((q(i-1)+2*q(i)+q(i+1))/4);
  const attack=Math.max(0,q(i)-.48*q(i-2)-.52*q(i-4));
  hit[i]=clamp(attack*1.5+q(i)*.14);
 }
 return {level,hit,duration:samples.length/sampleRate};
}
export function driveAt(d,t){
 if(!d||!Number.isFinite(t)||t<0)return {level:0,hit:0};
 const p=(t%d.duration)/d.duration*d.level.length, i=Math.floor(p)%d.level.length, j=(i+1)%d.level.length,k=p%1;
 return {level:d.level[i]*(1-k)+d.level[j]*k,hit:d.hit[i]*(1-k)+d.hit[j]*k};
}
const mix=(x,y,w)=>x+(y-x)*w;
export function smoothDrive(before,after,dt){
 const step=(a,b,attack,release)=>mix(a,b,1-Math.exp(-Math.max(0,dt)/(b>a?attack:release)));
 return {level:step(before.level,after.level,.065,.16),hit:step(before.hit,after.hit,.035,.12)};
}
const TAU=2*Math.PI;
function blink(t,offset){const p=((t+offset)%4.37+4.37)%4.37;return 1-.92*Math.exp(-Math.pow((p-3.95)/.08,2))}
export function rolePose(id,t,beat,drive,perform,reduced=false){
 const e=perform?clamp(drive.level):0,hit=perform?clamp(drive.hit):0, b=perform?beat:0, moving=reduced?0:1, sway=Math.sin(b*Math.PI/2);
 if(reduced)return {lift:0,bodyZ:0,headX:0,headY:0,headZ:0,mouth:1,eyes:1,rayZ:0,rayScale:1,antennaLeft:0,antennaRight:0,headLift:0};
 if(id==='mr-sun'){
  // Floating radiant character, slow breathing and a sweeping sunburst.
  return {lift:moving*(.045*Math.sin(t*1.65)+e*.085*Math.sin(b*Math.PI/2+.75)),bodyZ:.025*Math.sin(t*.8)+e*.075*sway,headX:0,headY:.035*Math.sin(t*.68),headZ:0,rayZ:.045*Math.sin(t*.84)+e*.17*Math.sin(b*Math.PI/4),rayScale:1+e*.055+.012*Math.sin(t*2),mouth:.84+e*.42,eyes:blink(t,.7),antennaLeft:0,antennaRight:0,headLift:0};
 }
 if(id==='funbot'){
  // Robot is planted. Short attacks compress the neck, bob the head, and flex the antennae.
  const direction=Math.sin(b*Math.PI+.65), snap=hit*(.7+.3*Math.abs(direction));
  return {lift:0,bodyZ:0,headLift:-snap*.105,headX:snap*.20,headY:e*.09*Math.sin(b*Math.PI/2)+.022*Math.sin(t*1.1),headZ:snap*.16*direction,rayZ:0,rayScale:1,mouth:.86+hit*.45,eyes:Math.max(.15,blink(t,2.1)*(1-.24*hit)),antennaLeft:-snap*.28+.025*Math.sin(t*2.3),antennaRight:snap*.28+.025*Math.sin(t*2.3+.8)};
 }
 if(id==='durple'){
  // The horned singer bends into longer musical phrases, not short hops.
  const bend=(.035+e*.11)*Math.sin(b*Math.PI/3+.45);
  return {lift:0,bodyZ:bend,headLift:0,headX:-e*.13,headY:e*.12*Math.sin(b*Math.PI/3),headZ:-bend*.75,rayZ:0,rayScale:1,mouth:.65+e*.48,eyes:Math.max(.18,blink(t,1.4)*(.88-.22*e)),antennaLeft:0,antennaRight:0};
 }
 if(id==='gray'){
  // Reserved and sleepy: almost stationary body, small head turns and a slow blink.
  return {lift:0,bodyZ:.018*Math.sin(t*.9),headLift:0,headX:hit*.075,headY:e*.13*Math.sin(b*Math.PI/4),headZ:e*.05*Math.sin(b*Math.PI/2),rayZ:0,rayScale:1,mouth:.84+e*.20,eyes:Math.max(.12,blink(t,2.7)*(.94-.18*e)),antennaLeft:0,antennaRight:0};
 }
 if(id==='jevin'){
  // Hooded bass performer: long understated nod and measured rocking.
  const rocking=e*Math.sin(b*Math.PI/4);
  return {lift:0,bodyZ:rocking*.055,headLift:-e*.036,headX:e*.15*(.6+.4*Math.sin(b*Math.PI/2)),headY:.05*Math.sin(t*.65),headZ:-rocking*.07,rayZ:0,rayScale:1,mouth:.75+e*.26,eyes:Math.max(.13,blink(t,.25)*(.96-.16*e)),antennaLeft:0,antennaRight:0};
 }
 // Distinct physical movement profiles for the remaining original-role family.
 const profiles={
  oren:[.04,.10,.16,.04,.07,.08,.22,.14,.7,1.2],
  raddy:[.01,.10,.28,.06,.045,.16,.06,.38,1.9,.9],
  clukr:[0,.016,.18,.05,.035,.02,0,.55,2.7,1.0],
  vineria:[.025,.16,.06,.15,.045,.09,.14,.12,.4,1.4],
  brud:[0,.065,.13,.10,.09,.12,0,.09,2.4,.76],
  garnold:[0,.012,.24,.035,.04,.03,0,.03,3.2,1.1],
  owakcx:[.035,.12,.19,.17,.09,.20,0,.10,3.6,1.6],
  sky:[.04,.075,.09,.12,.035,.07,.12,.18,.25,1.2],
  'mr-tree':[0,.045,.04,.025,.012,.02,0,.06,1.5,.55],
  tunner:[0,.055,.075,.12,.035,.045,0,.06,2.8,.80],
  'mr-fun-computer':[0,0,.025,.07,.025,.035,0,.65,1.75,.9],
  wenda:[.015,.105,.065,.15,.04,.095,0,.07,3.05,1.25],
  pinki:[.032,.078,.075,.093,.03,.08,.23,.09,.85,1.15],
  black:[0,.012,.075,.045,.015,.025,0,0,4.0,.64]
 };
 if(profiles[id]){
  const [hop,rock,nod,turn,flex,roll,ears,spin,offset,speed]=profiles[id];
  const phrase=Math.sin(b*Math.PI/2+offset),slow=Math.sin(t*.9*speed+offset),attack=hit*(.8+.2*Math.sin(b*Math.PI));
  return {lift:hop*(e*.8+attack*.2)*Math.abs(phrase),bodyZ:rock*(.14*slow+e*.86*phrase),headLift:-flex*attack,headX:nod*attack,headY:turn*(.16*slow+e*.84*Math.sin(b*Math.PI/3+offset)),headZ:roll*e*Math.sin(b*Math.PI+offset),mouth:.72+e*(id==='tunner'?.85:.55),eyes:blink(t,offset)*(.96-hit*.16),rayZ:spin*(attack*.6+e*.24*Math.sin(b*Math.PI)),rayScale:1+e*.025,antennaLeft:-ears*(e*.6+attack*.4)+.018*slow,antennaRight:ears*(e*.6+attack*.4)-.018*slow};
 }
 // Simon sings: a grounded torso, smooth side sways, independent jaw and eye expression.
 const breathe=.016*Math.sin(t*1.7), phrasing=(.55+.45*Math.sin(b*Math.PI/2+.6))*e;
 return {lift:0,bodyZ:breathe+phrasing*.095*Math.sin(b*Math.PI/2),headLift:e*.025,headX:-e*.065+hit*.035,headY:.025*Math.sin(t)+phrasing*.12*Math.sin(b*Math.PI/2+.3),headZ:-e*.095*Math.sin(b*Math.PI/2+.6),mouth:.37+e*1.18,eyes:Math.max(.1,blink(t,3.4)*(1-.21*e)),rayZ:0,rayScale:1,antennaLeft:-e*.09+.035*Math.sin(t*2.3),antennaRight:e*.09+.035*Math.sin(t*2.3+.6)};
}
