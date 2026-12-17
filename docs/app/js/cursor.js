import {h,button,dialog} from './dom.js?v=2.9.1';
import {events} from './store.js?v=2.9.1';
import {running} from './timer.js?v=2.9.1';
import {loopGesture} from './pip-gestures.js?v=2.9.1';

const designs={pip:'Pip',comet:'Comet',system:'System'};
const root=document.documentElement;
const storageKey='stillroom-pointer';
const motion=matchMedia('(any-pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)');
let design='pip',effects=true,clearReaction;

function apply(){
  root.dataset.cursor=design;
  const enabled=motion.matches&&effects&&design!=='system';
  for(const [type,handler] of [['pointerdown',spark],['pointermove',move],['click',feed]]){
    if(enabled)document.addEventListener(type,handler,{passive:true});
    else document.removeEventListener(type,handler);
  }
  cancel();
}

export function initCursor(){
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(saved&&Object.hasOwn(designs,saved.design)){
      design=saved.design;
      effects=saved.effects!==false;
    }
  }catch{/* Local preferences may be disabled. */}
  apply();
  motion.addEventListener('change',apply);
  for(const type of ['hashchange','blur','resize'])window.addEventListener(type,cancel);
  for(const type of ['visibilitychange','fullscreenchange','pointerleave','keydown'])document.addEventListener(type,cancel);
  for(const type of ['timer','change'])events.addEventListener(type,()=>{if(running())cancel();});
}

function preview(id){
  return id==='system'?h('span',{class:'system-arrow','aria-hidden':'true'}):h('img',{src:'assets/'+id+'.svg',alt:''});
}

export function cursorButton(){
  const trigger=button([preview(design),h('span',{},'Cursor')],choose,'cursor-button',{'aria-label':'Cursor settings','aria-haspopup':'dialog'});
  function choose(){
    dialog('Cursor',(box,close)=>{
      box.classList.add('cursor-dialog');
      const list=h('div',{class:'cursor-choices',role:'group','aria-label':'Pointer style'});
      const toggle=button([h('span',{},'Click sparkles & surprises'),h('i',{'aria-hidden':'true'})],()=>{
        effects=!effects;
        save();
      },'cursor-fun',{role:'switch'});
      const hint=h('span',{class:'cursor-hint'});
      for(const [id,name] of Object.entries(designs)){
        list.append(button([preview(id),name],()=>{design=id;save();},'cursor-choice',{'data-choice':id}));
      }
      function paint(){
        for(const item of list.children)item.setAttribute('aria-pressed',String(item.dataset.choice===design));
        toggle.disabled=design==='system'||!motion.matches;
        toggle.setAttribute('aria-checked',String(!toggle.disabled&&effects));
        hint.textContent=toggle.disabled||!effects?'':design==='pip'?'Try a wiggle, a circle or three clicks on the idle timer wallpaper.':'Give the timer a quick wiggle for a meteor shower.';
      }
      function save(){
        apply();
        trigger.firstChild.replaceWith(preview(design));
        paint();
        try{localStorage.setItem(storageKey,JSON.stringify({design,effects}));}catch{/* Keep the choice for this page. */}
      }
      paint();
      box.append(h('div',{class:'cursor-preferences'},list,toggle,
        h('div',{class:'cursor-footer'},hint,button('Done',close,'cursor-done'))));
    });
  }
  return trigger;
}

// Native image cursors handle pointing. Only short-lived decorations use the DOM.
function burst(x,y,count){
  const group=h('div',{class:'pointer-stars','aria-hidden':'true'});
  group.style.left=x+'px';
  group.style.top=y+'px';
  for(let i=0;i<count;i++){
    const angle=i*2*Math.PI/count-.6;
    const distance=count>3?48+(i%3)*22:15+i*3;
    const star=h('i');
    star.style.setProperty('--dx',Math.cos(angle)*distance+'px');
    star.style.setProperty('--dy',Math.sin(angle)*distance+'px');
    group.append(star);
  }
  document.body.append(group);
  setTimeout(()=>group.remove(),650);
}

function spark(e){
  stopNap();
  resetGesture();
  if(!wallpaper(e.target))cancel();
  if(e.pointerType!=='mouse'||e.button!==0||document.body.classList.contains('immersive'))return;
  if(e.target.closest('dialog,[draggable=true],:disabled,[aria-disabled=true]'))return;
  if(e.target.closest('button,a[href],summary,[role=button]'))burst(e.clientX,e.clientY,3);
}

const loop=loopGesture();
let extreme,direction,turns,start,last,next=0,line=0;
let mouseX,mouseY,napTimer,asleep=false,meal=0,wake=0,parade=0,clicks=0,firstClick;
const wallpaper=target=>target.matches('html,body,main,#screen,.solo-layout,.solo-hero,.scenery,.scene-shade');
const idle=()=>document.body.dataset.route==='timer'&&!document.hidden&&!running()&&!document.body.classList.contains('immersive');
function resetGesture(){extreme=null;direction=0;turns=0;loop.reset();}
function stopNap(){
  clearTimeout(napTimer);
  if(asleep){asleep=false;clearReaction?.();}
}
function cancel(){
  stopNap();
  clearReaction?.();
  resetGesture();
  clicks=0;
}
function move(e){
  if(e.pointerType!=='mouse'||e.buttons||!idle())return;
  const x=mouseX=e.clientX,y=mouseY=e.clientY,now=e.timeStamp;
  const waking=asleep;
  stopNap();
  if(design==='pip'&&wallpaper(e.target)){
    napTimer=setTimeout(nap,9000);
    if(waking){
      const dreams=['I was studying with my eyes closed.','I dreamed I passed.','Five more minutes, professor.'];
      say(x,y,'pip-sleep',dreams[wake++%dreams.length]);
      return;
    }
  }
  if(clearReaction)return;
  if(design==='pip'&&loop.move(x,y,now)&&!document.querySelector('dialog[open]')){
    resetGesture();
    conga(x,y);
    return;
  }
  if(now<next)return;
  if(extreme===null||now-last>250||now-start>1200){
    direction=turns=0;extreme=x;start=last=now;return;
  }
  last=now;
  const dx=x-extreme;
  if(direction*dx>0){extreme=x;return;}
  if(Math.abs(dx)<48)return;
  direction=Math.sign(dx);
  extreme=x;
  if(++turns<6)return;
  resetGesture();
  if(document.querySelector('dialog[open]'))return;
  next=now+6000;
  burst(x,e.clientY,12);
  if(design==='comet'){
    const sky=h('div',{class:'comet-shower','aria-hidden':'true'});
    for(const [index,percent] of [42,78,29,93,62,51,85].entries()){
      sky.append(h('i',{style:'--across:'+percent+'%;--delay:'+index*100+'ms'}));
    }
    document.body.append(sky);
    reaction(1500,()=>sky.remove());
    return;
  }
  const lines=['I can see yesterday.','Please fasten your seatbelt.','Is the desk spinning?','I was a straight line once.'];
  root.classList.add('pip-dizzy');
  say(x,y,'pip-dizzy',lines[line++%lines.length]);
}

// One reaction at a time. Escape, starting a session or leaving the desk
// removes every decoration and stops any animation loop immediately.
function reaction(ms,cleanup){
  const timeout=setTimeout(()=>clearReaction?.(),ms);
  clearReaction=()=>{
    clearTimeout(timeout);
    cleanup();
    root.classList.remove('pip-dizzy','pip-asleep');
    clearReaction=null;
  };
}
function place(node,x,y){
  const width=node.offsetWidth,height=node.offsetHeight;
  node.style.left=Math.max(6,Math.min(innerWidth-width-6,x-width/2))+'px';
  node.style.top=(y<height+22?y+34:y-height-16)+'px';
}
function say(x,y,image,message){
  const bubble=h('div',{class:'pip-reaction','aria-hidden':'true'},preview(image),message);
  document.body.append(bubble);
  place(bubble,x,y);
  reaction(2100,()=>bubble.remove());
}

function nap(){
  if(!idle()||clearReaction||!document.hasFocus()||document.querySelector('dialog[open]'))return;
  const target=document.elementFromPoint(mouseX,mouseY);
  if(!target||!wallpaper(target))return;
  asleep=true;
  root.classList.add('pip-asleep');
  const snores=h('div',{class:'pip-snores','aria-hidden':'true'},['z','z','Z'].map(z=>h('i',{},z)));
  document.body.append(snores);
  place(snores,mouseX+20,mouseY);
  clearReaction=()=>{snores.remove();root.classList.remove('pip-asleep');asleep=false;clearReaction=null;};
}

function feed(e){
  if(design!=='pip'||e.pointerType!=='mouse'||e.button!==0||!idle()||clearReaction||!wallpaper(e.target))return;
  const x=e.clientX,y=e.clientY;
  if(!clicks||e.timeStamp-firstClick.time>900||Math.hypot(x-firstClick.x,y-firstClick.y)>24){
    firstClick={time:e.timeStamp,x,y};clicks=0;
  }
  if(++clicks<3)return;
  clicks=0;
  const lines=['I accept all cookies.','I said ONE byte.','What crumbs?','My cache is full.'];
  const snack=h('div',{class:'pip-snack','aria-hidden':'true'},preview('pip-happy'),preview('pip-cookie'),
    h('span',{},lines[meal++%lines.length]));
  document.body.append(snack);
  place(snack,x,y);
  reaction(2650,()=>snack.remove());
}

function conga(x,y){
  const lines=['You drew a summoning circle.','We share one brain cell.','Group project. Five spectators.'];
  const friends=Array.from({length:5},(_,index)=>({
    node:h('i',{style:'background-position:'+(-32*index)+'px 0'}),x,y
  }));
  const group=h('div',{class:'pip-parade','aria-hidden':'true'},friends.map(f=>f.node));
  const bubble=h('div',{class:'pip-reaction','aria-hidden':'true'},preview('pip-happy'),lines[parade++%lines.length]);
  document.body.append(group,bubble);
  place(bubble,x,y);
  burst(x,y,12);
  let frame,previous=performance.now(),side=x<innerWidth/2?1:-1;
  function follow(now){
    const step=1-Math.exp(-Math.max(0,now-previous)/96);
    previous=now;
    if(mouseX<190)side=1;
    else if(mouseX>innerWidth-190)side=-1;
    let tx=mouseX,ty=Math.min(innerHeight-18,mouseY+28);
    friends.forEach((friend,i)=>{
      friend.x+=(tx+side*33-friend.x)*step;
      friend.y+=(ty-friend.y)*step;
      tx=friend.x;ty=friend.y;
      const bounce=Math.sin(now/155-i);
      friend.node.style.transform='translate('+(tx-16)+'px,'+(ty-16+5*bounce)+'px) rotate('+bounce*12+'deg)';
    });
    frame=requestAnimationFrame(follow);
  }
  frame=requestAnimationFrame(follow);
  reaction(7000,()=>{cancelAnimationFrame(frame);group.remove();bubble.remove();});
}
