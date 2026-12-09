import {h,button,link,panel,empty,ring} from '../dom.js';
import {state,sortedTasks,stepsFor,remainingSessions} from '../store.js';
import {timer,running,seconds,duration,formatTime,selectTask} from '../timer.js';
import {editTask,editStep,deleteTask,toggleTask,stepRow} from './shared.js';
import {timerActions} from './timer.js';
let filter='all',moduleFilter='';
export function tasksScreen(){
  const task=state.tasks.find(t=>t.id===timer.taskId),steps=state.subtasks;
  const list=panel('Tasks',h('div',{class:'actions wrap'},link('Import YAML','#import','primary'),button('Plan with AI',()=>{location.hash='#import';sessionStorage.setItem('stillroom-copy-prompt','yes');}),button('+ Task',()=>editTask(),'',{disabled:running()})),h('div',{class:'filters'},h('select',{'aria-label':'Task status',onchange:e=>{filter=e.target.value;window.dispatchEvent(new Event('render-screen'));}},['all','todo','done'].map(v=>h('option',{value:v,selected:filter===v},v==='all'?'All tasks':v==='todo'?'To do':'Done'))),h('select',{'aria-label':'Filter by module',onchange:e=>{moduleFilter=e.target.value;window.dispatchEvent(new Event('render-screen'));}},h('option',{value:''},'All modules'),state.modules.map(m=>h('option',{value:m.id,selected:moduleFilter===m.id},m.name)))));
  list.querySelector('.panel-heading').append(h('span',{class:'muted small-text'},`${steps.filter(s=>s.done).length} of ${steps.length} steps done`));
  const tasks=sortedTasks().filter(t=>(filter==='all'||(t.status==='done'?'done':'todo')===filter)&&(!moduleFilter||t.moduleId===moduleFilter));
  if(!tasks.length)list.append(empty('Make a little plan','Add one thing to work on, or bring in a study plan.',button('Add your first task',()=>editTask(),'primary',{disabled:running()})));
  tasks.forEach(t=>{
    const checkbox=h('input',{type:'checkbox',checked:t.status==='done','aria-label':`Complete ${t.title}`,onchange:e=>toggleTask(t,e.target.checked)});
    const node=h('details',{class:'task-tree',open:true},h('summary',{},checkbox,h('span',{class:'task-title'},t.title),h('span',{class:`priority ${t.priority}`},t.priority)),h('div',{class:'task-meta muted'},t.due?`Due ${t.due}`:'No due date',t.moduleId?` · ${state.modules.find(m=>m.id===t.moduleId)?.name||''}`:''),stepsFor(t.id).map(s=>stepRow(s,{select:true})),h('div',{class:'actions task-tools'},button(timer.taskId===t.id?'Focusing':'Focus',()=>selectTask(t.id,stepsFor(t.id).find(s=>!s.done)?.id||''),'small',{disabled:running()}),button('+ Step',()=>editStep(t.id),'small',{disabled:running()}),button('Edit',()=>editTask(t),'small',{disabled:running()}),button('Delete',()=>deleteTask(t),'small danger',{disabled:running()})));
    list.append(node);
  });
  const liveRing=ring(timer.mode==='stopwatch'?0:1-seconds()/duration(timer),formatTime(seconds(),timer.mode==='stopwatch'),'left');liveRing.setAttribute('data-live-ring','');liveRing.querySelector('strong').setAttribute('data-clock','');
  const active=panel('Now focusing',liveRing,h('h2',{class:'center'},task?.title||'A moment of focus'),task?stepsFor(task.id).map(s=>stepRow(s,{select:true})):empty('Your next small step','Pick Focus on a task to connect it to the timer.'),timerActions(),task?button('Complete task',()=>toggleTask(task,true),'full'):null);
  active.classList.add('active-session');
  const timeline=panel('Tonight’s flow');let cursor=Date.now(),total=0,cycle=timer.completed||0;
  sortedTasks().filter(t=>t.status!=='done').slice(0,20).forEach(t=>{
    const count=remainingSessions(t);if(!count)return;
    const minutes=count*timer.focusMinutes;let breaks=0;
    for(let i=0;i<count;i++){cycle++;const short=Math.max(1,Math.round(timer.focusMinutes/5));breaks+=cycle%4===0?Math.max(15,short*3):short;}
    total+=minutes;
    timeline.append(h('div',{class:'timeline-item'},h('time',{class:'muted'},new Date(cursor).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})),h('div',{class:'timeline-block'},h('strong',{},t.title),h('span',{class:'muted'},`${count} session${count===1?'':'s'} · ${minutes} min`))));cursor+=minutes*60000;
    timeline.append(h('div',{class:'timeline-item break'},h('time',{class:'muted'},new Date(cursor).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})),h('div',{class:'timeline-block'},'Breaks included',h('span',{class:'muted'},`${breaks} min`))));cursor+=breaks*60000;
  });
  if(!total)timeline.append(empty('An open evening','Your remaining tasks will become a gentle timeline here.'));else timeline.querySelector('.panel-heading').append(h('span',{class:'muted small-text'},`Ends ${new Date(cursor).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`));
  return h('div',{class:'screen-grid tasks-grid'},list,active,timeline);
}
