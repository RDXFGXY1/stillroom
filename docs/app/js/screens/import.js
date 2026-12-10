import {h,button,panel,field,toast,inputDialog,confirmAction} from '../dom.js?v=2.6.0-beta.3';
import {state} from '../store.js?v=2.6.0-beta.3';
import {running,timer,selectTask} from '../timer.js?v=2.6.0-beta.3';
import {templates,parsePlan,planCounts,aiPrompt} from '../yaml-import.js?v=2.6.0-beta.3';
import {importStudyPlan} from '../plan-import.js?v=2.6.0-beta.3';
import {moduleOptions,folderOptions,afterChange} from './shared.js?v=2.6.0-beta.3';
let source=templates['Exam revision'];
export function importScreen({moduleId='',folderId=''}={}){
  let plan=null;
  if(!state.modules.some(m=>m.id===moduleId))moduleId='';
  const editor=h('textarea',{class:'code-editor','aria-label':'YAML editor',spellcheck:false,value:source});
  const status=h('p',{class:'import-status',role:'status'}),preview=h('div',{class:'import-preview'});
  const module=h('select',{'aria-label':'Import module'},moduleOptions().map(o=>h('option',{value:o.value,selected:o.value===moduleId},o.label)));
  const folder=h('select',{'aria-label':'Import chapter'}),duplicates=h('select',{'aria-label':'Duplicate tasks'},[{value:'skip',label:'Skip it'},{value:'update',label:'Update it'},{value:'both',label:'Keep both'}].map(o=>h('option',{value:o.value},o.label)));
  const importButton=button('Import plan',()=>{
    if(running())throw new Error('Pause the timer before importing tasks.');
    validate();if(!plan)throw new Error('Fix the YAML errors before importing.');
    const captured=plan,destination={moduleId:module.value,folderId:folder.value,policy:duplicates.value},count=planCounts(plan);
    confirmAction('Import this study plan?',`Import ${count.tasks} tasks and ${count.chapters} chapters into ${state.modules.find(m=>m.id===destination.moduleId)?.name||'your workspace'}${destination.folderId?' / '+state.nodes.find(n=>n.id===destination.folderId)?.name:''}? Existing matching chapters are reused.`,async()=>{
      if(running())throw new Error('Pause the timer before importing.');
      const result=await importStudyPlan(captured,destination);await afterChange();
      if(timer?.taskId&&timer.subtaskId&&!state.subtasks.some(s=>s.id===timer.subtaskId))await selectTask(timer.taskId);
      toast(`${result.tasks.length} tasks imported${result.nodes.length?` · ${result.nodes.length} chapters added`:''}${result.skipped?` · ${result.skipped} duplicates skipped`:''}.`);
      location.hash=destination.moduleId?'#module/'+destination.moduleId:'#tasks';
    });
  },'primary full',{disabled:running()});
  function previewTasks(tasks){return tasks.map(task=>h('div',{class:'preview-task'},h('strong',{},task.title),h('span',{class:'muted'},` · ${task.priority}${task.due?' · '+task.due:''}`),task.subtasks.map(s=>h('div',{class:'preview-step'},h('span',{},'□ '+s.title),h('span',{class:'muted'},`${s.sessions} sessions`)))));}
  function previewChapters(chapters){return chapters.map(chapter=>h('div',{class:'preview-chapter'},h('h3',{},chapter.title),previewTasks(chapter.tasks),previewChapters(chapter.chapters)));}
  function validate(){
    source=editor.value;preview.replaceChildren();
    try{
      plan=parsePlan(source);const count=planCounts(plan);status.textContent=`Ready · ${count.tasks} tasks · ${count.chapters} chapters`;status.className='import-status valid';
      preview.append(...previewTasks(plan.tasks),...previewChapters(plan.chapters));
      importButton.textContent=`Import ${count.tasks} tasks${count.chapters?` + ${count.chapters} chapters`:''}`;importButton.disabled=running();
    }catch(error){plan=null;status.textContent=error.message;status.className='import-status error';importButton.disabled=true;}
  }
  function updateFolders(selected=''){folder.replaceChildren(...folderOptions(module.value).map(o=>h('option',{value:o.value,selected:o.value===selected},o.label)));}
  module.addEventListener('change',()=>updateFolders());updateFolders(folderId);editor.addEventListener('input',validate);
  async function loadFile(file){if(!file)return;if(file.size>300000)return toast('Choose a YAML file under 300 KB.',true);editor.value=await file.text();validate();}
  const file=h('input',{type:'file',accept:'.yaml,.yml,.txt',hidden:true,'aria-label':'YAML file',onchange:e=>loadFile(e.target.files[0])});
  const drop=h('button',{type:'button',class:'dropzone',onclick:()=>file.click()},'Drop a .yaml file or browse');
  drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('drag-over');});drop.addEventListener('dragleave',()=>drop.classList.remove('drag-over'));drop.addEventListener('drop',async e=>{e.preventDefault();drop.classList.remove('drag-over');await loadFile(e.dataTransfer.files[0]);});
  const promptButton=button('Copy AI prompt',()=>inputDialog('Plan with AI',[{name:'goal',label:'My goal',required:true},{name:'date',label:'Deadline',type:'date'},{name:'hours',label:'Hours per day',type:'number',min:1,max:16,value:2}],async values=>{const prompt=aiPrompt(values.goal,values.date,values.hours);try{await navigator.clipboard.writeText(prompt);toast('Prompt copied. Paste it into your AI, then import its YAML reply.');}catch{inputDialog('Copy this prompt',[{name:'prompt',label:'Study-plan prompt',type:'textarea',value:prompt}],async()=>{});}}),'primary full');
  const left=panel('Source',file,drop,h('p',{class:'muted'},'Or start from a template'),h('div',{class:'form-stack'},Object.entries(templates).map(([name,text])=>button(name,()=>{editor.value=text;validate();}))),h('div',{class:'prompt-help'},h('p',{class:'muted'},'Need AI help? Copy a prompt and send it to your AI.'),promptButton));
  const middle=panel('YAML editor',editor,status);middle.classList.add('editor-panel');
  const right=panel('Send to',field('Module',module),field('Chapter / folder',folder),field('If a task already exists in this chapter',duplicates),preview,importButton);validate();
  if(sessionStorage.getItem('stillroom-copy-prompt')==='yes'){sessionStorage.removeItem('stillroom-copy-prompt');setTimeout(()=>{if(promptButton.isConnected)promptButton.click();},0);}
  return h('div',{class:'screen-grid import-grid'},left,middle,right);
}
