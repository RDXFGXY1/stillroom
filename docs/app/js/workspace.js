import {createBackup,validateBackup} from './backup.js?v=2.9.3';
import {STORES,all,transact,databaseEvents} from './db.js?v=2.9.3';
import {h,button,toast,confirmAction} from './dom.js?v=2.9.3';
import {running} from './timer.js?v=2.9.3';
import {journalPrefix} from './journal-core.js?v=2.9.3';
import {recoveredTimer} from './workspace-core.js?v=2.9.3';

let connection=null,revision='',paused=false,pending=false,busy=false,queued,lastError='',lastSnapshot='';
const endpoint='/_stillroom/workspace';
async function metadata(){const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(4000)});if(!response.ok)throw new Error('Windows recovery copy is unavailable.');connection=await response.json();return connection;}
async function hasWorkspace(){
  const content=await Promise.all(STORES.filter(s=>s!=='settings'&&s!=='blobs').map(all));
  if(content.some(records=>records.length>0))return true;
  return (await all('settings')).some(record=>record.key.startsWith(journalPrefix));
}
async function restore(){
  if(running())throw new Error('Pause the timer before restoring a workspace.');
  const response=await fetch(endpoint+'/snapshot',{cache:'no-store',headers:{'X-Stillroom-Token':connection.token}});if(!response.ok)throw new Error('The Windows recovery copy could not be opened.');
  await restoreSnapshot(await response.json());return true;
}
export async function restoreSnapshot(data){
  const backup=validateBackup(data),blobs=[];
  for(const record of backup.stores.blobs){if(typeof record.data!=='string'||!/^data:[^;]*;base64,/.test(record.data))throw new Error('Invalid saved file.');blobs.push({id:record.id,blob:await(await fetch(record.data)).blob()});}
  await transact(STORES,'readwrite',tx=>{for(const name of STORES){for(const record of name==='blobs'?blobs:backup.stores[name]){
    // A recovered timer starts paused; old timestamps must not log phantom focus.
    if(name==='settings'&&record.key==='timer')tx.objectStore(name).put({...record,value:recoveredTimer(record.value)});
    else tx.objectStore(name).put(record);
  }}});
}
async function save(){
  if(!connection||paused)return;
  if(busy){pending=true;return}busy=true;
  try{
    const snapshot=await createBackup();
    const signature=JSON.stringify(snapshot.stores);if(signature===lastSnapshot)return true;
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Stillroom-Token':connection.token,'If-Match':revision},body:JSON.stringify(snapshot)});
    if(response.status===409){paused=true;toast('A newer Windows recovery copy exists. Open Backup to restore it or save this workspace.',true);return false}
    if(!response.ok)throw new Error((await response.text()).slice(0,160));connection=await response.json();revision=connection.revision;lastError='';lastSnapshot=signature;return true;
  }catch(error){if(error.message!==lastError){lastError=error.message;toast('Your browser data is saved, but its Windows recovery copy could not update: '+error.message,true)}return false}
  finally{busy=false;if(pending){pending=false;schedule()}}
}
function schedule(){clearTimeout(queued);queued=setTimeout(save,2500)}
export async function flushWorkspace(){
  clearTimeout(queued);if(!connection||paused)return false;
  const deadline=Date.now()+10000;while(busy&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
  try{await metadata()}catch{return false}
  return busy?false:save();
}
export async function initWorkspace(){
  if(globalThis.chrome?.runtime?.id||!['127.0.0.1','stillroom.localhost'].includes(location.hostname))return false;
  try{await metadata()}catch{return false}revision=connection.revision;
  if(connection.available&&!await hasWorkspace()){
    paused=true;
    // Let the owner choose recovery; an intentionally empty workspace is never
    // silently replaced and cannot immediately erase the saved recovery copy.
    const restoreButton=button('Restore workspace',async()=>{restoreButton.disabled=true;restoreButton.textContent='Restoring…';try{await restore();location.reload()}finally{restoreButton.disabled=false;restoreButton.textContent='Restore workspace'}},'workspace-notice-restore primary');
    const notice=h('aside',{class:'workspace-notice',role:'status','aria-label':'Windows workspace recovery'},
      h('span',{class:'workspace-notice-symbol','aria-hidden':'true'},'↺'),
      h('div',{class:'workspace-notice-copy'},h('strong',{},'Pick up where you left off'),h('p',{},'Your saved tasks and notes are ready to restore.')),
      h('div',{class:'workspace-notice-actions'},restoreButton,button('Keep this workspace',async()=>{await metadata();revision=connection.revision;paused=false;if(await save())notice.remove()},'workspace-notice-secondary')),
      button('×',()=>notice.remove(),'workspace-notice-close',{'aria-label':'Dismiss recovery notice. Recovery remains available in Backup.'}));
    document.getElementById('main').prepend(notice);
  }
  window.addEventListener('desktop-backup-dialog',event=>{
    const info=h('p',{class:'muted small-text'},connection.available?`Windows recovery copy: ${new Date(connection.savedAt).toLocaleString()}. ${connection.tasks} tasks, ${connection.notes} files/notes.`:'A recovery copy is saved automatically outside the app folder.');
    event.detail.box.append(h('hr'),h('h3',{},'Windows recovery'),info,button('Save recovery copy now',async()=>{await metadata();revision=connection.revision;paused=false;lastSnapshot='';if(await save())toast('Recovery copy saved on this computer.')},'full'),connection.available?button('Restore saved workspace',()=>confirmAction('Merge the saved Windows workspace?','Saved records with the same ID replace their browser copies. Your other records are kept. Pause the timer first.',async()=>{await restore();location.reload()}),'full'):null);
  });
  databaseEvents.addEventListener('write',schedule);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  setInterval(()=>{if(!paused)save()},60000);
  if(!paused)schedule();return true;
}
