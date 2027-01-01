// A local, device-only feed of bands. The first card is random on every
// opening; editing a card saves that card under a stable ID, not a new copy.
export const COMBO_KEY='sprunki-combinations-v1';
const LAST_KEY='sprunki-opening-v1';
export function swipeDirection(dx,dy,min=48){
 return Math.abs(dy)>=min && Math.abs(dy)>Math.abs(dx)*1.25 ? (dy<0?1:-1):0;
}
export function createComboFeed({roles,storage,random=Math.random,makeId=()=>globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2)}){
 const known=new Set(roles),eligible=roles.filter(id=>id!=='black');
 let accessible=true;
 const read=key=>{try{return storage?.getItem(key)??null}catch{accessible=false;return null}};
 const write=(key,value)=>{try{if(!storage)throw Error();storage.setItem(key,value);return true}catch{accessible=false;return false}};
 const normalize=members=>{
  if(!Array.isArray(members))return [];
  const used=new Set(),out=[];
  for(const m of members){if(!m||!known.has(m.id)||used.has(m.id)||out.length>=8)continue;used.add(m.id);out.push({id:m.id,phase:[1,2,3].includes(m.phase)?m.phase:1})}
  return out;
 };
 const clone=c=>({id:c.id,members:c.members.map(m=>({...m}))});
 const signature=members=>members.map(m=>m.id).sort().join('|');
 let saved=[];
 try{const data=JSON.parse(read(COMBO_KEY)||'[]');if(Array.isArray(data)){const used=new Set();for(const c of data){if(!c||typeof c.id!=='string'||used.has(c.id)||!Array.isArray(c.members))continue;used.add(c.id);saved.push({id:c.id,members:normalize(c.members)})}}}catch{}
 function randomCard(avoid){
  let members=[];
  for(let trial=0;trial<10;trial++){
   const pool=[...eligible];members=[];while(pool.length&&members.length<3){const i=Math.min(pool.length-1,Math.floor(random()*pool.length));members.push({id:pool.splice(i,1)[0],phase:1})}
   if(signature(members)!==avoid)break;
  }
  if(signature(members)===avoid&&eligible.length>3){const replacement=eligible.find(id=>!members.some(m=>m.id===id));members[0]={id:replacement,phase:1}}
  return {id:makeId(),members};
 }
 const first=randomCard(read(LAST_KEY));write(LAST_KEY,signature(first.members));
 const entries=[first,...saved.map(clone)];let index=0;
 const isSaved=id=>saved.some(c=>c.id===id);
 function persist(){return write(COMBO_KEY,JSON.stringify(saved))}
 function save(members=entries[index].members){
  const c={id:entries[index].id,members:normalize(members)};entries[index]=c;
  const old=saved.findIndex(x=>x.id===c.id);
  if(old<0)saved.push(clone(c));else saved[old]=clone(c);
  return persist();
 }
 return {
  get current(){return clone(entries[index])},get index(){return index},get total(){return entries.length},get saved(){return saved.map(clone)},get isSaved(){return isSaved(entries[index].id)},get storageOK(){return accessible},
  move(direction){if(direction<0){if(index===0)return null;index--}else if(direction>0){if(index===entries.length-1)entries.push(randomCard(signature(entries[index].members)));index++}else return null;return clone(entries[index])},
  random(){entries.push(randomCard(signature(entries[index].members)));index=entries.length-1;return clone(entries[index])},
  load(id){const i=entries.findIndex(c=>c.id===id);if(i<0||!isSaved(id))return null;index=i;return clone(entries[index])},
  save,
  remove(id){const i=saved.findIndex(c=>c.id===id);if(i<0)return false;saved.splice(i,1);return persist()}
 };
}
