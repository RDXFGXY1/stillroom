export function organizerRecords(records,{folder='all',query='',sort='newest',kind='notes'}={}){
 const needle=query.trim().toLocaleLowerCase();
 return records.filter(item=>!item.archived&&(kind!=='notes'||item.type==='note')&&(folder==='all'||(kind==='notes'?item.parentId:item.folderId)===folder)&&`${item.name||item.title||''} ${item.content||''}`.toLocaleLowerCase().includes(needle)).sort((a,b)=>{
  if(!!a.pinned!==!!b.pinned)return a.pinned?-1:1;
  const title=(a.name||a.title||'').localeCompare(b.name||b.title||'');
  if(sort==='az')return title;if(sort==='za')return -title;
  const stamp=item=>Number(item.createdAt||item.updatedAt)||Number(item.order)||0;
  return (sort==='oldest'?1:-1)*(stamp(a)-stamp(b))||title;
 });
}
// Removing a folder keeps its notes, tasks and nested folders in its parent.
export function folderRemoval(data,folder){
 const parentId=folder.parentId||'';
 return {nodes:data.nodes.filter(n=>n.parentId===folder.id).map(n=>({...n,parentId})),tasks:data.tasks.filter(t=>t.folderId===folder.id).map(t=>({...t,folderId:parentId}))};
}
