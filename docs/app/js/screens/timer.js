import {h,button,link,ring} from '../dom.js?v=2.6.0-beta.4';
import {state,stepsFor} from '../store.js?v=2.6.0-beta.4';
import {timer,running,toggleTimer,setMode,resetTimer,skipTimer,setPlan,seconds,formatTime,duration} from '../timer.js?v=2.6.0-beta.4';
import {stepRow} from './shared.js?v=2.6.0-beta.4';
import {renderSoloClock} from '../together.js?v=2.6.0-beta.4';
export function timerModes(){return h('div',{class:'mode-tabs',role:'group','aria-label':'Timer modes'},[['focus','Focus'],['short','Short break'],['long','Long break'],['stopwatch','Stopwatch']].map(([mode,label])=>button(label,()=>setMode(mode),timer.mode===mode?'active':'',{'aria-pressed':String(timer.mode===mode),'data-solo-mode':mode})));}
export function timerActions(){return h('div',{class:'timer-actions'},button('Reset',resetTimer,'soft'),button(running()?'Pause':'Start',toggleTimer,'primary timer-toggle',{'data-timer-toggle':true}),button('Skip',skipTimer,'soft',{hidden:timer.mode==='stopwatch'}));}
export function timerScreen(){
  const task=state.tasks.find(t=>t.id===timer.taskId), step=state.subtasks.find(s=>s.id===timer.subtaskId);
  const preset=h('select',{'aria-label':'Study plan',onchange:e=>setPlan(e.target.value==='custom'?timer.focusMinutes:Number(e.target.value),e.target.value)},[{value:'25',label:'25 / 5 min'},{value:'50',label:'50 / 10 min'},{value:'custom',label:'Custom length'}].map(o=>h('option',{value:o.value,selected:o.value===timer.preset},o.label)));
  const minutesInput=h('input',{type:'number',min:1,max:600,required:true,value:timer.focusMinutes,'aria-label':'Focus minutes'});
  const custom=h('form',{class:'custom-plan',onsubmit:async event=>{event.preventDefault();await setPlan(Number(minutesInput.value)||25,'custom');}},minutesInput,h('button',{class:'small',type:'submit'},'Apply'));
  const pinned=state.nodes.find(n=>n.pinned&&n.type==='note'&&!n.archived&&n.content?.trim());
  const pending=task&&task.status!=='done'?stepsFor(task.id).filter(s=>!s.done&&(s.sessionsDone||0)<s.sessions).slice(0,2):[];
  const modeName={focus:'Focus',short:'Short break',long:'Long break',stopwatch:'Stopwatch'}[timer.mode];
  const sessionLabel=step&&timer.mode==='focus'?`${modeName} · Session ${Math.min(step.sessions,(step.sessionsDone||0)+1)} of ${step.sessions}`:modeName;
  const currentTask=h('div',{class:'current-task'},task?h('span',{class:'current-task-title'},task.title):link('Choose a task, or simply settle in.','#tasks'),task&&step&&timer.mode==='focus'?h('span',{class:'current-step'},step.title):null);
  return h('div',{class:'timer-layout'},
    h('section',{class:'timer-hero','aria-label':'Focus timer'},
      timerModes(),h('p',{class:'fullscreen-session'},sessionLabel),
      h('div',{class:`clock${timer.mode==='stopwatch'?' stopwatch':''}`,role:'timer','data-clock':true,'aria-label':'Time remaining'},formatTime(seconds(),timer.mode==='stopwatch')),
      currentTask,timerActions(),
      h('div',{class:'study-plan'},h('span',{},'Session length'),preset,timer.preset==='custom'?custom:null,h('span',{class:'muted'},`${Math.max(1,Math.round(timer.focusMinutes/5))} min break`))
    ),
    pinned?h('aside',{class:'pinned-note glass'},h('span',{class:'eyebrow'},'PINNED NOTE'),h('h3',{},pinned.name),h('p',{},pinned.content.slice(0,350)),link('Open note ↗','#notes')):null,
    pending.length?h('aside',{class:'next-steps glass'},h('span',{class:'muted'},'Next steps'),pending.map(s=>stepRow(s))):null
  );
}
export function updateClocks(root=document){root.querySelectorAll('[data-clock]').forEach(node=>renderSoloClock(node,formatTime(seconds(),timer.mode==='stopwatch')));root.querySelectorAll('[data-timer-toggle]').forEach(node=>node.textContent=running()?'Pause':'Start');root.querySelectorAll('[data-live-ring]').forEach(node=>{const value=timer.mode==='stopwatch'?0:1-seconds()/duration(timer);node.querySelector('.ring-value')?.setAttribute('stroke-dashoffset',String(559.2*(1-value)));});}
