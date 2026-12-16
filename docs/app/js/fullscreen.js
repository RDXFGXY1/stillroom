const ease='cubic-bezier(.22,1,.36,1)';
const duration=560;
const morphSelector='.clock,.current-task:not(.session-tools *),.session-tools,.timer-progress,.timer-hero>.timer-actions,.next-steps,.now-playing:not([hidden])';
const chromeSelector='.mode-tabs,.study-plan,.dock,.pinned-note,.app-header .brand,.app-header .utility';

// Animate live elements. Fullscreen promises and video decoding never block painting.
export function initFullscreen(ensureTimer) {
  const toggle=document.getElementById('fullscreen-toggle');
  let desired=document.body.classList.contains('immersive');
  let sequence=0,frame=0,cleanup=0,resizeFrame=0,until=0,nativePending=0;
  let lastRects=new Map();
  const animations=new Set(),ghosts=new Set();
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const capture=()=>new Map([...document.querySelectorAll(morphSelector)].map(node=>[node,node.getBoundingClientRect()]));

  function animate(node,keyframes,options){
    if(typeof node.animate!=='function')return;
    const animation=node.animate(keyframes,options);animations.add(animation);
    animation.finished.then(()=>animations.delete(animation),()=>animations.delete(animation));
    return animation;
  }
  function cancelAnimations(){
    for(const animation of animations)animation.cancel();animations.clear();
  }
  function removeGhosts(){for(const ghost of ghosts)ghost.remove();ghosts.clear();}
  function remember(){
    lastRects=capture();
    if(performance.now()<until)frame=requestAnimationFrame(remember);
    else frame=0;
  }
  function finishLater(ms){
    clearTimeout(cleanup);until=performance.now()+ms;
    if(!frame)frame=requestAnimationFrame(remember);
    cleanup=setTimeout(()=>{
      cancelAnimations();removeGhosts();delete document.body.dataset.focusMotion;
      toggle.removeAttribute('aria-busy');lastRects=capture();
    },ms+40);
  }
  function morph(before,ms=duration){
    const after=capture();
    for(const [node,rect] of before){
      const end=after.get(node);if(!end||!rect.width||!end.width)continue;
      const dx=rect.left-end.left,dy=rect.top-end.top,sx=rect.width/end.width,sy=rect.height/end.height;
      if(Math.abs(dx)+Math.abs(dy)+Math.abs(sx-1)+Math.abs(sy-1)<.5)continue;
      animate(node,[{transformOrigin:'top left',transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},{transformOrigin:'top left',transform:'none'}],{duration:ms,easing:ease});
    }
    lastRects=capture();finishLater(ms);
  }
  function fadeOut(selector){
    for(const node of document.querySelectorAll(selector)){
      const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
      if(!rect.width||!rect.height||style.display==='none')continue;
      const ghost=node.cloneNode(true);ghost.removeAttribute('id');
      ghost.querySelectorAll('[id]').forEach(child=>child.removeAttribute('id'));
      ghost.classList.add('focus-motion-ghost');ghost.setAttribute('aria-hidden','true');ghost.inert=true;
      for(const [key,value] of Object.entries({position:'fixed',left:`${rect.left}px`,top:`${rect.top}px`,right:'auto',bottom:'auto',width:`${rect.width}px`,height:`${rect.height}px`,margin:'0',display:style.display,transform:'none'}))ghost.style.setProperty(key,value,'important');
      ghost.style.setProperty('opacity',style.opacity);
      document.body.append(ghost);ghosts.add(ghost);
      const animation=animate(ghost,[{opacity:1,translate:'0 0'},{opacity:0,translate:'0 8px'}],{duration:160,easing:'ease-out',fill:'forwards'});
      animation?.finished.then(()=>{ghost.remove();ghosts.delete(ghost);},()=>{});
    }
  }
  function setLayout(active){
    document.body.classList.toggle('immersive',active);
    toggle.textContent=active?'Exit full screen (Esc)':'Full screen';
    toggle.setAttribute('aria-pressed',String(active));
  }
  function apply(active){
    const before=capture();cancelAnimations();removeGhosts();
    if(!reduced())fadeOut(active?chromeSelector:'.fullscreen-session');
    setLayout(active);
    if(reduced()){
      clearTimeout(cleanup);delete document.body.dataset.focusMotion;toggle.removeAttribute('aria-busy');lastRects=capture();return;
    }
    document.body.dataset.focusMotion=active?'entering':'exiting';toggle.setAttribute('aria-busy','true');
    morph(before);
    for(const node of document.querySelectorAll(active?'.fullscreen-session':chromeSelector)){
      if(node.getBoundingClientRect().width)animate(node,[{opacity:0,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:340,delay:75,easing:ease,fill:'backwards'});
    }
  }
  function retarget(){
    if(reduced()||(!nativePending&&performance.now()>until))return;
    const before=new Map(lastRects);cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(()=>{cancelAnimations();removeGhosts();morph(before,420);});
  }
  function requestNative(active){
    let result;
    try{
      if(active&&!document.fullscreenElement)result=document.documentElement.requestFullscreen?.();
      else if(!active&&document.fullscreenElement)result=document.exitFullscreen?.();
    }catch{return;}
    if(!result)return;
    nativePending++;
    Promise.resolve(result).then(()=>{
      if(!desired&&document.fullscreenElement)Promise.resolve(document.exitFullscreen?.()).catch(()=>{});
    },()=>{/* The live immersive layout remains available if native fullscreen is blocked. */}).finally(()=>{nativePending--;});
  }
  function change(active,native=true){
    desired=active;const ticket=++sequence;
    // This call keeps the original click activation, but nothing waits for its promise.
    if(native)requestNative(active);
    if(active&&!document.querySelector('.timer-hero')){
      return Promise.resolve(ensureTimer()).then(()=>{if(ticket===sequence)apply(active);});
    }
    apply(active);return Promise.resolve();
  }
  toggle.addEventListener('click',()=>change(!desired));
  window.addEventListener('resize',retarget);
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement&&desired&&!nativePending)change(false,false);
    else retarget();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&desired)change(false,!!document.fullscreenElement);
  });
  return change;
}
