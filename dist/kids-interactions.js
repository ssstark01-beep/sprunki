/* Kids site preferences: no dependencies, persistent per origin, no tracking. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.kfToolsReady !== undefined ||
      root.matches('[data-kf-no-tools]') || document.body?.matches('[data-kf-no-tools]')) return;
  const speechExcluded = root.matches('[data-kf-no-speech]') || document.body?.matches('[data-kf-no-speech]') ||
      /(?:^|\/)(?:cosmic(?:-zoom(?:-safari)?)?|cosmos|universe|space-scale|space)(?:\/|\.html$|$)/i.test(location.pathname);
  root.dataset.kfToolsReady = 'true';

  const names = {system:'系统',star:'星星',rocket:'火箭',paw:'猫爪',note:'音符'};
  const hasOwn = key => Object.prototype.hasOwnProperty.call(names,key);
  const keys = {cursor:'kf.cursor.v1', speech:'kf.hoverVoice.v1', voice:'kf.chineseVoice.v3'};
  const selectors = '[data-kf-say], nav a[href], a.game-card[href], a.kids-game-card[href]';
  const silentArea = '[data-kf-no-speech], [data-kf-no-tools], [data-cosmic-game], #cosmicGame, [inert], [aria-hidden=true], [hidden]';
  const readingControls = '[data-kf-read],[data-kf-settings],[data-kf-voice-toggle],#kfPreferences';
  const precise = typeof matchMedia==='function' ? matchMedia('(any-hover: hover) and (any-pointer: fine)') : {matches:false};
  const get = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const set = (key,value) => { try { localStorage.setItem(key,value); } catch { /* in-memory setting still applies */ } };
  const compact = (text,max=74) => {
    const chars=Array.from(String(text||'').replace(/\s+/g,' ').trim());
    return chars.length>max ? chars.slice(0,max).join('')+'…' : chars.join('');
  };
  const speech = !speechExcluded && typeof window.speechSynthesis!=='undefined' && typeof window.SpeechSynthesisUtterance==='function'
    ? window.speechSynthesis : null;
  const prefersVoice = () => get(keys.speech)!=='off';
  let cursor = get(keys.cursor); if(!hasOwn(cursor)) cursor='system';
  let speechOn = prefersVoice(), armed=true, mouseTarget=null, focusTarget=null, pending=null;
  let owned=null, lastText='', lastAt=0, returnFocus=null, modality='none';
  const button = (text, className) => {
    const b=document.createElement('button'); b.type='button'; b.textContent=text;
    if(className) b.className=className; return b;
  };
  const html = `<div class="kf-panel">
    <header class="kf-tools-top"><div><h2 id="kfToolTitle">游乐设置</h2><p class="kf-tools-muted">选一个喜欢的鼠标，也可以听听按钮在说什么。</p></div>
    <button type="button" class="kf-tools-dismiss">关上</button></header>
    <section aria-labelledby="kfCursorTitle"><h3 id="kfCursorTitle">鼠标样式</h3><p id="kfCursorHelp" class="kf-tools-muted"></p>
    <div class="kf-cursor-options" role="group" aria-label="选择鼠标样式"></div></section>
    <section class="kf-tools-block" aria-labelledby="kfSpeechTitle"><div class="kf-toggle-row"><div>
    <h3 id="kfSpeechTitle">中文朗读</h3><p class="kf-tools-muted">默认开启。鼠标停一会儿或用键盘选中会读出短提示；也可以在首页关闭。</p></div>
    <button type="button" class="kf-speech-toggle" aria-pressed="false">开启悬停朗读</button></div>
    <div class="kf-toggle-row kf-picker-row" style="margin-top:10px"><label for="kfVoiceSelect">中文声音</label><select id="kfVoiceSelect" style="font:inherit;max-width:min(100%,19em);min-height:44px;border:1px solid #ced7ef;border-radius:12px;padding:5px 8px;background:#fff;color:#25365b"></select><button type="button" class="kf-voice-sample">试听</button></div>
    <p class="kf-tools-muted" style="margin-top:9px">自动模式播放预先制作的普通话短录音，不临时换成本机声音。手机可直接点卡片的小喇叭。</p>
    <div class="kf-speech-targets" aria-label="点一下读这个页面的入口"></div>
    <p class="kf-tools-muted" id="kfToolStatus" role="status" aria-live="polite"></p></section></div>`;
  const dialog=document.createElement('dialog'); dialog.className='kf-preferences';dialog.id='kfPreferences';
  dialog.setAttribute('aria-labelledby','kfToolTitle');dialog.innerHTML=html;document.body.append(dialog);
  const close=dialog.querySelector('.kf-tools-dismiss'), cursorHelp=dialog.querySelector('#kfCursorHelp');
  const choices=dialog.querySelector('.kf-cursor-options'), toggle=dialog.querySelector('.kf-speech-toggle');
  const voiceSelect=dialog.querySelector('#kfVoiceSelect'), voiceSample=dialog.querySelector('.kf-voice-sample');
  let voiceList=[], lastVoice='', preferredVoice=get(keys.voice)||'auto';
  const readList=dialog.querySelector('.kf-speech-targets'), status=dialog.querySelector('#kfToolStatus');
  const launchers=[...document.querySelectorAll('[data-kf-settings]')];
  const quickToggles=[...document.querySelectorAll('[data-kf-voice-toggle]')];
  if(!launchers.length){
    const launcher=button('游乐设置','kf-tools-launcher');
    launcher.setAttribute('data-kf-settings','');document.body.append(launcher);launchers.push(launcher);
  }
  const options = Object.entries(names).map(([id,name])=>{
    const option=button('','kf-cursor-option');option.dataset.kfStyle=id;
    option.setAttribute('aria-label',name);
    const image=document.createElement('span');image.className='kf-cursor-preview';image.dataset.style=id;
    image.setAttribute('aria-hidden','true'); if(id==='system')image.textContent='↖';
    const check=document.createElement('span');check.className='kf-selected-mark';check.textContent='✓';check.setAttribute('aria-hidden','true');
    option.append(image,document.createTextNode(name),check);
    option.addEventListener('click',()=>applyCursor(id,true));
    choices.append(option);return option;
  });
  function applyCursor(mode,remember=false) {
    cursor=hasOwn(mode)?mode:'system';
    root.dataset.kfCursor=cursor;
    root.toggleAttribute('data-kf-custom-cursor',cursor!=='system');
    if(remember) set(keys.cursor,cursor);
    for(const o of options){const selected=o.dataset.kfStyle===cursor;o.setAttribute('aria-pressed',String(selected));o.lastElementChild.hidden=!selected;}
    cursorHelp.textContent='当前：'+names[cursor]+'。'+(precise.matches?'点一个样式，鼠标马上换装。':'触屏可以预览和保存；接上鼠标才会显示。');
  }
  if(speechExcluded){dialog.querySelector('#kfSpeechTitle').closest('section').hidden=true;}
  applyCursor(cursor);
  precise.addEventListener?.('change',()=>applyCursor(cursor));

  function setStatus(text){
    if(status.textContent!==text) status.textContent=text;
  }
  function syncVoice(){
    toggle.setAttribute('aria-pressed',String(speechOn));
    for(const quick of quickToggles){quick.setAttribute('aria-pressed',String(speechOn));quick.textContent=speechOn?'朗读开':'朗读关';}
    toggle.disabled=false;
    toggle.textContent=speechOn?'关闭悬停朗读':'开启悬停朗读';
    if(speechExcluded) setStatus('这一页由游戏自己播放声音。');
    else if(!speech&&!PackContext) setStatus('这个浏览器没有可用的朗读功能。');
    else if(speechOn&&!armed) setStatus('朗读已开启，先在页面点一下再使用。');
  }
  const packBase=new URL('assets/menu-narration/',document.currentScript?.src||document.baseURI);
  const PackContext=window.AudioContext||window.webkitAudioContext;
  const clipKey=text=>String(text||'').split(/[。！？]/,1)[0].replace(/^[\s\p{S}]+/u,'').trim();
  let packCtx=null,packManifest=null,packBuffer=null,packSource=null,packLoad=null,packSequence=0,packError=false;
  function cancelClip(){packSequence++;delete root.dataset.kfPlaying;if(packSource){try{packSource.stop();}catch{}packSource=null;}}
  function menuLoad(){
    if(packLoad||speechExcluded||!PackContext)return packLoad;
    try{packCtx=new PackContext();}catch{packError=true;return null;}
    packLoad=Promise.all([
      fetch(new URL('clips.json?v=menu1',packBase)).then(r=>{if(!r.ok)throw Error('map');return r.json();}),
      fetch(new URL('menu.mp3?v=menu1',packBase)).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer();})
    ]).then(async([manifest,bytes])=>{
      if(!manifest||!manifest.clips||!manifest.aliases)throw Error('map');
      packManifest=manifest;
      packBuffer=await packCtx.decodeAudioData(bytes);
      refreshVoices(true);
      return true;
    }).catch(()=>{packError=true;refreshVoices(true);return false;});
    return packLoad;
  }
  function unlockClips(){
    if(speechExcluded||preferredVoice!=='auto')return;
    menuLoad();
    if(packCtx&&packCtx.state!=='running')packCtx.resume().catch(()=>{});
    const hint=document.querySelector('[data-kf-unlock-hint]');
    if(hint){hint.textContent='';delete hint.dataset.kfUnlockHint;}
  }
  function recorded(text,explicit){
    if(speechExcluded||!PackContext)return false;
    const key=clipKey(text),id=packManifest&&(packManifest.aliases[key]||key);
    const seq=packSequence;
    function play(){
      if(packSequence!==seq||document.hidden||preferredVoice!=='auto')return false;
      const clip=packManifest?.clips[packManifest.aliases[key]||key];
      if(!clip||!packBuffer||packCtx.state!=='running')return false;
      if(clip[0]<0||clip[1]<=0||clip[0]+clip[1]>packBuffer.duration+.1)return false;
      const n=packCtx.createBufferSource();n.buffer=packBuffer;
      n.connect(packCtx.destination);n.onended=()=>{n.disconnect();if(packSource===n){packSource=null;delete root.dataset.kfPlaying;}};
      try{n.start(0,clip[0],clip[1]);packSource=n;root.dataset.kfPlaying=packManifest.aliases[key]||key;return true;}catch{n.disconnect();return false;}
    }
    if(packBuffer&&packCtx.state==='running')return play();
    if(explicit&&!packError){
      unlockClips();
      if(packManifest&&!packManifest.clips[id])return false;
      const ready=menuLoad();
      if(!ready)return false;
      Promise.all([ready,packCtx.state==='running'?Promise.resolve():packCtx.resume().catch(()=>{})]).then(()=>{if(!play()&&seq===packSequence)setStatus('这项录音还没播出，可以再点一次。');});
      return true;
    }
    if(!packError)menuLoad();
    if(!explicit&&packBuffer&&packCtx?.state!=='running'){
      const hint=document.getElementById('home-voice-status');
      if(hint&&!hint.textContent){hint.textContent='点一下页面，开启预录朗读。';hint.dataset.kfUnlockHint='true';}
    }
    return false;
  }
  menuLoad();
  function stop(cancelSchedule=true){
    if(cancelSchedule&&pending!==null){clearTimeout(pending);pending=null;}
    cancelClip();
    const record=owned;owned=null;
    if(record) speech.cancel(); // only cancel when our own utterance was accepted
  }
  const langOf=v=>String(v.lang||'').replaceAll('_','-').toLowerCase();
  const keyOf=v=>v.voiceURI||v.name+'|'+langOf(v);
  const quality=v=>/premium|enhanced|natural|neural|高品質|高品质|增强|優質|优质/i.test((v.name||'')+' '+(v.voiceURI||'')) || (/^zh-(?:cn|hans)(?:-|$)/.test(langOf(v)) && /^声音\s*[24]$/.test(v.name||'')) ?100:0;
  const region=v=>/^zh-(?:cn|hans)(?:-|$)|^cmn(?:-|$)/.test(langOf(v))?20:/^zh-(?:tw|hant)(?:-|$)/.test(langOf(v))?12:6;
  function refreshVoices(force=false){
    const normalized=(speech?.getVoices?.()??[]).filter(v=>v.localService!==false&&/^(?:zh|cmn|yue)(?:-|$)/.test(langOf(v)));
    const unique=[...new Map(normalized.map(v=>[keyOf(v),v])).values()];
    const signature=unique.map(keyOf).join('\u0000');
    if(!force&&signature===lastVoice&&voiceSelect.options.length)return;
    lastVoice=signature;voiceList=unique.sort((a,b)=>(quality(b)+region(b))-(quality(a)+region(a)));
    voiceSelect.replaceChildren(new Option('预录普通话（默认）','auto'));
    for(const v of voiceList)voiceSelect.add(new Option(v.name+' · '+v.lang,keyOf(v)));
    voiceSelect.value=voiceList.some(v=>keyOf(v)===preferredVoice)?preferredVoice:'auto';
    voiceSelect.disabled=false;voiceSample.disabled=!(PackContext||voiceList.length);
  }
  function getChineseVoice(){
    if(!voiceList.length)refreshVoices();
    const selection=voiceList.find(v=>keyOf(v)===preferredVoice);
    if(selection)return selection;
    // Prefer a natural-quality Mandarin pack. Otherwise try a second Mandarin voice
    // before the same first default this site used previously. Cantonese is selectable.
    const mandarin=voiceList.filter(v=>!/^yue(?:-|$)|^zh-(?:hk|mo)(?:-|$)/.test(langOf(v)));
    const high=mandarin.find(v=>quality(v)>0);
    return high||mandarin[1]||mandarin[0]||voiceList[0]||null;
  }
  refreshVoices();
  speech?.addEventListener?.('voiceschanged',refreshVoices);
  voiceSelect.addEventListener('change',()=>{
    preferredVoice=voiceSelect.value;set(keys.voice,preferredVoice);
    say('今天去哪里玩？我们一起出发吧。',true);
  });
  voiceSample.addEventListener('click',()=>say('今天去哪里玩？我们一起出发吧。',true));
  function say(text,explicit=false){
    text=compact(text);
    if(!text||document.hidden||(!explicit&&(!speechOn||!armed)))return false;
    if(!explicit&&text===lastText&&Date.now()-lastAt<1100)return false;
    if(preferredVoice==='auto'){
      stop();const did=recorded(text,explicit);
      if(did){lastText=text;lastAt=Date.now();setStatus('');return true;}
      if(explicit)setStatus(packError?'语音资源没加载成功。':'这项暂时没有录音。');
      return false;
    }
    if(!speech)return false;
    const voice=getChineseVoice();
    if(!voice){setStatus('没有可用的本机中文语音。');return false;}
    if(!owned&&(speech.speaking||speech.pending)){if(explicit)setStatus('另一段声音正在播放，可以等它播完。');return false;}
    stop(); const u=new SpeechSynthesisUtterance(text);
    u.voice=voice;u.lang=voice.lang||'zh-CN';u.rate=.99;u.pitch=1;
    owned=u;lastText=text;lastAt=Date.now();
    const clear=()=>{if(owned===u)owned=null;};
    u.onend=clear;
    u.onerror=e=>{if(owned!==u)return;clear();if(e.error==='not-allowed'){armed=false;syncVoice();}else setStatus('这次没有播出，可再点一次朗读。');};
    try{speech.speak(u);setStatus('');return true;}catch{clear();setStatus('浏览器暂时没有播放语音。');return false;}
  }
  function describe(target){
    if(!(target instanceof Element)||target.closest(silentArea))return '';
    if(target.matches(readingControls)&&!target.hasAttribute('data-kf-read'))return '';
    const explicit=target.getAttribute('data-kf-say');
    const caption=target.querySelector('h2,h3,[data-kf-title]')?.textContent;
    const safe=explicit||target.getAttribute('aria-label')||caption||
      (target.matches('nav a[href],h1')?target.textContent:'');
    const text=compact(safe);
    return /[\u3400-\u9fff]/.test(text)?text:'';
  }
  function findTarget(target){
    if(!(target instanceof Element) || target.closest(readingControls)) return null;
    const el=target.closest(selectors);
    if(!el||el.closest(silentArea)||el.matches(':disabled,[aria-disabled=true]'))return null;
    return describe(el)?el:null;
  }
  function schedule(el,kind){
    if(!speechOn||!armed||!el||dialog.open)return;
    if(pending!==null)clearTimeout(pending);
    pending=setTimeout(()=>{
      pending=null;
      if(!el.isConnected||(kind==='keyboard'?focusTarget:mouseTarget)!==el)return;
      const words=describe(el);
      say(words.split(/[。！？]/,1)[0]||words);
    },kind==='keyboard'?80:120);
  }
  function populateReadList(){
    const seen=new Set();readList.replaceChildren();if(speechExcluded)return;
    let candidates=[...document.querySelectorAll('[data-kf-say]'),...document.querySelectorAll(selectors)];
    const heading=document.querySelector('main h1,h1');
    if(heading)candidates.unshift(heading);
    for(const el of candidates){
      if(!el.getClientRects().length)continue;
      const text=describe(el);if(!text||seen.has(text))continue;seen.add(text);
      const b=button(compact(text,18));b.title=text;b.setAttribute('aria-label','朗读：'+text);b.disabled=!PackContext&&!speech;
      b.addEventListener('click',()=>say(text,true));readList.append(b);
      if(seen.size>=9)break;
    }
    if(!seen.size){const p=document.createElement('p');p.className='kf-tools-muted';p.textContent='这一页没有可单独朗读的入口。';readList.append(p);}
  }
  function arm(){if(speechOn&&!armed){armed=true;syncVoice();}}
  function openDialog(launch){
    returnFocus=launch;stop();arm();refreshVoices();populateReadList();syncVoice();
    if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
    close.focus();
  }
  function closeDialog(){
    if(typeof dialog.close==='function')dialog.close();
    else{dialog.removeAttribute('open');afterClose();}
  }
  function afterClose(){stop();mouseTarget=null;focusTarget=null;returnFocus?.focus();returnFocus=null;}
  close.addEventListener('click',closeDialog);
  dialog.addEventListener('close',afterClose);
  dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog();});
  for(const launcher of launchers){
    launcher.setAttribute('aria-haspopup','dialog');
    launcher.setAttribute('aria-controls','kfPreferences');
    launcher.addEventListener('click',e=>{e.preventDefault();openDialog(launcher);});
  }
  function toggleAutoReading(){
    speechOn=!speechOn;armed=speechOn;set(keys.speech,speechOn?'on':'off');stop();
    setStatus(speechOn?'把鼠标停在入口上试试。':'已关闭悬停朗读。');
    syncVoice();
  }
  toggle.addEventListener('click',toggleAutoReading);
  for(const quick of quickToggles) quick.addEventListener('click',toggleAutoReading);
  syncVoice();
  document.addEventListener('pointerdown',event=>{
    if(!event.isTrusted)return;if(speechOn)unlockClips();modality=event.pointerType==='touch'?'touch':'pointer';
    // A real click/press arms a persisted choice without affecting navigation.
    if(!(event.target instanceof Element)||!event.target.closest(silentArea))arm();
  },true);
  document.addEventListener('keydown',event=>{
    if(!event.isTrusted)return;if(speechOn)unlockClips();modality='keyboard';
    if(event.key==='Escape'&&dialog.open&&typeof dialog.showModal!=='function'){closeDialog();return;}
    if(!(event.target instanceof Element)||!event.target.closest(silentArea))arm();
  },true);
  document.addEventListener('pointerover',event=>{
    if(!['mouse','pen'].includes(event.pointerType)||!precise.matches)return;
    const el=findTarget(event.target);
    if(!el||el===mouseTarget)return;
    stop();mouseTarget=el;schedule(el,'mouse');
  },true);
  document.addEventListener('pointerout',event=>{
    if(!['mouse','pen'].includes(event.pointerType)||!mouseTarget)return;
    if(event.relatedTarget instanceof Node&&mouseTarget.contains(event.relatedTarget))return;
    stop();mouseTarget=null;
  },true);
  document.addEventListener('focusin',event=>{
    if(modality!=='keyboard')return;
    const el=findTarget(event.target);if(!el||el===focusTarget)return;
    stop();focusTarget=el;schedule(el,'keyboard');
  });
  document.addEventListener('focusout',event=>{
    if(!focusTarget||!focusTarget.contains(event.target))return;
    if(event.relatedTarget instanceof Node&&focusTarget.contains(event.relatedTarget))return;
    stop();focusTarget=null;
  });
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    if(speechOn&&event.isTrusted)unlockClips();
    const control=event.target.closest('[data-kf-read]');
    if(control&&!control.closest('#kfPreferences')&&!control.closest(silentArea)){
      const text=control.getAttribute('data-kf-read')||control.getAttribute('aria-label')||control.textContent;
      const statusId=control.getAttribute('aria-describedby');
      const output=statusId&&document.getElementById(statusId);
      const playing=say(text,true);
      if(output) output.textContent=playing?'':status.textContent||'暂时不能播放中文朗读。';
      return;
    }
    if(event.target.closest('a[href]'))stop();
  },true);
  addEventListener('pagehide',()=>stop());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  addEventListener('storage',event=>{
    if(event.key===keys.cursor)applyCursor(get(keys.cursor));
    if(event.key===keys.speech){speechOn=prefersVoice();armed=speechOn;stop();syncVoice();}
    if(event.key===keys.voice){preferredVoice=get(keys.voice)||'auto';voiceSelect.value=voiceList.some(v=>keyOf(v)===preferredVoice)?preferredVoice:'auto';stop();}
  });
})();
