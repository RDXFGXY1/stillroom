import {dayKey} from './store.js?v=2.9.4';
import {daysUntil,blockLinks} from './study-core.js?v=2.9.4';
import {validDay} from './journal-core.js?v=2.9.4';

export const defaults={alerts:true,desktop:false,lead:5,exams:7,roam:true,chatter:'Sometimes',cheers:true};
const labels={task:'To-do',exam:'Exam',block:'Study block',deadline:'Deadline',custom:'Reminder'};
const minutes=60000;
export function agenda(data,custom=[],prefs=defaults,now=Date.now()){
  const today=dayKey(new Date(now)),items=[];
  function add(kind,record,date,title,details={}){
    if(!validDay(date))return;
    const days=daysUntil(date,today);
    const timed=kind==='block'||kind==='custom';
    const time=timed?record.start:'';
    const at=new Date(date+'T'+(time||'00:00')).getTime();
    if(!Number.isFinite(at))return;
    const end=at+Number(record.minutes||0)*minutes;
    if(kind==='block'&&now>=end)return;
    if((kind==='exam'||kind==='deadline')&&days<0)return;
    const until=Math.ceil((at-now)/minutes);
    const due=timed?until<=(kind==='block'?prefs.lead:0):
      days<=(kind==='exam'?prefs.exams:kind==='deadline'?1:0);
    const day=days===0?'Today':days===1?'Tomorrow':days<0?
      (-days===1?'Yesterday':-days+' days ago'):days<8?'In '+days+' days':
      new Date(at).toLocaleDateString('en-GB',{month:'short',day:'numeric'});
    const when=timed?(until>0&&until<=60?'In '+until+' min':until<=0?
      (kind==='block'?'In progress':until===0?'Now':'Due now'):day+' · '+time):
      kind==='task'&&days<0?-days+'d overdue':day;
    const key=JSON.stringify([kind,record.id,date,time,timed?'':today]);
    const rank=timed&&due?0:days===0?1:days<0?2:due?3:4;
    items.push({kind,key,id:record.id,label:labels[kind],date,time,title,at,due,rank,when,...details});
  }
  for(const block of data.blocks){
    const {module,task}=blockLinks(data,block);
    if(task?.status==='done'||task?.archived)continue;
    add('block',block,block.date,block.title,{module,task,minutes:block.minutes});
  }
  for(const module of data.modules)if(!module.archived)add('exam',module,module.examDate,module.name+' exam',{module});
  const moduleOf=record=>data.modules.find(m=>m.id===record.moduleId);
  for(const task of data.tasks)if(task.status!=='done'&&!task.archived){
    add('task',task,task.due,task.title,{task,module:moduleOf(task)});
  }
  for(const deadline of data.deadlines)if(!deadline.archived){
    add('deadline',deadline,deadline.date,deadline.title,{module:moduleOf(deadline)});
  }
  for(const reminder of custom)add('custom',reminder,reminder.date,reminder.title);
  return items.sort((a,b)=>a.rank-b.rank||a.at-b.at||a.title.localeCompare(b.title));
}

// Acknowledgement lasts for the local day for dates and for the occurrence for timed events.
export function pending(items,marks,now=Date.now()){
  return items.filter(item=>item.due&&(!marks[item.key]||marks[item.key]<=now));
}
export function studyList(items,data){
  const list=[],used=new Set();
  for(const item of items){
    if(item.task&&used.has(item.task.id))continue;
    if(item.task)used.add(item.task.id);
    if(item.kind!=='custom')list.push(item);
  }
  for(const task of data.tasks.filter(t=>!used.has(t.id)&&!t.archived&&t.status!=='done')
    .sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high'))){
    list.push({title:task.title,task,kind:'task',label:'To-do',when:'No date',module:data.modules.find(m=>m.id===task.moduleId)});
  }
  return list;
}
export function planText(items,minutes){
  return ['I have '+minutes+' minutes per focus session. Help me choose what to study first.',...items.slice(0,8).map(i=>
    [i.label,i.title.slice(0,120),i.kind!=='exam'&&i.module?.name,i.when,i.time,i.minutes&&i.minutes+' min',i.task?.priority].filter(Boolean).join(' | '))].join('\n');
}

export function recentChat(turns,text){
  const messages=[{role:'user',content:text}];
  let length=text.length;
  for(let i=turns.length-2;i>=0&&messages.length<13;i-=2){
    length+=turns[i].content.length+turns[i+1].content.length;
    if(length>16000)break;
    messages.unshift(turns[i],turns[i+1]);
  }
  return messages;
}
