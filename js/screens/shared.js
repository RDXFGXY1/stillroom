import {h,button,inputDialog,toast,confirmAction} from '../dom.js';
import {state,refresh,changed,stepsFor} from '../store.js';
import {put,remove,transact,uid} from '../db.js';
import {running,timer,selectTask} from '../timer.js';
export const moduleOptions=()=>[{value:'',label:'No module'},...state.modules.map(m=>({value:m.id,label:m.name}))];
export const folderOptions=(moduleId='')=>[{value:'',label:'Top level'},...state.nodes.filter(n=>n.type==='folder'&&(!moduleId||n.moduleId===moduleId)).map(n=>({value:n.id,label:n.name}))];
export const afterChange=async()=>{await refresh();changed();};
export function editTask(task) {
  if(running())return toast('Pause the timer before editing tasks.',true);
  inputDialog(task?'Edit task':'Add a task',[{name:'title',label:'What do you want to work on?',required:true,value:task?.title,maxlength:200},{name:'priority',label:'Priority',value:task?.priority||'medium',options:['high','medium','low'].map(v=>({value:v,label:v}))},{name:'due',label:'Due date',type:'date',value:task?.due},{name:'moduleId',label:'Module',value:task?.moduleId,options:moduleOptions()}],async values=>{
    if(running())throw new Error('Pause the timer before editing tasks.');
    if(!values.title.trim())throw new Error('Give the task a title.');
    await put('tasks',{...(task||{}),...values,title:values.title.trim(),id:task?.id||uid(),folderId:task?.folderId||'',status:task?.status||'todo',order:task?.order??state.tasks.length});await afterChange();
  });
}
export function editStep(taskId,step) {
  if(running())return toast('Pause the timer before editing steps.',true);
  inputDialog(step?'Edit step':'Add a step',[{name:'title',label:'Step title',value:step?.title,required:true,maxlength:200},{name:'sessions',label:'Focus sessions (1–20)',type:'number',min:1,max:20,value:step?.sessions||1,required:true}],async values=>{if(running())throw new Error('Pause the timer before editing steps.');await put('subtasks',{...step,id:step?.id||uid(),taskId,title:values.title.trim(),sessions:Number(values.sessions),order:step?.order??stepsFor(taskId).length,sessionsDone:step?.sessionsDone||0,done:step?.done||false});await afterChange();});
}
export async function toggleTask(task,done){await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('tasks').put({...task,status:done?'done':'todo'});if(done)stepsFor(task.id).forEach(step=>tx.objectStore('subtasks').put({...step,done:true}));});await afterChange();}
export async function toggleStep(step,done){const task=state.tasks.find(t=>t.id===step.taskId);const allDone=stepsFor(step.taskId).every(s=>s.id===step.id?done:s.done);await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('subtasks').put({...step,done});if(task)tx.objectStore('tasks').put({...task,status:allDone?'done':'todo'});});await afterChange();}
export function deleteTask(task){if(running())return toast('Pause the timer before deleting a task.',true);confirmAction('Delete task?',`Delete “${task.title}” and its steps?`,async()=>{if(running())throw new Error('Pause the timer first.');await transact(['tasks','subtasks'],'readwrite',tx=>{tx.objectStore('tasks').delete(task.id);stepsFor(task.id).forEach(s=>tx.objectStore('subtasks').delete(s.id));});if(timer.taskId===task.id)await selectTask('');await afterChange();});}
export function editModule(module) {
  inputDialog(module?'Edit module':'Add a module',[{name:'name',label:'Module name',required:true,value:module?.name,maxlength:100},{name:'color',label:'Color',type:'color',value:module?.color||'#b9a7f0'},{name:'examDate',label:'Exam date',type:'date',value:module?.examDate}],async values=>{await put('modules',{...values,name:values.name.trim(),id:module?.id||uid()});await afterChange();});
}
export function deadlineForm(moduleId=''){inputDialog('Add deadline',[{name:'title',label:'Deadline',required:true},{name:'date',label:'Date',type:'date',required:true},{name:'moduleId',label:'Module',value:moduleId,options:moduleOptions()}],async values=>{await put('deadlines',{id:uid(),...values});await afterChange();});}
export function stepRow(step,{select=false}={}) {
  const checkbox=h('input',{type:'checkbox',checked:step.done,'aria-label':`Complete ${step.title}`,onchange:e=>toggleStep(step,e.target.checked)});
  return h('div',{class:`step-row${step.done?' done':''}`},checkbox,h('span',{class:'step-title'},step.title),h('span',{class:'muted session-count'},`${step.sessionsDone||0}/${step.sessions}`),select?button(timer.subtaskId===step.id?'Selected':'Focus',()=>selectTask(step.taskId,step.id),'small',{disabled:running()}):null,select?button('Edit',()=>editStep(step.taskId,step),'small step-edit',{disabled:running(),'aria-label':`Edit step ${step.title}`}):null);
}
