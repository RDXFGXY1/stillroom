import {h,button,panel,field,empty,inputDialog,toast} from '../dom.js?v=2.6.0-beta.5';
import {state,dayKey} from '../store.js?v=2.6.0-beta.5';
import {put,remove,uid} from '../db.js?v=2.6.0-beta.5';
import {afterChange,moduleOptions,deadlineForm} from './shared.js?v=2.6.0-beta.5';
let weekOffset=0;
export function plannerScreen(){
  const capture=h('input',{placeholder:'Type and press Enter','aria-label':'Quick capture',maxlength:500});
  const form=h('form',{onsubmit:async e=>{e.preventDefault();if(!capture.value.trim())return;await put('inbox',{id:uid(),text:capture.value.trim(),createdAt:Date.now()});await afterChange();}},capture);
  const inbox=panel('Quick capture',form);
  inbox.querySelector('.panel-heading').append(h('span',{class:'muted small-text'},`Inbox ${state.inbox.length}`));
  function sortItem(item){inputDialog('Sort this thought',[{name:'destination',label:'Turn into',options:[{value:'task',label:'Task'},{value:'note',label:'Note'}]},{name:'moduleId',label:'Module',options:moduleOptions()}],async values=>{const id=uid();if(values.destination==='task')await put('tasks',{id,title:item.text,moduleId:values.moduleId,folderId:'',priority:'medium',due:'',status:'todo',order:state.tasks.length});else await put('nodes',{id,name:item.text.slice(0,60)+'.md',content:item.text,type:'note',moduleId:values.moduleId,parentId:'',tags:[],pinned:false,archived:false,updatedAt:Date.now()});await remove('inbox',item.id);await afterChange();});}
  state.inbox.forEach(item=>inbox.append(h('div',{class:'inbox-item'},h('div',{},h('strong',{},item.text),h('small',{class:'muted'},'Not sorted')),button('Sort',()=>sortItem(item),'small'),button('×',async()=>{await remove('inbox',item.id);await afterChange();},'small',{'aria-label':`Remove ${item.text}`}))));
  if(!state.inbox.length)inbox.append(h('p',{class:'muted'},'Catch a thought. Sort it out later.'));
  inbox.append(h('h3',{},'Next deadlines'),...state.deadlines.filter(d=>d.date>=dayKey()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,6).map(d=>h('div',{class:'deadline-item'},h('strong',{},d.title),h('span',{class:'muted'},`${d.date} · ${state.modules.find(m=>m.id===d.moduleId)?.name||'Personal'}`))),button('Add deadline',()=>deadlineForm(),'full'));
  const today=new Date(),monday=new Date(today);monday.setDate(today.getDate()-((today.getDay()+6)%7)+weekOffset*7);
  const days=Array.from({length:7},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return d;});
  const week=panel('This week'),weekGrid=h('div',{class:'week-grid'});
  week.querySelector('.panel-heading').append(h('div',{class:'actions'},button('←',()=>{weekOffset--;window.dispatchEvent(new Event('render-screen'));},'small',{'aria-label':'Previous week'}),h('span',{class:'muted small-text'},days[0].toLocaleDateString([],{month:'short',day:'numeric'})),button('→',()=>{weekOffset++;window.dispatchEvent(new Event('render-screen'));},'small',{'aria-label':'Next week'})));
  function blockForm(date,block){inputDialog(block?'Edit study block':'Plan a study block',[{name:'title',label:'What will you work on?',required:true,value:block?.title},{name:'date',label:'Day',type:'date',required:true,value:date},{name:'start',label:'Start',type:'time',required:true,value:block?.start||'19:00'},{name:'minutes',label:'Minutes',type:'number',min:5,max:600,required:true,value:block?.minutes||25},{name:'taskId',label:'Linked task',value:block?.taskId,options:[{value:'',label:'No task'},...state.tasks.map(t=>({value:t.id,label:t.title}))]}],async values=>{await put('blocks',{id:block?.id||uid(),...values,minutes:Math.min(600,Math.max(5,Number(values.minutes)))});await afterChange();});}
  days.forEach(date=>{
    const key=dayKey(date),column=h('div',{class:`week-day ${key===dayKey()?'today':''}`},h('h3',{},date.toLocaleDateString([],{weekday:'short'}),h('span',{},date.getDate())),button('+',()=>blockForm(key),'add-block',{'aria-label':`Add block on ${key}`}));
    column.addEventListener('dragover',e=>e.preventDefault());column.addEventListener('drop',async e=>{e.preventDefault();const id=e.dataTransfer.getData('text/plain'),block=state.blocks.find(b=>b.id===id);if(block){await put('blocks',{...block,date:key});await afterChange();}});
    state.blocks.filter(b=>b.date===key).sort((a,b)=>a.start.localeCompare(b.start)).forEach(block=>{
      const node=h('div',{class:'planner-block',draggable:true,ondragstart:e=>e.dataTransfer.setData('text/plain',block.id)},h('span',{class:'small-text muted'},`${block.start} · ${block.minutes}m`),button(block.title,()=>blockForm(key,block),'block-title'),h('div',{class:'block-tools'},button('Move',()=>blockForm(key,block),'small'),button('×',async()=>{await remove('blocks',block.id);await afterChange();},'small',{'aria-label':`Delete block ${block.title}`})));
      column.append(node);
    });weekGrid.append(column);
  });week.append(h('p',{class:'muted small-text'},'Drag blocks between days, or use Move to choose a date.'),weekGrid);return h('div',{class:'screen-grid planner-grid'},inbox,week);
}
