import {h,button,inputDialog} from '../dom.js?v=2.8.2';
import {timeline,weekOf,blockLinks} from '../study-core.js?v=2.8.2';
import {dateFor,offsetDay} from '../journal-core.js?v=2.8.2';
import {fitPages} from '../fit-pages.js?v=2.8.2';
import {timer} from '../timer.js?v=2.8.2';
import {state,dayKey,events} from '../store.js?v=2.8.2';
import {put,remove,uid} from '../db.js?v=2.8.2';
import {afterChange,moduleOptions} from './shared.js?v=2.8.2';
import {glyph,tool,add,heading,text,blank,color,pagedList,deadlines,redraw,study,dateText} from './study.js?v=2.8.2';

let selected='',section='Schedule',agendaAnchor='';
function duration(minutes){
  return [minutes>=60?Math.floor(minutes/60)+'h':'',minutes%60?minutes%60+'m':''].filter(Boolean).join(' ')||'0m';
}
function shift(date,count){
  const next=new Date(date);
  next.setDate(next.getDate()+count);
  return next;
}

const minuteNow=()=>{const now=new Date();return now.getHours()*60+now.getMinutes();};
events.addEventListener('tick',()=>{
  if(document.body.dataset.route!=='planner')return;
  const line=document.querySelector('.schedule-now');
  if(line){
    const minute=minuteNow()-Number(line.dataset.start);
    line.hidden=minute<0||minute>=Number(line.dataset.span)||line.dataset.day!==dayKey();
    line.style.top=minute*Number(line.dataset.scale)+'px';
  }
});

function scheduleGrid(blocks,today,edit){
  const list=h('div',{class:'study-list schedule-list'}),axis=h('div',{class:'schedule-axis','aria-hidden':'true'});
  const rows=blocks.map(block=>{
    const {task,module}=blockLinks(state,block);
    const label=[block.start,block.title,duration(block.minutes),module?.name,task?.title].filter(Boolean).join(' · ');
    return h('div',{class:'study-row plan-block',draggable:true,title:label,style:'--subject:'+color(module?.color),
      ondragstart:e=>e.dataTransfer.setData('application/x-stillroom-block',block.id)},
      h('time',{},block.start),
      button([h('strong',{},block.title),h('small',{},duration(block.minutes))],()=>edit(block.date,block),'study-open',{'aria-label':'Edit or move '+label}),
      tool('play','Start '+timer.focusMinutes+' min · '+block.title,()=>study(module,task,block.title)),
      tool('close','Delete block '+block.title,async()=>{await remove('blocks',block.id);await afterChange();}));
  });
  const pages=fitPages(list,'study blocks',(width,height)=>{
    const now=today?minuteNow():null;
    const layout=rows.length&&timeline(blocks,width,height,now);
    list.classList.toggle('is-timeline',!!layout);
    axis.replaceChildren();
    if(!layout)return Math.max(1,Math.floor(height/44));
    const {start,end,scale,slots,columns}=layout;
    const step=scale*60>=22?60:120;
    for(let t=start;t<=end;t+=step){
      axis.append(h('time',{style:'top:'+(t-start)*scale+'px'},Math.floor(t/60)%24+':00'));
    }
    if(today)axis.append(h('i',{class:'schedule-now','data-scale':scale,'data-start':start,'data-span':end-start,'data-day':dayKey(),style:'top:'+(now-start)*scale+'px'}));
    // Reserve the axis inside the measured width. Resizing the list itself here
    // would make the timeline and compact layout alternate near the breakpoint.
    const laneWidth=(width-58)/columns;
    rows.forEach((node,i)=>{
      const {lane,top,height}=slots[i];
      node.style.top=top+'px';
      node.style.left=(58+lane*laneWidth)+'px';
      node.style.width=(laneWidth-4)+'px';
      node.style.height=height+'px';
    });
    return rows.length;
  });
  pages.update(rows,blank('calendar','No blocks planned','Add a study block to reserve time for this day.'),
    Math.max(0,blocks.findIndex(b=>b.id===agendaAnchor)));
  return {controls:pages.controls,list:h('div',{class:'schedule-grid'},axis,list)};
}

export function plannerScreen(){
  const today=dayKey(),day=new Date((selected||today)+'T12:00:00');
  const days=weekOf(dayKey(day)).map(dateFor);
  const blocks=days.map(date=>state.blocks.filter(b=>b.date===dayKey(date)).sort((a,b)=>a.start.localeCompare(b.start)));
  const total=list=>list.reduce((sum,b)=>sum+Number(b.minutes),0);
  const current=blocks[(day.getDay()+6)%7];
  function go(date){selected=dayKey(date);agendaAnchor='';redraw();}
  function sortItem(item){inputDialog('Sort this thought',[{name:'destination',label:'Turn into',options:[{value:'task',label:'Task'},{value:'note',label:'Note'}]},{name:'moduleId',label:'Module',options:moduleOptions()}],async values=>{const id=uid();if(values.destination==='task')await put('tasks',{id,title:item.text,moduleId:values.moduleId,folderId:'',priority:'medium',due:'',status:'todo',order:state.tasks.length});else await put('nodes',{id,name:item.text.slice(0,60)+'.md',content:item.text,type:'note',moduleId:values.moduleId,parentId:'',tags:[],pinned:false,archived:false,updatedAt:Date.now()});await remove('inbox',item.id);await afterChange();});}
  function blockForm(date,block,source={}){
    const defaults=block||source;
    const linked=blockLinks(state,defaults);
    const tasksFor=id=>state.tasks.filter(t=>!id||t.moduleId===id);
    const form=inputDialog(block?'Edit study block':'Plan a study block',[
      {name:'title',label:'What will you work on?',required:true,value:defaults.title},
      {name:'date',label:'Day',type:'date',required:true,value:date},
      {name:'start',label:'Start',type:'time',required:true,value:defaults.start||'19:00'},
      {name:'minutes',label:'Minutes',type:'number',min:5,max:600,required:true,value:defaults.minutes||timer.focusMinutes},
      {name:'moduleId',label:'Module',value:linked.module?.id,options:moduleOptions()},
      {name:'taskId',label:'Linked task',value:linked.task?.id,options:[{value:'',label:'No task'},
        ...tasksFor(linked.module?.id).map(t=>({value:t.id,label:t.title}))]}
    ],async values=>{
      if(!values.title.trim())throw new Error('Enter a title first.');
      selected=values.date;agendaAnchor=block?.id||uid();
      await put('blocks',{id:agendaAnchor,...values,title:values.title.trim(),minutes:Number(values.minutes)});
      section='Schedule';
      await afterChange();
    });
    const {moduleId,taskId,title}=form.querySelector('form').elements;
    moduleId.onchange=()=>taskId.replaceChildren(new Option('No task',''),...tasksFor(moduleId.value).map(t=>new Option(t.title,t.id)));
    taskId.onchange=()=>{
      const task=state.tasks.find(t=>t.id===taskId.value);
      if(task){
        moduleId.value=task.moduleId||'';
        if(!title.value.trim())title.value=task.title;
      }
    };
  }
  let dragged;
  const plan={
    open:item=>blockForm(dayKey(day),null,item),
    drag:(event,item)=>{dragged=item;event.dataTransfer.setData('application/x-stillroom-deadline',item.id);}
  };


  const capture=h('input',{placeholder:'Capture a thought…','aria-label':'Quick capture',maxlength:500,required:true});
  const form=h('form',{class:'study-capture',onsubmit:async e=>{
    e.preventDefault();
    if(!capture.value.trim())return;
    await put('inbox',{id:uid(),text:capture.value.trim(),createdAt:Date.now()});
    await afterChange();
  }},capture,h('button',{type:'submit','aria-label':'Save thought'},glyph('arrow')));
  const thoughts=state.inbox.slice().sort((a,b)=>b.createdAt-a.createdAt).map(item=>
    h('div',{class:'study-row'},text(item.text,item.createdAt?'Added '+(dayKey(new Date(item.createdAt))===today?'today':dayKey(new Date(item.createdAt))===offsetDay(today,-1)?'yesterday':dateText(dayKey(new Date(item.createdAt)))):''),
      button('Sort',()=>sortItem(item),'study-small'),
      tool('close','Remove '+item.text,async()=>{await remove('inbox',item.id);await afterChange();})));
  const inbox=pagedList('inbox',thoughts,blank('inbox','Your inbox is clear','Sort thoughts into tasks or notes.'));
  const capturePanel=h('section',{class:'study-pane plan-inbox'},heading('inbox','Inbox',inbox.controls),form,inbox.list);

  function dayButton(date,i){
    const key=dayKey(date),minutes=total(blocks[i]);
    const label=date.toLocaleDateString('en-GB',{weekday:'long',month:'long',day:'numeric'})+', '+duration(minutes)+' planned';
    const tab=button([h('span',{},date.toLocaleDateString('en',{weekday:'short'})),
      h('strong',{},date.getDate()),h('small',{},minutes?duration(minutes):'–')],
      ()=>go(date),'plan-day',{title:label,'aria-label':label,'aria-pressed':String(key===dayKey(day)),'aria-current':key===today?'date':null});
    tab.ondragover=e=>{e.preventDefault();tab.classList.add('drag-over');};
    tab.ondragleave=()=>tab.classList.remove('drag-over');
    tab.ondrop=async e=>{
      e.preventDefault();tab.classList.remove('drag-over');
      if(dragged&&e.dataTransfer.getData('application/x-stillroom-deadline')===dragged.id)return blockForm(key,null,dragged);
      const block=state.blocks.find(b=>b.id===e.dataTransfer.getData('application/x-stillroom-block'));
      if(!block)return;
      await put('blocks',{...block,date:key});
      selected=key;agendaAnchor=block.id;await afterChange();
    };
    return tab;
  }
  const week=h('section',{class:'study-art plan-week'},
    h('div',{class:'week-top'},h('div',{},h('span',{class:'studio-kicker'},duration(total(blocks.flat()))+' planned this week'),
      h('h2',{},day.toLocaleDateString('en',{month:'long',year:'numeric'}))),
      button('Today',()=>go(new Date()),'study-small'),tool('back','Previous week',()=>go(shift(day,-7))),tool('next','Next week',()=>go(shift(day,7)))),
    h('div',{class:'plan-days'},days.map(dayButton)));

  const agenda=scheduleGrid(current,dayKey(day)===today,blockForm);
  const summary=current.length+(current.length===1?' block':' blocks')+' · '+duration(total(current));
  const schedule=h('div',{class:'plan-schedule'},week,
    h('section',{class:'study-pane plan-agenda'},heading('clock',dayKey(day)===today?'Today’s schedule':day.toLocaleDateString('en-GB',{weekday:'long',month:'short',day:'numeric'}),
      h('small',{class:'plan-hint'},summary),agenda.controls,add('Study block',()=>blockForm(dayKey(day)))),agenda.list));
  return h('div',{class:'study-layout planner-desk','data-section':section},
    h('div',{class:'workspace-tools'},add('Study block',()=>{section='Schedule';blockForm(dayKey(day));})),
    h('div',{class:'study-tabs'},['Schedule','Inbox','Deadlines'].map(name=>button(name,()=>{section=name;redraw();},'study-tab',{'aria-pressed':String(name===section)}))),
    schedule,capturePanel,deadlines('',plan));
}
