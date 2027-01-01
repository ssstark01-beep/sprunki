import * as T from './vendor/three.module.min.js';
import {analyzeDrive,driveAt,smoothDrive,rolePose} from './motion.js?v=6';
import {PHASES,MAX_STAGE,phasePeriod,stageLayout,swapOrder} from './stage-layout.js?v=11';
import {createConcert} from './concert-scene.js?v=5';
import {THEMES,createWorlds} from './stage-worlds.js?v=5';
import {MORE_ROLES,makeClassic} from './classic-models.js?v=10';
import {createComboFeed,swipeDirection} from './combinations.js?v=12';
import {createPhaseProtection,protectedPhase,phaseAsset,portraitPath} from './phase-protection.js?v=11';
import {createAutoplay} from './autoplay.js?v=8';
const $=id=>document.getElementById(id);
const roles=[
 {id:'mr-sun',name:'太阳先生',en:'Mr. Sun',color:'#ffcc55',kind:'melody'},
 {id:'funbot',name:'快乐机器人',en:'Fun Bot',color:'#76eaf0',kind:'beat'},
 {id:'simon',name:'西蒙',en:'Simon',color:'#d9ed64',kind:'voice'},
 {id:'durple',name:'德普尔',en:'Durple',color:'#d990ff',kind:'melody'},
 {id:'gray',name:'格雷',en:'Gray',color:'#bec8df',kind:'voice'},
 {id:'jevin',name:'杰文',en:'Jevin',color:'#88a7ff',kind:'voice'},
 ...MORE_ROLES
];
const roleById=Object.fromEntries(roles.map(r=>[r.id,r]));
let savedTheme='concert';try{const saved=localStorage.getItem('sprunki-stage-world');if(THEMES[saved])savedTheme=saved}catch{}
let comboStorage;try{comboStorage=localStorage}catch{}
const combos=createComboFeed({roles:roles.map(r=>r.id),storage:comboStorage});
const state={mode:'stage',theme:savedTheme,phases:Object.fromEntries(roles.map(r=>[r.id,1])),onStage:new Set(combos.current.members.map(r=>r.id)),focus:combos.current.members[0]?.id||'mr-sun',active:new Set(),playing:false,loading:false,muted:false,twoD:false,angle:0,pitch:.20};
const phaseOf=id=>state.phases[id];
const silent=(id,p=phaseOf(id))=>id==='black'&&p===1;
const protection=createPhaseProtection();
const masked=(id,p=phaseOf(id))=>protection.isMasked(id,p);
const url=(id,phase,ext)=>{if(!PHASES.includes(phase)||!roleById[id])throw Error('Unknown role or phase');return ext==='wav'?'../assets/audio/'+phaseAsset(id,phase)+'-1.wav':portraitPath(id,phase,masked(id,phase))};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let ctx=null,master=null,origin=0,sources=new Map(),serial=0,bufferCache=new Map(),bufferJobs=new Map(),pending=new Map();
function ensureAudio(){
 if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error('浏览器不支持音频');ctx=new C();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination)}
 return ctx;
}
const autoplay=createAutoplay({
 getContext:ensureAudio,
 canStart:()=>state.mode==='stage'&&!document.hidden&&state.onStage.size>0,
 onStart:()=>{if(state.playing||state.loading)return;state.active=new Set(state.onStage);serial++;origin=ctx.currentTime+.045;state.playing=true;state.loading=false;syncMix()},
 onError:()=>toast('浏览器暂未允许播放，轻点舞台再试')
});
function armStageAutoplay(){
 if(state.mode!=='stage'||!state.onStage.size)return;
 state.active=new Set(state.onStage);autoplay.arm();updateTransport();renderControls();
 // Load only the actual default ensemble while audio activation is pending.
 // A failed preload does not become a permanent failure; loadTrack retries.
 if(ctx)for(const id of state.onStage)if(!silent(id))getBuffer(id,phaseOf(id)).catch(()=>{});
}
const wanted=()=>state.mode==='gallery'?new Set([state.focus]):new Set([...state.active].filter(id=>state.onStage.has(id)));
function toast(msg){$('toast').textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').textContent='',2700)}
function releaseTrack(id){
 const entry=sources.get(id);if(!entry)return;sources.delete(id);
 try{entry.gain.gain.setTargetAtTime(0,ctx.currentTime,.018);entry.source.stop(ctx.currentTime+.085)}catch{}
 entry.source.onended=()=>{try{entry.source.disconnect();entry.gain.disconnect()}catch{}};
}
function stopAudio(){
 autoplay.cancel();serial++;state.playing=false;state.loading=false;pending.clear();
 for(const id of [...sources.keys()])releaseTrack(id);
 document.querySelectorAll('.beats i').forEach(x=>x.classList.remove('on'));updateTransport();renderControls();
}
async function getBuffer(id,phase){
 const key=id+phase;if(bufferCache.has(key))return bufferCache.get(key);if(bufferJobs.has(key))return bufferJobs.get(key);
 const job=(async()=>{
  const response=await fetch(url(id,phase,'wav'));if(!response.ok)throw Error('音轨暂不可用');
  const buffer=await ctx.decodeAudioData(await response.arrayBuffer());
  // Each phase retains its supplied audio and its own project loop period.
  const cycle=phasePeriod(phase),slots=Math.max(1,Math.round(buffer.duration/cycle)),length=Math.round(cycle*slots*buffer.sampleRate);
  const out=ctx.createBuffer(1,length,buffer.sampleRate),a=buffer.getChannelData(0),b=out.getChannelData(0);
  for(let i=0;i<a.length;i++)b[i%length]+=a[i]*Math.min(1,(a.length-i)/Math.max(2,buffer.sampleRate*.018));
  let peak=0;for(let i=0;i<b.length;i++)peak=Math.max(peak,Math.abs(b[i]));
  if(peak>.98)for(let i=0;i<b.length;i++)b[i]*=.98/peak;
  const result={buffer:out,drive:analyzeDrive(b,out.sampleRate)};
  bufferCache.set(key,result);return result;
 })();bufferJobs.set(key,job);try{return await job}finally{bufferJobs.delete(key)}
}
function setMaster(){
 if(!ctx||!master)return;const count=Math.max(1,sources.size);
 master.gain.setTargetAtTime(state.muted?0:Math.min(.72,.88/count),ctx.currentTime,.035)
}
async function loadTrack(id){
 const phase=phaseOf(id),token=Symbol(id),run=serial;pending.set(id,{phase,token});renderControls();
 try{
  const entry=await getBuffer(id,phase);
  if(run!==serial||!state.playing||pending.get(id)?.token!==token||!wanted().has(id)||phaseOf(id)!==phase)return;
  pending.delete(id);releaseTrack(id);
  const now=ctx.currentTime+.045,offset=Math.max(0,now-origin)%entry.buffer.duration;
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=entry.buffer;source.loop=true;gain.gain.value=0;source.connect(gain);gain.connect(master);
  source.start(now,offset);gain.gain.setTargetAtTime(1,now,.025);
  sources.set(id,{source,gain,drive:entry.drive,phase,start:now,offset});
  setMaster();renderControls();updateTransport();
 }catch(err){if(run!==serial||pending.get(id)?.token!==token)return;pending.delete(id);toast(roleById[id].name+' 音轨暂不可用');console.warn(err.message);if(state.mode==='gallery')stopAudio();else{state.active.delete(id);if(!state.active.size)stopAudio();else syncMix()}}
}
function syncMix(){
 if(!state.playing||!ctx)return;const desired=wanted();
 for(const [id,p] of [...pending])if(!desired.has(id)||p.phase!==phaseOf(id))pending.delete(id);
 for(const [id,entry] of [...sources])if(!desired.has(id)||entry.phase!==phaseOf(id))releaseTrack(id);
 for(const id of desired)if(!silent(id)&&!sources.has(id)&&!pending.has(id))loadTrack(id);
 setMaster();renderControls();updateTransport();
}
async function startAudio(){
 if(state.mode==='inventory')return;
 if(state.mode==='stage'){
  if(!state.onStage.size){toast('先从左边添加伙伴');return}
  if(!state.active.size)state.active=new Set(state.onStage)
 }
 stopAudio();const ticket=++serial;state.loading=true;updateTransport();renderControls();
 try{
  ensureAudio();
  await ctx.resume();if(ticket!==serial)return;
  origin=ctx.currentTime+.045;state.loading=false;state.playing=true;syncMix();
 }catch(err){if(ticket===serial){stopAudio();toast('音乐没准备好，点播放再试一次');console.warn(err.message)}}
}
function updateTransport(){
 const desired=wanted(),mixPhases=new Set([...desired].map(phaseOf)),count=sources.size,quiet=[...desired].filter(id=>silent(id)).length;
 $('beat-label').textContent=state.playing?(pending.size?'加载 '+pending.size+' 人 · '+count+' 演奏':quiet&&!count?'此阶段无独立音轨':quiet?count+' 人演奏 · '+quiet+' 人静默':mixPhases.size>1?'混合阶段 · '+count+' 人':count+' 人 · 正在演奏'):state.loading?'准备中':autoplay.waiting?'轻点舞台，开启合奏':'点人物打开操作';
 $('all').disabled=!state.onStage.size;$('all-pause').disabled=!state.playing&&!state.loading&&!autoplay.waiting;
}
let menuId=null,menuAnchor=null;
const menuPlaying=id=>state.mode==='gallery'?state.focus===id&&(state.playing||state.loading):state.active.has(id)&&(state.playing||state.loading);
function closeRoleMenu(){if(menuId){const b=$('stage-actions').querySelector('[data-role="'+menuId+'"] button');b?.setAttribute('aria-expanded','false')}menuId=null;menuAnchor=null;$('role-menu').hidden=true;delete $('scene').dataset.menuRole;}
function closeEnsemble(){ $('ensemble-menu').hidden=true;$('all').setAttribute('aria-expanded','false') }
function positionRoleMenu(){
 if(!menuId||$('role-menu').hidden)return;
 const el=$('role-menu'),sceneRect=$('scene').getBoundingClientRect(),side=$('role-list').closest('aside').offsetWidth,w=el.offsetWidth,h=el.offsetHeight;
 const a=menuAnchor||{x:sceneRect.left+side+(sceneRect.width-side)/2,y:sceneRect.top+sceneRect.height*.36};
 if(matchMedia('(max-width:680px)').matches){el.style.removeProperty('left');el.style.removeProperty('top');return}
 const x=a.x-sceneRect.left,y=a.y-sceneRect.top;
 const left=x+w+24<sceneRect.width?x+20:x-w-20;
 el.style.left=Math.max(side+12,Math.min(sceneRect.width-w-12,left))+'px';
 el.style.top=Math.max(10,Math.min(sceneRect.height-h-(state.mode==='stage'?120:70),y-h*.38))+'px';
}
function renderRoleMenu(){
 if(!menuId)return;
 const id=menuId,r=roleById[id],p=phaseOf(id),running=menuPlaying(id),live=sources.get(id),g=$('role-menu');
 if(state.mode==='stage'&&!state.onStage.has(id)){closeRoleMenu();return}
 g.style.setProperty('--role-color',r.color);$('menu-name').textContent=r.name;
 const avatar=url(id,p,'png');if($('menu-avatar').getAttribute('src')!==avatar)$('menu-avatar').src=avatar;
 $('menu-status').textContent='阶段 '+p+(masked(id)?' · 已遮挡':'')+' · '+(silent(id)?'无独立音轨':pending.has(id)?'加载中':live?'演奏中':'已暂停');
 $('menu-play').disabled=silent(id);
 $('menu-play-icon').textContent=silent(id)?'○':running?'Ⅱ':'▶';
 $('menu-play-label').textContent=silent(id)?'该阶段无独立音轨':running?'暂停演奏':'播放音乐';
 $('menu-remove').hidden=state.mode!=='stage';
 const phases=$('menu-phases');
 if(phases.dataset.role!==id){phases.dataset.role=id;phases.replaceChildren();for(const n of PHASES){
  const b=document.createElement('button');b.className='menu-phase';b.dataset.phase=n;
  // Always mask unselected horror-phase previews, even when another phase is revealed.
  b.innerHTML='<img alt="" src="'+portraitPath(id,n,true)+'"><span>阶段 '+n+(protectedPhase(n)?' ▦':'')+'</span>';b.onclick=()=>setPhase(id,n);phases.append(b)
 }}
 for(const b of phases.children){b.setAttribute('aria-pressed',String(Number(b.dataset.phase)===p));b.setAttribute('aria-label','阶段 '+b.dataset.phase+(protectedPhase(Number(b.dataset.phase))?'，恐怖造型默认遮挡':''))}
 $('phase-protection').hidden=!protectedPhase(p);
 $('mask-hint').textContent=masked(id)?'恐怖阶段 · 默认马赛克遮挡':'恐怖阶段 · 原样已显示';
 $('mask-label').textContent=masked(id)?'解除马赛克':'恢复马赛克';
}
function openRoleMenu(id,anchor){
 if(!roleById[id]||(state.mode==='stage'&&!state.onStage.has(id)))return;
 closeCombos();closeEnsemble();setThemePanel(false);closeRoleMenu();
 menuId=id;menuAnchor=anchor;$('scene').dataset.menuRole=id;$('role-menu').hidden=false;
 $('stage-actions').querySelector('[data-role="'+id+'"] button')?.setAttribute('aria-expanded','true');
 renderRoleMenu();positionRoleMenu();
}
$('menu-close').onclick=closeRoleMenu;
function updateMask(id,reveal){if(!protectedPhase(phaseOf(id)))return;if(reveal)protection.reveal(id,phaseOf(id));else protection.lock(id);replaceModel(id);renderControls();positionRoleMenu();}
$('mask-toggle').onclick=()=>{if(menuId)updateMask(menuId,masked(menuId))};
function relockAll(){for(const id of protection.lockAll())replaceModel(id);renderControls()}
$('menu-play').onclick=()=>{if(menuId&&!silent(menuId)){const id=menuId;closeRoleMenu();selectRole(id)}};
$('menu-remove').onclick=()=>{if(menuId&&state.mode==='stage'){const id=menuId;closeRoleMenu();toggleMember(id)}};
$('all').onclick=()=>{if(!$('ensemble-menu').hidden){closeEnsemble();return}closeCombos();closeRoleMenu();setThemePanel(false);$('ensemble-menu').hidden=false;$('all').setAttribute('aria-expanded','true');updateTransport()};
$('ensemble-close').onclick=closeEnsemble;
$('all-play').onclick=()=>{closeEnsemble();if(!state.onStage.size)return;state.active=new Set(state.onStage);renderControls();if(state.playing)syncMix();else if(!state.loading)startAudio()};
$('all-pause').onclick=()=>{closeEnsemble();state.active.clear();stopAudio()};
document.addEventListener('pointerdown',e=>{if(menuId&&!$('role-menu').contains(e.target)&&!e.target.closest('.role-name,.fallback-tap'))closeRoleMenu();if(!$('ensemble-menu').hidden&&!$('ensemble-menu').contains(e.target)&&!$('all').contains(e.target))closeEnsemble()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeRoleMenu();closeEnsemble()}});
window.addEventListener('resize',positionRoleMenu);
function selectRole(id){
 if(state.mode==='gallery'){
  if(id===state.focus){if(!state.playing&&!state.loading)startAudio();else stopAudio();return}
  relockAll();state.focus=id;state.angle=0;renderControls();refreshPlacement();if(state.playing)syncMix();return;
 }
 if(!state.onStage.has(id))return;
 const running=state.playing||state.loading;
 if(!running){state.active=new Set([id]);renderControls();startAudio();return}
 if(state.active.has(id))state.active.delete(id);else state.active.add(id);
 renderControls();
 if(!state.active.size)stopAudio();else if(state.playing)syncMix();
}
function toggleMember(id){
 if(state.mode==='gallery'){closeRoleMenu();if(id!==state.focus){relockAll();state.focus=id;state.angle=0;renderControls();refreshPlacement();if(state.playing)syncMix()}return}
 if(state.onStage.has(id)){
  if(menuId===id)closeRoleMenu();if(!masked(id)&&protectedPhase(phaseOf(id))){protection.lock(id);replaceModel(id)}state.onStage.delete(id);state.active.delete(id);toast(roleById[id].name+' 离开舞台');
  if(!state.active.size&&(state.playing||state.loading||autoplay.waiting))stopAudio();else if(state.playing)syncMix();
 }else{
  if(state.onStage.size>=MAX_STAGE){toast('舞台已满，先请一位伙伴休息');return}
  state.onStage.add(id);if(state.playing||state.loading||autoplay.waiting)state.active.add(id);
  toast(roleById[id].name+' 加入舞台');if(state.playing)syncMix();
 }
 state.angle=0;refreshPlacement();renderControls();updateTransport();saveComposition();
}
function setPhase(id,p){
 if(!PHASES.includes(p)||phaseOf(id)===p)return;protection.lock(id);state.phases[id]=p;
 replaceModel(id);renderControls();positionRoleMenu();if(state.playing)syncMix();
 toast(roleById[id].name+' · 阶段 '+p+(silent(id)?' · 无独立音轨':''));if(state.mode==='stage')saveComposition();
}
function mode(m){
 if(state.mode===m)return;closeCombos();closeRoleMenu();closeEnsemble();relockAll();stopAudio();state.mode=m;if(m==='stage')restoreComposition(combos.current);state.angle=0;state.pitch=.2;
 document.querySelectorAll('.tab').forEach(b=>{const s=b.dataset.mode===m;b.classList.toggle('selected',s);b.setAttribute('aria-pressed',s)});
 $('inventory').hidden=m!=='inventory';$('experience').hidden=m==='inventory';$('scene').classList.toggle('gallery-mode',m==='gallery');
 if(m==='inventory'){loadInventory();return;}
 $('scene-label').textContent=m==='stage'?'音乐舞台':'立体图鉴';
 $('scene-title').textContent=m==='stage'?'一起演奏！':roleById[state.focus].name;
 $('scene-hint').textContent=m==='stage'?'↑ 上滑下一组 · ↓ 下滑上一组':'点人物打开菜单 · 拖动看全身';
 $('all').hidden=m==='gallery';renderControls();refreshPlacement();updateTransport();applyTheme();renderComboNav();if(m==='stage')armStageAutoplay();
}
function stageMembers(){return [...state.onStage].map(id=>({id,phase:phaseOf(id)}))}
function closeCombos(){$('combo-panel').hidden=true;$('combo-library').setAttribute('aria-expanded','false')}
function renderComboNav(){
 $('combo-nav').hidden=state.mode!=='stage';$('combo-prev').disabled=combos.index===0;
 $('combo-number').textContent='组合 '+(combos.index+1)+(combos.isSaved?(combos.storageOK?' · 已保存':' · 本次会话'):'');
 $('combo-saved').textContent='我的组合 · '+combos.saved.length;
 $('combo-storage').textContent=combos.storageOK?'保存在本机浏览器 · '+combos.saved.length+' 组':'浏览器无法写入本地存储，本次会话仍可使用';
 $('combo-save').disabled=combos.isSaved;
 $('combo-save').textContent=combos.isSaved?'✓ 已保存':'♡ 保存当前';
 if(!$('combo-panel').hidden)renderComboList()
}
function renderComboList(){
 const list=$('combo-list');list.replaceChildren();
 if(!combos.saved.length){const p=document.createElement('p');p.className='combo-empty';p.textContent='还没有组合，调整舞台后会自动保存在这里。';list.append(p);return}
 for(const [i,c] of combos.saved.entries()){
  const row=document.createElement('div');row.className='combo-row';
  const open=document.createElement('button');open.className='combo-open';open.dataset.comboId=c.id;
  open.setAttribute('aria-current',String(c.id===combos.current.id));
  const pics=document.createElement('span');pics.className='combo-pics';
  for(const m of c.members.slice(0,4)){const im=document.createElement('img');im.alt='';im.src=portraitPath(m.id,m.phase,true);pics.append(im)}
  const label=document.createElement('span');label.className='combo-label';const n=document.createElement('strong');n.textContent='我的组合 '+(i+1);const d=document.createElement('small');d.textContent=c.members.map(m=>roleById[m.id].name+' P'+m.phase).join(' · ')||'空舞台';label.append(n,d);open.append(pics,label);
  open.onclick=()=>{const selected=combos.load(c.id);if(selected)applyComposition(selected)};
  const del=document.createElement('button');del.className='combo-delete';del.textContent='×';del.setAttribute('aria-label','删除我的组合 '+(i+1));del.onclick=()=>{combos.remove(c.id);renderComboNav();toast('已从我的组合移除')};row.append(open,del);list.append(row)
 }
}
function saveComposition(){if(state.mode!=='stage')return;const ok=combos.save(stageMembers());renderComboNav();if(!ok)toast('本地保存失败，当前组合仍可使用')}
function restoreComposition(card){
 const next=Object.fromEntries(roles.map(r=>[r.id,1]));
 for(const m of card.members)next[m.id]=m.phase;
 for(const r of roles){const changed=state.phases[r.id]!==next[r.id];state.phases[r.id]=next[r.id];if(changed)replaceModel(r.id)}
 state.onStage=new Set(card.members.map(m=>m.id));state.active=new Set(state.onStage);
}
function applyComposition(card,direction=0){
 if(state.mode!=='stage'||!card)return;
 closeCombos();closeRoleMenu();closeEnsemble();setThemePanel(false);stopAudio();relockAll();restoreComposition(card);
 state.angle=0;state.pitch=.2;refreshPlacement();renderControls();renderComboNav();updateTransport();
 // Transition after changing card; reduced-motion users get an immediate swap.
 const canvas=$('render'),fallback=$('fallback');
 if(!reduced.matches){for(const el of [canvas,fallback]){el.classList.remove('combo-in','combo-in-reverse');void el.offsetWidth;el.classList.add(direction<0?'combo-in-reverse':'combo-in')}}
 armStageAutoplay();toast('组合 '+(combos.index+1)+(combos.isSaved?' · 已保存':' · 随机'))
}
function navigateCombo(direction){if(state.mode!=='stage')return;const c=combos.move(direction);if(c)applyComposition(c,direction);else toast('已经是第一组')}
$('combo-prev').onclick=()=>navigateCombo(-1);$('combo-next').onclick=()=>navigateCombo(1);
$('combo-library').onclick=()=>{const panel=$('combo-panel');if(!panel.hidden){closeCombos();return}closeRoleMenu();closeEnsemble();setThemePanel(false);panel.hidden=false;$('combo-library').setAttribute('aria-expanded','true');renderComboNav()};
$('combo-close').onclick=closeCombos;
$('combo-save').onclick=()=>{saveComposition();toast(combos.storageOK?'已保存到我的组合':'无法保存到本机')};
$('combo-random').onclick=()=>applyComposition(combos.random(),1);
document.addEventListener('pointerdown',e=>{if(!$('combo-panel').hidden&&!$('combo-panel').contains(e.target)&&!$('combo-library').contains(e.target))closeCombos()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCombos()});
function setThemePanel(open){if(open){closeCombos();closeRoleMenu();closeEnsemble()}$('theme-panel').hidden=!open;$('theme-switch').setAttribute('aria-expanded',String(open))}
function applyTheme(){
 const gallery=state.mode==='gallery',id=gallery?'concert':state.theme,theme=THEMES[id];
 $('theme-switch').hidden=state.mode!=='stage';if(state.mode!=='stage')setThemePanel(false);
 $('theme-icon').textContent=THEMES[state.theme].icon;$('theme-name').textContent=THEMES[state.theme].name;
 $('scene').dataset.theme=id;$('scene').style.background='linear-gradient(180deg,'+theme.gradient.join(',')+')';
 for(const b of $('theme-options').children)b.setAttribute('aria-pressed',String(b.dataset.theme===state.theme));
 if(worlds){worlds.select(id);worlds.updateLayout(layout,gallery);venue?.setTheme(id,theme.deck)}
}
function chooseTheme(id){
 if(!THEMES[id])return;state.theme=id;try{localStorage.setItem('sprunki-stage-world',id)}catch{}
 applyTheme();setThemePanel(false);toast(THEMES[id].name);
}
function buildThemeMenu(){
 $('theme-options').innerHTML=Object.entries(THEMES).map(([id,t])=>'<button class="theme-choice theme-'+id+'" data-theme="'+id+'" aria-pressed="false"><div class="theme-picture" style="--theme-top:'+t.gradient[0]+';--theme-bottom:'+t.gradient[2]+'"><span>'+t.icon+'</span></div><strong>'+t.name+'</strong></button>').join('');
 $('theme-options').querySelectorAll('button').forEach(b=>b.onclick=()=>chooseTheme(b.dataset.theme));
 $('theme-switch').onclick=()=>setThemePanel($('theme-panel').hidden);$('theme-close').onclick=()=>setThemePanel(false);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')setThemePanel(false)});
 document.addEventListener('pointerdown',e=>{if(!$('theme-panel').hidden&&!$('theme-panel').contains(e.target)&&!$('theme-switch').contains(e.target))setThemePanel(false)});
}
let rosterQuery='';$('roster-search').oninput=e=>{rosterQuery=e.target.value.trim().toLowerCase();renderControls()};
function renderControls(){
 const action=$('stage-actions'),list=$('role-list');
 if(!list.children.length){
  for(const r of roles){
   const b=document.createElement('button');b.className='roster-item';b.dataset.role=r.id;b.style.setProperty('--accent',r.color);
   b.innerHTML='<img alt="" loading="lazy"><span class="roster-label"><strong>'+r.name+'</strong><small>'+r.en+'</small></span><span class="membership" aria-hidden="true">+</span>';b.onclick=()=>toggleMember(r.id);list.append(b);
   const g=document.createElement('div');g.className='stage-role';g.dataset.role=r.id;g.style.setProperty('--accent',r.color);
   g.innerHTML='<button class="role-name" data-role="'+r.id+'" aria-expanded="false"><i class="role-dot" aria-hidden="true"></i><span>'+r.name+'</span><small class="role-stage"></small></button>';
   g.querySelector('button').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect();openRoleMenu(r.id,{x:rect.left+rect.width/2,y:rect.top})};action.append(g);
  }
 }
 const isGallery=state.mode==='gallery',playing=state.playing||state.loading;
 $('scene').dataset.dense=String(!isGallery&&state.onStage.size>=7);
 action.hidden=state.twoD;
 $('stage-count').textContent=isGallery?roles.length+' 人':state.onStage.size+'/'+Math.min(MAX_STAGE,roles.length);
 $('sidebar-hint').textContent=isGallery?'选择角色查看':'＋ 加入 · − 移走';
 $('empty-stage').hidden=isGallery||state.onStage.size>0;
 for(const b of list.children){
  const id=b.dataset.role,r=roleById[id],on=isGallery?state.focus===id:state.onStage.has(id);
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',r.name+(isGallery?'，查看图鉴':on?'，移出舞台':'，加入舞台'));
  const src=url(id,phaseOf(id),'png');if(b.querySelector('img').getAttribute('src')!==src)b.querySelector('img').src=src;
  b.querySelector('.membership').textContent=isGallery?(on?'✓':'•'):(on?'−':'+');b.hidden=!!rosterQuery&&!([r.id,r.name,r.en].join(' ').toLowerCase().includes(rosterQuery));
 }
 for(const g of action.children){
  const id=g.dataset.role,on=menuPlaying(id),gp=g.querySelector('button');
  g.hidden=isGallery?id!==state.focus:!state.onStage.has(id);g.classList.toggle('is-on',on);const live=sources.get(id);g.dataset.silent=String(silent(id));g.dataset.playingPhase=live?String(live.phase):'';g.dataset.voiceStart=live?String(live.start):'';g.dataset.modelPhase=String(models?.find(m=>m.id===id)?.phase||phaseOf(id));g.dataset.modelStyle=masked(id)?'mosaic':'sculpture';g.dataset.masked=String(masked(id));gp.setAttribute('aria-label',roleById[id].name+'，打开角色菜单');gp.setAttribute('aria-expanded',String(menuId===id));gp.querySelector('.role-stage').hidden=false;gp.querySelector('.role-stage').textContent='P'+phaseOf(id)+(masked(id)?' ▦':'');
 }
 if(isGallery){$('scene-title').textContent=roleById[state.focus].name;$('scene-hint').textContent=silent(state.focus)?'这个伙伴没有独立音轨':'点人物打开菜单 · 拖动看全身';}
 const visible=isGallery?roles.filter(r=>r.id===state.focus):[...state.onStage].map(id=>roleById[id]);
 // Avoid replacing a native phase picker while it is in use. The fallback rebuilds only when membership/phase changes.
 const fallbackKey=JSON.stringify([isGallery,visible.map(r=>[r.id,phaseOf(r.id),masked(r.id)])]);if($('fallback').dataset.key!==fallbackKey){
  $('fallback').dataset.key=fallbackKey;$('fallback').innerHTML=visible.map(r=>'<div class="fallback-slot" data-role="'+r.id+'" style="--accent:'+r.color+'"><button class="fallback-tap" style="--accent:'+r.color+'" data-role="'+r.id+'"><img src="'+url(r.id,phaseOf(r.id),'png')+'" alt="'+r.name+'"><span>'+r.name+'</span><span class="portrait-state"></span></button></div>').join('');
  for(const g of $('fallback').children){const id=g.dataset.role;g.querySelector('button').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect();openRoleMenu(id,{x:rect.left+rect.width/2,y:rect.top+rect.height/2})}}
 }
 for(const g of $('fallback').children){const id=g.dataset.role,on=menuPlaying(id),b=g.querySelector('button');b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',roleById[id].name+'，打开角色菜单');b.querySelector('.portrait-state').textContent='P'+phaseOf(id)+(masked(id)?' ▦':'')+' · '+(silent(id)?'无独立音轨':pending.has(id)?'加载中…':on?'演奏中':'点击操作')}
 renderRoleMenu();
}
$('sound').onclick=()=>{state.muted=!state.muted;$('sound').textContent=state.muted?'🔇':'🔊';$('sound').setAttribute('aria-label',state.muted?'取消静音':'静音');if(state.playing)setMaster()};
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>mode(b.dataset.mode));
$('left').onclick=()=>{state.angle-=Math.PI/4};$('right').onclick=()=>{state.angle+=Math.PI/4};$('reset').onclick=()=>{state.angle=0;state.pitch=.2};
function set2d(on){closeRoleMenu();closeEnsemble();state.twoD=on;$('render').hidden=on;$('fallback').hidden=!on;$('view2d').setAttribute('aria-pressed',String(on));$('view2d').textContent=on?'3D':'2D';for(const id of ['left','right','reset'])$(id).disabled=on;renderControls();if(!on)resize()}
$('view2d').onclick=()=>{if(!renderer){toast('当前设备无法打开 3D');return}set2d(!state.twoD)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){relockAll();if(state.playing||state.loading){stopAudio();renderControls();if(ctx)ctx.suspend().catch(()=>{})}}else if(autoplay.waiting)autoplay.attempt()});window.addEventListener('pagehide',stopAudio);
// Mobile Safari grants activation on an actual touch/pointer-up or click;
// capture it before the character handler. Opening a menu still works normally.
for(const event of ['pointerup','click','keydown'])$('scene').addEventListener(event,e=>{if(e.isTrusted&&autoplay.waiting)autoplay.attempt(true)},{capture:true});
let scene,camera,renderer,world,models=[],platforms=[],stars=[],frame=0;
const color=(v,rough=.58,metal=0)=>new T.MeshStandardMaterial({color:v,roughness:rough,metalness:metal});
const emissive=(v,p=.35)=>new T.MeshStandardMaterial({color:v,emissive:v,emissiveIntensity:p,roughness:.38});
let software=false, ballGeo=new T.SphereGeometry(1,32,22);const cyl=(a,b,h)=>new T.CylinderGeometry(a,b,h,software?12:32),cubeGeo=new T.BoxGeometry(1,1,1);
function mesh(geo,mat,x=0,y=0,z=0,sx=1,sy=1,sz=1){let m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;return m}
function ball(parent,mat,x,y,z,sx,sy=sx,sz=sx){let m=mesh(ballGeo,mat,x,y,z,sx,sy,sz);parent.add(m);return m}
function box(parent,mat,x,y,z,sx,sy,sz){let m=mesh(cubeGeo,mat,x,y,z,sx,sy,sz);parent.add(m);return m}
function tube(parent,mat,a,b,r){let d=new T.Vector3(...b).sub(new T.Vector3(...a)),m=mesh(cyl(r,r,d.length()),mat);m.position.copy(new T.Vector3(...a).addScaledVector(d,.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());parent.add(m);return m}
function rounded(parent,mat,x,y,z,w,h,d,r=.16){
 let s=new T.Shape(),l=-w/2,b=-h/2;s.moveTo(l+r,b);s.lineTo(l+w-r,b);s.quadraticCurveTo(l+w,b,l+w,b+r);s.lineTo(l+w,b+h-r);s.quadraticCurveTo(l+w,b+h,l+w-r,b+h);s.lineTo(l+r,b+h);s.quadraticCurveTo(l,b+h,l,b+h-r);s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);
 const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:2,steps:1,curveSegments:8});g.translate(0,0,-d/2);let M=mesh(g,mat,x,y,z);parent.add(M);return M;
}
function smile(parent,mat,x,y,z,w,h,reverse=false){
 const s=new T.Shape();s.moveTo(-w/2,0);s.quadraticCurveTo(0,reverse?h:-h,w/2,0);s.quadraticCurveTo(0,reverse?h*.55:-h*.55,-w/2,0);
 const g=new T.ExtrudeGeometry(s,{depth:.028,bevelEnabled:false,curveSegments:14});let m=mesh(g,mat,x,y,z);parent.add(m);return m;
}
function mouth(parent,mat,x,y,z,w,h){const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.quadraticCurveTo(w*.38,-h,0,-h);s.quadraticCurveTo(-w*.38,-h,-w/2,0);let m=mesh(new T.ExtrudeGeometry(s,{depth:.04,bevelEnabled:false,curveSegments:16}),mat,x,y,z);parent.add(m);return m}
function ray(parent,mat,x,y,z,dx,dy,r,len){const m=mesh(new T.ConeGeometry(r,len,4),mat,x,y,z);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,0).normalize());parent.add(m);return m}
function antenna(parent,mat,cap,x,y,z,height){const pivot=new T.Group();pivot.position.set(x,y,z);parent.add(pivot);tube(pivot,mat,[0,0,0],[0,height,0],.047);ball(pivot,cap,0,height,0,.18);return pivot}
function makeSun(phase){const dark=phase>=2,third=phase>=3;
 const root=new T.Group(),body=new T.Group();root.add(body);body.position.y=1.58;
 const yellow=color(dark?0x887b12:0xffd928),orange=color(dark?0x8a4f15:0xff922d),black=color(0x15121e),shine=emissive(dark?0x99722d:0xffd934,.10);
 const rays=new T.Group();body.add(rays);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;ray(rays,orange,Math.cos(a)*(third?1.02:.99),Math.sin(a)*(third?1.02:.99),0,Math.cos(a),Math.sin(a),.39,third?.89:.77)}
 ball(body,yellow,0,0,0,.99,.99,.62);ball(body,shine,0,.03,.37,.91,.91,.27);
 const eyes=[];let jaw=null;
 if(dark){ball(body,color(0x514931),0,0,.65,.67,.67,.13);ball(body,black,0,0,.75,.51,.54,.13);for(let x of [-.19,.19]){let e=new T.Group();e.position.set(x,.10,.87);body.add(e);ball(e,color(0xaaa7b2),0,0,0,.033,.055,.015);eyes.push(e)}}
 else{for(const x of [-.34,.34]){let e=new T.Group();e.position.set(x,.16,0);body.add(e);ball(e,black,0,0,.632,.125,.135,.055);ball(e,color(0xfff6d5),-.03,.04,.685,.032,.03,.01);eyes.push(e)}jaw=mouth(body,black,0,-.14,.66,.64,.35)}
 return {root,body,head:body,rays,eyes,jaw,base:body.position.y,headBase:body.position.y,drive:{level:0,hit:0}};

}
function makeBot(phase){const dark=phase>=2,third=phase>=3;
 const root=new T.Group(),body=new T.Group();root.add(body);
 const gray=color(dark?0x3b454c:0xa8bcc9,.3,.45),darkGray=color(dark?0x222735:0x5a6f82,.4,.35),gold=color(dark?0x8d681b:0xffca4e,.45,.2),black=color(0x09131c),aqua=emissive(dark?0x3299aa:0x53e7ee,.55);
 body.add(mesh(cyl(.23,.43,.86),gray,0,.49,0));body.add(mesh(cyl(.30,.34,.13),darkGray,0,.09,0));
 for(let y of [.94,1.09,1.24])body.add(mesh(cyl(.31,.34,.16),gold,0,y,0));
 const head=new T.Group();head.position.y=1.76;body.add(head);
 ball(head,gray,0,.20,0,.71,.49,.37);rounded(head,darkGray,0,.07,.01,1.50,1.03,.92,.18);
 rounded(head,gold,0,.07,.49,1.44,.83,.12,.16);rounded(head,black,0,.07,.57,1.28,.68,.10,.12);
 const eyes=[],antennae=[];
 for(const x of [-.34,.34]){let e=new T.Group();e.position.set(x,.14,.67);head.add(e);ball(e,aqua,0,0,0,.085,.25,.026);eyes.push(e)}
 const jaw=smile(head,aqua,0,-.22,.657,.35,.14,dark);
 for(const x of [-.68,.68]){if(!third||x<0){antennae.push(antenna(head,gray,gold,x,.50,-.04,.46))}else{antennae.push(antenna(head,gray,gray,x,.50,-.04,.07))}ball(head,gray,x,-.02,-.02,.17,.24,.28)}
 rounded(head,darkGray,0,0,-.53,.67,.47,.10,.08);for(let i=0;i<3;i++)box(head,gray,0,.14-i*.14,-.61,.37,.05,.025);
 return {root,body,head,eyes,jaw,antennae,base:body.position.y,headBase:head.position.y,drive:{level:0,hit:0}};

}
function makeSimon(phase){const dark=phase>=2,third=phase>=3;
 const root=new T.Group(),body=new T.Group();root.add(body);const yellow=color(dark?0x716d0c:0xf9db19),yellow2=color(dark?0x5a5712:0xffe850),ink=color(0x19191c),white=color(0xfff9de),gray=color(0x8b836a);
 body.add(mesh(cyl(.23,.42,1.4),yellow,0,.72,0));
 const head=new T.Group();head.position.y=1.94;body.add(head);
 ball(head,yellow,0,0,0,.76,.73,.60);
 for(const x of [-1,1])ray(head,yellow2,x*.78,.06,-.03,x,0,.23,.48);
 const antennae=[],eyes=[];let jaw;
 for(const x of [-.64,.64]){antennae.push(antenna(head,yellow,yellow2,x,.32,-.08,.57));if(third){const extra=antenna(head,yellow,yellow2,x*.95,.22,-.02,.43);extra.rotation.z=x>0?-.72:.72}}
 for(let i=0;i<3;i++)ray(head,yellow2,-.16+i*.22,.65,.01,.4,1,.16,.32);
 if(dark){ball(head,ink,0,-.26,.49,.53,.38,.18);ball(head,gray,0,-.35,.60,.36,.23,.10);for(const x of [-.26,.26]){let e=new T.Group();e.position.set(x,.1,.55);head.add(e);ball(e,ink,0,0,0,.24,.09,.07);eyes.push(e)}jaw=mouth(head,ink,0,-.23,.68,.60,.19)}
 else{for(const x of [-.28,.28]){let e=new T.Group();e.position.set(x,.06,0);head.add(e);ball(e,ink,0,0,.52,.29,.29,.12);ball(e,white,0,0,.59,.257,.256,.10);ball(e,ink,0,0,.67,.187,.194,.065);ball(e,white,-.055,.055,.73,.055,.06,.014);eyes.push(e)}jaw=mouth(head,ink,0,-.29,.555,.30,.23);jaw.scale.y=.37}
 return {root,body,head,eyes,jaw,antennae,base:body.position.y,headBase:head.position.y,drive:{level:0,hit:0}};

}
function sleepyEye(head,x,y,z,iris,lid,dark=false,red=false){
 const eye=new T.Group();head.add(eye);eye.position.set(x,y,z);
 const ink=color(0x15151c),white=color(red?0xe4a6ad:0xfff9ed),rim=color(0x666773);
 ball(eye,ink,0,0,0,.27,.25,.09);ball(eye,white,0,0,.05,.225,.208,.07);ball(eye,iris,0,.025,.101,dark?.172:.176,dark?.17:.174,.047);
 if(!dark)ball(eye,lid,0,.105,.14,.223,.100,.025);else ball(eye,rim,-.04,.052,.15,.035,.035,.012);
 return eye;
}
function makeDurple(phase){
 const dark=phase>1,third=phase===3,root=new T.Group(),body=new T.Group(),head=new T.Group();root.add(body);body.add(head);
 const plum=color(dark?0x3e135f:0xb51ce8),shade=color(dark?0x240c38:0x8617b9),ink=color(0x10101a),white=color(0xf6f2ff);
 if(third){const curve=new T.CatmullRomCurve3([new T.Vector3(0,.08,0),new T.Vector3(-.35,.50,0),new T.Vector3(-.25,1.02,0),new T.Vector3(.22,1.50,0)]);body.add(mesh(new T.TubeGeometry(curve,20,.23,12,false),plum));head.position.set(.22,1.90,0)}
 else{body.add(mesh(cyl(.23,.42,1.39),plum,0,.72,0));head.position.set(0,1.94,0)}
 ball(head,plum,0,0,0,.76,.72,.57);
 for(const x of [-1,1]){
  ray(head,shade,x*.41,.78,-.04,x*.20,1,.24,.92);
  ray(head,shade,x*.76,.04,-.02,x,0,.30,.41);
 }
 const eyes=[sleepyEye(head,-.27,.055,.52,ink,plum,dark),sleepyEye(head,.27,.055,.52,ink,plum,dark)];
 const jaw=third?mouth(head,white,0,-.27,.565,.64,.19):smile(head,ink,0,-.36,.54,.32,.075);
 return {root,body,head,eyes,jaw,base:0,headBase:head.position.y,headBaseZ:third?-.30:0,drive:{level:0,hit:0}};
}
function makeGray(phase){
 const dark=phase>1,third=phase===3,root=new T.Group(),body=new T.Group(),head=new T.Group();root.add(body);body.add(head);
 const gray=color(dark?0x474b50:0x91979d),ear=color(dark?0x303236:0x697078),ink=color(0x17191c);
 body.add(mesh(cyl(.23,.42,1.39),gray,0,.72,0));head.position.y=1.94;
 ball(head,gray,0,0,0,.75,.73,.57);
 for(const x of [-1,1]){ray(head,ear,x*.58,.58,-.025,x*.80,.65,.40,.72);ray(head,gray,x*.56,.56,.10,x*.80,.65,.27,.50)}
 const eyes=[sleepyEye(head,-.28,.06,.525,dark?color(third?0x9a555a:0x55575b):ink,gray,dark,third),sleepyEye(head,.28,.06,.525,dark?color(0x55575b):ink,gray,dark)];
 const jaw=smile(head,ink,0,-.35,.55,.31,.055);
 return {root,body,head,eyes,jaw,base:0,headBase:head.position.y,drive:{level:0,hit:0}};
}
function makeJevin(phase){
 const dark=phase>1,third=phase===3,root=new T.Group(),body=new T.Group(),head=new T.Group();root.add(body);body.add(head);
 const blue=color(dark?0x111a7f:0x233de4),hood=color(dark?0x101329:0x142396),ink=color(0x090e22);
 body.add(mesh(cyl(.23,.44,1.39),blue,0,.72,0));body.add(mesh(cyl(.46,.37,.60),hood,0,1.17,0));head.position.y=1.95;
 if(!third)ball(head,hood,0,0,-.02,.83,.82,.62);
 ball(head,blue,0,0,third?0:.25,.73,.72,.48);
 if(third){for(const x of [-1,1]){ray(head,blue,x*.72,.02,0,x,0,.20,.48);ball(head,hood,x*.58,-.32,0,.33,.26,.26)}for(const x of [-.14,.14])ray(head,blue,x,.70,0,.3,1,.14,.30)}
 const eyes=[sleepyEye(head,-.27,.06,third?.43:.69,ink,blue,false),sleepyEye(head,.27,.06,third?.43:.69,ink,blue,false)];
 const jaw=smile(head,ink,0,-.35,third?.48:.68,.32,.07);
 return {root,body,head,eyes,jaw,base:0,headBase:head.position.y,drive:{level:0,hit:0}};
}
function disposeGroup(g){g.traverse(o=>{if(o.isMesh){if(![ballGeo,cubeGeo].includes(o.geometry))o.geometry.dispose();o.material?.dispose?.()}})}
const makers=[makeSun,makeBot,makeSimon,makeDurple,makeGray,makeJevin];
let layout={targetY:1.3,width:12,slots:[]},venue=null,worlds=null,dragState=null,viewWidth=0,viewY=0,viewAspect=1,lastW=0,lastH=0;
function makeMosaic(id,p){
 // Opaque three-dimensional pixel cover: no hidden horror geometry exists
 // in the rendered model, so rotation, highlighting or camera motion cannot uncover it.
 const root=new T.Group(),body=new T.Group(),head=new T.Group();root.add(body);body.add(head);head.position.y=1.62;
 const palette=[0x8ea3c3,0x6b82a8,0x9eb3d0,0x536d97,0xb6c6df];
 const seed=[...id].reduce((n,c)=>n+c.charCodeAt(0),p*19);
 for(let y=0;y<5;y++)for(let x=0;x<5;x++){
  const shade=palette[(seed+x*7+y*11+x*y)%palette.length];
  box(head,color(shade,.83), (x-2)*.39,(y-2)*.39,0,.385,.385,.82);
 }
 box(body,color(0x7187aa),0,.25,0,.78,.45,.62);
 return {root,body,head,eyes:[],base:0,headBase:1.62,drive:{level:0,hit:0}};
}
function makeModel(id){
 const i=roles.findIndex(r=>r.id===id),phase=phaseOf(id),m=masked(id,phase)?makeMosaic(id,phase):i<makers.length?makers[i](phase):makeClassic(id,phase,{T,color,emissive,ball,box,mesh,cyl,tube,rounded,smile,mouth,ray,antenna,sleepyEye});m.id=id;m.phase=phaseOf(id);m.root.traverse(o=>o.userData.role=id);m.root.visible=false;m.wanted=false;m.presence=0;m.target=new T.Vector3();m.snap=true;world.add(m.root);return m;
}
function buildModels(){
 if(!renderer)return;for(const m of models){world.remove(m.root);disposeGroup(m.root)}
 models=roles.map(r=>makeModel(r.id));refreshPlacement();
}
function replaceModel(id){
 if(!renderer)return;const i=roles.findIndex(r=>r.id===id),old=models[i],m=makeModel(id);
 if(old){m.root.position.copy(old.root.position);m.target.copy(old.target);m.root.visible=old.root.visible;m.wanted=old.wanted;m.presence=old.presence;m.snap=old.snap;world.remove(old.root);disposeGroup(old.root)}
 models[i]=m;refreshPlacement();
}
function refreshPlacement(){
 if(!renderer)return;
 const immediate=reduced.matches||state.mode==='gallery';
 for(let i=0;i<models.length;i++){
  const m=models[i],visible=state.mode==='gallery'?m.id===state.focus:state.onStage.has(m.id);
  if(m.wanted!==visible){
   m.wanted=visible;
   if(visible){m.root.visible=true;platforms[i].group.visible=true;m.snap=true;if(immediate)m.presence=1;else if(m.presence<.1)m.presence=.08}
   else if(immediate){m.root.visible=false;platforms[i].group.visible=false;m.presence=0}
  }
 }
 resize();
}
class CanvasGeometryRenderer{
 constructor(){this.domElement=document.createElement('canvas');this.c=this.domElement.getContext('2d',{alpha:false});this.geom=new WeakMap();this.w=10;this.h=10}
 setSize(w,h){this.w=w;this.h=h;const d=Math.min(devicePixelRatio,1.75);this.domElement.width=Math.round(w*d);this.domElement.height=Math.round(h*d);this.c.setTransform(d,0,0,d,0,0)}
 render(scene,camera){
  const ctx=this.c,w=this.w,h=this.h;if(w<2||h<2)return;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  let viewProj=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),faces=[],wp=new T.Vector3(),np=new T.Vector3(),normalMat=new T.Matrix3(),light=new T.Vector3(-.48,.82,.65).normalize();
  const top=ctx.createLinearGradient(0,0,0,h);const grad=THEMES[state.mode==='gallery'?'concert':state.theme].gradient;top.addColorStop(0,grad[0]);top.addColorStop(.47,grad[1]);top.addColorStop(1,grad[2]);ctx.fillStyle=top;ctx.fillRect(0,0,w,h);
  scene.traverseVisible(o=>{
   if(!o.isMesh||!o.geometry||!o.material)return;
   let data=this.geom.get(o.geometry);
   if(!data){const g=o.geometry,p=g.getAttribute('position'),idx=g.index;const triangles=[];const n=idx?idx.count:p.count;
    for(let i=0;i<n;i+=3){let a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;
     const A=new T.Vector3().fromBufferAttribute(p,a),B=new T.Vector3().fromBufferAttribute(p,b),C=new T.Vector3().fromBufferAttribute(p,c);
     const norm=g.getAttribute('normal'),N=norm?new T.Vector3().fromBufferAttribute(norm,a).add(new T.Vector3().fromBufferAttribute(norm,b)).add(new T.Vector3().fromBufferAttribute(norm,c)).normalize():B.clone().sub(A).cross(C.clone().sub(A)).normalize();triangles.push([a,b,c,N])}
    data={p,triangles};this.geom.set(o.geometry,data)}
   let m=new T.Matrix4().multiplyMatrices(viewProj,o.matrixWorld),vv=[];for(let i=0;i<data.p.count;i++){wp.fromBufferAttribute(data.p,i).applyMatrix4(m);vv.push([(wp.x+1)*w/2,(1-wp.y)*h/2,wp.z])}
   normalMat.getNormalMatrix(o.matrixWorld);
   const mat=o.material,base=mat.color||new T.Color(0xffffff),e=mat.emissiveIntensity||0;
   for(const [a,b,c,n] of data.triangles){let A=vv[a],B=vv[b],C=vv[c];let area=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);if(area>=-.05)continue;
    let depth=(A[2]+B[2]+C[2])/3;if(depth>1||depth< -1)continue;
    if(Math.max(A[0],B[0],C[0])<0||Math.min(A[0],B[0],C[0])>w||Math.max(A[1],B[1],C[1])<0||Math.min(A[1],B[1],C[1])>h)continue;
    let strength=.70+.42*Math.max(0,np.copy(n).applyMatrix3(normalMat).normalize().dot(light))+e*.12;
    const shade=base.clone().multiplyScalar(strength);const hex='#'+shade.getHexString();faces.push([depth,A,B,C,hex,o.userData.worldBackground?0:1])
   }
  });
  faces.sort((a,b)=>a[5]-b[5]||b[0]-a[0]);ctx.lineJoin='round';ctx.lineWidth=.25;
  for(const f of faces){ctx.fillStyle=f[4];ctx.strokeStyle=f[4];ctx.beginPath();ctx.moveTo(f[1][0],f[1][1]);ctx.lineTo(f[2][0],f[2][1]);ctx.lineTo(f[3][0],f[3][1]);ctx.closePath();ctx.fill();ctx.stroke()}
 }
}

function init3d(){
 scene=new T.Scene();scene.background=new T.Color(0x26304d);scene.fog=new T.Fog(0x26304d,21,46);
 camera=new T.OrthographicCamera(-6,6,3.5,-3.5,.1,80);
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;}catch{software=true;ballGeo.dispose();ballGeo=new T.SphereGeometry(1,22,14);renderer=new CanvasGeometryRenderer();document.body.dataset.renderer='canvas-geometry';}if(!software)document.body.dataset.renderer='webgl';
 $('render').appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-label','可拖动旋转的 3D 舞台');renderer.domElement.tabIndex=0;renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();set2d(true);toast('3D 暂不可用，已切换 2D')});
 scene.add(new T.HemisphereLight(0xe9f8ff,0x4c577e,2.8));const key=new T.DirectionalLight(0xfff2da,3.1);key.position.set(-5,9,9);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-8;key.shadow.camera.right=8;key.shadow.camera.top=8;key.shadow.camera.bottom=-8;key.shadow.bias=-.0005;scene.add(key);const rim=new T.DirectionalLight(0x84deff,2);rim.position.set(6,5,-7);scene.add(rim);
 world=new T.Group();scene.add(world);
 venue=createConcert(scene);worlds=createWorlds(scene,software);
 for(let i=0;i<roles.length;i++){
 const g=new T.Group(),mat=color(0x365475,.55,.22),accent=emissive(roles[i].color,1);g.add(mesh(cyl(1.34,1.44,.22),mat,0,.12,0));
 const ring=mesh(new T.TorusGeometry(1.24,.055,software?5:10,software?32:64),accent,0,.25,0);ring.rotation.x=Math.PI/2;g.add(ring);g.add(mesh(cyl(1.19,1.19,.02),color(0x6484a8,.6),0,.24,0));g.traverse(o=>o.userData.role=roles[i].id);world.add(g);g.visible=false;platforms.push({group:g,ring})
 }
 // Individual stage monitors, outside the central performance positions.
 const speakerMat=color(0x18263c,.62),speakerFace=color(0x0d172a,.44),glow=emissive(0x73cde9,.7);
 for(const x of [-6.15,6.15]){let g=new T.Group();g.position.set(x,.12,-1.2);rounded(g,speakerMat,0,.7,0,.83,1.4,.7,.14);for(let y of [.46,1.02]){ball(g,speakerFace,0,y,.35,.29,.29,.08);ball(g,glow,0,y,.414,.1,.1,.024)}scene.add(g)}
 buildModels();renderControls();applyTheme();window.addEventListener('resize',resize);new ResizeObserver(resize).observe($('render'));
 const c=renderer.domElement;
 function screenToWorld(x,y,z){
  const r=c.getBoundingClientRect();
  return new T.Vector3((x-r.left)/r.width*2-1,-(y-r.top)/r.height*2+1,z).unproject(camera)
 }
 function roleAt(x,y){
  if(state.mode==='inventory')return null;const rect=c.getBoundingClientRect(),mouse=new T.Vector2((x-rect.left)/rect.width*2-1,-(y-rect.top)/rect.height*2+1),rc=new T.Raycaster();
  scene.updateMatrixWorld(true);camera.updateMatrixWorld();rc.setFromCamera(mouse,camera);
  const hit=rc.intersectObjects([...models.filter(m=>m.wanted).map(m=>m.root),...platforms.filter((p,i)=>models[i].wanted).map(p=>p.group)],true).find(h=>h.object.userData.role);
  if(hit)return hit.object.userData.role;
  // Forgive a slightly imprecise tap around the figure's center (not the whole stage).
  let best=null,distance=Infinity;
  for(const m of models.filter(m=>m.wanted)){const p=new T.Vector3(m.root.position.x,m.root.position.y+1.85,m.root.position.z).project(camera);
   const d=Math.hypot(x-(rect.left+(p.x+1)*rect.width/2),y-(rect.top+(1-p.y)*rect.height/2));
   const radius=Math.max(22,Math.min(55,rect.width/viewWidth*.72+9));if(d<radius&&d<distance){best=m.id;distance=d}
  }
  return best;
 }
 function dropAt(x,y,id){
  const rect=c.getBoundingClientRect();let best=null,bestDistance=Infinity;
  for(const m of models.filter(m=>m.wanted&&m.id!==id)){
   const p=new T.Vector3(m.root.position.x,m.root.position.y+1.30,m.root.position.z).project(camera),
    px=rect.left+(p.x+1)*rect.width/2,py=rect.top+(1-p.y)*rect.height/2,d=Math.hypot(x-px,y-py);
   if(d<bestDistance){bestDistance=d;best=m.id}
  }
  const radius=Math.max(38,Math.min(150,rect.width/viewWidth*1.36));return bestDistance<radius?best:null;
 }
 function markDrag(id,target){
  for(const g of $('stage-actions').children){g.classList.toggle('dragging',g.dataset.role===id);g.classList.toggle('drop-target',g.dataset.role===target)}
  c.classList.toggle('reordering',!!id);
 }
 c.addEventListener('pointerdown',e=>{
  const id=roleAt(e.clientX,e.clientY),m=id?models.find(x=>x.id===id):null;
  const z=m?m.root.position.clone().project(camera).z:0;
  dragState={pointer:e.pointerId,x:e.clientX,y:e.clientY,angle:state.angle,pitch:state.pitch,moved:false,id,start:m?.root.position.clone(),z,world:m?screenToWorld(e.clientX,e.clientY,z):null,target:null,pos:null,gesture:null};
  c.setPointerCapture(e.pointerId);
 });
 c.addEventListener('pointermove',e=>{
  const d=dragState;if(!d||d.pointer!==e.pointerId)return;let dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(Math.hypot(dx,dy)>8)d.moved=true;if(!d.moved)return;
  if(state.mode==='stage'){
   if(!d.gesture&&Math.hypot(dx,dy)>18)d.gesture=Math.abs(dy)>Math.abs(dx)*1.25?'vertical':'horizontal';
   if(d.gesture==='vertical'){d.pos=null;markDrag(null,null);return}
   if(!d.gesture)return;
  }
  if(d.id&&state.mode==='stage'){
   d.pos=d.start.clone().add(screenToWorld(e.clientX,e.clientY,d.z).sub(d.world));d.target=dropAt(e.clientX,e.clientY,d.id);markDrag(d.id,d.target);
  }else{state.angle=d.angle-dx*.012;state.pitch=Math.max(-.06,Math.min(.78,d.pitch+dy*.005))}
 });
 function finishDrag(e,cancelled=false){
  const d=dragState;if(!d||d.pointer!==e.pointerId)return;dragState=null;markDrag(null,null);
  if(cancelled)return;
  if(!d.moved){if(d.id)openRoleMenu(d.id,{x:e.clientX,y:e.clientY});else closeRoleMenu();return}
  if(state.mode!=='stage')return;
  const direction=swipeDirection(e.clientX-d.x,e.clientY-d.y);
  if(direction&&d.gesture!=='horizontal'){navigateCombo(direction);return}
  if(d.id&&d.target&&state.onStage.has(d.id)&&state.onStage.has(d.target)){
   state.onStage=new Set(swapOrder([...state.onStage],d.id,d.target));refreshPlacement();renderControls();saveComposition();toast(roleById[d.id].name+' 已换位');
  }
 }
 c.addEventListener('pointerup',e=>finishDrag(e));c.addEventListener('pointercancel',e=>finishDrag(e,true));
 c.addEventListener('keydown',e=>{if(state.mode==='stage'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();navigateCombo(e.key==='ArrowUp'?-1:1);return}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();state.angle+=(e.key==='ArrowLeft'?-1:1)*Math.PI/4}});
 if(reduced.matches)set2d(true);
 resize();requestAnimationFrame(draw);
}
let wheelTotal=0,wheelLast=0,wheelSwitch=0;
$('scene').addEventListener('wheel',e=>{
 if(state.mode!=='stage'||!e.target.closest('#render,#fallback')||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
 e.preventDefault();const now=performance.now();if(now-wheelSwitch<450)return;
 if(now-wheelLast>180||Math.sign(wheelTotal)!==Math.sign(e.deltaY))wheelTotal=0;
 wheelLast=now;wheelTotal+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?120:1);
 if(Math.abs(wheelTotal)>=45){const direction=wheelTotal>0?1:-1;wheelTotal=0;wheelSwitch=now;navigateCombo(direction)}
},{passive:false});
for(const surface of [$('fallback'),$('stage-actions')]){
 let gesture=null,suppressClick=0;
 surface.addEventListener('pointerdown',e=>{if(state.mode==='stage'){gesture={x:e.clientX,y:e.clientY,id:e.pointerId};e.target.setPointerCapture?.(e.pointerId)}});
 surface.addEventListener('pointerup',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const d=gesture;gesture=null;const direction=swipeDirection(e.clientX-d.x,e.clientY-d.y);
  if(direction){suppressClick=performance.now()+400;navigateCombo(direction)}
 });
 surface.addEventListener('pointercancel',()=>gesture=null);
 surface.addEventListener('click',e=>{if(e.detail&&performance.now()<suppressClick){e.stopPropagation();e.preventDefault()}},true);
}
function resize(){
 if(!renderer||state.mode==='inventory'||state.twoD)return;const w=$('render').clientWidth,h=$('render').clientHeight;if(!w||!h)return;
 viewAspect=w/h;const isGallery=state.mode==='gallery',ids=isGallery?[state.focus]:[...state.onStage];
 layout=stageLayout(ids,viewAspect,isGallery);venue?.updateLayout(layout,isGallery);worlds?.updateLayout(layout,isGallery);
 for(const pos of layout.slots){
  const i=roles.findIndex(r=>r.id===pos.id),m=models[i];
  m.target.set(pos.x,pos.y+.32,pos.z);
  if(m.snap||reduced.matches){m.root.position.copy(m.target);platforms[i].group.position.set(pos.x,pos.y,pos.z);m.snap=false}
 }
 if(!viewWidth||reduced.matches){viewWidth=layout.width;viewY=layout.targetY}
 if(lastW!==w||lastH!==h){lastW=w;lastH=h;renderer.setSize(w,h,false)}
}
function placeStageActions(){
 const panel=$('render'),w=panel.clientWidth,h=panel.clientHeight;if(!w||!h||state.mode==='inventory'||state.twoD)return;
 camera.updateMatrixWorld();camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
 const labels=[...$('stage-actions').children].filter(b=>!b.hidden).map(button=>{
  const root=models.find(m=>m.id===button.dataset.role).root,p=new T.Vector3(root.position.x,root.position.y-.52,root.position.z).project(camera);
  return {button,x:(p.x+1)*w/2,y:(1-p.y)*h/2+13,half:button.offsetWidth/2};
 });
 const bands=[];labels.sort((a,b)=>a.y-b.y);for(const m of labels){const band=bands.find(a=>Math.abs(a[0].y-m.y)<46);if(band)band.push(m);else bands.push([m])}
 for(const band of bands){
  band.sort((a,b)=>a.x-b.x);const gap=6;let x=5;
  for(const m of band){m.x=Math.max(m.x,x+m.half);x=m.x+m.half+gap}
  x=w-5;for(let i=band.length-1;i>=0;i--){const m=band[i];m.x=Math.min(m.x,x-m.half);x=m.x-m.half-gap}
  // When viewed edge-on, stack the touch targets instead of clipping them.
  const total=band.reduce((n,m)=>n+m.half*2,0)+(band.length-1)*gap;
  if(total>w-10){band.forEach((m,i)=>{m.x=w/2;m.y+=(i-(band.length-1)/2)*44})}
 }
 const hud=document.querySelector('.stage-hud'),inset=hud.offsetHeight+(parseFloat(getComputedStyle(hud).bottom)||0)+25;
 for(const m of labels){m.button.style.left=m.x+'px';m.button.style.top=Math.max(54,Math.min(h-inset,m.y))+'px'}
}
let lastMotion=0;
function draw(now){
 requestAnimationFrame(draw);if(!renderer||state.mode==='inventory'||document.hidden)return;
 const time=now/1000,elapsed=state.playing&&ctx?Math.max(0,ctx.currentTime-origin):0;
 const first=sources.values().next().value,displayBeat=elapsed/(phasePeriod(first?.phase||1)/8),tick=Math.floor(displayBeat)%8;
 document.querySelectorAll('.beats i').forEach((x,i)=>x.classList.toggle('on',state.playing&&sources.size>0&&i===tick));
 if(state.twoD)return;if(software&&now-frame<32)return;frame=now;
 const dt=Math.min(.12,Math.max(.012,time-(lastMotion||time-.016)));lastMotion=time;
 const gallery=state.mode==='gallery',ease=reduced.matches?1:1-Math.exp(-dt*8);
 viewWidth+=(layout.width-viewWidth)*ease;viewY+=(layout.targetY-viewY)*ease;
 camera.left=-viewWidth/2;camera.right=viewWidth/2;camera.top=viewWidth/(2*viewAspect);camera.bottom=-viewWidth/(2*viewAspect);camera.updateProjectionMatrix();
 camera.position.set(Math.sin(state.angle)*15,viewY+Math.sin(state.pitch)*15,Math.cos(state.angle)*15);camera.lookAt(0,viewY,0);
 let energy=0,playingCount=0;
 for(let i=0;i<models.length;i++){
  const m=models[i],platform=platforms[i].group;
  if(!m.root.visible)continue;
  const presenceTarget=m.wanted?1:0;m.presence+=(presenceTarget-m.presence)*(reduced.matches?1:1-Math.exp(-dt*10));
  if(!m.wanted&&m.presence<.015){m.root.visible=false;platform.visible=false;continue}
  const dest=dragState?.id===m.id&&dragState.moved&&dragState.pos?dragState.pos:m.target;
  m.root.position.lerp(dest,ease);platform.position.lerp(new T.Vector3(m.target.x,m.target.y-.32,m.target.z),ease);
  const size=Math.max(.04,m.presence);m.root.scale.setScalar(size);platform.scale.setScalar(size);
  const entry=sources.get(m.id),on=state.playing&&!!entry,local=on?Math.max(0,ctx.currentTime-entry.start)+entry.offset:0,beat=local/(phasePeriod(phaseOf(m.id))/8);
  m.drive=smoothDrive(m.drive,on?driveAt(entry.drive,local):{level:0,hit:0},dt);if(on){energy+=m.drive.level;playingCount++}
  const p=rolePose(m.id,time,beat,m.drive,on,reduced.matches);
  m.body.position.y=m.base+p.lift;m.body.rotation.z=p.bodyZ;
  if(m.head===m.body){m.body.rotation.y=p.headY}else{m.head.position.y=m.headBase+p.headLift;m.head.rotation.set(p.headX,p.headY,p.headZ+(m.headBaseZ||0))}
  if(m.rays){m.rays.rotation.z=p.rayZ;m.rays.scale.setScalar(p.rayScale)}
  for(const e of m.eyes||[])e.scale.y=p.eyes;
  if(m.jaw)m.jaw.scale.y=p.mouth;
  if(m.antennae){m.antennae[0].rotation.z=p.antennaLeft+(m.id==='oren'&&m.phase===3?-.10:0);m.antennae[1].rotation.z=p.antennaRight+(m.id==='oren'&&m.phase===3?-.85:0)}
  if(m.parts)for(let k=0;k<m.parts.length;k++)m.parts[k].rotation.z=(k===0?.10:-.10)+(k===0?p.antennaLeft:p.antennaRight);
  const ring=platforms[i].ring.material;ring.color.set(dragState?.target===m.id||menuId===m.id?'#ffdc77':on?roles[i].color:gallery?roles[i].color:'#8193b4');
  ring.emissiveIntensity=dragState?.target===m.id||menuId===m.id?2.4:on?.65+1.0*m.drive.level+1.1*m.drive.hit:gallery?.48:.10;
 }
 venue?.tick(time,playingCount?energy/playingCount:0,state.playing,state.angle,gallery,reduced.matches);worlds?.tick(time,playingCount?energy/playingCount:0,state.angle,reduced.matches);placeStageActions();renderer.render(scene,camera);
}
let inventory=null,filter='all';
async function loadInventory(){
 if(inventory){renderInventory();return}
 try{const r=await fetch('assets/inventory.json');inventory=await r.json();renderInventory()}catch{$('entries').textContent='资料加载失败，请刷新再试'}
}
function isOriginal(c){return c.phases.some(p=>p.asset.startsWith('original-'))}
function renderInventory(){
 if(!inventory)return;const all=inventory.flatMap(c=>c.phases),orig=inventory.filter(isOriginal).length;
 $('stats').innerHTML=[[inventory.length,'角色'],[orig,'原版'],[all.length,'阶段'],[all.filter(p=>p.preview).length+'/'+all.length,'已载入立体阶段']].map(([n,t])=>'<div class="stat"><b>'+n+'</b><span>'+t+'</span></div>').join('');
 const q=$('query').value.trim().toLowerCase();$('entries').replaceChildren();
 for(const c of inventory.filter(c=>(filter==='all'||(filter==='original')===isOriginal(c))&&[c.name,c.id].join(' ').toLowerCase().includes(q))){
 let d=document.createElement('details');d.className='entry';let s=document.createElement('summary');let title=document.createElement('span');title.textContent=c.name;let meta=document.createElement('span');meta.className='tag';meta.textContent=(isOriginal(c)?'原版':'同人')+' · '+c.phases.length+' 阶段';s.append(title,meta);d.append(s);
 for(const p of c.phases){let line=document.createElement('div');line.className='phase-row';let x=document.createElement('span');x.textContent=p.name+(p.protected?' · 默认遮挡':'');let y=document.createElement('span');y.textContent=p.preview?(p.audio.length?'图片＋音轨已载入':'图片已载入 · 无独立音轨'):p.audio.length?'图片＋音轨引用 · 待建模':'图片引用 · 目录无音轨';line.append(x,y);d.append(line)}$('entries').append(d);
 }
}
$('query').oninput=renderInventory;document.querySelectorAll('.filters button').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;document.querySelectorAll('.filters button').forEach(x=>x.classList.toggle('selected',x===b));renderInventory()});
$('download').onclick=()=>{if(!inventory)return;const csv=v=>'"'+String(v).replace(/"/g,'""')+'"';const rows=[['角色ID','角色','类型','阶段','图片引用','音轨引用','样板验证状态'],...inventory.flatMap(c=>c.phases.map(p=>[c.id,c.name,isOriginal(c)?'原版':'同人',p.name,p.asset,p.audio.join('; '),p.preview?'样板本地载入':'仅目录引用，未逐一验证']))];let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(csv).join(',')).join('\n')],{type:'text/csv;charset=utf-8'}));a.download='sprunki-stage-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
buildThemeMenu();applyTheme();renderControls();try{init3d()}catch(err){console.warn('3D fallback',err);renderer=null;set2d(true);toast('已切换轻量 2D 模式')};updateTransport();renderComboNav();armStageAutoplay();
