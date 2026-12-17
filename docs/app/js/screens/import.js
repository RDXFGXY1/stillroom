import {h,button,link,field,toast,inputDialog,confirmAction} from '../dom.js?v=2.9.3';
import {state} from '../store.js?v=2.9.3';
import {running,timer,selectTask} from '../timer.js?v=2.9.3';
import {templates,parsePlan,planCounts,aiPrompt} from '../yaml-import.js?v=2.9.3';
import {importStudyPlan} from '../plan-import.js?v=2.9.3';
import {moduleOptions,folderOptions,afterChange} from './shared.js?v=2.9.3';
import {glyph,heading} from './study.js?v=2.9.3';
let source=templates['Exam revision'];
export function importScreen({moduleId='',folderId=''}={}){
  let plan=null;
  if(!state.modules.some(m=>m.id===moduleId))moduleId='';
  const editor=h('textarea',{class:'yaml-code','aria-label':'YAML editor',spellcheck:'false',autocapitalize:'off',autocomplete:'off',autocorrect:'off',value:source});
  const status=h('p',{class:'yaml-status',role:'status'}),preview=h('div',{class:'yaml-preview'});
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
  },'study-add',{disabled:running()});
  function previewTasks(tasks){return tasks.map(task=>h('div',{class:'yaml-task'},h('strong',{},task.title),h('span',{class:'muted'},` · ${task.priority}${task.due?' · '+task.due:''}`),task.subtasks.map(s=>h('div',{class:'yaml-step'},h('span',{},'□ '+s.title),h('span',{class:'muted'},s.sessions+' session'+(s.sessions===1?'':'s'))))));}
  function previewChapters(chapters){return chapters.map(chapter=>h('div',{class:'yaml-chapter'},h('h3',{},chapter.title),previewTasks(chapter.tasks),previewChapters(chapter.chapters)));}
  function validate(){
    source=editor.value;preview.replaceChildren();
    try{
      plan=parsePlan(source);const count=planCounts(plan);status.textContent=running()?'Pause the timer to import this plan.':'Ready to import';status.className='yaml-status valid';
      preview.append(...previewTasks(plan.tasks),...previewChapters(plan.chapters));
      summary.textContent=[count.chapters+' chapter'+(count.chapters===1?'':'s'),count.tasks+' task'+(count.tasks===1?'':'s')].join(' · ');
      importButton.disabled=running();
    }catch(error){plan=null;summary.textContent='';preview.append(h('p',{},'Fix the YAML to see your plan here.'));status.textContent=error.message;status.className='yaml-status error';importButton.disabled=true;}
  }
  function updateFolders(selected=''){folder.replaceChildren(...folderOptions(module.value).map(o=>h('option',{value:o.value,selected:o.value===selected},o.label)));}
  module.addEventListener('change',()=>updateFolders());updateFolders(folderId);editor.addEventListener('input',validate);
  async function loadFile(file){if(!file)return;if(file.size>300000)return toast('Choose a YAML file under 300 KB.',true);editor.value=await file.text();validate();}
  const file=h('input',{type:'file',accept:'.yaml,.yml,.txt',hidden:true,'aria-label':'YAML file',onchange:e=>loadFile(e.target.files[0])});
  const drop=h('button',{type:'button',class:'study-small yaml-drop',onclick:()=>file.click()},glyph('inbox'),'Upload YAML');
  const promptButton=button('Copy AI prompt',()=>inputDialog('Plan with AI',[{name:'goal',label:'My goal',required:true},{name:'date',label:'Deadline',type:'date'},{name:'hours',label:'Hours per day',type:'number',min:1,max:16,value:2}],async values=>{const prompt=aiPrompt(values.goal,values.date,values.hours);try{await navigator.clipboard.writeText(prompt);toast('Prompt copied. Paste it into your AI, then import its YAML reply.');}catch{inputDialog('Copy this prompt',[{name:'prompt',label:'Study-plan prompt',type:'textarea',value:prompt}],async()=>{});}}),'study-add');
  const summary=h('span',{class:'yaml-count'});
  const toolbar=h('div',{class:'workspace-tools'},link([glyph('back'),moduleId?'Back to module':'Back to tasks'],moduleId?'#module/'+moduleId:'#tasks','study-small'));
  const template=h('select',{'aria-label':'Start from a template'},h('option',{value:''},'Templates'),
    Object.keys(templates).map(name=>h('option',{value:name},name)));
  template.onchange=()=>{
    const name=template.value;
    if(!name)return;
    template.value='';
    const apply=()=>{editor.value=templates[name];editor.scrollTop=0;validate();editor.focus();};
    if(editor.value.trim()&&!Object.values(templates).includes(editor.value))confirmAction('Replace your YAML?','Loading this template replaces the current editor text.',apply);
    else apply();
  };
  promptButton.className='study-small';
  const left=h('section',{class:'study-pane yaml-source'},heading('edit','YAML editor',promptButton),
    h('div',{class:'yaml-tools'},file,drop,template),editor,status);
  left.addEventListener('dragover',e=>{e.preventDefault();left.classList.add('drag-over');});
  left.addEventListener('dragleave',e=>{if(!left.contains(e.relatedTarget))left.classList.remove('drag-over');});
  left.addEventListener('drop',e=>{e.preventDefault();left.classList.remove('drag-over');loadFile(e.dataTransfer.files[0]);});
  const right=h('section',{class:'study-pane yaml-output'},heading('folder','Destination'),
    h('div',{class:'yaml-fields'},field('Module',module),field('Chapter',folder),field('Matching tasks',duplicates)),
    heading('book','Preview',summary),preview,importButton);
  importButton.replaceChildren('Import plan',glyph('arrow'));
  const tabs=h('div',{class:'yaml-tabs'});
  const desk=h('div',{class:'study-layout yaml-desk','data-view':'Editor'},toolbar,tabs,left,right);
  for(const name of ['Editor','Preview']){
    tabs.append(button(name,()=>{
      desk.dataset.view=name;
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.textContent===name));
    },'study-tab',{'aria-pressed':String(name==='Editor')}));
  }
  validate();
  if(sessionStorage.getItem('stillroom-copy-prompt')==='yes'){sessionStorage.removeItem('stillroom-copy-prompt');setTimeout(()=>{if(promptButton.isConnected)promptButton.click();},0);}
  return desk;
}
