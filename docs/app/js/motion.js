import {motionEase,shouldRollClock} from './motion-core.js?v=2.6.0-beta.5';
import {renderMotionClock,finishClockMotion} from './motion-clock.js?v=2.6.0-beta.5';

const animations=new Set(),pressed=new WeakMap(),closing=new WeakSet();
let lastKey=null,initialized=false,observer;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function animate(node,frames,options={}){
 if(!node||reduced()||typeof node.animate!=='function')return null;
 const animation=node.animate(frames,{duration:360,easing:motionEase,...options});animations.add(animation);
 animation.finished.then(()=>animations.delete(animation),()=>animations.delete(animation));return animation;
}
function pillRect(group){const active=group?.querySelector('button.active,a.active');return active&&active.getBoundingClientRect().width?{left:active.offsetLeft,top:active.offsetTop,width:active.offsetWidth,height:active.offsetHeight}:null;}
function visiblePillRect(group){
 const pill=group?.querySelector(':scope > .motion-selection');if(!pill)return pillRect(group);
 const rect=pill.getBoundingClientRect(),parent=group.getBoundingClientRect();if(!rect.width)return pillRect(group);
 return{left:rect.left-parent.left-(group.clientLeft||0),top:rect.top-parent.top-(group.clientTop||0),width:rect.width,height:rect.height};
}
function syncPill(group,before=null,dock=false){
 if(!group)return;
 group.classList.add(dock?'motion-dock':'motion-tabs');
 const target=pillRect(group);if(!target)return;
 let pill=group.querySelector(':scope > .motion-selection');
 if(!pill){pill=document.createElement('span');pill.className='motion-selection';pill.setAttribute('aria-hidden','true');group.prepend(pill);}
 pill.getAnimations().forEach(animation=>animation.cancel());
 Object.assign(pill.style,{left:'0px',top:'0px',width:target.width+'px',height:target.height+'px',transform:`translate(${target.left}px,${target.top}px)`});
 if(!before||Math.abs(before.left-target.left)+Math.abs(before.top-target.top)+Math.abs(before.width-target.width)<1)return;
 const horizontal=Math.abs(before.top-target.top)<3,sign=Math.sign(target.left-before.left)||1;
 const frames=[{transform:`translate(${before.left}px,${before.top}px)`,width:before.width+'px',height:before.height+'px'}];
 if(horizontal)frames.push({offset:.7,transform:`translate(${target.left+sign*5}px,${target.top}px)`,width:target.width+9+'px',height:target.height+'px'});
 frames.push({transform:`translate(${target.left}px,${target.top}px)`,width:target.width+'px',height:target.height+'px'});
 animate(pill,frames,{duration:dock?470:570});
}
export function captureScreenMotion(root){
 const clock=root.querySelector('.clock'),tabs=root.querySelector('.mode-tabs');
 return{key:lastKey,clockNode:clock,clock:clock?.dataset.clockValue||clock?.textContent,mode:tabs?.querySelector('.active')?.textContent,pill:visiblePillRect(tabs),dock:visiblePillRect(document.querySelector('.dock'))};
}
export function playScreenMotion(root,before,key){
 const same=before.key===key,changed=before.key!==null&&!same;
 let clock=root.querySelector('.clock');const tabs=root.querySelector('.mode-tabs'),mode=tabs?.querySelector('.active')?.textContent;
 if(clock){
  const value=clock.dataset.clockValue||clock.textContent;
  if(same&&before.clockNode&&before.clock===value&&before.mode===mode){clock.replaceWith(before.clockNode);clock=before.clockNode;}
  renderMotionClock(clock,value,{secret:clock.hasAttribute('data-clock'),elapsed:mode==='Stopwatch',from:same&&shouldRollClock(before.clock,value,before.mode!==mode)?before.clock:null,direction:tabs&&[...tabs.querySelectorAll('button')].findIndex(button=>button.textContent===mode)<[...tabs.querySelectorAll('button')].findIndex(button=>button.textContent===before.mode)?-1:1});
 }
 syncPill(tabs,same?before.pill:null);syncPill(document.querySelector('.dock'),before.dock,true);
 if(changed||before.key===null){
  animate(root,[{opacity:0,translate:`0 ${before.key===null?8:14}px`},{opacity:1,translate:'0 0'}],{duration:400});
  const candidates=[...root.querySelectorAll('.glass,.module-card,.scene-card,.together-room-card')];
  const panels=candidates.filter(node=>!candidates.some(parent=>parent!==node&&parent.contains(node))).slice(0,12);
  panels.forEach((node,index)=>animate(node,[{opacity:0,translate:'0 14px',scale:'.985'},{opacity:1,translate:'0 0',scale:'1'}],{duration:460,delay:Math.min(index*38,230),fill:'backwards'}));
 }
 lastKey=key;
}
export function enterDialog(node){animate(node,[{opacity:0,translate:'0 16px',scale:'.96'},{opacity:1,translate:'0 0',scale:'1'}],{duration:300});}
export function exitDialog(node,done){
 if(closing.has(node))return;closing.add(node);
 const animation=animate(node,[{opacity:1,translate:'0 0',scale:'1'},{opacity:0,translate:'0 9px',scale:'.98'}],{duration:150,fill:'forwards'});
 if(!animation){done();return;}
 node.inert=true;let finished=false;const finish=()=>{if(finished)return;finished=true;clearTimeout(timeout);done();};
 const timeout=setTimeout(finish,220);animation.finished.then(finish,finish);
}
export function enterChatMessage(node,own=false){animate(node,[{opacity:0,translate:`${own?8:-8}px 7px`,scale:'.98'},{opacity:1,translate:'0 0',scale:'1'}],{duration:280});}
export function enterToast(node){animate(node,[{opacity:0,translate:'20px 0',scale:'.97'},{opacity:1,translate:'0 0',scale:'1'}],{duration:320});}
export function exitToast(node){const animation=animate(node,[{opacity:1,translate:'0 0'},{opacity:0,translate:'12px 0'}],{duration:160});if(animation)animation.finished.then(()=>node.remove(),()=>node.remove());else node.remove();}
export function initMotion(){
 if(initialized)return;initialized=true;
 document.body.classList.add('motion-ready');
 document.addEventListener('pointerdown',event=>{
  if(event.button!==0||reduced())return;
  const node=event.target.closest('button:not(:disabled),.dock a,.scene-card');if(!node)return;
  pressed.get(node)?.cancel();const animation=animate(node,[{scale:'1'},{scale:'.95'},{scale:'1'}],{duration:300});if(animation)pressed.set(node,animation);
 });
 document.addEventListener('toggle',event=>{
  if(event.target.tagName==='DETAILS'&&event.target.open){
   for(const child of [...event.target.children].filter(node=>node.tagName!=='SUMMARY'))animate(child,[{opacity:0,translate:'0 -5px'},{opacity:1,translate:'0 0'}],{duration:230});
  }
 },true);
 const media=matchMedia('(prefers-reduced-motion: reduce)');media.addEventListener('change',()=>{if(media.matches){for(const animation of animations)animation.cancel();finishClockMotion();}});
 // The dock changes shape when a hidden beta link or native fullscreen is toggled.
 if(typeof ResizeObserver!=='undefined'){
  observer=new ResizeObserver(()=>{syncPill(document.querySelector('.dock'),null,true);syncPill(document.querySelector('#screen .mode-tabs'));});
  const dock=document.querySelector('.dock');if(dock)observer.observe(dock);
 }
 window.addEventListener('resize',()=>{syncPill(document.querySelector('.dock'),null,true);syncPill(document.querySelector('#screen .mode-tabs'));});
}
