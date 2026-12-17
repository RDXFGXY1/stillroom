import {fitPages} from '../fit-pages.js?v=2.8.2';
import {heading,text,blank,redraw} from './study.js?v=2.8.2';
import {h,button,link,panel,empty,field,inputDialog,toast,confirmAction,dialog} from '../dom.js?v=2.8.2';
import {state,refresh,changed} from '../store.js?v=2.8.2';
import {put,read,remove,transact,uid} from '../db.js?v=2.8.2';
import {selectTask,setMode,setPlan,running,timer} from '../timer.js?v=2.8.2';
import {tasksAfterNodeMove} from '../module-core.js?v=2.8.2';
import {moduleOptions,folderOptions,afterChange,deadlineForm,toggleTask} from './shared.js?v=2.8.2';
let selected='',query='',showArchive=false;
let previewUrl=null;
export function selectNode(id){selected=id;}
export function cleanupFiles(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}}
export function createNode(type,moduleId='',parentId=''){
  inputDialog(type==='folder'?'New folder':type==='link'?'Add a link':'New note',[{name:'name',label:'Name',required:true,value:type==='note'?'Untitled.md':'',maxlength:150},...(type==='link'?[{name:'url',label:'URL',type:'url',required:true}]:[])],async values=>{if(type==='link'&&!/^https?:\/\//i.test(values.url))throw new Error('Use an HTTP or HTTPS link.');const node={id:uid(),type,moduleId,parentId,name:values.name.trim(),content:'',tags:[],pinned:false,archived:false,status:'todo',updatedAt:Date.now(),...values};await put('nodes',node);selected=node.id;await afterChange();});
}
export async function uploadFiles(files,moduleId='',parentId=''){
  for(const file of files){const id=uid(),blobId=uid();await transact(['nodes','blobs'],'readwrite',tx=>{tx.objectStore('blobs').put({id:blobId,blob:file});tx.objectStore('nodes').put({id,type:'file',moduleId,parentId,name:file.name,mime:file.type,blobId,tags:[],archived:false,pinned:false,page:1,updatedAt:Date.now()});});selected=id;}await afterChange();
}
function nodePath(node){const parts=[node.name];let parent=state.nodes.find(n=>n.id===node.parentId),guard=0;while(parent&&guard++<30){parts.unshift(parent.name);parent=state.nodes.find(n=>n.id===parent.parentId);}const module=state.modules.find(m=>m.id===node.moduleId);if(module)parts.unshift(module.name);return parts.join(' / ');}
function tree(moduleId){
  const controls=h('div',{class:'tree-tools'},button('+ Folder',()=>createNode('folder',moduleId||'',selected&&state.nodes.find(n=>n.id===selected)?.type==='folder'?selected:''),'small'),button('+ Note',()=>createNode('note',moduleId||'',state.nodes.find(n=>n.id===selected)?.type==='folder'?selected:''),'small'),button('+ Link',()=>createNode('link',moduleId||''),'small'));
  const fileInput=h('input',{type:'file',multiple:true,hidden:true,onchange:e=>uploadFiles([...e.target.files],moduleId||'',state.nodes.find(n=>n.id===selected)?.type==='folder'?selected:'')});
  const search=h('input',{type:'search',value:query,placeholder:'Search all files…','aria-label':'Search files'});
  let searchTimeout;search.addEventListener('input',()=>{query=search.value;clearTimeout(searchTimeout);searchTimeout=setTimeout(()=>drawTree(),100);});
  const list=h('div',{class:'file-tree'});
  function drawTree(){
    list.replaceChildren();const available=state.nodes.filter(n=>(!moduleId||n.moduleId===moduleId)&&!!n.archived===showArchive);
    if(query){available.filter(n=>`${n.name} ${n.content||''} ${(n.tags||[]).join(' ')}`.toLowerCase().includes(query.toLowerCase())).forEach(n=>list.append(nodeButton(n)));return;}
    const visible=new Set(available.map(n=>n.id));
    function branch(parentId,depth=0){if(depth>25)return[];return available.filter(n=>(n.parentId||'')===parentId).sort((a,b)=>a.type==='folder'&&b.type!=='folder'?-1:b.type==='folder'&&a.type!=='folder'?1:a.name.localeCompare(b.name)).map(n=>n.type==='folder'?h('details',{class:'folder',open:true},h('summary',{},nodeButton(n)),h('div',{class:'tree-children'},branch(n.id,depth+1))):nodeButton(n));}
    available.filter(n=>!n.parentId||!visible.has(n.parentId)).forEach(n=>{if(n.type==='folder')list.append(h('details',{class:'folder',open:true},h('summary',{},nodeButton(n)),h('div',{class:'tree-children'},branch(n.id))));else list.append(nodeButton(n));});
    if(!available.length)list.append(h('p',{class:'muted small-text'},showArchive?'Your archive is empty.':'Add a note, a chapter folder, or your study files.'));
  }
  function nodeButton(node){return button([h('span',{'aria-hidden':'true'},node.type==='folder'?'▸':node.type==='note'?'▤':node.type==='link'?'↗':'▧'),h('span',{},node.name),node.pinned?h('span',{class:'muted small-text'},'pinned'):null],()=>{selected=node.id;window.dispatchEvent(new Event('render-screen'));},`file-row ${selected===node.id?'selected':''}`,{'aria-label':`Open ${node.name}`});}
  drawTree();return panel(moduleId?state.modules.find(m=>m.id===moduleId)?.name||'Module':'Inventory',controls,fileInput,button('Add files',()=>fileInput.click(),'full'),search,list,button(showArchive?'← Back to files':'Archive',()=>{showArchive=!showArchive;selected='';window.dispatchEvent(new Event('render-screen'));},'small'));
}
function editContent(note,container){
  const status=h('span',{class:'muted small-text'},'Saved'),editor=h('textarea',{class:'markdown-editor','aria-label':'Note content',spellcheck:true,value:note.content||''});
  let saving=Promise.resolve();
  editor.addEventListener('input',()=>{note.content=editor.value;note.updatedAt=Date.now();status.textContent='Saving…';const snapshot={...note};saving=saving.then(()=>put('nodes',snapshot)).then(()=>status.textContent='Saved').catch(()=>{status.textContent='Could not save';toast('The note could not be saved. Check device storage.',true);});});
  function insert(prefix,suffix=''){editor.focus();const start=editor.selectionStart,end=editor.selectionEnd;const text=editor.value.slice(start,end)||'text';editor.setRangeText(prefix+text+suffix,start,end,'select');editor.dispatchEvent(new Event('input'));}
  container.append(h('div',{class:'editor-toolbar'},button('Heading',()=>insert('## '),'small'),button('Bold',()=>insert('**','**'),'small'),button('List',()=>insert('- '),'small'),button('Checklist',()=>insert('- [ ] '),'small'),button('Link',()=>insert('[','](https://example.com)'),'small'),status),editor);
}
function preview(node,moduleId){
  const main=panel(node?.name||'Your study space');main.classList.add('file-preview-panel');
  if(!node){main.append(empty('Keep it all together','Choose a file on the left, or start with a note.',button('Create a note',()=>createNode('note',moduleId||''),'primary')));return main;}
  main.querySelector('.panel-heading').append(h('span',{class:'muted small-text'},nodePath(node)));
  if(node.type==='note')editContent(node,main);
  else if(node.type==='folder'){
    const status=h('select',{'aria-label':'Chapter status',onchange:async e=>{await put('nodes',{...node,status:e.target.value});await afterChange();}},['todo','in-progress','done'].map(v=>h('option',{value:v,selected:(node.status||'todo')===v},v==='todo'?'To do':v==='in-progress'?'In progress':'Done')));
    main.append(empty(node.name,'A chapter is a folder. Add your notes, files, and links here.'),field('Chapter status',status),h('div',{class:'actions'},button('Add a note',()=>createNode('note',node.moduleId,node.id),'primary'),button('New folder',()=>createNode('folder',node.moduleId,node.id))));
  }else if(node.type==='link')main.append(empty(node.name,node.url,h('a',{href:node.url,target:'_blank',rel:'noopener noreferrer',class:'primary'},'Open link ↗')));
  else{
    const body=h('div',{class:'file-preview'},h('p',{class:'muted'},'Loading file…'));main.append(body);
    read('blobs',node.blobId).then(record=>{if(!body.isConnected)return;if(!record){body.replaceChildren(empty('File unavailable','The file may have been excluded from a media backup. Add it again from your computer.'));return;}
      previewUrl=URL.createObjectURL(record.blob);const url=previewUrl;
      if(node.mime==='application/pdf'||/\.pdf$/i.test(node.name))body.replaceChildren(h('iframe',{src:url+`#page=${node.page||1}`,title:node.name,class:'pdf-frame'}));
      else if(node.mime?.startsWith('image/'))body.replaceChildren(h('img',{src:url,alt:node.name,class:'file-image'}));
      else if(node.mime?.startsWith('text/')||/\.(md|txt|csv|json|yaml|yml|js|css)$/i.test(node.name))record.blob.text().then(text=>{if(body.isConnected)body.replaceChildren(h('pre',{class:'text-preview'},text));});
      else body.replaceChildren(empty(node.name,'This file type can be downloaded to open on your computer.',h('a',{href:url,download:node.name,class:'primary'},'Download file')));
    }).catch(error=>toast(error.message,true));
    if(node.mime==='application/pdf'||/\.pdf$/i.test(node.name))main.append(field('Current page',h('input',{type:'number',min:1,value:node.page||1,'aria-label':'Current PDF page',onchange:async e=>{await put('nodes',{...node,page:Math.max(1,Math.round(Number(e.target.value)||1))});await afterChange();}})));
  }
  main.append(h('div',{class:'actions preview-actions'},button('Study 25 min with this file',async()=>{if(running())throw new Error('Pause your current timer first.');let task=state.tasks.find(t=>t.nodeId===node.id);if(!task){task={id:uid(),title:`Study ${node.name}`,moduleId:node.moduleId||'',folderId:node.parentId||'',nodeId:node.id,priority:'medium',due:'',status:'todo',order:state.tasks.length};await put('tasks',task);}await selectTask(task.id);await setMode('focus');await setPlan(25,'25');await refresh();location.hash='#timer';},'primary'),button('Add note',()=>createNode('note',node.moduleId,node.type==='folder'?node.id:node.parentId))));return main;
}
function moveNode(node){
  inputDialog('Move to folder',[{name:'moduleId',label:'Module',value:node.moduleId,options:moduleOptions()},{name:'parentId',label:'Folder',value:node.parentId,options:folderOptions().filter(o=>o.value!==node.id)}],async values=>{
    let parent=state.nodes.find(n=>n.id===values.parentId),guard=0;while(parent&&guard++<100){if(parent.id===node.id)throw new Error('A folder cannot be moved inside itself.');parent=state.nodes.find(n=>n.id===parent.parentId);}
    const target=state.nodes.find(n=>n.id===values.parentId);const moduleId=target?target.moduleId:values.moduleId;
    const ids=new Set([node.id]);let added=true;while(added){added=false;state.nodes.forEach(n=>{if(ids.has(n.parentId)&&!ids.has(n.id)){ids.add(n.id);added=true;}});}
    const linkedTasks=tasksAfterNodeMove(state,ids,moduleId,node.id,values.parentId);
    if(linkedTasks.length&&running())throw new Error('Pause the timer before moving a folder or file with linked tasks.');
    await transact(['nodes','tasks'],'readwrite',tx=>{state.nodes.filter(n=>ids.has(n.id)).forEach(n=>tx.objectStore('nodes').put({...n,moduleId,parentId:n.id===node.id?values.parentId:n.parentId,updatedAt:Date.now()}));linkedTasks.forEach(t=>tx.objectStore('tasks').put(t));});await afterChange();
    if(linkedTasks.some(t=>t.id===timer?.taskId))await selectTask(timer.taskId,timer.subtaskId);
  });
}
function details(node,moduleId){
  const side=panel(moduleId?'Deadlines':'Details');
  if(moduleId){const deadlines=state.deadlines.filter(d=>d.moduleId===moduleId).sort((a,b)=>a.date.localeCompare(b.date));side.append(h('div',{},deadlines.length?deadlines.map(d=>h('div',{class:'deadline-item'},h('strong',{},d.title),h('span',{class:'muted'},d.date),button('×',async()=>{await remove('deadlines',d.id);await afterChange();},'small',{'aria-label':`Delete deadline ${d.title}`}))):h('p',{class:'muted'},'No deadlines yet.')),button('Add deadline',()=>deadlineForm(moduleId),'full'));side.append(h('h3',{},'Tasks here'),...state.tasks.filter(t=>t.moduleId===moduleId).slice(0,8).map(t=>h('label',{class:'step-row'},h('input',{type:'checkbox',checked:t.status==='done',onchange:e=>toggleTask(t,e.target.checked)}),t.title)));}
  if(!node)return side;
  const tags=h('input',{placeholder:'Add tags, separated by commas',value:(node.tags||[]).join(', '),'aria-label':'File tags',onchange:async e=>{await put('nodes',{...node,tags:e.target.value.split(',').map(v=>v.trim()).filter(Boolean)});await afterChange();}});
  side.append(h('h3',{},'File details'),tags,h('div',{class:'tag-list'},(node.tags||[]).map(t=>h('span',{class:'tag'},t))),h('p',{class:'muted small-text'},'Last edited '+new Date(node.updatedAt).toLocaleString()),button(node.pinned?'Unpin from timer':'Pin to timer screen',async()=>{if(node.type!=='note')throw new Error('Only notes can be pinned to the timer.');await transact(['nodes'],'readwrite',tx=>{state.nodes.filter(n=>n.pinned&&n.id!==node.id).forEach(n=>tx.objectStore('nodes').put({...n,pinned:false}));tx.objectStore('nodes').put({...node,pinned:!node.pinned});});await afterChange();},'primary full',{disabled:node.type!=='note'}),button('Turn into task',async()=>{await put('tasks',{id:uid(),title:node.name,moduleId:node.moduleId||'',folderId:node.parentId||'',nodeId:node.id,priority:'medium',status:'todo',due:'',order:state.tasks.length});await afterChange();toast('Added to Tasks.');},'full',{disabled:running()}),button('Rename',()=>inputDialog('Rename file',[{name:'name',label:'Name',value:node.name,required:true}],async values=>{await put('nodes',{...node,name:values.name,updatedAt:Date.now()});await afterChange();}),'full'),button('Move to folder',()=>moveNode(node),'full'),button(node.archived?'Restore from archive':'Archive',async()=>{const ids=new Set([node.id]);let added=true;while(added){added=false;state.nodes.forEach(n=>{if(ids.has(n.parentId)&&!ids.has(n.id)){ids.add(n.id);added=true;}});}await transact(['nodes'],'readwrite',tx=>state.nodes.filter(n=>ids.has(n.id)).forEach(n=>tx.objectStore('nodes').put({...n,archived:!node.archived})));selected='';await afterChange();},'full'));
  return side;
}
export function filesScreen(moduleId=''){
  cleanupFiles();let node=state.nodes.find(n=>n.id===selected&&(!moduleId||n.moduleId===moduleId)&&!!n.archived===showArchive);
  if(!node){node=state.nodes.find(n=>n.type==='note'&&(!moduleId||n.moduleId===moduleId)&&!n.archived)||state.nodes.find(n=>(!moduleId||n.moduleId===moduleId)&&!n.archived);selected=node?.id||'';}
  if(moduleId)return moduleLibrary(node,moduleId);
  return h('div',{class:'screen-grid files-grid'},tree(moduleId),preview(node,moduleId),details(node,moduleId));
}

// Module files share the inventory editor, with a measured list for the study desk.
function moduleLibrary(node,moduleId){
  const toolbar=h('div',{class:'workspace-tools'},link('All modules','#modules','study-small'),link('Study plan','#module/'+moduleId,'study-small'));
  const items=state.nodes.filter(n=>n.moduleId===moduleId&&!!n.archived===showArchive)
    .sort((a,b)=>nodePath(a).localeCompare(nodePath(b),undefined,{numeric:true}));
  const parent=!showArchive&&node?.type==='folder'?node.id:'';
  const picker=h('input',{type:'file',multiple:true,hidden:true,onchange:e=>uploadFiles([...e.target.files],moduleId,parent)});
  const search=h('input',{type:'search',placeholder:'Search files…','aria-label':'Search files',oninput:()=>draw()});
  const list=h('div',{class:'study-list'}),pages=fitPages(list,'files',56);
  const rows=items.map(item=>button(text(item.name,[item.pinned&&'Pinned',item.type,nodePath(item)].filter(Boolean).join(' · ')),()=>{
    selected=item.id;sessionPreview=moduleId;redraw();
  },'study-select',{'aria-pressed':String(node?.id===item.id),'aria-label':'Open '+item.name}));
  function draw(anchor=0){
    const q=search.value.trim().toLowerCase();
    const matches=rows.filter((_,i)=>!q||[nodePath(items[i]),items[i].content,...(items[i].tags||[])].join(' ').toLowerCase().includes(q));
    pages.update(matches,blank('folder',q?'No matches':showArchive?'Archive is empty':'No files yet'),Math.max(0,anchor));
  }
  draw(items.indexOf(node));
  const sidebar=h('section',{class:'study-pane file-library'},
    heading('folder',showArchive?'Archive':'Files',pages.controls,
      button(showArchive?'Back':'Archive',()=>{showArchive=!showArchive;selected='';sessionPreview='';redraw();},'study-small')),
    search,list,picker,h('div',{class:'study-actions'},
      button('Folder',()=>createNode('folder',moduleId,parent),'study-small'),
      button('Note',()=>createNode('note',moduleId,parent),'study-small'),
      button('Link',()=>createNode('link',moduleId,parent),'study-small'),
      button('Upload',()=>picker.click(),'study-small')));
  const editor=preview(node,moduleId);
  if(node){
    editor.querySelector('.panel-heading').append(button('Details',()=>dialog('File details',(box,close)=>{
      const info=details(node,'');
      info.querySelector('.panel-heading').remove();
      info.querySelector('h3')?.remove();
      info.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',close));
      info.className='file-options';
      box.append(info);
    }),'study-small'));
  }
  const root=h('div',{class:'study-layout file-desk'},toolbar,sidebar,editor);
  function switchPane(show){
    root.classList.toggle('reading',show);
    toggle.textContent=show?'Files':'Preview';
  }
  const toggle=button('Preview',()=>switchPane(!root.classList.contains('reading')),'study-small file-switch');
  toolbar.append(toggle);
  switchPane(sessionPreview===moduleId&&!!node);
  toggle.addEventListener('click',()=>{sessionPreview=root.classList.contains('reading')?moduleId:'';});
  return root;
}
let sessionPreview='';
