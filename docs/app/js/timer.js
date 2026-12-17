import {put,read,transact} from './db.js?v=2.9.1';
import {refresh,changed,events,stepsFor} from './store.js?v=2.9.1';
import {advanceRound,setComplete,ROUND_COUNT,getTimer,displaySeconds,duration,formatTime,logSegment,finishDue} from './timer-core.js?v=2.9.1';
export {duration,formatTime};
export let timer;
let busy=false;
export const running = ()=>!!(timer?.endAt || timer?.stopwatchStartedAt);
export const seconds = ()=>displaySeconds(timer);
async function alarm() {
  if(!globalThis.chrome?.alarms)return;
  await chrome.alarms.clear('stillroom-timer');
  if(timer.endAt)await chrome.alarms.create('stillroom-timer',{when:timer.endAt});
}
async function persist() {await put('settings',{key:'timer',value:timer});await alarm();events.dispatchEvent(new Event('timer'));}
function pauseClock() {
  if(timer.stopwatchStartedAt){timer.stopwatchElapsed+=Date.now()-timer.stopwatchStartedAt;timer.stopwatchStartedAt=null;}
  if(timer.endAt)timer.remaining=seconds();
}
async function capture(completed=false) {await transact(['sessions'],'readwrite',tx=>logSegment(tx,timer,completed));}
async function serialize(action) {if(busy)return;busy=true;try{await action();}finally{busy=false;}}
function beginCountdown(){
  timer.endAt=Date.now()+timer.remaining*1000;
  if(timer.mode==='focus'){timer.segmentStart=Date.now();timer.segmentLimit=timer.remaining;}
}
export const studyModule=(moduleId,taskId='')=>serialize(async()=>{
  if(running())throw new Error('Pause the timer before starting a study session.');
  const task=taskId?await read('tasks',taskId):null;
  if(taskId&&!task)throw new Error('This task is no longer available.');
  if(task)moduleId=task.moduleId||'';
  if(moduleId&&!await read('modules',moduleId))throw new Error('This module is no longer available.');
  const step=task&&task.status!=='done'&&stepsFor(task.id).find(s=>!s.done);
  if(timer.advanceAfterBreak)advanceRound(timer,false);
  Object.assign(timer,{mode:'focus',advanceAfterBreak:false,moduleId,taskId,subtaskId:step?.id||''});
  timer.remaining=duration(timer);
  beginCountdown();
  await persist();changed();
  location.hash='#timer';
});
export const toggleTimer = ({redraw=true}={})=>serialize(async()=>{
  if(timer.mode==='stopwatch'){if(timer.stopwatchStartedAt)pauseClock();else timer.stopwatchStartedAt=Date.now();}
  else if(timer.endAt){pauseClock();await capture();timer.endAt=null;}
  else beginCountdown();
  await persist();await refresh();if(redraw)changed();
});
export const setMode = mode=>serialize(async()=>{
  const previous=timer.mode;pauseClock();await capture();timer.endAt=null;
  if(mode==='stopwatch')timer.previousMode=previous;
  if(mode==='focus'&&timer.advanceAfterBreak)advanceRound(timer,false);
  else {timer.mode=mode;if(mode!=='stopwatch')timer.remaining=duration(timer);}
  await persist();await refresh();changed();
});
export const resetTimer = ()=>serialize(async()=>{pauseClock();await capture();timer.endAt=null;timer.stopwatchStartedAt=null;timer.stopwatchElapsed=0;timer.remaining=duration(timer);await persist();await refresh();changed();});
export const skipTimer = ()=>serialize(async()=>{
  if(timer.mode==='stopwatch')return;
  pauseClock();await capture();timer.endAt=null;
  advanceRound(timer,false);
  await persist();await refresh();changed();
});
export const chooseRound = index=>serialize(async()=>{
  if(running())throw new Error('Pause the timer before choosing another session.');
  if(!Number.isInteger(index)||index<0||index>=ROUND_COUNT)return;
  if(timer.round===index&&timer.mode==='focus')return;
  if(setComplete(timer))timer.finishedRounds=0;
  timer.round=index;timer.advanceAfterBreak=false;timer.mode='focus';timer.remaining=duration(timer);
  await persist();changed();
});
export const setPlan = (minutes,preset,rest)=>serialize(async()=>{
  pauseClock();await capture();timer.endAt=null;timer.focusMinutes=Math.min(600,Math.max(1,Math.round(minutes)));timer.preset=preset;
  timer.breakMinutes=preset==='custom'&&rest?Math.min(600,Math.max(1,Math.round(rest))):null;
  timer.remaining=duration(timer);await persist();await refresh();changed();
});
export async function selectTask(taskId,subtaskId='') {if(running())throw new Error('Pause the timer before changing the active task.');timer.taskId=taskId;timer.subtaskId=subtaskId;timer.moduleId=(await read('tasks',taskId))?.moduleId||'';await persist();changed();}
function chime(){try{const ctx=new AudioContext();for(let i=0;i<2;i++){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=i?660:523;gain.gain.setValueAtTime(.05,ctx.currentTime+i*.2);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+i*.2+.5);osc.connect(gain).connect(ctx.destination);osc.start(ctx.currentTime+i*.2);osc.stop(ctx.currentTime+i*.2+.6);}setTimeout(()=>ctx.close(),1500);}catch{}}
export async function initTimer() {
  await finishDue();timer=await getTimer();await alarm();
  setInterval(async()=>{
    if(busy || !timer)return;
    if(timer.endAt && seconds()===0){busy=true;try{const finished=await finishDue(timer.endAt);if(finished){chime();globalThis.chrome?.runtime?.sendMessage?.({type:'notify-session'}).catch(()=>{});}timer=await getTimer();await refresh();changed();}finally{busy=false;}}
    events.dispatchEvent(new Event('tick'));
  },250);
  globalThis.chrome?.runtime?.onMessage?.addListener(message=>{if(message.type==='timer-finished'){if(!document.hidden)chime();getTimer().then(async t=>{timer=t;await refresh();changed();});}});
  const channel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('stillroom-timer'):null;
  events.addEventListener('timer',()=>channel?.postMessage('sync'));
  if(channel)channel.onmessage=async()=>{timer=await getTimer();await refresh();changed();};
  document.addEventListener('keydown',event=>{
    if(location.hash.startsWith('#together'))return;
    if(event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.target.closest('input,textarea,select,[contenteditable],dialog'))return;
    if(event.code==='Space' && !event.target.closest('button,a,summary')){event.preventDefault();toggleTimer();}
    if(event.key.toLowerCase()==='t'){event.preventDefault();setMode(timer.mode==='stopwatch'?(timer.previousMode||'focus'):'stopwatch');}
  });
}
