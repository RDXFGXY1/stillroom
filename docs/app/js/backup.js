import {STORES,transact} from './db.js?v=2.6.0-beta.4';
import {h,button,dialog,toast,confirmAction} from './dom.js?v=2.6.0-beta.4';
import {refresh,changed} from './store.js?v=2.6.0-beta.4';
import {running} from './timer.js?v=2.6.0-beta.4';
function blobData(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);});}
export async function createBackup(){
  const stores={};await transact(STORES,'readonly',tx=>{for(const name of STORES){const request=tx.objectStore(name).getAll();request.onsuccess=()=>stores[name]=request.result;}});
  const blobs=stores.blobs;stores.blobs=[];let excluded=0;
  for(const record of blobs){if(record.blob.type.startsWith('video/')){excluded++;continue;}stores.blobs.push({id:record.id,data:await blobData(record.blob)});}
  return {format:'stillroom-backup',version:2,createdAt:new Date().toISOString(),excludedVideos:excluded,stores};
}
export async function exportBackup(){
  const payload=await createBackup(),excluded=payload.excludedVideos;
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),anchor=h('a',{href:url,download:`stillroom-backup-${new Date().toISOString().slice(0,10)}.json`});anchor.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast(`Backup exported. ${excluded} video${excluded===1?'':'s'} excluded; keep the original video files.`);
}
export function validateBackup(data){
  if(!data||data.format!=='stillroom-backup'||data.version!==2||!data.stores||typeof data.stores!=='object')throw new Error('This is not a Stillroom v2 backup.');
  for(const name of STORES){if(!Array.isArray(data.stores[name])||data.stores[name].length>100000)throw new Error(`Invalid ${name} data.`);const keys=new Set();for(const record of data.stores[name]){const key=record?.[name==='settings'?'key':'id'];if(!record||typeof key!=='string'||!key||keys.has(key))throw new Error(`Invalid or duplicate ID in ${name}.`);keys.add(key);}}
  for(const t of data.stores.tasks)if(typeof t.title!=='string'||!['todo','done','in-progress'].includes(t.status))throw new Error('A task is invalid.');
  for(const s of data.stores.subtasks)if(typeof s.title!=='string'||!Number.isInteger(s.sessions)||s.sessions<1||s.sessions>20||!Number.isInteger(s.sessionsDone)||s.sessionsDone<0)throw new Error('A subtask is invalid.');
  for(const n of data.stores.nodes){if(typeof n.name!=='string'||!['folder','note','file','link'].includes(n.type)||!Array.isArray(n.tags)||n.tags.some(t=>typeof t!=='string')||(n.type==='note'&&typeof n.content!=='string'))throw new Error('A file record is invalid.');if(n.type==='link'&&!/^https?:\/\//i.test(n.url||''))throw new Error('A link has an unsafe URL.');}
  for(const m of data.stores.modules)if(typeof m.name!=='string')throw new Error('A module is invalid.');
  for(const s of data.stores.sessions)if(!Number.isFinite(s.seconds)||s.seconds<0||!Number.isFinite(s.startedAt))throw new Error('A focus session is invalid.');
  for(const item of data.stores.settings){if(item.key==='stations'&&(!Array.isArray(item.value)||item.value.some(s=>typeof s.name!=='string'||!/^https?:\/\//i.test(s.url||''))))throw new Error('A radio station is invalid.');if(item.key==='youtube-videos'&&(!Array.isArray(item.value)||item.value.some(v=>typeof v.name!=='string'||!/^[\w-]{11}$/.test(v.id||''))))throw new Error('A YouTube video is invalid.');}
  return data;
}
export async function importBackup(file){
  if(running())throw new Error('Pause the timer before restoring a backup.');
  if(file.size>300*1024*1024)throw new Error('This backup is too large to restore in one file.');
  const data=validateBackup(JSON.parse(await file.text()));
  confirmAction('Merge this backup?',`Merge ${data.stores.tasks.length} tasks, ${data.stores.nodes.length} files/notes, and ${data.stores.modules.length} modules. Existing records with the same ID will be replaced. Videos are not included.`,async()=>{
    if(running())throw new Error('Pause the timer first.');
    const blobs=[];for(const item of data.stores.blobs){if(typeof item.data!=='string'||!/^data:[^;]*;base64,/.test(item.data))throw new Error('A backup file has invalid media data.');const response=await fetch(item.data);blobs.push({id:item.id,blob:await response.blob()});}
    await transact(STORES,'readwrite',tx=>{for(const name of STORES){for(const record of name==='blobs'?blobs:data.stores[name]){if(name==='settings'&&record.key==='timer')continue;tx.objectStore(name).put(record);}}});await refresh();changed();toast('Backup merged. Reload Stillroom to apply restored sound and scene settings.');
  });
}
export function backupDialog(){
  dialog('Your data, on your device',(box,close)=>{
    const input=h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async e=>{
      try{if(e.target.files[0]){await importBackup(e.target.files[0]);close();}}
      catch(error){toast(error.message,true);}
    }});
    box.append(h('p',{class:'muted'},'Backups include tasks, notes, documents, planner blocks, settings, and focus history. Videos are excluded to keep exports manageable; keep your original videos.'),input,button('Export backup',exportBackup,'primary full'),button('Import backup',()=>input.click(),'full'));
    window.dispatchEvent(new CustomEvent('desktop-backup-dialog',{detail:{box}}));
  });
}
