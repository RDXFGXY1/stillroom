import {motionEase,shouldRollClock} from './motion-core.js?v=2.9.3';
import {renderMotionClock,finishClockMotion} from './motion-clock.js?v=2.9.3';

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
// Keep the first two groups in place while the stopwatch seconds unfold.
function captureDigits(clock){
 if(!clock||reduced())return null;
 return [...clock.querySelectorAll('.clock-face > *')].map(node=>({node,rect:node.getBoundingClientRect()}));
}
function shiftClock(clock,before,elapsed){
 if(!before.digits?.length||reduced()||elapsed===(before.mode==='Stopwatch'))return;
 const previous=before.digits,current=captureDigits(clock);
 if(!current?.length)return;
 const anchor=clock.getBoundingClientRect();
 // Align on the first colon even for a three-digit minute count.
 const offset=before.clock.indexOf(':')-clock.dataset.clockValue.indexOf(':');
 const oldEnd=previous.length-(elapsed?0:3),newEnd=current.length-(elapsed?3:0);
 current.forEach(({node,rect},i)=>{
  const start=previous[i+offset]?.rect;
  if(i>=newEnd||!start||i+offset>=oldEnd){
   animate(node,[{opacity:0,transform:'translateX(-.04em) scale(.75)'},{opacity:1,transform:'none'}],
    {duration:345,delay:215+Math.max(0,i-newEnd)*46,fill:'backwards'});
   return;
  }
  if(!rect.height||!start.height)return;
  const dx=start.left+start.width/2-rect.left-rect.width/2;
  const dy=start.top+start.height/2-rect.top-rect.height/2;
  animate(node,[{transform:`translate(${dx}px,${dy}px) scale(${start.height/rect.height})`},{transform:'none'}],
    {duration:520,delay:elapsed?0:148,fill:'backwards'});
 });
 if(!elapsed)previous.slice(-3).forEach(({node,rect},i)=>{
  const ghost=node.cloneNode(true);
  ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{position:'absolute',pointerEvents:'none',margin:'0',
   top:rect.top-anchor.top+'px',left:rect.left-anchor.left+'px',fontSize:rect.height/1.12+'px'});
  clock.append(ghost);
  const out=animate(ghost,[{opacity:1,transform:'none'},{opacity:0,transform:'translateX(.04em) scale(.7)'}],
   {duration:157,delay:(2-i)*20,easing:'ease-out',fill:'forwards'});
  if(out)out.finished.then(()=>ghost.remove(),()=>ghost.remove());else ghost.remove();
 });
}

export function captureScreenMotion(root){
 const clock=root.querySelector('.clock'),tabs=root.querySelector('.mode-tabs');
 const toggle=root.querySelector('.solo-hero .timer-toggle');
 return{key:lastKey,digits:tabs?captureDigits(clock):null,running:root.querySelector('.solo-hero')?.dataset.running,toggleColor:toggle&&getComputedStyle(toggle).backgroundColor,
  clockNode:clock,clock:clock?.dataset.clockValue||clock?.textContent,mode:tabs?.querySelector('.active')?.textContent,
  pill:visiblePillRect(tabs),dock:visiblePillRect(document.querySelector('.dock'))};
}
export function screenMotionTargets(root){
 // Opacity on a glass ancestor creates a backdrop root: its cards can no
 // longer sample the wallpaper until the fade finishes. Leave those ancestors
 // and the surfaces themselves untouched; only reveal their foreground content.
 const nodes=[...root.querySelectorAll('*')],protectedNodes=new Set([root]);
 for(const node of nodes){
  const style=getComputedStyle(node);
  if(node.matches?.('.glass,.modal,.toast,.music-search,.music-library,.music-sources,.mode-tabs,.workspace-notice,.together-chat-panel')||(style.backdropFilter&&style.backdropFilter!=='none')||(style.webkitBackdropFilter&&style.webkitBackdropFilter!=='none')){
   for(let parent=node;parent&&parent!==root;parent=parent.parentElement)protectedNodes.add(parent);
  }
 }
 return nodes.filter(node=>!protectedNodes.has(node)&&protectedNodes.has(node.parentElement)).slice(0,24);
}
export function playScreenMotion(root,before,key,transitioning=false){
 const same=before.key===key,changed=before.key!==null&&!same;
 let clock=root.querySelector('.clock');const tabs=root.querySelector('.mode-tabs'),mode=tabs?.querySelector('.active')?.textContent;
 if(clock){
  const value=clock.dataset.clockValue||clock.textContent;
  if(same&&before.clockNode&&before.clock===value&&before.mode===mode){clock.replaceWith(before.clockNode);clock=before.clockNode;}
  renderMotionClock(clock,value,{secret:clock.hasAttribute('data-clock'),elapsed:mode==='Stopwatch',from:same&&shouldRollClock(before.clock,value,before.mode!==mode)?before.clock:null,direction:tabs&&[...tabs.querySelectorAll('button')].findIndex(button=>button.textContent===mode)<[...tabs.querySelectorAll('button')].findIndex(button=>button.textContent===before.mode)?-1:1});
  if(same&&before.mode!==mode)shiftClock(clock,before,mode==='Stopwatch');
 }
 syncPill(tabs,same?before.pill:null);syncPill(document.querySelector('.dock'),transitioning&&document.documentElement.dataset.navSwap?null:before.dock,true);
 const hero=root.querySelector('.solo-hero');
 if(same&&hero){
  if(before.running!==hero.dataset.running){
   animate(hero.querySelector('.timer-toggle'),[{backgroundColor:before.toggleColor},{}],{duration:320});
   animate(hero.querySelector('.play-content'),[{opacity:0,translate:'0 5px',scale:'.92'},{opacity:1,translate:'0 0',scale:'1'}],{duration:240});
   animate(hero.querySelector('.timer-progress:not([hidden])'),[{opacity:0},{opacity:1}],{duration:300});
  }
  if(before.mode!==mode){
   animate(hero.querySelector('.session-tools'),[{opacity:0,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:300});
  }
 }
 if(!transitioning&&(changed||before.key===null)){
  if(!reduced())screenMotionTargets(root).forEach((node,index)=>animate(node,[{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:340,delay:Math.min(index*14,90),fill:'backwards'}));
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

// Capture only the changing page. Playback, wallpaper and dock stay live.
let pageTransition;
export async function transitionWorkspace(name,presentation,commit){
 const body=document.body,root=document.documentElement,previous=body.dataset.route;
 const changing=lastKey!==null&&previous!==name&&
  (presentation.full||presentation.floating||body.classList.contains('studio-desk'));
 if(!changing||reduced()||!document.startViewTransition||document.hidden||document.querySelector('.pip-tour'))return commit(false);
 pageTransition?.skipTransition();
 const dock=document.querySelector('.dock a[href="#'+name+'"]');
 if(presentation.floating&&dock){
  const rect=dock.getBoundingClientRect();
  root.style.setProperty('--window-origin',rect.left+rect.width/2+'px');
 }
 if(presentation.full!==body.classList.contains('full-desk'))root.dataset.navSwap='true';
 else delete root.dataset.navSwap;
 root.dataset.arriving=presentation.floating?'window':presentation.timer?'timer':'desk';
 root.dataset.leaving=body.classList.contains('floating-desk')?'window':'desk';
 const transition=pageTransition=document.startViewTransition(()=>commit(true));
 // Rapid navigation can skip the snapshot before it's ready. The DOM update
 // still runs, and any actual render failure propagates via updateCallbackDone.
 transition.ready.catch(()=>{});
 const finish=()=>{
  if(pageTransition!==transition)return;
  delete root.dataset.arriving;
  delete root.dataset.leaving;
  delete root.dataset.navSwap;
  root.style.removeProperty('--window-origin');
  pageTransition=null;
 };
 transition.finished.then(finish,finish);
 await transition.updateCallbackDone;
}
