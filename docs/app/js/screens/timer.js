import {ROUND_COUNT,LONG_BREAK_MINUTES,breakLength,roundDone} from '../timer-core.js?v=2.9.1';
import {h,button,link,inputDialog} from '../dom.js?v=2.9.1';
import {state,stepsFor} from '../store.js?v=2.9.1';
import {timer,running,toggleTimer,setMode,resetTimer,skipTimer,chooseRound,setPlan,seconds,formatTime,duration} from '../timer.js?v=2.9.1';
import {stepRow} from './shared.js?v=2.9.1';
import {renderSoloClock} from '../together.js?v=2.9.1';

const modes={focus:'Focus',short:'Short break',long:'Long break',stopwatch:'Stopwatch'};
const symbols={
  reset:'M3 4v6h6 M3.5 10a9 9 0 1 1 1 7',
  play:'M6 4.9a1 1 0 0 1 1.52-.85l11.3 7.1a1 1 0 0 1 0 1.7l-11.3 7.1A1 1 0 0 1 6 19.1z',
  pause:'M7.5 5v14 M16.5 5v14',
  skip:'M5 5l10 7-10 7z M19 5v14',
  checklist:'m2 6 2 2 4-4m-6 12 2 2 4-4M12 6h9M12 16h9',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.5V12l3.5 2',
  check:'M5 12l4 4L19 6',
  pin:'M15 3l6 6-2 1-3 3-1 5-9-9 5-1 3-3zM10.5 13.5 3 21'
};
function icon(name){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','timer-icon icon-'+name);
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',symbols[name]);
  svg.append(path);
  return svg;
}
export function timerModes(){
  return h('div',{class:'mode-tabs',role:'group','aria-label':'Timer modes'},
    Object.entries(modes).map(([mode,label])=>button(label,()=>setMode(mode),timer.mode===mode?'active':'',{
      'aria-pressed':String(timer.mode===mode),'data-solo-mode':mode
    })));
}

export function timerActions(solo=false){
  const side=(label,action,hidden=false)=>button(solo?icon(label.toLowerCase()):label,action,'soft',{
    hidden,'aria-label':label,'data-tip':solo?label:null
  });
  const label=running()?'Pause':'Start';
  const content=solo?h('span',{class:'play-content'},icon(running()?'pause':'play'),h('span',{class:'play-label'},label)):label;
  return h('div',{class:'timer-actions'},
    side('Reset',resetTimer),
    button(content,toggleTimer,'primary timer-toggle',{'data-timer-toggle':true}),
    side('Skip',skipTimer,timer.mode==='stopwatch'));
}

function studyPlan(){
  const option=(value,label)=>h('option',{value,selected:value===timer.preset},label);
  const choice=(minutes,value=String(minutes))=>{
    const rest=breakLength({...timer,focusMinutes:minutes,preset:value});
    return option(value,minutes+' min · '+rest+' min break');
  };
  const select=h('select',{'aria-label':'Study plan',onchange:()=>{
    if(select.value!=='edit')return setPlan(Number(select.value),select.value);
    // Keep the current plan intact if the custom duration dialog is dismissed.
    select.value=timer.preset;
    inputDialog('Custom session',[{name:'minutes',label:'Focus minutes',type:'number',min:1,max:600,required:true,value:timer.focusMinutes},
      {name:'rest',label:'Break minutes',type:'number',min:1,max:600,required:true,value:breakLength(timer)}],
      ({minutes,rest})=>setPlan(Number(minutes),'custom',Number(rest)));
  }},choice(15),choice(25),choice(50),
  timer.preset==='custom'?choice(timer.focusMinutes,'custom'):null,
  option('edit','Custom length…'));
  return h('label',{class:'study-plan'},icon('clock'),select);
}

function rounds(){
  const complete=Array.from({length:ROUND_COUNT},(_,i)=>roundDone(timer,i));
  const rest=breakLength(timer);
  const long=timer.mode==='long';
  const label=LONG_BREAK_MINUTES+' min long break';
  return h('div',{class:'rounds',role:'group','aria-label':'Four focus sessions and a '+label},
    h('div',{class:'round-track'},complete.map((done,i)=>{
      const active=!long&&timer.round===i;
      const name='Session '+(i+1)+(done?', complete':'')+', '+timer.focusMinutes+' min focus, '+rest+' min break';
      return button([h('span',{class:'focus-mark'}),h('span',{class:'rest-mark'})],
        ()=>chooseRound(i),'round-slot'+(done?' done':''),{
          'aria-pressed':String(active),'aria-label':name,title:name,disabled:running()
        });
    })),
    button(h('span',{class:'rest-mark'}),()=>setMode('long'),'round-slot long-rest',{
      'aria-label':label,title:label,'aria-pressed':String(long),disabled:running()||long
    }));
}

export function timerScreen(){
  const task=state.tasks.find(t=>t.id===timer.taskId), step=state.subtasks.find(s=>s.id===timer.subtaskId);
  const subject=!task&&state.modules.find(m=>m.id===timer.moduleId);
  const pinned=state.nodes.find(n=>n.pinned&&n.type==='note'&&!n.archived&&n.content?.trim());
  const pending=task&&task.status!=='done'?stepsFor(task.id).filter(s=>!s.done&&(s.sessionsDone||0)<s.sessions).slice(0,2):[];
  const isFocus=timer.mode==='focus',stopwatch=timer.mode==='stopwatch';
  const sessionLabel=step&&isFocus?'Focus · Session '+Math.min(step.sessions,(step.sessionsDone||0)+1)+' of '+step.sessions:modes[timer.mode];
  const currentTask=link([icon('checklist'),h('span',{class:'task-copy'},
    h('span',{class:'current-task-title'},task?.title||subject?.name||'Choose task'),
    task&&step&&isFocus?h('span',{class:'current-step'},step.title):null)],subject?'#module/'+subject.id:'#tasks','current-task');
  if(task)currentTask.title=[task.title,isFocus&&step?.title].filter(Boolean).join(' · ');
  return h('div',{class:'timer-layout solo-layout'},
    h('section',{class:'timer-hero solo-hero','aria-label':'Focus timer','data-mode':timer.mode,'data-running':String(running())},
      timerModes(),h('p',{class:'fullscreen-session'},sessionLabel),
      h('div',{class:'clock'+(stopwatch?' stopwatch':''),role:'timer','data-clock':true},formatTime(seconds(),stopwatch)),
      !stopwatch?h('div',{class:'timer-progress','aria-hidden':'true',hidden:!running()&&seconds()===duration(timer)},h('span')):null,
      timerActions(true),
      h('div',{class:'session-tools'},currentTask,!stopwatch?studyPlan():null),
      !stopwatch&&rounds()
    ),
    pinned?h('aside',{class:'pinned-note glass'},h('span',{class:'eyebrow'},icon('pin'),'Pinned note'),h('h3',{},pinned.name),h('p',{},pinned.content.slice(0,350)),link('Open note ↗','#notes')):null,
    pending.length?h('aside',{class:'next-steps glass'},h('span',{class:'eyebrow'},icon('checklist'),'Next steps'),pending.map(s=>stepRow(s))):null
  );
}
export function updateClocks(root=document){
  const value=seconds(),stopwatch=timer.mode==='stopwatch';
  root.querySelectorAll('[data-clock]').forEach(node=>renderSoloClock(node,formatTime(value,stopwatch)));
  root.querySelectorAll('[data-timer-toggle]').forEach(node=>{
    const label=node.querySelector('.play-label')||node,text=running()?'Pause':'Start';
    if(label.textContent!==text)label.textContent=text;
  });
  const remaining=stopwatch?1:Math.min(1,Math.max(0,value/duration(timer)));
  const bar=root.querySelector('.timer-progress span');
  if(bar)bar.style.transform='scaleX('+remaining+')';
  root.querySelectorAll('[data-live-ring]').forEach(node=>node.querySelector('.ring-value')?.setAttribute('stroke-dashoffset',String(559.2*remaining)));
}
