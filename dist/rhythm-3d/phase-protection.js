// Horror phases are covered by default. Grants exist only for one role,
// one current phase in memory, never in storage or a URL.
export const protectedPhase=p=>p===2||p===3;
export function createPhaseProtection(){
 const unlocked=new Map();
 return {
  isMasked:(id,p)=>protectedPhase(p)&&unlocked.get(id)!==p,
  reveal(id,p){if(protectedPhase(p))unlocked.set(id,p)},
  lock(id){unlocked.delete(id)},
  lockAll(){const ids=[...unlocked.keys()];unlocked.clear();return ids}
 }
}
export const phaseAsset=(id,p)=> (p===3?'definitive-':'original-')+id+'-phase'+p;
export const portraitPath=(id,p,masked=true)=>p===1?'assets/portraits/'+id+'.svg':masked?'assets/mosaic/'+id+'-p'+p+'.svg':'../assets/'+phaseAsset(id,p)+'.png';
