export const STORES = ['modules','nodes','tasks','subtasks','deadlines','blocks','inbox','sessions','blobs','settings'];
let opening;
export const databaseEvents = new EventTarget();
export function database() {
  if (!opening) opening = new Promise((resolve, reject) => {
    const request = indexedDB.open('stillroom', 2);
    request.onupgradeneeded = () => {
      for (const name of STORES) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, {keyPath: name === 'settings' ? 'key' : 'id'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other Stillroom tabs, then reload to finish the update.'));
  });
  return opening;
}
export async function transact(stores, mode, callback) {
  const db = await database();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    try { result = callback(tx); } catch (error) { tx.abort(); reject(error); return; }
    tx.oncomplete = () => {if(mode==='readwrite')databaseEvents.dispatchEvent(new Event('write'));resolve(result);};
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('The change could not be saved.'));
  });
}
export async function read(store, id) {
  const db = await database();
  return new Promise((resolve,reject) => { const request = db.transaction(store).objectStore(store).get(id); request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error); });
}
export async function all(store) {
  const db = await database();
  return new Promise((resolve,reject) => { const request = db.transaction(store).objectStore(store).getAll(); request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error); });
}
export const put = (store, record) => transact([store], 'readwrite', tx => {tx.objectStore(store).put(record);});
export const remove = (store, id) => transact([store], 'readwrite', tx => {tx.objectStore(store).delete(id);});
export const setting = async (key, fallback) => (await read('settings',key))?.value ?? fallback;
export const setSetting = (key,value) => put('settings',{key,value});
export const uid = () => crypto.randomUUID();
export async function migrateLegacy() {
  let old;
  try { old = JSON.parse(localStorage.getItem('stillroom-v1') || 'null'); } catch { old = null; }
  const existing = await setting('legacy-migrated',false);
  if (existing) return;
  const tasks = (Array.isArray(old?.tasks) ? old.tasks : []).map((task,index)=>({id:task.id || uid(),title:String(task.text || 'Untitled task'),priority:'medium',status:task.done?'done':'todo',order:index,moduleId:'',folderId:'',due:''}));
  const notes = old?.notes ? [{id:uid(),parentId:'',moduleId:'',type:'note',name:'Quick notes.md',content:String(old.notes),tags:[],pinned:false,archived:false,updatedAt:Date.now()}] : [];
  // Read and commit the migration marker in the same transaction, so two tabs cannot migrate twice.
  await transact(['settings','tasks','nodes'], 'readwrite', tx => {
    const settings = tx.objectStore('settings');
    const request = settings.get('legacy-migrated');
    request.onsuccess = () => {
      if (request.result?.value) return;
      tasks.forEach(task=>tx.objectStore('tasks').put(task));
      notes.forEach(note=>tx.objectStore('nodes').put(note));
      for (const [key,value] of Object.entries({'legacy-migrated':true,'legacy-history':old?.history || [],'starting-seconds':Number(old?.focusSeconds) || Number(old?.focusMinutes)*60 || 0,volume:Number(localStorage.getItem('stillroom-volume') ?? 45),blur:Number(localStorage.getItem('stillroom-blur')) || 0,'music-url':localStorage.getItem('stillroom-music-url') || '', 'daily-goal':120})) settings.put({key,value});
      if (old) settings.put({key:'timer',value:{mode:old.mode || 'focus',focusMinutes:Number(old.focusDuration)||25,preset:old.preset||'25',remaining:Number(old.remaining)||1500,endAt:old.runningUntil || null,segmentStart:old.focusStartedAt||null,segmentLimit:old.focusSegmentSeconds||1500,stopwatchElapsed:old.stopwatchElapsed||0,stopwatchStartedAt:old.stopwatchStartedAt||null,completed:old.completed||0,taskId:'',subtaskId:''}});
    };
  });
}
