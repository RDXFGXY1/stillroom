import {all,transact,uid} from './db.js?v=2.6.0-beta.2';
import {taskLocation} from './module-core.js?v=2.6.0-beta.2';

const key=value=>value.trim().toLocaleLowerCase();
export function preparePlanImport(plan,data,{moduleId='',folderId='',policy='skip'}={},makeId=uid){
  taskLocation(data,{moduleId,folderId});
  if(!['skip','update','both'].includes(policy))throw new Error('Choose a valid duplicate policy.');
  const nodes=[],tasks=[],subtasks=[],removedSteps=new Set(),folders=[...data.nodes],seenTasks=[...data.tasks];
  let order=Math.max(-1,...data.tasks.map(t=>Number(t.order)||0))+1,skipped=0,updated=0;
  function addTasks(items,parentId){for(const task of items){
    const duplicate=seenTasks.find(t=>t.moduleId===moduleId&&(t.folderId||'')===parentId&&key(t.title)===key(task.title));
    if(duplicate&&policy==='skip'){skipped++;continue;}
    const existing=duplicate&&policy==='update'?duplicate:null;
    const record={...(existing||{}),id:existing?.id||makeId(),title:task.title,priority:task.priority,due:task.due,moduleId,folderId:parentId,status:existing?.status||'todo',order:existing?.order??order++};
    const oldSteps=existing?[...new Map([...data.subtasks,...subtasks].filter(s=>s.taskId===existing.id).map(s=>[s.id,s])).values()]:[],used=new Set();
    const nextSteps=task.subtasks.map((step,index)=>{const previous=oldSteps.find(s=>!used.has(s.id)&&key(s.title)===key(step.title));if(previous)used.add(previous.id);return {...(previous||{}),...step,id:previous?.id||makeId(),taskId:record.id,order:index,sessionsDone:Math.min(step.sessions,previous?.sessionsDone||0),done:previous?.done||false};});
    if(existing){updated++;oldSteps.filter(s=>!used.has(s.id)).forEach(s=>removedSteps.add(s.id));if(nextSteps.length)record.status=nextSteps.every(s=>s.done)?'done':'todo';}
    if(existing){for(let i=tasks.length-1;i>=0;i--)if(tasks[i].id===record.id)tasks.splice(i,1);for(let i=subtasks.length-1;i>=0;i--)if(subtasks[i].taskId===record.id)subtasks.splice(i,1);}
    tasks.push(record);subtasks.push(...nextSteps);nextSteps.forEach(s=>removedSteps.delete(s.id));if(existing)seenTasks.splice(seenTasks.indexOf(existing),1,record);else seenTasks.push(record);
  }}
  function addChapters(chapters,parentId){for(const chapter of chapters||[]){
    let folder=folders.find(n=>n.type==='folder'&&!n.archived&&n.moduleId===moduleId&&(n.parentId||'')===parentId&&key(n.name)===key(chapter.title));
    if(!folder){folder={id:makeId(),type:'folder',name:chapter.title,moduleId,parentId,status:'todo',archived:false,pinned:false,tags:[],updatedAt:Date.now()};nodes.push(folder);folders.push(folder);}
    addTasks(chapter.tasks,folder.id);addChapters(chapter.chapters,folder.id);
  }}
  addTasks(plan.tasks,folderId);addChapters(plan.chapters,folderId);
  return {nodes,tasks,subtasks,removedSteps:[...removedSteps],skipped,updated};
}
export async function importStudyPlan(plan,destination){
  const [modules,nodes,tasks,subtasks]=await Promise.all(['modules','nodes','tasks','subtasks'].map(all));
  const changes=preparePlanImport(plan,{modules,nodes,tasks,subtasks},destination);
  await transact(['nodes','tasks','subtasks'],'readwrite',tx=>{changes.nodes.forEach(n=>tx.objectStore('nodes').put(n));changes.tasks.forEach(t=>tx.objectStore('tasks').put(t));changes.removedSteps.forEach(id=>tx.objectStore('subtasks').delete(id));changes.subtasks.forEach(s=>tx.objectStore('subtasks').put(s));});
  return changes;
}
