import {h,button,link,dialog,field,confirmAction,toast} from '../dom.js?v=2.7.1';
import {state,stepsFor,refresh,dayKey} from '../store.js?v=2.7.1';
import {put,transact,uid} from '../db.js?v=2.7.1';
import {running,timer,selectTask} from '../timer.js?v=2.7.1';
import {afterChange,toggleTask,stepRow,editStep,deleteTask,moduleOptions} from './shared.js?v=2.7.1';
import {taskLocation,folderLabel} from '../module-core.js?v=2.7.1';
import {organizerRecords,folderRemoval} from '../organizer-core.js?v=2.7.1';
import {fitPages} from '../fit-pages.js?v=2.7.1';
import {add,blank,color,dateText,glyph,heading,pagedList,redraw,text,tool,progressRing} from './study.js?v=2.7.1';

const views={notes:{folder:'all',query:'',sort:'newest'},tasks:{folder:'all',query:'',sort:'newest',status:'all'}};
const paths={folder:'M3 5h6l2 2h10v12H3z',note:'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6',search:'M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14 M15 15l6 6',plus:'M12 5v14 M5 12h14',pin:'M8 3h8l-1 7 4 4H5l4-4z M12 14v7',edit:'M4 16l12-12 4 4L8 20H4z',close:'M5 5l14 14 M19 5L5 19',calendar:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',arrow:'M4 12h16 M14 6l6 6-6 6'};
function icon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','org-icon');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',paths[name]||paths.note);path.setAttribute('fill',name==='folder'?'currentColor':'none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.8');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;}
const folders=()=>state.nodes.filter(n=>n.type==='folder'&&!n.archived);
const dateLabel=value=>new Date(value||Date.now()).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
function folderOption(folder,selected=false){
 const option=h('option',{value:folder.id,selected},folderLabel(state,folder));
 if(/^#[0-9a-f]{6}$/i.test(folder.color))option.style.setProperty('--folder-color',folder.color);
 return option;
}
function folderSelect(value=''){
 const select=h('select',{'aria-label':'Folder',class:'org-folder-select'},h('option',{value:'',selected:!value},'No folder'),folders().map(f=>folderOption(f,f.id===value)));
 const sync=()=>select.style.setProperty('--selected-folder',select.selectedOptions[0]?.style.getPropertyValue('--folder-color')||'currentColor');
 select.addEventListener('change',sync);sync();
 return select;
}
function pinButton(active,action){return button(icon('pin'),action,'org-icon-button'+(active?' is-pinned':''),{'aria-label':active?'Unpin':'Pin','aria-pressed':String(active)});}
async function pinNote(note){await transact(['nodes'],'readwrite',tx=>{for(const n of state.nodes.filter(n=>n.pinned&&n.type==='note'))tx.objectStore('nodes').put({...n,pinned:false});tx.objectStore('nodes').put({...note,pinned:!note.pinned});});await afterChange();}

function editFolder(folder,onCreated){
 const box=dialog(folder?'Edit folder':'Create new folder',(box,close)=>{
  const title=h('input',{value:folder?.name||'',placeholder:'Folder title',required:true,maxlength:150,'aria-label':'Folder title'}),color=h('input',{type:'color',value:/^#[a-f\d]{6}$/i.test(folder?.color||'')?folder.color:'#40b3a3','aria-label':'Folder color'});
  const save=h('button',{type:'submit',class:'org-action org-submit'},folder?'Save changes':'Create folder',icon('arrow'));
  const form=h('form',{class:'org-folder-form'},h('p',{class:'org-description'},'Name your folder and give it a color.'),field('Folder title',h('div',{class:'org-folder-fields'},title,color)),h('div',{class:'org-editor-actions'},folder?button(['Delete folder',icon('close')],()=>confirmAction('Delete folder?','Notes, tasks and nested folders will move into the parent folder.',async()=>{
   if(running())throw new Error('Pause the timer before changing folders.');const moved=folderRemoval(state,folder);await transact(['nodes','tasks'],'readwrite',tx=>{tx.objectStore('nodes').delete(folder.id);moved.nodes.forEach(n=>tx.objectStore('nodes').put(n));moved.tasks.forEach(t=>tx.objectStore('tasks').put(t));});for(const view of Object.values(views))if(view.folder===folder.id)view.folder='all';await afterChange();close();
  }),'org-danger'):null,save));
  title.addEventListener('input',()=>save.disabled=!title.value.trim());save.disabled=!title.value.trim();
  form.addEventListener('submit',async event=>{event.preventDefault();if(!title.value.trim())return;save.disabled=true;try{const record={...folder,id:folder?.id||uid(),type:'folder',name:title.value.trim(),color:color.value,moduleId:folder?.moduleId||'',parentId:folder?.parentId||'',tags:folder?.tags||[],archived:false,status:folder?.status||'todo',updatedAt:Date.now()};await put('nodes',record);await refresh();onCreated?.(record);await afterChange();close();}catch(error){toast(error.message,true);save.disabled=false;}});box.append(form);
 });box.classList.add('org-modal','org-folder-modal');
}

function editItem(kind,item,defaultFolder=''){
 const note=kind==='notes';if(!note&&running())return toast('Pause the timer before editing tasks.',true);
 let pinned=!!item?.pinned;
 const box=dialog(note?(item?'Edit note':'Add note'):(item?'Edit to-do':'Add to-do'),(box,close)=>{
  const folder=folderSelect(item?(note?item.parentId:item.folderId):defaultFolder),title=h('input',{class:'org-title-input',value:item?.name||item?.title||'',placeholder:note?'Note title':'To-do',required:true,maxlength:note?150:200,'aria-label':note?'Note title':'To-do title'});
  const content=note?h('textarea',{class:'org-note-content',value:item?.content||'',placeholder:'Write note here…','aria-label':'Note content'}):null;
  const due=h('input',{type:'date',value:item?.due||'','aria-label':'Target date'}),module=h('select',{'aria-label':'Module'},moduleOptions().map(m=>h('option',{value:m.value,selected:m.value===(item?.moduleId||'')},m.label))),priority=h('select',{'aria-label':'Priority'},['low','medium','high'].map(v=>h('option',{value:v,selected:v===(item?.priority||'medium')},v[0].toUpperCase()+v.slice(1))));
  const pin=pinButton(pinned,()=>{pinned=!pinned;pin.classList.toggle('is-pinned',pinned);pin.setAttribute('aria-pressed',String(pinned));pin.setAttribute('aria-label',pinned?'Unpin':'Pin');});
  const count=h('span',{class:'org-count'}),save=h('button',{type:'submit',class:'org-action org-submit'},'Save',icon('arrow'));
  const newFolder=button([icon('plus'),'New folder'],()=>editFolder(null,created=>{
    folder.append(folderOption(created));
    folder.value=created.id;
    folder.dispatchEvent(new Event('change'));
  }),'org-new-folder small');
  if(!note){
    // Chapters belong to a module. Keep both selectors in sync in either direction.
    const syncFolder=()=>{
      const destination=folders().find(f=>f.id===folder.value);
      if(destination)module.value=destination.moduleId||'';
    };
    folder.addEventListener('change',syncFolder);
    module.addEventListener('change',()=>{
      const destination=folders().find(f=>f.id===folder.value);
      if(destination&&(destination.moduleId||'')!==module.value){
        folder.value='';
        folder.dispatchEvent(new Event('change'));
      }
    });
    syncFolder();
  }
  const form=h('form',{class:'org-item-form'},
    field(note?'Title':'To-do',title),
    h('div',{class:'org-editor-top'},field('Folder',folder),newFolder),
    note?content:h('div',{class:'org-task-options'},field('Module',module),field('Priority',priority),field('Target date',due)),
    h('footer',{class:'org-editor-footer'},count,note&&h('span',{class:'org-date'},icon('calendar'),dateLabel(item?.updatedAt)),
      h('span',{class:'org-spacer'}),pin,save));
  const update=()=>{count.textContent=String((note?content.value:title.value).length)+' characters';save.disabled=!title.value.trim();};title.addEventListener('input',update);content?.addEventListener('input',update);update();
  form.addEventListener('submit',async event=>{event.preventDefault();if(!title.value.trim())return;save.disabled=true;try{
   if(!note&&running())throw new Error('Pause the timer before editing tasks.');
   const destination=folders().find(f=>f.id===folder.value),moduleId=destination?.moduleId||(note?item?.moduleId||'':module.value);
   const now=Date.now(),common={...item,id:item?.id||uid(),pinned,moduleId,updatedAt:now,createdAt:item?.createdAt||item?.updatedAt||now};
   if(note){const record={...common,type:'note',name:title.value.trim(),content:content.value,parentId:folder.value,tags:item?.tags||[],archived:false};await transact(['nodes'],'readwrite',tx=>{if(pinned)state.nodes.filter(n=>n.type==='note'&&n.pinned).forEach(n=>tx.objectStore('nodes').put({...n,pinned:false}));tx.objectStore('nodes').put(record);});}
   else{taskLocation(state,{moduleId,folderId:folder.value});const record={...common,title:title.value.trim(),folderId:folder.value,due:due.value,priority:priority.value,status:item?.status||'todo',order:item?.order??state.tasks.length};if(item&&item.moduleId!==moduleId)delete record.nodeId;await put('tasks',record);if(timer.taskId===record.id)await selectTask(record.id,timer.subtaskId);}
   const view=views[kind];
   if(view.folder!=='all')view.folder=folder.value;
   if(!item){view.query='';if(!note)view.status='all';}
   view.anchor=common.id;
   await afterChange();close();
  }catch(error){toast(error.message,true);save.disabled=false;}});box.append(form);
 });box.classList.add('org-modal',note?'org-note-modal':'org-todo-modal');
}

function searchBox(label,value,onChange){
  return h('label',{class:'library-search'},glyph('search'),
    h('input',{type:'search',placeholder:label,'aria-label':label,value,oninput:e=>onChange(e.target.value)}));
}

function folderPane(view,items,folderField){
  const list=h('nav',{class:'library-folders','aria-label':'Folders'});
  const pages=fitPages(list,'folders',46);
  const counts=new Map();
  for(const item of items){
    const key=item[folderField]||'';
    counts.set(key,(counts.get(key)||0)+1);
  }
  function row(id,name,folder){
    const choose=button([icon('folder'),h('span',{},name),h('small',{},id==='all'?items.length:counts.get(id)||0)],()=>{
      view.folder=id;
      view.browsing=false;
      view.anchor=view.taskId='';
      redraw();
    },'library-folder',{title:name,'aria-pressed':String(view.folder===id)});
    return h('div',{class:'library-folder-row',style:'--folder:'+color(folder?.color||'#ffd9ba')},choose,
      folder&&tool('edit','Edit folder '+folder.name,()=>editFolder(folder)));
  }
  const entries=[{id:'all',name:'All'},{id:'',name:'No folder'},
    ...folders().map(folder=>({id:folder.id,name:folderLabel(state,folder),folder}))
      .sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))];
  function draw(value){
    const query=value.trim().toLowerCase();
    const matching=entries.filter(entry=>entry.name.toLowerCase().includes(query));
    pages.update(matching.map(entry=>row(entry.id,entry.name,entry.folder)),blank('search','No folders found'),
      query?0:Math.max(0,matching.findIndex(entry=>entry.id===view.folder)));
  }
  draw('');
  return h('aside',{class:'study-pane library-sidebar'},
    heading('folder','Folders',pages.controls),searchBox('Search folders','',draw),list,
    button([glyph('add'),'Add new folder'],()=>editFolder(null,folder=>{
      view.folder=folder.id;view.query=view.anchor=view.taskId='';view.browsing=false;
    }),'study-small'));
}

function noteCard(item,folder,view){
  const edit=()=>{view.anchor=item.id;editItem('notes',item);};
  const open=async()=>{
    const {selectNode}=await import('./files.js');
    selectNode(item.id);location.hash='#inventory';
  };
  const archive=()=>confirmAction('Archive note?','Your note will remain available in Files → Archive.',async()=>{
    await put('nodes',{...item,archived:true});await afterChange();
  });
  const label=folder?.name||'No folder';
  return h('article',{class:'paper-card',style:'--folder:'+color(folder?.color||'#ffc59e')},
    h('header',{},icon('folder'),h('span',{title:label},label),pinButton(item.pinned,()=>{view.anchor=item.id;return pinNote(item);})),
    button([h('strong',{},item.name),h('span',{},item.content||'Empty note')],edit,'paper-open',{title:item.name,'aria-label':'Edit note '+item.name}),
    h('footer',{},h('time',{},icon('calendar'),dateLabel(item.updatedAt)),tool('open','Open in Files',open),tool('archive','Archive note',archive)));
}

function todoRow(item,folder,view){
  const done=item.status==='done',steps=stepsFor(item.id);
  const subject=state.modules.find(m=>m.id===item.moduleId);
  const pastDue=!done&&item.due&&item.due<dayKey();
  const due=item.due&&(item.due===dayKey()?'Today':dateText(item.due));
  const subtitle=[folder?.name||subject?.name||'No folder',steps.length?steps.filter(s=>s.done).length+'/'+steps.length+' steps':''].filter(Boolean).join(' · ');
  const open=()=>{view.taskId=view.anchor=item.id;redraw();};
  const check=h('input',{type:'checkbox',checked:done,'aria-label':'Complete '+item.title,onchange:e=>{
    view.anchor=item.id;return toggleTask(item,e.target.checked);
  }});
  const pin=pinButton(item.pinned,async()=>{
    view.anchor=item.id;await put('tasks',{...item,pinned:!item.pinned});await afterChange();
  });
  return h('article',{class:'study-row todo-line'+(done?' is-done':'')},
    check,h('i',{class:'study-dot',style:'background:'+color(folder?.color||subject?.color||'#ffc59e')}),
    button(text(item.title,subtitle),open,'study-open'),
    due&&h('time',{class:'todo-due'+(pastDue?' overdue':''),datetime:item.due,title:dateText(item.due)},icon('calendar'),due),
    item.priority&&h('small',{class:'todo-priority','data-priority':item.priority},item.priority),
    pin,button(timer.taskId===item.id?'Focusing':'Focus',()=>{
      view.anchor=item.id;return selectTask(item.id,steps.find(s=>!s.done)?.id||'');
    },'study-small',{disabled:running()}),tool('next','Open '+item.title,open));
}

function taskDetail(task,view){
  const steps=stepsFor(task.id),completed=steps.filter(s=>s.done).length;
  const page=pagedList('steps',steps.map(s=>{const row=stepRow(s,{select:true});row.dataset.stepId=s.id;return row;}),blank('book','No steps yet','Add a step to break this task down.'),
    Math.max(0,steps.findIndex(s=>s.id===view.step)));
  page.list.addEventListener('click',e=>{
    const row=e.target.closest('.step-row');
    if(row)view.step=row.dataset.stepId;
  },true);
  const back=()=>{view.taskId='';redraw();};
  const label=[task.priority,task.due&&dateText(task.due),completed+'/'+steps.length+' steps'].filter(Boolean).join(' · ');
  return h('section',{class:'study-pane todo-detail'},
    h('div',{class:'study-head'},tool('back','Back to to-dos',back),text(task.title,label),page.controls),
    page.list,h('div',{class:'study-actions'},add('Add step',()=>editStep(task.id),running()),
      button(timer.taskId===task.id?'Focusing':'Focus',()=>selectTask(task.id,steps.find(s=>!s.done)?.id||''),'study-small',{disabled:running()}),
      tool('edit','Edit to-do',()=>editItem('tasks',task),running()),tool('trash','Delete task',()=>deleteTask(task),running())));
}

function noteLayout(grid,width,height){
  const columns=Math.max(1,Math.min(4,Math.floor((width+14)/268)));
  const rows=Math.max(1,Math.min(4,Math.floor((height+14)/171)));
  grid.style.gridTemplateColumns='repeat('+columns+',minmax(0,1fr))';
  grid.style.gridTemplateRows='repeat('+rows+',minmax(0,1fr))';
  return columns*rows;
}

export function organizerScreen(kind='notes'){
  const note=kind==='notes',view=views[kind],fieldName=note?'parentId':'folderId';
  const byId=new Map(folders().map(f=>[f.id,f]));
  if(view.folder!=='all'&&view.folder&&!byId.has(view.folder))view.folder='all';
  const items=(note?state.nodes:state.tasks).filter(item=>!item.archived&&(!note||item.type==='note'));
  const current=items.filter(item=>view.folder==='all'||(item[fieldName]||'')===view.folder);
  const title=view.folder==='all'?(note?'All notes':'All to-dos'):byId.get(view.folder)?.name||'No folder';
  const done=current.filter(t=>t.status==='done').length;
  const pinned=current.filter(t=>t.pinned).length;
  const total=current.length;
  const metric=(value,label)=>h('span',{},h('strong',{},value),label);
  const banner=h('section',{class:'study-art library-art'},
    h('div',{class:'library-name'},h('span',{class:'studio-kicker'},note?'Notebook':'Task progress'),h('h2',{title},title)),
    h('div',{class:'library-metrics'},note?
      [metric(total,total===1?'Note':'Notes'),metric(pinned,'Pinned')]:
      [metric(total-done,'Open'),metric(done,'Done'),progressRing(total?Math.round(100*done/total):0)]));
  const create=()=>editItem(kind,null,view.folder==='all'?'':view.folder);
  const toolbar=h('div',{class:'workspace-tools'},
    note?link('Files & archive','#inventory','study-small'):link('Study flow','#tasks/flow','study-small'),
    add(note?'Add note':'Add to-do',create,!note&&running()));
  const sidebar=folderPane(view,items,fieldName);
  const grid=h('div',{class:note?'paper-grid':'study-list todo-list'});
  const pages=fitPages(grid,kind,note?(w,h)=>noteLayout(grid,w,h):(w,h)=>{
    const size=h<210?48:Math.max(56,Math.min(68,Math.floor(h/6)));
    grid.style.setProperty('--task-height',size+'px');
    return Math.floor(h/size);
  });
  function draw(){
    let records=organizerRecords(current,{kind,query:view.query,sort:view.sort});
    if(!note&&view.status!=='all')records=records.filter(t=>(t.status==='done'?'done':'todo')===view.status);
    const filtering=!!view.query||(!note&&view.status!=='all');
    const empty=filtering?blank('search','No matches','Try a different search or filter.'):
      blank(note?'book':'calendar',note?'No notes yet':'No to-dos yet',note?'Keep your ideas and study notes here.':'Add your first task and break it into steps.');
    if(!filtering)empty.append(button([glyph('add'),note?'Add a note':'Add a to-do'],create,'study-small',{disabled:!note&&running()}));
    const anchor=Math.max(0,records.findIndex(item=>item.id===view.anchor));
    pages.update(records.map(item=>(note?noteCard:todoRow)(item,byId.get(item[fieldName]),view)),empty,anchor);
  }
  function change(key,value){
    view[key]=value;view.anchor='';
    if(key==='status'){
      statusSelect.value=value;
      chips.forEach((chip,i)=>chip.setAttribute('aria-pressed',String(statuses[i][0]===value)));
    }
    draw();
  }
  const select=(label,key,options)=>h('select',{'aria-label':label,onchange:e=>change(key,e.target.value)},
    options.map(([value,name])=>h('option',{value,selected:view[key]===value},name)));
  const statuses=[['all','All'],['todo','To do'],['done','Done']];
  const chips=!note&&statuses.map(([status,name])=>button(name,()=>change('status',status),'status-filter',{'aria-pressed':String(view.status===status)}));
  const statusSelect=!note&&select('Task status','status',[['all','All to-dos'],['todo','To do'],['done','Completed']]);
  const controls=h('div',{class:'library-filters'},
    searchBox(note?'Search notes':'Search to-dos',view.query,value=>change('query',value)),
    !note&&h('div',{class:'status-group',role:'group','aria-label':'Task status'},chips),statusSelect,
    select('Sort order','sort',[['newest','Newest first'],['oldest','Oldest first'],['az','Title A–Z'],['za','Title Z–A']]),
    pages.controls);
  const task=!note&&current.find(t=>t.id===view.taskId);
  if(!task){view.taskId='';draw();}
  const board=h('div',{class:'library-board'},banner,task?taskDetail(task,view):[controls,grid]);
  const root=h('div',{class:'study-layout library-desk '+(note?'notebook':'todos')},toolbar,
    h('div',{class:'study-tabs'},[note?'Notes':'To-dos','Folders'].map((name,i)=>button(name,()=>{
      view.browsing=!!i;redraw();
    },'study-tab',{'aria-pressed':String(!!view.browsing===!!i)}))),sidebar,board);
  root.classList.toggle('browsing',!!view.browsing);
  return root;
}
