// A page may request playback before the browser grants audio activation.
// Reattempt inside the first genuine input event; a pending resume never
// owns the transport and cannot restart a session after an explicit stop.
export function createAutoplay({getContext,canStart,onStart,onError=()=>{}}){
 let waiting=false,generation=0;
 const complete=(epoch,ctx)=>{
  if(!waiting||epoch!==generation||!canStart()||ctx.state!=='running')return false;
  waiting=false;generation++;onStart(ctx);return true;
 };
 function attempt(gesture=false){
  if(!waiting||!canStart())return;
  const epoch=generation;
  try{
   const ctx=getContext();
   if(complete(epoch,ctx))return;
   Promise.resolve(ctx.resume()).then(()=>complete(epoch,ctx),err=>{if(waiting&&epoch===generation&&gesture)onError(err)});
  }catch(err){if(waiting&&epoch===generation&&gesture)onError(err)}
 }
 return {get waiting(){return waiting},arm(){waiting=true;generation++;attempt()},attempt,cancel(){waiting=false;generation++}};
}
