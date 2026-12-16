import {h,button,inputDialog,toast,confirmAction} from '../dom.js?v=2.7.2';
import {folderLabel,taskLocation} from '../module-core.js?v=2.7.2';
import {state,refresh,changed,stepsFor} from '../store.js?v=2.7.2';
import {put,remove,transact,uid} from '../db.js?v=2.7.2';
import {running,timer,selectTask} from '../timer.js?v=2.7.2';
export const moduleOptions=()=>[{value:'',label:'No module'},...state.modules.map(m=>({value:m.id,label:m.name}))];
export const folderOptions=(moduleId=null)=>[{value:'',label:'Top level'},...state.nodes.filter(n=>n.type==='folder'&&!n.archived&&(moduleId===null||n.moduleId===moduleId)).map(n=>({value:n.id,label:folderLabel(state,n)}))];
export const afterChange=async()=>{await refresh();changed();};
export function editTask(task,defaults={},onCreated) {
  if(task&&running())return toast('Pause the timer before editing tasks.',true);
  const moduleId=task?.moduleId??defaults.moduleId??'',folderId=task?.folderId??defaults.folderId??'';
  const form=inputDialog(task?'Edit task':'Add a task',[{name:'title',label:'What do you want to work on?',required:true,value:task?.title,maxlength:200},{name:'priority',label:'Priority',value:task?.priority||'medium',options:['high','medium','low'].map(v=>({value:v,label:v}))},{name:'due',label:'Due date',type:'date',value:task?.due},{name:'moduleId',label:'Module',value:moduleId,options:moduleOptions()},{name:'folderId',label:'Chapter / folder',value:folderId,options:folderOptions(moduleId)}],async values=>{
    if(task&&running())throw new Error('Pause the timer before editing tasks.');
    if(!values.title.trim())throw new Error('Give the task a title.');
    taskLocation(state,values);
    const record={...(task||{}),...values,title:values.title.trim(),id:task?.id||uid(),status:task?.status||'todo',order:task?.order??state.tasks.length};
    if(task?.moduleId!==values.moduleId)delete record.nodeId;
    await put('tasks',record);
    if(!task)onCreated?.(record);
    await afterChange();
    if(timer?.taskId===record.id)await selectTask(record.id,timer.subtaskId);
  });
  const moduleSelect=form.querySelector('[name=moduleId]'),folderSelect=form.querySelector('[name=folderId]');
  moduleSelect.addEventListener('change',()=>{folderSelect.replaceChildren(...folderOptions(moduleSelect.value).map(o=>h('option',{value:o.value},o.label)));});
}
export function taskCard(task){
  const folder=state.nodes.find(n=>n.id===task.folderId&&n.moduleId===task.moduleId),module=state.modules.find(m=>m.id===task.moduleId);
  const checkbox=h('input',{type:'checkbox',checked:task.status==='done','aria-label':`Complete ${task.title}`,onclick:e=>e.stopPropagation(),onchange:e=>toggleTask(task,e.target.checked)});
  return h('details',{class:'task-tree',open:true},h('summary',{},checkbox,h('span',{class:'task-title'},task.title),h('span',{class:`priority ${task.priority}`},task.priority)),h('div',{class:'task-meta muted'},[task.due?`Due ${task.due}`:'No due date',module?.name,folder?folderLabel(state,folder):''].filter(Boolean).join(' · ')),stepsFor(task.id).map(s=>stepRow(s,{select:true})),h('div',{class:'actions task-tools'},button(timer.taskId===task.id?'Focusing':'Focus',()=>selectTask(task.id,stepsFor(task.id).find(s=>!s.done)?.id||''),'small',{disabled:running()}),button('+ Step',()=>editStep(task.id),'small',{disabled:running()}),button('Edit',()=>editTask(task),'small',{disabled:running()}),button('Delete',()=>deleteTask(task),'small danger',{disabled:running()})));
}
export function editStep(taskId,step) {
  if(running())return toast('Pause the timer before editing steps.',true);
  inputDialog(step?'Edit step':'Add a step',[{name:'title',label:'Step title',value:step?.title,required:true,maxlength:200},{name:'sessions',label:'Focus sessions (1–20)',type:'number',min:1,max:20,value:step?.sessions||1,required:true}],async values=>{
    if(running())throw new Error('Pause the timer before editing steps.');
    const sessions=Number(values.sessions),title=values.title.trim();
    if(!title)throw new Error('Give the step a title.');
    if(!Number.isInteger(sessions)||sessions<1||sessions>20)throw new Error('Choose between 1 and 20 focus sessions.');
    const record={...step,id:step?.id||uid(),taskId,title,sessions,order:step?.order??stepsFor(taskId).length,sessionsDone:Math.min(sessions,step?.sessionsDone||0),done:step?.done||false};
    const task=state.tasks.find(t=>t.id===taskId);if(!task)throw new Error('That task no longer exists.');
    await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('subtasks').put(record);tx.objectStore('tasks').put({...task,status:[...stepsFor(taskId).filter(s=>s.id!==record.id),record].every(s=>s.done)?'done':'todo'});});await afterChange();
  });
}
export async function toggleTask(task,done){await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('tasks').put({...task,status:done?'done':'todo'});stepsFor(task.id).forEach(step=>tx.objectStore('subtasks').put({...step,done}));});await afterChange();}
export async function toggleStep(step,done){const task=state.tasks.find(t=>t.id===step.taskId);const allDone=stepsFor(step.taskId).every(s=>s.id===step.id?done:s.done);await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('subtasks').put({...step,done});if(task)tx.objectStore('tasks').put({...task,status:allDone?'done':'todo'});});await afterChange();}
export function deleteTask(task){if(running())return toast('Pause the timer before deleting a task.',true);confirmAction('Delete task?',`Delete “${task.title}” and its steps?`,async()=>{if(running())throw new Error('Pause the timer first.');await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('tasks').delete(task.id);stepsFor(task.id).forEach(s=>tx.objectStore('subtasks').delete(s.id));});if(timer.taskId===task.id)await selectTask('');await afterChange();});}
export function editModule(module,{importPlan=false}={}) {
  inputDialog(module?'Edit module':importPlan?'New module for YAML import':'Add a module',[{name:'name',label:'Module name',required:true,value:module?.name,maxlength:100},{name:'color',label:'Color',type:'color',value:module?.color||'#b9a7f0'},{name:'examDate',label:'Exam date',type:'date',value:module?.examDate}],async values=>{
    const id=module?.id||uid();
    await put('modules',{...values,name:values.name.trim(),id});
    await afterChange();
    if(importPlan)location.hash='#import/'+id;
  });
}
export function deadlineForm(moduleId=''){inputDialog('Add deadline',[{name:'title',label:'Deadline',required:true},{name:'date',label:'Date',type:'date',required:true},{name:'moduleId',label:'Module',value:moduleId,options:moduleOptions()}],async values=>{await put('deadlines',{id:uid(),...values});await afterChange();});}
export function stepRow(step,{select=false}={}) {
  const checkbox=h('input',{type:'checkbox',checked:step.done,'aria-label':`Complete ${step.title}`,onchange:e=>toggleStep(step,e.target.checked)});
  return h('div',{class:`step-row${step.done?' done':''}`},checkbox,h('span',{class:'step-title'},step.title),h('span',{class:'muted session-count'},`${step.sessionsDone||0}/${step.sessions}`),select?button(timer.subtaskId===step.id?'Selected':'Focus',()=>selectTask(step.taskId,step.id),'small',{disabled:running()}):null,select?button('Edit',()=>editStep(step.taskId,step),'small step-edit',{disabled:running(),'aria-label':`Edit step ${step.title}`}):null);
}
