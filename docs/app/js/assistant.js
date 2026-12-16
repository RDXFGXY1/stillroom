import {h,button,inputDialog,toast,confirmAction} from './dom.js?v=2.7.1';
import {state,events,dayKey} from './store.js?v=2.7.1';
import {uid} from './db.js?v=2.7.1';
import {timer,running} from './timer.js?v=2.7.1';
import {glyph,study,dateText} from './screens/study.js?v=2.7.1';
import {agenda,defaults,pending,studyList,planText} from './assistant-core.js?v=2.7.1';
import {pipAI} from './pip-ai.js?v=2.7.1';
import {character,initCompanion} from './pip-companion.js?v=2.7.1';

const store='stillroom-pip-assistant';
const face=()=>h('img',{class:'pip-face',src:'assets/pip-happy.svg',alt:''});
const action=(label,fn,style='')=>button(label,fn,'pip-button '+style);
const tools=(...nodes)=>h('div',{class:'pip-tools'},nodes);
const muted=text=>h('small',{},text);
const storageFallback={};
let badge,notice,refreshPanel,noticeKeys=[],lastShown=0,expire,updateCompanion;

function read(){
  let data;
  try{data=JSON.parse(localStorage.getItem(store));}catch{}
  data=data||storageFallback;
  return {prefs:{...defaults,...data.prefs},marks:data.marks||{},custom:Array.isArray(data.custom)?data.custom:[]};
}
function save(data){
  Object.assign(storageFallback,data);
  try{localStorage.setItem(store,JSON.stringify(data));}
  catch{toast('Pip could not save these changes on this device.',true);}
}
function snapshot(){
  const data=read();
  const items=agenda(state,data.custom,data.prefs);
  return {...data,items};
}
function mark(items,delay=0){
  const data=read();
  for(const item of items)data.marks[item.key]=delay?Date.now()+delay*60000:Number.MAX_SAFE_INTEGER;
  if(Object.keys(data.marks).length>300){
    const keys=new Set(agenda(state,data.custom,data.prefs).map(i=>i.key));
    for(const key in data.marks)if(!keys.has(key))delete data.marks[key];
  }
  save(data);
}
function hide(){
  clearTimeout(expire);
  notice?.remove();
  notice=null;
  noticeKeys=[];
}
function act(item,close){
  if(item.kind==='custom')return;
  close();
  if(item.kind==='exam'){location.hash='#module/'+item.module.id;return;}
  if(item.kind==='deadline'){location.hash=item.module?'#module/'+item.module.id:'#planner';return;}
  if(running()){location.hash=item.kind==='task'?'#tasks':'#planner';return;}
  return study(item.module,item.task,item.title);
}
function removeCustom(id){
  const data=read();
  data.custom=data.custom.filter(r=>r.id!==id);
  save(data);check();
}
function primary(item,close){
  if(item.kind==='custom')return action(item.id?'Done':'Got it',()=>{close();if(item.id)removeCustom(item.id);},'strong');
  const start=!running()&&['task','block'].includes(item.kind);
  return action(start?'Focus '+timer.focusMinutes+' min':item.module&&['exam','deadline'].includes(item.kind)?'Open module':'Open',()=>act(item,close),'strong');
}
function subtitle(item){
  return [item.label,item.when,item.time,item.kind!=='exam'&&item.module?.name].filter(Boolean).join(' · ');
}
function showAlert(batch){
  const item=batch[0];
  const delay=item.kind==='block'?Math.max(1,Math.min(10,Math.floor((item.at+item.minutes*60000-Date.now())/120000))):10;
  const lines={exam:'Your exam is getting closer.',block:'Time to get your study face on.',custom:'A message from past you.',task:'This one’s still on your list.',deadline:'Let’s beat the deadline.'};
  noticeKeys=batch.map(i=>i.key);
  const close=()=>hide();
  notice=h('aside',{class:'pip-alert','aria-label':'Study reminder'},
    h('div',{class:'pip-announcement',role:'status'},face(),h('div',{},
      h('b',{},'Pip · '+subtitle(item)),h('h2',{},item.title),h('p',{},lines[item.kind]))),
    tools(primary(item,close),item.key!=='demo'&&action((batch.length>1?'Snooze all ':'Snooze ')+delay+' min',()=>{mark(batch,delay);hide();toast('Snoozed for '+delay+' min.');}),
      action(batch.length>1?'View all ('+batch.length+')':'Agenda',()=>openAssistant())),
    button(glyph('close'),close,'pip-x',{'aria-label':'Dismiss reminder'}));
  document.body.append(notice);
  expire=setTimeout(hide,45000);
}
function check(){
  const {items,prefs,marks}=snapshot();
  const due=items.filter(i=>i.due);
  const visible=due.filter(i=>!marks[i.key]||marks[i.key]===Number.MAX_SAFE_INTEGER||marks[i.key]<=Date.now()).length;
  badge.hidden=!visible||!prefs.alerts;
  badge.textContent=visible>9?'9+':String(visible);
  const busy=running()||document.body.classList.contains('immersive')||location.hash.startsWith('#together');
  if(notice&&(busy||noticeKeys[0]!=='demo'&&(!prefs.alerts||!due.some(i=>i.key===noticeKeys[0]))))hide();
  refreshPanel?.();
  if(busy||!prefs.alerts||notice||document.querySelector('dialog[open],.pip-quick')||Date.now()-lastShown<1500)return;
  const batch=pending(items,marks);
  if(!batch.length)return;
  if(document.hidden){
    if(!prefs.desktop||window.Notification?.permission!=='granted')return;
    try{
      const n=new Notification('Pip · '+batch[0].label,{body:batch[0].title+' · '+batch[0].when,icon:'icon-128.png',tag:'stillroom-pip'});
      n.onclick=()=>{window.focus();openAssistant();n.close();};
    }catch{return;}
  }else{
    if(document.activeElement?.matches('textarea,input,[contenteditable=true]'))return;
    showAlert(batch);
  }
  lastShown=Date.now();
  mark(batch);
}
function newReminder(item){
  const later=new Date(Date.now()+10*60000);
  inputDialog(item?'Edit reminder':'Remind me',[
    {name:'title',label:'What should Pip remind you about?',value:item?.title,required:true,maxlength:150},
    {name:'date',label:'Day',type:'date',value:item?.date||dayKey(later),required:true},
    {name:'start',label:'Time',type:'time',value:item?.time||later.toTimeString().slice(0,5),required:true}
  ],async values=>{
    const at=new Date(values.date+'T'+values.start).getTime();
    if(!values.title.trim()||!Number.isFinite(at)||at<=Date.now())throw new Error('Give your reminder a name and a future time.');
    const data=read();
    data.custom=data.custom.filter(r=>r.id!==item?.id);
    data.custom.push({...values,id:uid(),title:values.title.trim()});
    save(data);check();
  });
}
function agendaView(out,close){
  let page=0,signature;
  const list=h('div',{class:'pip-list'});
  const back=action(glyph('back'),()=>{page--;paint(true);}),next=action(glyph('next'),()=>{page++;paint(true);});
  back.setAttribute('aria-label','Previous reminders');
  next.setAttribute('aria-label','Next reminders');
  const count=muted('');
  function paint(force=false){
    const {items,marks}=snapshot();
    const key=JSON.stringify(items.map(i=>[i.key,i.title,subtitle(i),marks[i.key]>Date.now()&&marks[i.key]<Number.MAX_SAFE_INTEGER,running()]));
    if(!force&&signature===key)return;
    signature=key;
    const pages=Math.ceil(items.length/4);
    page=Math.max(0,Math.min(page,pages-1));
    count.textContent=items.length?(page+1)+' / '+pages:'';
    back.hidden=next.hidden=pages<2;
    back.disabled=!page;next.disabled=page>=pages-1;
    list.replaceChildren();
    if(!items.length)list.append(h('div',{class:'pip-empty'},glyph('calendar'),h('strong',{},'Your calendar is clear.'),muted('Add a reminder or give a task, exam or study block a date.')));
    for(const item of items.slice(page*4,page*4+4)){
      const delayed=marks[item.key]>Date.now()&&marks[item.key]<Number.MAX_SAFE_INTEGER;
      const meta=subtitle(item)+(delayed?' · Snoozed':'');
      const row=h('div',{class:'pip-row '+(item.due?'due':'')},glyph(item.kind==='exam'?'book':item.time?'clock':'flag'),
        h('div',{class:'pip-caption',title:item.title+' · '+dateText(item.date)},h('strong',{},item.title),muted(meta)));
      if(item.kind==='custom'){
        const remove=action(glyph('trash'),()=>confirmAction('Delete reminder?',item.title,()=>removeCustom(item.id)));
        remove.setAttribute('aria-label','Delete reminder '+item.title);
        row.append(action('Edit',()=>newReminder(item)),item.due?primary(item,()=>{}):remove);
      }else row.append(primary(item,close));
      list.append(row);
    }
  }
  out.append(list,tools(action([glyph('add'),'Reminder'],()=>newReminder(),'strong'),h('span',{class:'pip-space'}),back,count,next));
  paint();return ()=>paint();
}

function settings(out,close){
  function set(name,value){
    const data=read();data.prefs[name]=value;save(data);updateCompanion(data.prefs);check();
  }
  const {prefs}=read();
  function toggle(label,key,request=false){
    const btn=action('',async()=>{
      const enabled=btn.getAttribute('aria-checked')!=='true';
      if(enabled&&request&&(!window.Notification||await Notification.requestPermission()!=='granted')){
        toast('Desktop notifications are unavailable. In-app alerts still work.',true);return;
      }
      set(key,enabled);paint(enabled);
    },'pip-switch');
    function paint(on){btn.setAttribute('aria-checked',String(on));btn.textContent=on?'On':'Off';}
    btn.setAttribute('aria-label',label);btn.setAttribute('role','switch');paint(prefs[key]);
    return tools(label,h('span',{class:'pip-space'}),btn);
  }
  function choices(label,key,options){
    const row=tools(label,h('span',{class:'pip-space'}));
    for(const value of options){
      const btn=action(typeof value==='string'?value:value?value+(key==='lead'?'m':'d'):'At start',()=>{
        set(key,value);
        for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===btn));
      });
      btn.setAttribute('aria-pressed',String(value===prefs[key]));row.append(btn);
    }
    return row;
  }
  out.append(toggle('Let Pip wander','roam'),choices('Chatter','chatter',['Off','Sometimes','Chatty']),
    toggle('Celebrate wins','cheers'),h('hr',{class:'pip-divider'}),
    toggle('Reminders','alerts'),toggle('Desktop when hidden','desktop',true),
    choices('Study blocks','lead',[0,5,10,15]),choices('Exam notice','exams',[1,3,7,14]),
    muted('Keep Stillroom open. Pip waits during a session or in a shared room. Tasks appear on their due day and while overdue. Deadlines appear a day early.'),
    action('Preview a big reminder',()=>showSample()));
  function showSample(){
    const demo={kind:'custom',label:'Sample',when:'Now',key:'demo',title:'Drink water. Your brain is not a cactus.'};
    showAlert([demo]);
  }
}


function localPlan(out,close){
  const picks=studyList(snapshot().items,state).slice(0,3);
  if(!picks.length){
    out.append(h('div',{class:'pip-empty'},glyph('book'),h('strong',{},'Let’s find your first move.'),muted('Start with a to-do or a study block.'),action('Open Planner',()=>{close();location.hash='#planner';},'strong')));
    return;
  }
  out.append(muted('Pip’s picks · Based on your schedule and open tasks, entirely on this device.'));
  picks.forEach((item,i)=>{
    const step=item.task&&state.subtasks.find(s=>s.taskId===item.task.id&&!s.done);
    out.append(h('div',{class:'pip-row'},h('b',{},'0'+(i+1)),h('div',{class:'pip-caption'},
      h('strong',{},item.title),muted(step?'Next step · '+step.title:subtitle(item))),primary(item,close)));
  });
}
function openAssistant(){
  hide();
  location.hash='#pip/agenda';
  document.querySelector('.pip-studio')?.show('Agenda');
}
export function pipScreen(routeId){
  let clean,section,resetMood;
  const out=h('div',{class:'pip-page'}),tabs=h('nav',{class:'pip-tabs','aria-label':'Pip tools'});
  const label=h('h2'),caption=h('div',{class:'pip-greeting'});
  const stage=button([caption,character(),h('i'),h('i'),h('i')],()=>{
    if(stage.dataset.mood!=='thinking')react('talking','Hey! That tickles.');
  },'pip-stage',{'aria-label':'Pet Pip'});
  const panel=h('section',{class:'pip-panel'},label,out);
  const desk=h('div',{class:'pip-desk pip-studio','data-route-id':routeId},
    h('aside',{class:'pip-side'},stage,tabs),panel);
  const pages={
    'Chat':['inbox','Chat with Pip','I’m all ears. Well… leaf.',()=>pipAI(out,undefined,{react})],
    'Agenda':['calendar','Your agenda','I’ve got the dates covered.',()=>agendaView(out,()=>{})],
    'My plan':['flag','My plan','Let’s pick one thing.',()=>localPlan(out,()=>{})],
    'AI plan':['book','AI study plan','Let’s make time for breaks.',()=>pipAI(out,planText(studyList(snapshot().items,state),timer.focusMinutes),{react})],
    'Settings':['edit','Pip settings','How chatty should I be?',()=>settings(out)]
  };
  function react(mood,text){
    clearTimeout(resetMood);
    stage.dataset.mood=mood;
    caption.textContent=text||(mood==='thinking'?'One tiny thought…':mood==='talking'?'Here’s what I think!':pages[section][2]);
    if(mood==='talking')resetMood=setTimeout(()=>react('ready'),3200);
  }
  function show(name){
    if(section===name)return;
    clean?.();clean=null;refreshPanel=null;
    section=name;
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tab===name));
    out.replaceChildren();
    out.scrollTop=0;
    label.textContent=pages[name][1];
    desk.dataset.page=name;
    react('ready');
    const handle=pages[name][3]();
    if(name==='Agenda')refreshPanel=handle;
    else clean=handle;
  }
  for(const [name,[icon]] of Object.entries(pages)){
    const tab=action([glyph(icon),h('span',{},name)],()=>show(name));
    tab.dataset.tab=name;
    tabs.append(tab);
  }
  desk.show=show;
  desk.mount=()=>show(routeId==='agenda'?'Agenda':'Chat');
  desk.refresh=()=>{
    if(section==='My plan'){out.replaceChildren();pages[section][3]();}
    refreshPanel?.();
  };
  desk.dispose=()=>{clean?.();refreshPanel=null;clearTimeout(resetMood);};
  return desk;
}
export function initAssistant(){
  badge=h('b',{hidden:true,'aria-hidden':'true'});
  const trigger=button([face(),h('span',{},'Pip'),badge],()=>{
    hide();
    location.hash='#pip';
    document.querySelector('.pip-studio')?.show('Chat');
  },'pip-trigger',{'aria-label':'Pip study assistant',title:'Pip · Study assistant'});
  document.querySelector('.dock').append(trigger);
  updateCompanion=initCompanion(read().prefs);
  events.addEventListener('change',check);
  events.addEventListener('timer',check);
  window.addEventListener('storage',e=>{if(e.key===store){updateCompanion(read().prefs);check();}});
  window.addEventListener('hashchange',()=>{hide();setTimeout(check,550);});
  document.addEventListener('visibilitychange',check);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&notice&&!document.querySelector('dialog[open]'))hide();});
  setInterval(check,10000);
  setTimeout(check,1300);
}

