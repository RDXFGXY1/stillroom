import {h,button} from './dom.js?v=2.9.1';
import {events,state} from './store.js?v=2.9.1';
import {running,timer} from './timer.js?v=2.9.1';
import {milestones,winsSince,walkingLane,chatSpot} from './pip-wins.js?v=2.9.1';
import {shakeGesture} from './pip-gestures.js?v=2.9.1';
import {pipAI} from './pip-ai.js?v=2.9.1';

export function character(){
  // The character is static artwork. User text only goes in the separate speech bubble.
  const art=h('span',{class:'pip-art','aria-hidden':'true'});
  art.innerHTML=`<svg viewBox="0 0 80 80" fill="#fff0da" stroke="#332132" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
    <ellipse class="pip-shadow" cx="40" cy="73" rx="23" ry="3.3" fill="#241420" opacity=".32" stroke="none"/>
    <g class="pip-legs" fill="#ffb583">
      <path class="pip-foot-l" d="M27 57h10v9q-1 7-13 6c-6-1-5-6 2-8Z"/>
      <path class="pip-foot-r" d="M53 57H43v9q1 7 13 6c6-1 5-6-2-8Z"/>
    </g>
    <g class="pip-body">
      <path class="pip-arm-l" d="M18 44Q9 42 7 50C7 55 14 55 20 51Z"/>
      <path class="pip-arm-r" d="M62 44Q71 42 73 50C73 55 66 55 60 51Z"/>
      <path d="M14 47C13 32 21 23 17 11Q16 7 20 9Q29 15 43 15C58 15 67 28 66 45Q66 53 70 58C73 64 63 67 57 62Q50 69 41 63Q31 69 24 62C16 67 7 64 10 58Q14 53 14 47Z"/>
      <path d="M13 60Q19 60 22 55Q31 62 40 57Q49 62 57 56L67 60Q65 64 57 60Q49 66 41 61Q31 66 24 60Q15 64 13 60Z" fill="#ffc09b" stroke="none"/>
      <path d="M21 29Q23 25 22 18L30 21" stroke="#fff" stroke-width="3" fill="none"/>
      <g class="pip-face-parts">
        <g class="pip-eyes" fill="#332132" stroke="none">
          <ellipse cx="30" cy="36" rx="3.5" ry="5.2"/><ellipse cx="52" cy="36" rx="3.5" ry="5.2"/>
          <circle cx="31" cy="34" r="1.3" fill="white"/><circle cx="53" cy="34" r="1.3" fill="white"/>
          <path d="M38 41q3 4 6 0" stroke="#332132" stroke-width="2" fill="none"/>
        </g>
        <g class="pip-ponder" stroke-width="2.5" fill="none">
          <path d="M24 29l8-3m16 1 8 2M36 45q4-2 7 0"/>
          <path d="M32 34v4m22-4v4" stroke-width="6"/>
        </g>
        <g class="pip-smile">
          <path d="M26 37q4-8 8 0m14 0q4-8 8 0" fill="none"/>
          <path d="M36 41h10q-5 12-10 0" fill="#f68d83" stroke-width="2"/>
        </g>
        <g class="pip-surprise" fill="#332132" stroke="none">
          <ellipse cx="30" cy="34" rx="4" ry="6"/><ellipse cx="52" cy="34" rx="4" ry="6"/>
          <path d="M27 33h2m20 0h2" stroke="#fff" stroke-width="3"/>
          <ellipse cx="41" cy="44" rx="3.5" ry="4.5"/>
        </g>
        <g class="pip-spins" fill="none" stroke-width="2">
          <path d="M30 36c-4-2 2-6 4-2s-6 8-9 3 3-10 8-7m19 6c-4-2 2-6 4-2s-6 8-9 3 3-10 8-7M36 45q2-4 5-1t5-1"/>
        </g>
        <path d="M23 43h5m26 0h5" stroke="#f78d87" stroke-width="5"/>
      </g>
      <path d="M52 53l2.4 4.3 4.8.9-3.5 3.1.7 4.6-4.4-2.1-4.4 2.1.7-4.6-3.5-3.1 4.8-.9Z" transform="translate(4 -3)" fill="#ffd975" stroke-width="1.8"/>
      <g class="pip-headphones" fill="#413346">
        <path d="M11 39C8 0 70 0 69 39" fill="none" stroke-width="8"/>
        <path d="M11 39C8 0 70 0 69 39" fill="none" stroke="#94e1ce" stroke-width="3.6"/>
        <rect x="5" y="31" width="13" height="21" rx="6" transform="rotate(8 12 42)"/>
        <rect x="62" y="31" width="13" height="21" rx="6" transform="rotate(-8 68 42)"/>
        <path d="M10 37l-1 8m61-8 1 8" stroke="#94e1ce" stroke-width="3"/>
      </g>
      <g class="pip-sprout" fill="#96e7c7" stroke-width="2.1">
        <path d="M43 16Q40 4 30 5Q29 14 43 16ZM43 16Q44 2 57 3Q56 14 43 16Z"/>
      </g>
    </g>
  </svg>`;
  return art;
}

const chatter=[
  'I’m doing laps. You’re doing the hard part.',
  'Tiny feet. Enormous academic ambitions.',
  'I checked under the desk. No missing motivation.',
  'Do you think the wallpaper knows we’re here?',
  'I brought snacks. Then I ate the snacks.',
  'My step count is excellent. My grades are a mystery.',
  'One sip of water for you. One for my leaf.',
  'I’ve been practicing my victory dance. Give me a reason.'
];
const pets=['You found the pet button.','Again. For science.','Okay, now my leaf is crooked.','I live here rent-free.','That counts as a tiny break.'];
const rides=[
  ['HEY! My legs still work!','Ten out of ten. Do it again.'],
  ['I CAN SEE MY HOUSE!','Wait. This is my house.'],
  ['Careful with the leaf!','All leaves accounted for.'],
  ['Is this economy class?','I’d like to thank the pilot.']
];
const taskCheers=['One less thing to haunt us!','That checkbox never stood a chance.','You did it! I supervised.','I saw that. Excellent ticking.'];
const focusCheers=['Time’s up! I saved you a stretch.','You focused. I guarded the snacks.','That’s a wrap! Give your eyes a break.'];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const obstacles='.dock,.timer-mix,.music-mini,.now-playing,.workspace-view,.workspace-timer,.next-steps,.rounds,.session-tools,.timer-actions,.clock,.pinned-note,.mode-tabs,.app-header';
const bounds=()=>Array.from(document.querySelectorAll(obstacles),el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
const between=(min,max)=>min+Math.random()*(max-min);

export function initCompanion(initial){
  let prefs=initial,previous=milestones(state.tasks,timer);
  let pending,walk,lane,x=0,y=0,restUntil=0,nextChat=Date.now()+18000;
  let flightAt=Date.now()+25500;
  let grip,ridesTaken=0,skipClick=false;
  let speechUntil=0,petCount=0,line=Math.floor(Math.random()*chatter.length);
  const words=h('div',{class:'pip-words',role:'status','aria-live':'polite','aria-atomic':'true',hidden:true});
  const avatar=button(character(),pet,'pip-buddy',{'aria-label':'Pet Pip','aria-description':'Click to pet, drag to carry, or right-click to chat.','aria-expanded':'false',title:'Pet Pip · Right-click to chat'});
  const party=h('span',{class:'pip-party','aria-hidden':'true'},Array.from({length:9},(_,i)=>h('i',{style:'--i:'+i})));
  const balloon=h('span',{class:'pip-balloon','aria-hidden':'true'});
  const group=h('div',{class:'pip-walker',hidden:true},balloon,avatar,words,party);
  document.body.append(group);
  let quick,cleanChat,replyTimer;
  function closeChat(focus=false){
    if(!quick)return;
    cleanChat?.();
    cleanChat=null;
    clearTimeout(replyTimer);
    quick.remove();quick=null;
    group.classList.remove('chatting');
    delete group.dataset.mood;
    avatar.setAttribute('aria-expanded','false');
    restUntil=Date.now()+1500;
    postpone();
    if(focus)avatar.focus({preventScroll:true});
  }
  function openChat(e){
    e.preventDefault();
    if(quick){closeChat(true);return;}
    if(grip||group.hidden||!lane||running())return;
    stop(true);silence();
    group.classList.add('chatting');
    avatar.setAttribute('aria-expanded','true');
    const page=h('div',{class:'pip-page'});
    const close=button('×',()=>closeChat(true),'pip-chat-close',{'aria-label':'Close chat'});
    quick=h('section',{class:'pip-desk pip-quick','aria-label':'Talk to Pip'},page,close);
    group.append(quick);
    const size=group.offsetWidth,width=quick.offsetWidth;
    const above=y>innerHeight-y-size;
    const room=above?y:innerHeight-y-size;
    const controls=y===lane.y?Array.from(document.querySelectorAll('.rounds,.timer-actions,.session-tools'),
      node=>node.getBoundingClientRect()).filter(r=>r.width&&r.height):[];
    const spot=chatSpot(innerWidth,width,size,x,lane,controls);
    const left=spot.left;
    if(x!==spot.x){
      const dx=x-spot.x;
      locate(spot.x,y);
      if(!motion.matches)group.animate([{translate:dx+'px 0'},{translate:'0 0'}],{duration:260,easing:'ease-out'});
    }
    quick.classList.toggle('below',!above);
    quick.style.left=(left-x)+'px';
    quick.style.setProperty('--room',Math.max(100,room-22)+'px');
    quick.style.setProperty('--tail',(x+size/2-left)+'px');
    cleanChat=pipAI(page,undefined,{quick:true,react:mood=>{
      clearTimeout(replyTimer);
      group.dataset.mood=mood;
      if(mood==='talking')replyTimer=setTimeout(()=>delete group.dataset.mood,3000);
    }});
  }

  function locate(left,top){
    x=left;y=top;
    group.style.transform='translate('+x+'px,'+y+'px)';
  }
  function stop(freeze=false){
    if(!walk)return;
    const rect=group.getBoundingClientRect();
    walk.onfinish=null;
    walk.cancel();walk=null;
    locate(rect.x,freeze?rect.y:lane?.y??rect.y);
    group.classList.remove('walking','flying','returning');
  }
  function silence(){
    speechUntil=0;
    words.hidden=true;
    words.replaceChildren();
    group.classList.remove('speaking','celebrating','landed','over-control','dizzy');
  }
  function hide(){
    if(group.hidden)return;
    closeChat();
    cancelGrip();
    stop();silence();
    group.hidden=true;lane=null;
  }
  function floatUp(now){
    if(now<flightAt||document.body.dataset.route!=='timer'||innerWidth<760||innerHeight<560)return false;
    const blocked=bounds().filter(r=>r.right>x-16&&r.left<x+84&&r.top<y);
    const high=Math.max(innerHeight*.24,115,...blocked.map(r=>r.bottom+110));
    if(y-high<165)return false;
    flightAt=now+between(55000,105000);
    group.classList.add('flying');
    const ground=group.style.transform;
    walk=group.animate([
      {transform:ground,easing:'ease-in-out'},
      {transform:'translate('+x+'px,'+high+'px)',easing:'ease-in-out'},
      {transform:ground}
    ],{duration:8500});
    walk.onfinish=()=>{
      group.classList.remove('flying');
      walk=null;
      restUntil=Date.now()+1800;
    };
    return true;
  }
  function stroll(now){
    if(motion.matches||lane.length<35||avatar.matches(':hover,:focus-visible'))return;
    if(floatUp(now))return;
    const right=x<lane.start+lane.length/2;
    const fraction=between(.025,.18);
    const dest=lane.start+lane.length*(right?1-fraction:fraction);
    group.classList.toggle('go-left',!right);
    group.classList.add('walking');
    walk=group.animate([{transform:group.style.transform},{transform:'translate('+dest+'px,'+y+'px)'}],
      {duration:Math.max(1100,Math.abs(dest-x)*16),easing:'cubic-bezier(.22,.12,.77,.92)'});
    walk.onfinish=()=>{
      walk=null;
      locate(dest,y);
      group.classList.remove('walking');
      restUntil=Date.now()+between(2600,6200);
    };
  }
  function postpone(){
    nextChat=Date.now()+(prefs.chatter==='Chatty'?between(35000,65000):between(150000,270000));
  }
  function placeBubble(size,width,height,blocks){
    let offset=Math.max(8,Math.min(innerWidth-width-8,x+size/2-width/2))-x;
    const clear=(left,top)=>top>=8&&left>=8&&left+width<=innerWidth-8&&
      !blocks.some(r=>left<r.right&&left+width>r.left&&top<r.bottom&&top+height>r.top);
    words.removeAttribute('data-side');
    if(y<height+17)words.dataset.side='below';
    else if(!clear(x+offset,y-height-9)){
      for(const side of [size+10,-width-10]){
        if(!clear(x+side,y+size-height))continue;
        offset=side;
        words.dataset.side=side>0?'right':'left';
        break;
      }
    }
    words.style.left=offset+'px';
    words.style.setProperty('--tail',(size/2-offset)+'px');
  }
  function say(text,caption='',cheer=false){
    stop();silence();
    group.hidden=false;
    words.hidden=false;
    if(caption)words.append(h('strong',{},caption));
    words.append(h('span',{},text));
    placeBubble(group.offsetWidth,words.offsetWidth,words.offsetHeight,bounds());
    group.classList.add('speaking');
    if(cheer)group.classList.add('celebrating');
    speechUntil=Date.now()+(cheer?5200:4200);
    restUntil=speechUntil+1200;
    postpone();
  }
  function pet(event){
    if(quick){quick.querySelector('textarea')?.focus();return;}
    if(grip||(skipClick&&event.detail)||group.classList.contains('celebrating'))return;
    if(prefs.chatter!=='Off')say(pets[petCount++%pets.length]);
    else {stop();group.classList.add('speaking');speechUntil=Date.now()+900;}
  }
  // A short press still pets Pip. Capture keeps the same grip even on fast swipes.
  function grab(e){
    if(quick||grip||!lane||!e.isPrimary||e.button!==0||group.classList.contains('celebrating'))return;
    avatar.setPointerCapture(e.pointerId);
    stop(true);
    skipClick=false;
    grip={id:e.pointerId,px:e.clientX,py:e.clientY,originX:x,originY:y,size:group.offsetWidth,
      shake:shakeGesture(e.clientX),last:e.clientX,hold:setTimeout(lift,260)};
  }
  function carryLine(message){
    if(prefs.chatter==='Off')return;
    words.hidden=false;
    words.textContent=message;
    grip.width=words.offsetWidth;
    grip.height=words.offsetHeight;
    placeBubble(grip.size,grip.width,grip.height,[]);
  }
  function lift(){
    clearTimeout(grip.hold);
    grip.ride=rides[ridesTaken++%rides.length];
    silence();
    group.classList.add('carried');
    carryLine(grip.ride[0]);
  }
  function carry(e){
    if(e.pointerId!==grip?.id)return;
    const dx=e.clientX-grip.px,dy=e.clientY-grip.py;
    if(!grip.ride){
      if(Math.hypot(dx,dy)<6)return;
      lift();
    }
    const clamp=(pos,limit)=>Math.max(6,Math.min(limit-grip.size-6,pos));
    locate(clamp(grip.originX+dx,innerWidth),clamp(grip.originY+dy,innerHeight));
    const tilt=Math.max(-20,Math.min(20,(e.clientX-grip.last)*1.6));
    group.style.setProperty('--swing',tilt+'deg');
    clearTimeout(grip.settle);
    grip.settle=setTimeout(()=>group.style.removeProperty('--swing'),95);
    grip.last=e.clientX;
    if(!grip.dizzy&&grip.shake(e.clientX,e.timeStamp)){
      grip.dizzy=true;
      group.classList.add('dizzy');
      carryLine('I CAN HEAR COLORS.');
    }
    if(grip.width)placeBubble(grip.size,grip.width,grip.height,[]);
  }
  function release(){
    const held=grip;
    grip=null;
    clearTimeout(held.hold);
    clearTimeout(held.settle);
    skipClick=!!held.ride;
    group.classList.remove('carried');
    group.style.removeProperty('--swing');
    if(avatar.hasPointerCapture(held.id))avatar.releasePointerCapture(held.id);
    return held;
  }
  function cancelGrip(){
    if(!grip)return;
    const held=release();
    skipClick=true;
    silence();
    locate(held.originX,held.originY);
    restUntil=Date.now()+600;
  }
  function drop(e){
    if(e.pointerId!==grip?.id)return;
    carry(e);
    const held=release();
    if(!held.ride)return;
    // Only yield clicks over actual controls. A drop on the clock face is fair game.
    const controls=document.querySelectorAll('button:not(.pip-buddy),a[href],input,select,textarea,[role=button],[contenteditable=true]');
    const blocked=Array.from(controls).some(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&r.height&&x<r.right&&x+held.size>r.left&&y<r.bottom&&y+held.size>r.top;
    });
    if(prefs.chatter!=='Off')say(held.dizzy?'Which one of you dropped me?':held.ride[1]);
    else silence();
    group.classList.add('landed');
    group.classList.toggle('over-control',blocked);
    group.classList.toggle('dizzy',!!held.dizzy);
    speechUntil=restUntil=Date.now()+(blocked?1700:3300);
    postpone();
  }
  function returnToLane(){
    const dest=Math.min(lane.start+lane.length,Math.max(lane.start,x));
    const distance=Math.hypot(dest-x,lane.y-y);
    if(distance>8&&!motion.matches){
      group.classList.add('returning');
      walk=group.animate([{transform:group.style.transform},{transform:'translate('+dest+'px,'+lane.y+'px)'}],
        {duration:Math.min(1400,400+distance),easing:'cubic-bezier(.4,0,.3,1)'});
      walk.onfinish=()=>{
        walk=null;
        group.classList.remove('returning');
        locate(dest,lane.y);
        restUntil=Date.now()+1300;
      };
    }else locate(dest,lane.y);
  }
  function celebrate(win){
    const title=win.count>1?win.count+' tasks done':win.title;
    if(win.focused&&win.count)say('A session AND a task? I need two party hats.',title,true);
    else if(win.focused)say(focusCheers[timer.completed%focusCheers.length],'Focus session complete',true);
    else say(taskCheers[line++%taskCheers.length],title,true);
  }
  function update(){
    const now=Date.now();
    if(pending&&(!prefs.cheers||now-pending.at>120000))pending=null;
    if(document.hidden||running()||location.hash.startsWith('#together')||
      document.querySelector('dialog[open],.pip-alert,.pip-parade,.pip-snack,.pip-reaction,.mix-popup:not([hidden]),.nav-grid[aria-expanded=true]')){
      hide();return;
    }
    if(grip||quick)return;
    if(speechUntil&&now>=speechUntil)silence();
    const editing=document.activeElement?.matches('textarea,input,[contenteditable=true]');
    const home=document.body.dataset.route==='timer'||document.body.classList.contains('floating-desk');
    const wander=home&&prefs.roam&&!editing&&!document.body.classList.contains('immersive');
    if(speechUntil&&group.classList.contains('celebrating')&&!pending)return;
    if(!wander&&!pending){hide();return;}
    const size=innerWidth<=520||innerHeight<=500?44:64;
    const space=walkingLane(innerWidth,innerHeight,size,bounds());
    if(!space&&!pending){hide();return;}
    if(!space||!wander){
      stop();
      group.classList.add('guest');
      locate((innerWidth-size)/2,innerHeight-size-12);
      lane=null;
    }else if(!lane||lane.start!==space.start||lane.length!==space.length||lane.y!==space.y){
      stop();silence();
      lane=space;
      group.classList.remove('guest');
      locate(lane.start+lane.length*.28,lane.y);
      group.hidden=false;
      restUntil=now+1350;
    }
    if(pending){
      const win=pending;
      pending=null;
      celebrate(win);
    }else if(!walk&&!speechUntil&&lane&&(y!==lane.y||x<lane.start||x>lane.start+lane.length)){
      returnToLane();
    }else if(!speechUntil&&now>=nextChat&&prefs.chatter!=='Off'&&!motion.matches&&!group.matches('.flying,.returning')){
      const tasks=state.tasks.filter(t=>t.status!=='done'&&!t.archived);
      const message=tasks.length&&line%4===0?'I’m keeping an eye on “'+tasks[0].title.slice(0,36)+'”.':chatter[line%chatter.length];
      line++;
      say(message);
    }else if(!walk&&now>=restUntil&&lane)stroll(now);
  }
  function progress(){
    const win=winsSince(previous,state.tasks,timer);
    previous=milestones(state.tasks,timer);
    if(win&&prefs.cheers){
      if(pending){win.count+=pending.count;win.focused||=pending.focused;win.title||=pending.title;}
      pending={...win,at:Date.now()};
    }
    update();
  }
  avatar.addEventListener('pointerenter',()=>{if(group.classList.contains('walking'))stop();});
  avatar.addEventListener('focus',()=>stop(true));
  avatar.addEventListener('pointerdown',grab);
  avatar.addEventListener('pointermove',carry);
  avatar.addEventListener('pointerup',drop);
  for(const type of ['pointercancel','lostpointercapture'])avatar.addEventListener(type,e=>{
    if(e.pointerId===grip?.id)cancelGrip();
  });
  avatar.addEventListener('contextmenu',openChat);
  avatar.addEventListener('keydown',e=>{
    if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))openChat(e);
  });
  document.addEventListener('pointerdown',e=>{if(quick&&!group.contains(e.target))closeChat();},true);
  window.addEventListener('blur',cancelGrip);
  for(const type of ['change','timer'])events.addEventListener(type,progress);
  window.addEventListener('hashchange',hide);
  window.addEventListener('resize',hide);
  document.addEventListener('visibilitychange',update);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeChat(true);cancelGrip();silence();postpone();}});
  motion.addEventListener('change',hide);
  setInterval(update,750);
  return settings=>{prefs=settings;hide();postpone();};
}
