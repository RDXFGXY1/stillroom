import {h,button,link,panel,empty,inputDialog} from '../dom.js?v=2.9.3';
import {state as workspace,stepsFor} from '../store.js?v=2.9.3';
import {put,uid} from '../db.js?v=2.9.3';
import {add,blank,tool,heading,text,color,pagedList,deadlines,dateText} from './study.js?v=2.9.3';
import {running,selectTask,timer} from '../timer.js?v=2.9.3';
import {moduleFolders,moduleTasks,moduleProgress,folderLabel,chapterIds} from '../module-core.js?v=2.9.3';
import {editTask,editModule,editStep,stepRow,afterChange,toggleTask,deleteTask} from './shared.js?v=2.9.3';
import {filesScreen} from './files.js?v=2.9.3';

const selections=new Map();
export function moduleScreen(moduleId,view='',state=workspace){
  const module=state.modules.find(m=>m.id===moduleId);
  if(!module)return panel('Module unavailable',empty('This module is no longer here.','Your other tasks and files are still available.',link('View modules','#modules','primary')));
  const selection=state===workspace?(selections.get(moduleId)||{folderId:'',taskId:''}):{folderId:state.nodes[0]?.id,taskId:''};
  if(state===workspace)selections.set(moduleId,selection);
  const folders=moduleFolders(state,moduleId),folder=folders.find(n=>n.id===selection.folderId);
  if(!folder)selection.folderId='';
  const tasks=moduleTasks(state,moduleId,selection.folderId),chosen=tasks.find(t=>t.id===selection.taskId);
  if(!chosen)selection.taskId='';
  const progress=moduleProgress(state,moduleId,selection.folderId),allProgress=moduleProgress(state,moduleId);
  const redraw=()=>window.dispatchEvent(new Event('render-screen'));
  const choose=(folderId='',taskId='')=>{
    if(folderId!==selection.folderId)selection.anchor='';
    if(taskId)selection.anchor=taskId;
    Object.assign(selection,{folderId,taskId,section:'Tasks'});
    redraw();
  };
  const importURL='#import/'+moduleId+(selection.folderId?'/'+selection.folderId:'');
  const editChapter=()=>{
    if(!folder)return;const descendants=chapterIds(state,moduleId,folder.id);
    inputDialog('Edit chapter',[{name:'name',label:'Chapter name',required:true,value:folder.name,maxlength:150},{name:'parentId',label:'Inside chapter',value:folder.parentId||'',options:[{value:'',label:'Module top level'},...folders.filter(n=>!descendants.has(n.id)).map(n=>({value:n.id,label:folderLabel(state,n)}))]}],async values=>{
      if(!values.name.trim())throw new Error('Give the chapter a name.');
      if(values.parentId&&(descendants.has(values.parentId)||!moduleFolders(state,moduleId).some(n=>n.id===values.parentId)))throw new Error('Choose a parent outside this chapter.');
      await put('nodes',{...folder,name:values.name.trim(),parentId:values.parentId,updatedAt:Date.now()});await afterChange();
    });
  };
  const addChapter=()=>inputDialog('Add a chapter',[{name:'name',label:'Chapter name',required:true,maxlength:150},{name:'parentId',label:'Inside chapter',value:selection.folderId,options:[{value:'',label:'Module top level'},...folders.map(n=>({value:n.id,label:folderLabel(state,n)}))]}],async values=>{
    if(!values.name.trim())throw new Error('Give the chapter a name.');
    if(values.parentId&&!moduleFolders(state,moduleId).some(n=>n.id===values.parentId))throw new Error('That parent chapter no longer exists.');
    const id=uid();await put('nodes',{id,type:'folder',moduleId,parentId:values.parentId,name:values.name.trim(),status:'todo',tags:[],archived:false,updatedAt:Date.now()});selection.folderId=id;selection.taskId='';selection.section='Tasks';await afterChange();
  });
  if(view==='files')return filesScreen(moduleId);
  const locked=running();
  const section=selection.section||'Tasks';
  const toolbar=h('div',{class:'workspace-tools'},link('All modules','#modules','study-small'),
    link('Files & notes','#module/'+moduleId+'/files','study-small'),tool('edit','Edit module',()=>editModule(module)));
  const chapters=[button(text('All tasks',allProgress.done+' / '+allProgress.tasks+' completed'),()=>choose(),'study-select',{'aria-pressed':String(!folder)})];
  const ordered=folders.map(n=>({n,label:folderLabel(state,n)})).sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true}));
  for(const {n,label} of ordered){
    const group=moduleTasks(state,moduleId,n.id);
    chapters.push(button([text(n.name,n.parentId?label:null),h('small',{},group.filter(t=>t.status==='done').length+'/'+group.length)],
      ()=>choose(n.id),'study-select',{'aria-pressed':String(n.id===folder?.id)}));
  }
  const chapterPage=pagedList('chapters',chapters,null,1+ordered.findIndex(row=>row.n.id===folder?.id));
  const sidebar=h('section',{class:'study-pane chapter-pane'},heading('folder','Chapters',chapterPage.controls),
    chapterPage.list,add('Add chapter',addChapter));
  function taskRow(task){
    const steps=stepsFor(task.id),where=folders.find(n=>n.id===task.folderId);
    const meta=[where?.name,task.priority,task.due&&dateText(task.due),steps.length?steps.filter(s=>s.done).length+'/'+steps.length+' steps':''].filter(Boolean);
    return h('div',{class:'study-row'},
      h('input',{type:'checkbox',checked:task.status==='done','aria-label':'Complete '+task.title,onchange:e=>{selection.anchor=task.id;return toggleTask(task,e.target.checked);}}),
      button(text(task.title,meta.join(' · ')),()=>choose(selection.folderId,task.id),'study-open'),
      button(timer.taskId===task.id?'Focusing':'Focus',()=>selectTask(task.id,steps.find(s=>!s.done)?.id||''),'study-small',{disabled:locked}),
      tool('next','Open '+task.title,()=>choose(selection.folderId,task.id)));
  }
  function tasksPanel(){
    const create=()=>editTask(null,{moduleId,folderId:selection.folderId},record=>{
      if(record.moduleId!==moduleId)return;
      selection.folderId=record.folderId;
      selection.anchor=record.id;
      selection.section='Tasks';
    });
    const page=pagedList('tasks',tasks.map(taskRow),blank('book','No tasks yet','Add a task here or link one from To-dos.'),Math.max(0,tasks.findIndex(t=>t.id===selection.anchor)));
    return h('section',{class:'study-pane task-pane'},
      heading('book',folder?.name||'All tasks',folder&&tool('edit','Edit chapter',editChapter,locked),page.controls),
      page.list,h('div',{class:'study-actions'},add('Add task',create),link('Import YAML',importURL,'study-small')));
  }
  function stepsPanel(){
    const steps=stepsFor(chosen.id);
    const page=pagedList('steps',steps.map(s=>stepRow(s,{select:true})),blank('book','No steps yet'));
    const back=()=>choose(selection.folderId);
    return h('section',{class:'study-pane task-pane'},h('div',{class:'study-head'},
      tool('back','Back to tasks',back),text(chosen.title,[chosen.priority,chosen.due&&dateText(chosen.due)].filter(Boolean).join(' · ')),page.controls),
      page.list,h('div',{class:'study-actions'},add('Add step',()=>editStep(chosen.id),locked),
        button('Edit',()=>editTask(chosen),'study-small',{disabled:locked}),tool('trash','Delete task',()=>deleteTask(chosen),locked)));
  }
  const info=h('section',{class:'study-art chapter-art',style:'--course:'+color(module.color)},
    h('div',{},h('span',{class:'studio-kicker'},progress.done+' / '+progress.tasks+' tasks done'),h('h2',{title:module.name},module.name)),
    h('span',{class:'study-progress'},h('i',{style:'width:'+Math.round(progress.progress*100)+'%'})));
  return h('div',{class:'study-layout chapter-desk','data-section':section},toolbar,info,
    h('div',{class:'study-tabs'},['Chapters','Tasks','Deadlines'].map(name=>button(name,()=>{
      selection.section=name;redraw();
    },'study-tab',{'aria-pressed':String(section===name)}))),
    sidebar,chosen?stepsPanel():tasksPanel(),deadlines(moduleId));
}
