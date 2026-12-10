import {h,button,link,panel,empty,inputDialog} from '../dom.js?v=2.6.0-beta.4';
import {state,stepsFor} from '../store.js?v=2.6.0-beta.4';
import {put,uid} from '../db.js?v=2.6.0-beta.4';
import {running} from '../timer.js?v=2.6.0-beta.4';
import {moduleFolders,moduleTasks,moduleProgress,folderLabel,chapterIds} from '../module-core.js?v=2.6.0-beta.4';
import {editTask,editModule,taskCard,afterChange,deadlineForm} from './shared.js?v=2.6.0-beta.4';
import {filesScreen} from './files.js?v=2.6.0-beta.4';

const selections=new Map();
export function moduleScreen(moduleId,view=''){
  const module=state.modules.find(m=>m.id===moduleId);
  if(!module)return panel('Module unavailable',empty('This module is no longer here.','Your other tasks and files are still available.',link('View modules','#modules','primary')));
  const selection=selections.get(moduleId)||{folderId:'',taskId:''};selections.set(moduleId,selection);
  const folders=moduleFolders(state,moduleId),folder=folders.find(n=>n.id===selection.folderId);
  if(!folder)selection.folderId='';
  const tasks=moduleTasks(state,moduleId,selection.folderId),chosen=tasks.find(t=>t.id===selection.taskId);
  if(!chosen)selection.taskId='';
  const progress=moduleProgress(state,moduleId,selection.folderId),allProgress=moduleProgress(state,moduleId);
  const redraw=()=>window.dispatchEvent(new Event('render-screen'));
  const choose=(folderId='',taskId='')=>{selection.folderId=folderId;selection.taskId=taskId;redraw();};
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
    const id=uid();await put('nodes',{id,type:'folder',moduleId,parentId:values.parentId,name:values.name.trim(),status:'todo',tags:[],archived:false,updatedAt:Date.now()});selection.folderId=id;selection.taskId='';await afterChange();
  });
  const heading=h('div',{class:'module-heading'},h('div',{},link('All modules','#modules','muted small-text'),h('h1',{},module.name),h('p',{class:'muted'},`${allProgress.done} of ${allProgress.tasks} tasks done${allProgress.chapters?` · ${allProgress.completedChapters} of ${allProgress.chapters} chapters complete`:''}`)),h('div',{class:'actions wrap'},link('Study plan','#module/'+moduleId,view==='files'?'':'primary'),link('Files & notes','#module/'+moduleId+'/files',view==='files'?'primary':'')));
  if(view==='files')return h('div',{class:'module-workspace'},heading,filesScreen(moduleId));
  const tree=panel('Chapters & tasks',h('div',{class:'tree-tools'},button('+ Chapter',addChapter,'small',{disabled:running()}),button('+ Task',()=>editTask(null,{moduleId,folderId:selection.folderId}),'small',{disabled:running()})),link('Import YAML',importURL,'module-import'),button('All tasks',()=>choose(),'file-row'+(!selection.folderId&&!selection.taskId?' selected':'')));
  const list=h('div',{class:'module-tree'}),visited=new Set();
  function taskEntry(task){const steps=stepsFor(task.id);return h('div',{},button([h('span',{'aria-hidden':'true'},task.status==='done'?'✓':'○'),h('span',{},task.title),steps.length?h('small',{class:'muted'},`${steps.filter(s=>s.done).length}/${steps.length} steps`):null],()=>choose(folders.some(n=>n.id===task.folderId)?task.folderId:'',task.id),'file-row'+(selection.taskId===task.id?' selected':'')),selection.taskId===task.id?h('div',{class:'module-tree-steps'},steps.map(s=>h('span',{class:s.done?'done':''},`${s.done?'✓':'○'} ${s.title}`))):null);}
  function branch(chapter){
    if(visited.has(chapter.id))return null;visited.add(chapter.id);
    const count=moduleProgress(state,moduleId,chapter.id),children=folders.filter(n=>n.parentId===chapter.id);
    return h('details',{class:'module-chapter',open:true},h('summary',{},button([h('span',{'aria-hidden':'true'},'▾'),h('span',{},chapter.name),h('small',{class:'muted'},count.tasks?`${count.done}/${count.tasks}`:'Empty')],()=>choose(chapter.id),'file-row'+(selection.folderId===chapter.id&&!selection.taskId?' selected':''))),h('div',{class:'tree-children'},children.map(branch),moduleTasks(state,moduleId).filter(t=>t.folderId===chapter.id).map(taskEntry)));
  }
  folders.filter(n=>!folders.some(p=>p.id===n.parentId)).forEach(n=>list.append(branch(n)));
  folders.filter(n=>!visited.has(n.id)).forEach(n=>{const node=branch(n);if(node)list.append(node);});
  moduleTasks(state,moduleId).filter(t=>!folders.some(n=>n.id===t.folderId)).forEach(t=>list.append(taskEntry(t)));
  if(!folders.length&&!tasks.length)list.append(h('p',{class:'muted'},'Add a chapter or a task. No file needed.'));
  tree.append(list);
  const content=panel(chosen?.title||folder?.name||'Your study plan',h('p',{class:'muted module-summary'},folder?folderLabel(state,folder):'The same tasks you see in the Tasks tab.'),h('div',{class:'module-progress-track','aria-hidden':'true'},h('i',{style:`width:${progress.progress*100}%`})),h('div',{class:'actions wrap'},button('+ Task',()=>editTask(null,{moduleId,folderId:selection.folderId}),'primary',{disabled:running()}),link('Import YAML',importURL),folder?button('Edit chapter',editChapter,'',{disabled:running()}):null,chosen?button('Show chapter tasks',()=>choose(selection.folderId)):null));
  content.classList.add('module-task-panel');
  const shown=chosen?[chosen]:tasks;
  if(shown.length)shown.forEach(task=>content.append(taskCard(task)));
  else content.append(empty(folder?'This chapter is ready.':'Start with one small task.','Add tasks here or link them from the Tasks tab. Import YAML to bring in a whole study plan.',button('Add a task',()=>editTask(null,{moduleId,folderId:selection.folderId}),'primary',{disabled:running()})));
  const side=panel('Your module',h('div',{class:'module-totals'},h('strong',{},progress.tasks?`${progress.done} / ${progress.tasks}`:'0'),h('span',{class:'muted'},'tasks complete')),h('p',{class:'muted'},'Chapter progress follows the tasks inside it, including nested chapters.'),button('Edit module',()=>editModule(module),'full'),button('Add chapter',addChapter,'full',{disabled:running()}),link('Manage files & notes','#module/'+moduleId+'/files','module-import'));
  side.append(h('h3',{},'Deadlines'),...state.deadlines.filter(d=>d.moduleId===moduleId).sort((a,b)=>a.date.localeCompare(b.date)).map(d=>h('div',{class:'deadline-item'},h('strong',{},d.title),h('span',{class:'muted'},d.date))),button('Add deadline',()=>deadlineForm(moduleId),'full'));
  return h('div',{class:'module-workspace'},heading,h('div',{class:'screen-grid module-study-grid'},tree,content,side));
}
