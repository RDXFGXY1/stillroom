import {h,button,panel,field,toast,inputDialog,confirmAction} from '../dom.js';
import {state} from '../store.js';
import {transact,uid} from '../db.js';
import {running} from '../timer.js';
import {templates,parsePlan,aiPrompt} from '../yaml-import.js';
import {moduleOptions,folderOptions,afterChange} from './shared.js';
let source=templates['Exam revision'];
export function importScreen(){
  let plan=null;
  const editor=h('textarea',{class:'code-editor','aria-label':'YAML editor',spellcheck:false,value:source});
  const status=h('p',{class:'import-status',role:'status'}),preview=h('div',{class:'import-preview'}),module=h('select',{'aria-label':'Import module'},moduleOptions().map(o=>h('option',{value:o.value},o.label))),folder=h('select',{'aria-label':'Import folder'}),duplicates=h('select',{'aria-label':'Duplicate tasks'},[{value:'skip',label:'Skip it'},{value:'update',label:'Update it'},{value:'both',label:'Keep both'}].map(o=>h('option',{value:o.value},o.label)));
  const importButton=button('Import tasks',()=>{
    if(running())throw new Error('Pause the timer before importing tasks.');
    validate();if(!plan)throw new Error('Fix the YAML errors before importing.');
    const captured=plan, destinationModule=module.value,destinationFolder=folder.value,policy=duplicates.value;
    confirmAction('Import this study plan?',`Add ${captured.tasks.length} tasks to ${state.modules.find(m=>m.id===destinationModule)?.name||'your workspace'}?`,async()=>{
      if(running())throw new Error('Pause the timer before importing.');
      const seen=new Map(state.tasks.filter(t=>t.moduleId===destinationModule).map(t=>[t.title.toLowerCase(),t]));let imported=0;
      await transact(['tasks','subtasks'],'readwrite',tx=>{
        for(const task of captured.tasks){const duplicate=seen.get(task.title.toLowerCase());if(duplicate&&policy==='skip')continue;
          const record={id:duplicate&&policy==='update'?duplicate.id:uid(),title:task.title,priority:task.priority,due:task.due,moduleId:destinationModule,folderId:destinationFolder,status:'todo',order:state.tasks.length+imported};
          if(duplicate&&policy==='update')state.subtasks.filter(s=>s.taskId===duplicate.id).forEach(s=>tx.objectStore('subtasks').delete(s.id));
          tx.objectStore('tasks').put(record);task.subtasks.forEach((s,index)=>tx.objectStore('subtasks').put({id:uid(),taskId:record.id,...s,order:index,sessionsDone:0,done:false}));seen.set(task.title.toLowerCase(),record);imported++;
        }
      });await afterChange();toast(`${imported} tasks imported.`);location.hash='#tasks';
    });
  },'primary full',{disabled:running()});
  function validate(){
    source=editor.value;preview.replaceChildren();
    try{
      plan=parsePlan(source);status.textContent='No errors · ready to import';status.className='import-status valid';
      for(const task of plan.tasks){
        const steps=task.subtasks.map(s=>h('div',{class:'preview-step'},h('span',{},'□ '+s.title),h('span',{class:'muted'},s.sessions)));
        preview.append(h('div',{class:'preview-task'},h('strong',{},'▾ '+task.title),h('span',{class:'muted'},` ${task.priority}${task.due?' · '+task.due:''}`),steps));
      }
      importButton.textContent=`Add ${plan.tasks.length} task${plan.tasks.length===1?'':'s'}`;importButton.disabled=running();
    }catch(error){plan=null;status.textContent=error.message;status.className='import-status error';importButton.disabled=true;}
  }
  function updateFolders(){folder.replaceChildren(...folderOptions(module.value).map(o=>h('option',{value:o.value},o.label)));}module.addEventListener('change',updateFolders);updateFolders();editor.addEventListener('input',validate);
  const file=h('input',{type:'file',accept:'.yaml,.yml,.txt',hidden:true,'aria-label':'YAML file',onchange:async e=>{if(e.target.files[0]){editor.value=await e.target.files[0].text();validate();}}});
  const drop=h('button',{type:'button',class:'dropzone',onclick:()=>file.click()},'Drop a .yaml file or browse');drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('drag-over');});drop.addEventListener('dragleave',()=>drop.classList.remove('drag-over'));drop.addEventListener('drop',async e=>{e.preventDefault();drop.classList.remove('drag-over');const f=e.dataTransfer.files[0];if(f){if(f.size>300000)return toast('Choose a YAML file under 300 KB.',true);editor.value=await f.text();validate();}});
  const promptButton=button('Copy AI prompt',()=>inputDialog('Plan with AI',[{name:'goal',label:'My goal',required:true},{name:'date',label:'Deadline',type:'date'},{name:'hours',label:'Hours per day',type:'number',min:1,max:16,value:2}],async values=>{const prompt=aiPrompt(values.goal,values.date,values.hours);try{await navigator.clipboard.writeText(prompt);toast('Prompt copied. Paste it into your AI, then import its YAML reply.');}catch{inputDialog('Copy this prompt',[{name:'prompt',label:'Study-plan prompt',type:'textarea',value:prompt}],async()=>{});}}),'primary full');
  const left=panel('Source',file,drop,h('p',{class:'muted'},'Or start from a template'),h('div',{class:'form-stack'},Object.entries(templates).map(([name,text])=>button(name,()=>{editor.value=text;validate();}))),h('div',{class:'prompt-help'},h('p',{class:'muted'},'Need AI help? Copy a prompt and send it to your AI.'),promptButton));
  const middle=panel('YAML editor',editor,status);middle.classList.add('editor-panel');
  const right=panel('Send to',field('Module',module),field('Folder',folder),field('If a task already exists',duplicates),preview,importButton);validate();
  if(sessionStorage.getItem('stillroom-copy-prompt')==='yes'){sessionStorage.removeItem('stillroom-copy-prompt');setTimeout(()=>{if(promptButton.isConnected)promptButton.click();},0);}
  return h('div',{class:'screen-grid import-grid'},left,middle,right);
}
