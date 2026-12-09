export function moduleFolders(data,moduleId){return data.nodes.filter(n=>n.moduleId===moduleId&&n.type==='folder'&&!n.archived);}
export function chapterIds(data,moduleId,folderId){
  const folders=moduleFolders(data,moduleId),ids=new Set(folders.filter(n=>n.id===folderId).map(n=>n.id));
  let changed=true;while(changed){changed=false;for(const folder of folders)if(ids.has(folder.parentId)&&!ids.has(folder.id)){ids.add(folder.id);changed=true;}}
  return ids;
}
export function moduleTasks(data,moduleId,folderId=''){
  const ids=folderId?chapterIds(data,moduleId,folderId):null;
  return data.tasks.filter(t=>t.moduleId===moduleId&&(!ids||ids.has(t.folderId))).sort((a,b)=>(a.order||0)-(b.order||0));
}
export function moduleProgress(data,moduleId,folderId=''){
  const ids=folderId?chapterIds(data,moduleId,folderId):null;
  const tasks=moduleTasks(data,moduleId,folderId),folders=moduleFolders(data,moduleId).filter(n=>!ids||ids.has(n.id));
  const done=tasks.filter(t=>t.status==='done').length;
  const completedChapters=folders.filter(folder=>{const linked=moduleTasks(data,moduleId,folder.id);return linked.length?linked.every(t=>t.status==='done'):folder.status==='done';}).length;
  return {tasks:tasks.length,done,chapters:folders.length,completedChapters,progress:tasks.length?done/tasks.length:folders.length?completedChapters/folders.length:0};
}
export function folderLabel(data,folder){
  const parts=[folder.name],visited=new Set([folder.id]);let parent=data.nodes.find(n=>n.id===folder.parentId&&n.moduleId===folder.moduleId&&n.type==='folder');
  while(parent&&!visited.has(parent.id)){visited.add(parent.id);parts.unshift(parent.name);parent=data.nodes.find(n=>n.id===parent.parentId&&n.moduleId===folder.moduleId&&n.type==='folder');}
  return parts.join(' / ');
}
export function taskLocation(data,{moduleId='',folderId=''}){
  if(moduleId&&!data.modules.some(m=>m.id===moduleId))throw new Error('That module no longer exists. Choose another module.');
  if(folderId&&!data.nodes.some(n=>n.id===folderId&&n.type==='folder'&&!n.archived&&n.moduleId===moduleId))throw new Error('Choose a chapter inside the selected module.');
  return {moduleId,folderId};
}
export function tasksAfterNodeMove(data,ids,moduleId,nodeId,parentId){
  return data.tasks.filter(t=>ids.has(t.folderId)||ids.has(t.nodeId)).map(t=>({...t,moduleId,folderId:t.nodeId===nodeId?parentId:t.folderId||''}));
}
