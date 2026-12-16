import {digitReel,motionEase} from './motion-core.js?v=2.7.1';

const clocks=new WeakMap();
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function span(className,text){const node=document.createElement('span');node.className=className;if(text!==undefined)node.textContent=text;return node;}
function settle(state){for(const animation of state.animations)animation.cancel();state.animations.clear();for(const cell of state.cells)if(cell.track)cell.track.replaceChildren(span('clock-reel-digit',cell.digit));}
export function renderMotionClock(node,value,{secret=false,from=null,direction=1,elapsed=false}={}){
 let state=clocks.get(node);
 if(state?.value===value&&!from)return;
 if(state)settle(state);
 const roll=from&&from!==value&&!reduced()&&typeof node.animate==='function';
 if(!state||state.value.length!==value.length||state.secret!==secret){
  const face=span('clock-face');face.setAttribute('aria-hidden','true');
  const cells=[...value].map((digit,index)=>{
   if(digit===':'){const colon=span('clock-colon',':');if(secret&&index===value.indexOf(':'))colon.setAttribute('data-beta-colon','');face.append(colon);return{node:colon,digit};}
   const cell=span('clock-reel'),track=span('clock-reel-track');cell.append(track);face.append(cell);return{node:cell,track,digit};
  });
  state={value:'',secret,cells,animations:new Set()};clocks.set(node,state);node.replaceChildren(face);
 }
 state.value=value;node.dataset.clockValue=value;node.setAttribute('aria-label',`${value} ${elapsed?'elapsed':'remaining'}`);
 // A format change preserves the first two groups and reveals the new pair separately.
 const switching=from&&from.split(':').length!==value.split(':').length;
 const origin=switching?from.split(':').slice(0,2).join(':').padStart(value.indexOf(':')+3,'0').slice(-(value.indexOf(':')+3)):from?.padStart(value.length,'0');
 state.cells.forEach((cell,index)=>{
  cell.digit=value[index];if(!cell.track)return;
  const previous=origin?.[index];
  let sequence=[Number(cell.digit)];
  if(roll&&/^[0-9]$/.test(previous)){
   if(!switching)sequence=digitReel(previous,cell.digit,index,direction);
   else if(previous!==cell.digit)sequence.unshift(Number(previous));
  }
  cell.track.replaceChildren(...sequence.map(digit=>span('clock-reel-digit',String(digit))));
  if(sequence.length===1)return;
  const animation=cell.track.animate([{transform:'translateY(0)'},{transform:`translateY(-${(sequence.length-1)*1.12}em)`}],{duration:switching?480+index*22:660+index*45,easing:motionEase,fill:'both'});
  state.animations.add(animation);
  animation.finished.then(()=>{
   if(!state.animations.delete(animation))return;
   cell.track.replaceChildren(span('clock-reel-digit',cell.digit));animation.cancel();
  },()=>state.animations.delete(animation));
 });
}

export function finishClockMotion(root=document){for(const node of root.querySelectorAll('.clock')){const state=clocks.get(node);if(state)settle(state);}}
