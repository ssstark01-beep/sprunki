// Sprunki: three isolated games using the workshop's existing roster and audio.
function node(tag,cls,text){
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(text!=null)e.textContent=text;
  return e;
}
function btn(text,fn,cls='rg-btn'){
  const e=node('button',cls,text);e.type='button';e.addEventListener('click',fn);return e;
}
function portrait(entry,cls='rg-portrait'){
  const e=node('img',cls);e.src=entry.image;e.alt='';e.draggable=false;e.decoding='async';return e;
}
function setButton(e,v){e.setAttribute('aria-pressed',String(v))}
function feature(id,root,roster,play,stop,onStar,onMotion){
  const life=new AbortController();
  const timers=new Set();
  let frame=0,dead=false,ended=false;
  const make=(title,desc)=>{
    const shell=node('section','rg-game rg-'+id);
    const intro=node('header','rg-intro');
    intro.append(node('h2','rg-title',title),node('p','rg-help',desc));
    const stage=node('div','rg-stage');stage.setAttribute('aria-label',title+'舞台');
    const controls=node('div','rg-controls');
    const status=node('p','rg-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    shell.append(intro,stage,controls,status);root.replaceChildren(shell);
    return {stage,controls,status};
  };
  const after=(fn,time)=>{
    const id=setTimeout(()=>{timers.delete(id);if(!dead)fn()},time);
    timers.add(id);return id;
  };
  const raf=fn=>{frame=requestAnimationFrame(()=>{if(!dead)fn()});return frame};
  const clear=()=>{
    for(const t of timers)clearTimeout(t);
    timers.clear();cancelAnimationFrame(frame);frame=0;stop();
  };
  const sound=(entry,duration=.38)=>{if(!dead)try{Promise.resolve(play(entry,{duration})).catch(()=>{})}catch(_){}};
  const motion=(entry,kind='hit')=>{if(!dead)onMotion?.(entry,kind)};
  const award=message=>{if(!ended){ended=true;onStar?.(message)}};
  const key=(fn)=>document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName||''))return;
    fn(e);
  },{signal:life.signal});
  const monitor=fn=>document.addEventListener('visibilitychange',()=>{if(document.hidden)fn()},{signal:life.signal});
  const cleanup=()=>{if(dead)return;dead=true;life.abort();clear()};
  return {make,after,raf,clear,sound,motion,award,key,monitor,cleanup,rearm:()=>{ended=false}};
}
function rush(f,roster){
  const {stage,controls,status}=f.make('节奏冲刺','看准拍子到达发光线，点下面对应的伙伴。也可以按键盘 1、2。');
  const board=node('div','rg-board');board.setAttribute('aria-hidden','true');
  const lanes=roster.slice(0,2).map((p,i)=>{
    const lane=node('div','rg-lane rg-lane-'+i);lane.append(portrait(p,'rg-lane-portrait'),node('i','rg-target'));
    board.append(lane);return lane;
  });
  stage.append(board);
  const pads=node('div','rg-pads');
  const actions=node('div','rg-actions');
  controls.append(pads,actions);
  let notes=[],turn=0,score=0,mode='',start=0,playing=false;
  const interval=720,first=1480,windowMs=325;
  const patterns=[[0,1,0,0,1,0,1,1],[1,0,1,0,0,1,1,0],[0,0,1,1,0,1,0,1]];
  const hitPads=roster.slice(0,2).map((p,i)=>{
    const b=btn('',()=>hit(i),'rg-btn rg-pad rg-pad-'+i);
    b.append(portrait(p),node('span','',p.name),node('kbd','',String(i+1)));pads.append(b);return b;
  });
  const startBtn=btn('开始挑战',()=>begin('timed'),'rg-btn rg-primary');
  const slowBtn=btn('慢慢练',()=>begin('slow'));
  const haltBtn=btn('停止',()=>pause('停下来啦。还想玩就再来一轮。'));
  haltBtn.hidden=true;actions.append(startBtn,slowBtn,haltBtn);
  status.textContent='冲刺一轮有 8 拍。按不准也没关系！';
  function renderNote(n){
    const e=node('i','rg-note rg-note-'+n.lane,n.lane===0?'●':'◆');n.el=e;lanes[n.lane].append(e);
  }
  function resetNotes(){
    for(const lane of lanes)lane.classList.remove('rg-ready');
    for(const n of notes)n.el?.remove();
    notes=[];hitPads.forEach(b=>{b.classList.remove('rg-pulse');b.disabled=true});
  }
  function begin(which){
    f.clear();f.rearm();resetNotes();mode=which;playing=true;turn=0;score=0;
    haltBtn.hidden=false;startBtn.hidden=true;slowBtn.hidden=true;
    const pattern=patterns[Math.floor(Math.random()*patterns.length)];
    notes=pattern.map((lane,index)=>({lane,t:first+index*interval,done:false,el:null}));
    for(const b of hitPads)b.disabled=false;
    if(which==='slow'){status.textContent='慢练没有倒计时。跟着亮起的轨道点。';showSlow()}
    else{
      notes.forEach(renderNote);start=performance.now();
      status.textContent='准备，拍子要来啦！';f.raf(tick);
    }
  }
  function showSlow(){
    const n=notes[turn];if(!n)return;
    for(const lane of lanes)lane.classList.remove('rg-ready');
    renderNote(n);n.el.classList.add('rg-practice');lanes[n.lane].classList.add('rg-ready');
  }
  function tick(){
    if(!playing||mode!=='timed')return;
    const t=performance.now()-start;
    for(let lane=0;lane<2;lane++)lanes[lane].classList.toggle('rg-ready',notes.some(n=>!n.done&&n.lane===lane&&Math.abs(t-n.t)<windowMs));
    for(const n of notes){
      if(n.done)continue;
      const dt=n.t-t;
      if(dt<-windowMs){n.done=true;n.el.remove();continue}
      const travel=Math.max(0,Math.min(1.1,1-dt/1360));
      n.el.style.left=(85-travel*72)+'%';
      n.el.hidden=dt>1360;
    }
    if(t>notes.at(-1).t+windowMs+100){finish();return}
    f.raf(tick);
  }
  function hit(lane){
    if(!playing)return;
    const p=roster[lane],t=performance.now()-start;
    const candidate=mode==='slow'?notes[turn]:notes.find(n=>!n.done&&n.lane===lane&&Math.abs(t-n.t)<=windowMs);
    if(!candidate||candidate.lane!==lane){
      status.textContent=mode==='slow'?'试试另一条发光的轨道。':'看准拍子靠近发光线再点。';return;
    }
    candidate.done=true;candidate.el?.remove();score++;turn++;
    const b=hitPads[lane];b.classList.add('rg-pulse');f.after(()=>b.classList.remove('rg-pulse'),210);
    f.sound(p);f.motion(p);
    status.textContent='接住啦！ '+score+' / '+notes.length;
    if(mode==='slow'){
      if(turn>=notes.length){f.after(()=>finish(),280);return}
      showSlow();
    }
  }
  function finish(){
    if(!playing)return;
    const win=score>=5,msg=score===8?'八拍全接住！太棒了。':win?'接住 '+score+' 拍，拿到一颗星！':'接住 '+score+' 拍。再试一次，或者先慢慢练。';
    pause(msg);if(win)f.award(msg);
  }
  function pause(text){
    playing=false;f.clear();resetNotes();haltBtn.hidden=true;startBtn.hidden=false;slowBtn.hidden=false;
    status.textContent=text;
  }
  hitPads.forEach(b=>b.disabled=true);
  f.key(e=>{const i=e.key==='1'?0:e.key==='2'?1:-1;if(i>=0&&playing){e.preventDefault();hit(i)}});
  f.monitor(()=>{if(playing)pause('切离页面，挑战已暂停。')});
}
function repair(f,roster){
  const {stage,controls,status}=f.make('补上缺拍','先听完整四拍，再找出空格里是谁。点一次伙伴就能试听并作答。');
  const slots=node('div','rg-slots');stage.append(slots);
  const choices=node('div','rg-pads');const actions=node('div','rg-actions');controls.append(choices,actions);
  let round=0,puzzle=[],gap=2,finished=false,hasListened=false;
  let order=[],cards=[];
  const patterns=[[0,1,0,2],[2,0,1,0],[1,0,2,1],[0,2,1,2]];
  const listen=btn('听完整四拍',()=>demo(false),'rg-btn rg-primary');
  const broken=btn('听缺一拍',()=>demo(true));
  const next=btn('下一关',()=>{round++;make()});
  actions.append(listen,broken,next);
  function make(){
    f.clear();f.rearm();finished=false;hasListened=false;next.hidden=true;
    const seed=patterns[round%patterns.length];gap=[2,1,3,0][round%4];
    const picks=Array.from({length:3},(_,i)=>roster[(i+Math.floor(round/4))%roster.length]);
    puzzle=seed.map(i=>picks[i]);
    order=[...picks.slice(round%3),...picks.slice(0,round%3)];
    cards=puzzle.map((p,i)=>{
      const item=node('div','rg-slot'+(i===gap?' rg-missing':''));
      item.append(node('span','rg-num',String(i+1)));
      if(i===gap)item.append(node('b','rg-question','?'));
      else item.append(portrait(p),node('span','rg-card-name',p.name));
      return item;
    });
    slots.replaceChildren(...cards);choices.replaceChildren();
    order.forEach((p,i)=>{
      const b=btn('',()=>answer(p),'rg-btn rg-choice');
      b.append(portrait(p),node('span','',p.name),node('kbd','',String(i+1)));choices.append(b);
    });
    status.textContent='第 '+(round+1)+' 关。点「听完整四拍」开始。';
  }
  function demo(skip){
    f.clear();cards.forEach(c=>c.classList.remove('rg-playing'));
    if(!skip)hasListened=true;
    status.textContent=skip?'听一听：空格那一拍没有声音。':'仔细听：第 '+(gap+1)+' 拍是谁？';
    puzzle.forEach((p,i)=>f.after(()=>{
      cards.forEach((c,j)=>c.classList.toggle('rg-playing',i===j));
      if(!(skip&&i===gap)){f.sound(p,.46);f.motion(p)}
    },45+i*720));
    f.after(()=>cards.forEach(c=>c.classList.remove('rg-playing')),2960);
  }
  function answer(p){
    if(finished)return;
    f.clear();cards.forEach(c=>c.classList.remove('rg-playing'));
    f.sound(p,.46);f.motion(p);
    if(p!==puzzle[gap]){
      status.textContent='还不是这个。'+(hasListened?'再听一次第 '+(gap+1)+' 拍。':'先听完整四拍试试。');
      return;
    }
    finished=true;
    const c=cards[gap];c.classList.remove('rg-missing');c.classList.add('rg-restored');c.replaceChildren(node('span','rg-num',String(gap+1)),portrait(p),node('span','rg-card-name',p.name));
    const msg='找到了！第 '+(gap+1)+' 拍是 '+p.name+'。';
    status.textContent=msg;next.hidden=false;
    [...choices.children].forEach(b=>b.disabled=true);f.award(msg);f.motion(p,'evolve');
  }
  f.key(e=>{const i=Number(e.key)-1;if(i>=0&&i<3&&order[i]&&!finished){e.preventDefault();answer(order[i])}});
  f.monitor(()=>{f.clear();cards.forEach(c=>c.classList.remove('rg-playing'))});
  make();
}
function remix(f,roster){
  const {stage,controls,status}=f.make('混音工坊','把方格点亮，伙伴就在那一拍发声。播放后也能边听边改。');
  const tracks=roster.slice(0,3), beats=8;
  let grid=[],cells=[],step=-1,running=false,interval=420,due=0,gen=0,awardChecked=false;
  const mixer=node('div','rg-mixer');stage.append(mixer);
  const ruler=node('div','rg-row rg-ruler');
  ruler.append(node('span','rg-row-label','拍子'));
  for(let i=0;i<beats;i++)ruler.append(node('span','',String(i+1)));
  mixer.append(ruler);
  const actions=node('div','rg-actions');
  controls.append(actions);
  const start=btn('播放循环',()=>running?halt():go(),'rg-btn rg-primary');
  const presets=btn('试试这段',()=>pattern());
  const wipe=btn('清空',()=>clearGrid());
  const tempo=btn('慢速',()=>changeTempo());
  setButton(tempo,false);
  actions.append(start,presets,wipe,tempo);
  tracks.forEach((p,r)=>{
    const row=node('div','rg-row rg-row-'+r);mixer.append(row);
    const label=btn('',()=>{if(!running){f.clear();f.sound(p,.48);f.motion(p)}},'rg-btn rg-row-label');
    label.setAttribute('aria-label','试听 '+p.name);
    label.append(portrait(p),node('span','',p.name));row.append(label);
    grid[r]=Array(beats).fill(false);cells[r]=[];
    for(let c=0;c<beats;c++){
      const b=btn('',()=>toggle(r,c),'rg-cell');b.setAttribute('aria-label',p.name+' 第 '+(c+1)+' 拍');setButton(b,false);
      b.addEventListener('keydown',e=>{
        const offsets={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
        const x=offsets[e.key];if(!x)return;
        e.preventDefault();cells[(r+x[0]+tracks.length)%tracks.length][(c+x[1]+beats)%beats].focus();
      });
      cells[r][c]=b;row.append(b);
    }
  });
  function toggle(r,c){
    grid[r][c]=!grid[r][c];setButton(cells[r][c],grid[r][c]);
    if(!running&&grid[r][c]){f.clear();f.sound(tracks[r],.32);f.motion(tracks[r])}
    status.textContent=tracks[r].name+' 第 '+(c+1)+' 拍：'+(grid[r][c]?'开启':'关闭')+'。';
  }
  function layout(){cells.forEach((row,r)=>row.forEach((b,c)=>setButton(b,grid[r][c])))}
  function pattern(){
    const base=[[0,4],[2,6],[3,7]];
    grid.forEach((row,r)=>row.forEach((_,c)=>{row[c]=base[r].includes(c)}));layout();
    status.textContent='示例节拍已摆好。你可以点格子改成自己的。';
  }
  function clearGrid(){
    grid.forEach(row=>row.fill(false));layout();status.textContent='空白乐谱。点亮几个方格吧。';
  }
  function changeTempo(){
    interval=interval===420?600:420;setButton(tempo,interval===600);
    status.textContent=interval===600?'慢速播放':'标准速度';
  }
  function go(){
    if(!grid.some(row=>row.some(Boolean))){
      status.textContent='先点亮一个格子，或者按「试试这段」。';return;
    }
    f.clear();running=true;step=-1;gen++;
    start.textContent='停止循环';start.setAttribute('aria-pressed','true');
    due=performance.now();status.textContent='乐队在播放。你可以继续点亮或关掉方格。';
    pulse(gen);
  }
  function pulse(token){
    if(!running||token!==gen)return;
    const prev=step;step=(step+1)%beats;
    if(step===0&&prev===7&&!awardChecked&&grid.filter(row=>row.some(Boolean)).length>=2){
      awardChecked=true;f.award('你的八拍乐队拿到一颗星！');
      status.textContent='两位以上伙伴完成一整轮。拿到一颗星！';
    }
    for(let r=0;r<tracks.length;r++){
      if(prev>=0)cells[r][prev].classList.remove('rg-head');
      cells[r][step].classList.add('rg-head');
      if(grid[r][step]){f.sound(tracks[r],Math.min(.33,interval/1000-.055));f.motion(tracks[r])}
    }
    ruler.children[prev+1]?.classList.remove('rg-head');
    ruler.children[step+1].classList.add('rg-head');
    due+=interval;
    if(due<performance.now()-interval)due=performance.now()+interval;
    f.after(()=>pulse(token),Math.max(5,due-performance.now()));
  }
  function halt(text='乐队停下来了。你的节拍还在。'){
    running=false;gen++;f.clear();start.textContent='播放循环';start.setAttribute('aria-pressed','false');
    mixer.querySelectorAll('.rg-head').forEach(e=>e.classList.remove('rg-head'));step=-1;
    status.textContent=text;
  }
  setButton(start,false);
  f.monitor(()=>{if(running)halt('切离页面，循环已暂停。')});
  status.textContent='先摆自己的节拍，或者用「试试这段」听听。';
}
export function mountGame({id,root,roster,play,stop,clock,onStar,onMotion}){
  const config={rush:[2,rush],repair:[3,repair],remix:[3,remix]}[id];
  if(!config)throw new Error('Unknown rhythm game: '+id);
  const valid=roster.filter(p=>p?.image&&p?.sound);
  if(valid.length<config[0]){
    root.replaceChildren(node('p','rg-status','这轮伙伴还没准备好。先到其他游戏试试吧。'));
    return ()=>{};
  }
  const f=feature(id,root,valid,play,stop,onStar,onMotion);
  config[1](f,valid);
  return f.cleanup;
}

