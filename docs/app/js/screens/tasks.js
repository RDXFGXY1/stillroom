import {h,button,link,ring} from '../dom.js?v=2.7.0';
import {state,sortedTasks,stepsFor,remainingSessions} from '../store.js?v=2.7.0';
import {timer,running,seconds,duration,formatTime,selectTask} from '../timer.js?v=2.7.0';
import {editTask,toggleTask,stepRow} from './shared.js?v=2.7.0';
import {timerActions} from './timer.js?v=2.7.0';
import {add,blank,heading,pagedList,redraw,text} from './study.js?v=2.7.0';

let filter='all',moduleFilter='',section='Focus';
function show(name){section=name;redraw();}

function picker(){
  const status=h('select',{'aria-label':'Task status',onchange:e=>{filter=e.target.value;redraw();}},
    ['all','todo','done'].map(v=>h('option',{value:v,selected:filter===v},v==='all'?'All tasks':v==='todo'?'To do':'Done')));
  if(!state.modules.some(m=>m.id===moduleFilter))moduleFilter='';
  const subject=h('select',{'aria-label':'Filter by module',onchange:e=>{moduleFilter=e.target.value;redraw();}},
    h('option',{value:''},'All modules'),state.modules.map(m=>h('option',{value:m.id,selected:moduleFilter===m.id},m.name)));
  const tasks=sortedTasks().filter(t=>(filter==='all'||(t.status==='done'?'done':'todo')===filter)&&(!moduleFilter||t.moduleId===moduleFilter));
  const rows=tasks.map(task=>{
    const steps=stepsFor(task.id);
    return h('div',{class:'study-row'},h('input',{type:'checkbox',checked:task.status==='done','aria-label':'Complete '+task.title,onchange:e=>toggleTask(task,e.target.checked)}),
      button(text(task.title,steps.length?steps.filter(s=>s.done).length+'/'+steps.length+' steps':task.priority),()=>editTask(task),'study-open',{disabled:running()}),
      button(timer.taskId===task.id?'Focusing':'Focus',()=>{
        section='Focus';return selectTask(task.id,steps.find(s=>!s.done)?.id||'');
      },'study-small',{disabled:running()}));
  });
  const page=pagedList('flow tasks',rows,blank('book','No tasks here'),Math.max(0,tasks.findIndex(t=>t.id===timer.taskId)));
  return h('section',{class:'study-pane flow-picker'},heading('book','Tasks',page.controls),
    h('div',{class:'study-actions'},status,subject),page.list,
    h('div',{class:'study-actions'},link('Import YAML','#import','study-small'),
      button('Plan with AI',()=>{sessionStorage.setItem('stillroom-copy-prompt','yes');location.hash='#import';},'study-small')));
}

function focus(){
  const task=state.tasks.find(t=>t.id===timer.taskId);
  const stopwatch=timer.mode==='stopwatch';
  const clock=ring(stopwatch?0:1-seconds()/duration(timer),formatTime(seconds(),stopwatch),stopwatch?'elapsed':'left');
  clock.setAttribute('data-live-ring','');
  clock.querySelector('strong').setAttribute('data-clock','');
  const steps=task?stepsFor(task.id):[];
  const page=pagedList('focus steps',steps.map(s=>stepRow(s,{select:true})),blank('clock',task?'No steps yet':'Pick a task to focus on'),
    Math.max(0,steps.findIndex(s=>s.id===timer.subtaskId)));
  return h('section',{class:'study-pane flow-focus'},
    h('div',{class:'study-art flow-clock'},clock,h('div',{},h('span',{class:'studio-kicker'},'Now focusing'),
      h('h2',{title:task?.title||''},task?.title||'Open focus'),timerActions())),
    heading('book','Steps',page.controls,task&&button('Complete',()=>toggleTask(task,true),'study-small',{disabled:task.status==='done'})),page.list);
}

function timeline(){
  let cursor=Date.now(),total=0,cycle=timer.completed||0;
  const rows=[];
  const time=()=>new Date(cursor).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  for(const task of sortedTasks().filter(t=>t.status!=='done')){
    const count=remainingSessions(task);
    if(!count)continue;
    const minutes=count*timer.focusMinutes,short=Math.max(1,Math.round(timer.focusMinutes/5));
    const longBreaks=Math.floor((cycle+count)/4)-Math.floor(cycle/4);
    const breaks=longBreaks*Math.max(15,short*3)+(count-longBreaks)*short;
    cycle+=count;total+=minutes;
    rows.push(h('div',{class:'study-row'},h('time',{},time()),text(task.title,minutes+' min · '+breaks+' min breaks')));
    cursor+=(minutes+breaks)*60000;
  }
  const page=pagedList('timeline',rows,blank('calendar','No remaining tasks'));
  return h('section',{class:'study-pane flow-timeline'},heading('calendar','Timeline',page.controls),
    page.list,total>0&&h('small',{},total+' min focus · Ends '+time()));
}

export function tasksScreen(){
  return h('div',{class:'study-layout flow-desk','data-section':section},
    h('div',{class:'workspace-tools'},link('To-dos','#tasks','study-small'),add('Add task',()=>editTask(),running())),
    h('div',{class:'study-tabs'},['Tasks','Focus','Timeline'].map(name=>button(name,()=>show(name),'study-tab',{'aria-pressed':String(name===section)}))),
    picker(),focus(),timeline());
}
