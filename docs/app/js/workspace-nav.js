import {h,button,link} from './dom.js?v=2.9.1';
import {musicIcon} from './music-icons.js?v=2.9.1';
import {timer,seconds,running,formatTime,toggleTimer,duration} from './timer.js?v=2.9.1';
import {ROUND_COUNT} from './timer-core.js?v=2.9.1';
import {events} from './store.js?v=2.9.1';

const modes={focus:'Focus',short:'Short break',long:'Long break',stopwatch:'Stopwatch'};

function miniTimer(){
  const mode=h('span',{class:'mini-mode'}),time=h('strong',{role:'timer'}),round=h('span',{class:'mini-round'});
  const open=link([h('i',{'aria-hidden':'true'}),mode,time,round],'#timer');
  // Keep drafts in place. Only rebuild pages with timer-dependent controls or totals.
  const toggle=button('',async()=>{
    await toggleTimer({redraw:['stats','modules','module','import'].includes(document.body.dataset.route)});
    document.querySelector('.music-screen,.listen-web')?.refreshListening();
  },'mini-toggle');
  const bar=h('div',{class:'workspace-timer'},open,toggle);
  document.body.append(bar);
  function update(){
    if(!timer||!document.body.classList.contains('full-desk'))return;
    const value=seconds(),elapsed=timer.mode==='stopwatch';
    const stamp=formatTime(value,elapsed),active=running();
    const total=duration(timer);
    if(time.textContent!==stamp||bar.dataset.mode!==timer.mode||bar.dataset.total!==String(total)){
      bar.dataset.total=String(total);
      time.textContent=stamp;
      bar.style.setProperty('--sweep',(elapsed?value%60/60:1-value/total)*360+'deg');
    }
    if(bar.dataset.mode!==timer.mode){
      bar.dataset.mode=timer.mode;
      mode.textContent=modes[timer.mode];
      open.title='Return to timer ('+modes[timer.mode]+')';
    }
    const label=elapsed?'':(timer.round+1)+'/'+ROUND_COUNT;
    if(round.textContent!==label)round.textContent=label;
    if(bar.dataset.running!==String(active)){
      bar.dataset.running=String(active);
      toggle.replaceChildren(musicIcon(active?'pause':'play'));
      toggle.title=active?'Pause timer':'Start timer';
      toggle.setAttribute('aria-label',toggle.title);
    }
  }
  events.addEventListener('timer',update);
  events.addEventListener('tick',update);
  return update;
}

export function initWorkspaceNav(){
  const dock=document.querySelector('.dock'),grid=dock.querySelector('.nav-grid');
  const links=dock.querySelector('#workspace-links'),pin=dock.querySelector('.nav-pin');
  const desktop=matchMedia('(min-width:860px) and (min-height:561px)');
  const storageKey='stillroom-sidebar-pinned';
  const updateTimer=miniTimer();
  let pinned=false,lastRoute;
  try{pinned=localStorage.getItem(storageKey)==='true';}catch{}
  function applyPin(){
    document.body.classList.toggle('nav-pinned',pinned);
    pin.setAttribute('aria-pressed',String(pinned));
    pin.title=pinned?'Unpin sidebar':'Pin sidebar';
    pin.setAttribute('aria-label',pin.title);
    pin.querySelector('span').textContent=pin.title;
  }
  function launcher(open){
    grid.setAttribute('aria-expanded',String(open));
    if(open)links.querySelector('a').focus({preventScroll:true});
  }
  function sync(){
    const {body}=document;
    const side=body.classList.contains('full-desk')&&desktop.matches;
    if(lastRoute!==location.hash||side!==body.classList.contains('side-nav'))launcher(false);
    lastRoute=location.hash;
    body.classList.toggle('side-nav',side);
    const bar=document.querySelector('.workspace-timer');
    if(side&&bar.parentElement===body)document.querySelector('.brand').after(bar);
    if(!side&&bar.parentElement!==body)body.append(bar);
    updateTimer();
  }
  applyPin();
  grid.addEventListener('click',()=>launcher(grid.getAttribute('aria-expanded')!=='true'));
  pin.addEventListener('click',()=>{
    pinned=!pinned;
    applyPin();
    try{localStorage.setItem(storageKey,String(pinned));}catch{}
  });
  dock.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&grid.getAttribute('aria-expanded')==='true'){
      e.preventDefault();launcher(false);grid.focus();
    }
  });
  dock.addEventListener('click',e=>{if(e.target.closest('a'))launcher(false);});
  for(const name of ['pointerdown','focusin'])document.addEventListener(name,e=>{
    if(!dock.contains(e.target)&&grid.getAttribute('aria-expanded')==='true')launcher(false);
  });
  desktop.addEventListener('change',sync);
  return sync;
}
