import * as T from './vendor/three.module.min.js';
import {guide} from './model-guide.js';
const $=id=>document.getElementById(id), details=c=>guide[c.art]??['尺度示意',c.fact,['模型中心',[0,0,0]]];
export function createInspector(options){
 const h=$('modelInfo'), focus=$('modelPoint'), guideBox=$('modelFeatures'), axes=$('modelAxes'), mark=new T.Vector3();
 let art=null,pin=0;
 function render(c){
  if(!c)return;const cfg=details(c);
  if(!cfg)return;
  if(c.art!==art){art=c.art;pin=0;guideBox.replaceChildren();
    for(let i=2;i<cfg.length;i++){const b=document.createElement('button');b.textContent=cfg[i][0];b.setAttribute('aria-pressed',String(i===2));b.onclick=()=>{pin=i-2;Array.from(guideBox.children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===pin)));};guideBox.append(b)}
   $('modelKind').textContent=cfg[0];$('modelNote').textContent=cfg[1];}
 }
 function visible(on){h.hidden=!on;axes.hidden=!on;focus.hidden=!on;if(!on){art=null;pin=0}}
 for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>options.onAim(Number(b.dataset.yaw));
 function draw(c,g,cam,W,H,on){
  if(!on)return;
  render(c);
  const cfg=details(c),selected=cfg?.[pin+2];if(!selected){focus.hidden=true;return;}
  g.updateWorldMatrix(true,false);mark.fromArray(selected[1]).applyMatrix4(g.matrixWorld).project(cam);
  const x=(mark.x*.5+.5)*W,y=(.5-mark.y*.5)*H,visible=mark.z>-1&&mark.z<1&&x>9&&x<W-9&&y>65&&y<H-100;
  focus.hidden=!visible;if(visible){focus.style.left=x+'px';focus.style.top=y+'px';focus.setAttribute('aria-label',selected[0]);}
 }
 return {visible,draw};
}

