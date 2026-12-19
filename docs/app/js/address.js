import {STORES, transact, setting, setSetting} from './db.js?v=2.9.4';
import {recoveredTimer} from './workspace-core.js?v=2.9.4';

const target='http://stillroom.localhost:4175',ticketName='stillroom-address-ticket';
const moving=location.hostname==='127.0.0.1' && location.search==='?move';
const marker='address-transfer-4175-v1';
const chunkSize=1024*1024;
const prefs=['stillroom-pip-assistant','stillroom-pointer','stillroom-scene-startup','stillroom-scene-theme','stillroom-sidebar-pinned','stillroom-v1','stillroom-volume','stillroom-blur','stillroom-music-url','starting-seconds','daily-goal'];
const encode=value=>new TextEncoder().encode(JSON.stringify(value));
const decode=bytes=>JSON.parse(new TextDecoder().decode(bytes));
const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.');
function progress(message){
 let panel=document.getElementById('move-status');
 if(!panel){
  const box=document.createElement('section');
  box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#1d1821;color:#fff2e9;display:grid;place-content:center;text-align:center;padding:24px';
  box.innerHTML='<div style="max-width:510px"><img src="assets/pip-happy.svg" width="68" alt="Pip"><h1>Stillroom</h1><p id="move-status" role="status" style="line-height:1.6;margin:16px"></p><div id="move-actions"></div></div>';
  document.body.append(box);panel=document.getElementById('move-status');
 }
 panel.textContent=message;
}
function choose(message,choices){
 progress(message);
 return new Promise(resolve=>{
  const actions=document.getElementById('move-actions');
  actions.replaceChildren();
  for(const text of choices){
   const b=document.createElement('button');b.textContent=text;b.style.margin='6px';
   b.onclick=()=>{actions.replaceChildren();resolve(text);};actions.append(b);
  }
 });
}
async function request(op,body='',key=''){
 const headers=key?{'X-Stillroom-Token':key}:{};
 const response=await fetch('/_stillroom/address?op='+op,{method:'POST',headers,body,cache:'no-store'});
 if(!response.ok)throw Error('The local transfer was interrupted.');
 return response;
}
async function snapshot(){
 const stores={};
 await transact(STORES,'readonly',tx=>{
  for(const name of STORES){
   const query=tx.objectStore(name).getAll();
   query.onsuccess=()=>{stores[name]=query.result;};
  }
 });
 return stores;
}
async function send(){
 const key=location.hash.slice(1);
 if(!/^[a-f0-9]{48}$/.test(key))throw Error('Invalid transfer link.');
 history.replaceState(null,'','/index.html?move');
 progress('Copying your workspace to the new browser address. Keep this tab open for a moment.');
 const stores=await snapshot(),files=stores.blobs.map(row=>row.blob);
 stores.blobs=stores.blobs.map(({blob,...row})=>({...row,size:blob.size,type:blob.type}));
 const preferences=Object.fromEntries(prefs.filter(k=>localStorage.getItem(k)!==null).map(k=>[k,localStorage.getItem(k)]));
 const meta=new Blob([encode({stores,preferences})]);
 const post=b=>request('send',b,key);
 await post(encode({length:meta.size}));
 for(const file of [meta,...files]){
  for(let i=0;i<file.size;i+=chunkSize){
   const bytes=await file.slice(i,i+chunkSize).arrayBuffer();
   await post(encode(await hash(bytes)));await post(bytes);
  }
 }
 await request('finish','',key);
 return navigate(target+'/index.html?received');
}
function navigate(url){
 location.replace(url);
 return new Promise(()=>{});
}
let first=true;
async function read(){
 const response=await request(first?'read&first':'read','',sessionStorage.getItem(ticketName));
 first=false;
 return response.arrayBuffer();
}
async function receive(size,type=''){
 if(!Number.isSafeInteger(size)||size<0)throw Error('Invalid transfer size.');
 const parts=[],digests=[];
 for(let i=0;i<size;i+=chunkSize){
  const digest=decode(await read()),bytes=await read();
  if(bytes.byteLength!==Math.min(chunkSize,size-i)||await hash(bytes)!==digest)throw Error('A file did not match the original.');
  parts.push(bytes);digests.push(digest);
 }
 return {blob:new Blob(parts,{type}),digests};
}
async function collect(){
 const {length}=decode(await read());
 const {stores,preferences}=JSON.parse(await (await receive(length)).blob.text());
 if(!STORES.every(k=>Array.isArray(stores[k])))throw Error('Incomplete workspace.');
 const digests=[];
 for(let i=0;i<stores.blobs.length;i++){
  progress('Copying file '+(i+1)+' of '+stores.blobs.length+'…');
  const {type,size,...row}=stores.blobs[i],file=await receive(size,type);
  stores.blobs[i]={...row,blob:file.blob};digests.push(file.digests);
 }
 return {stores,preferences,digests};
}
async function checkFiles(files,digests){
 if(files.length!==digests.length)throw Error('File count mismatch.');
 for(let i=0;i<files.length;i++){
  const b=files[i].blob;
  if(Math.ceil(b.size/chunkSize)!==digests[i].length)throw Error('File size mismatch.');
  for(let j=0;j<digests[i].length;j++){
   if(await hash(await b.slice(j*chunkSize,(j+1)*chunkSize).arrayBuffer())!==digests[i][j])throw Error('File verification failed.');
  }
 }
}
async function finish(data){
 const {stores,preferences,digests}=data;
 const timer=stores.settings.find(r=>r.key==='timer');
 if(timer)timer.value=recoveredTimer(timer.value);
 // add() deliberately rejects collisions. The pending marker and all records commit together.
 const recordHash=await hash(encode(STORES.map(k=>stores[k])));
 await transact(STORES,'readwrite',tx=>{
  for(const name of STORES)for(const row of stores[name])tx.objectStore(name).add(row);
  tx.objectStore('settings').add({key:marker,value:{preferences,digests,recordHash,state:'pending'}});
 });
 await finalize(preferences,digests,recordHash);
}
async function finalize(preferences,digests,recordHash){
 const copy=await snapshot();
 copy.settings=copy.settings.filter(r=>r.key!==marker);
 if(await hash(encode(STORES.map(k=>copy[k])))!==recordHash)throw Error('The copied records did not match.');
 await checkFiles(copy.blobs,digests);
 for(const k of prefs)if(typeof preferences[k]==='string')localStorage.setItem(k,preferences[k]);
 await setSetting(marker,'complete');
}

export async function prepareAddress(){
 try{
  if(moving)return await send();
  const state=await setting(marker,null);
  if(state==='complete')return;
  if(state?.state==='pending'){
   await finalize(state.preferences,state.digests,state.recordHash);
  }else{
   const current=await snapshot();
   if(STORES.some(k=>current[k].length))return;
   if(location.search!=='?received'){
    const response=await fetch('/_stillroom/address?op=start',{method:'POST'});
    if(response.status===405)throw Error('Port 4174 is busy. Close the old launcher and restart Stillroom to copy your data.');
    if(!response.ok)throw Error('Could not prepare the Windows backup.');
    const [readKey,writeKey]=(await response.text()).split(' ');
    if(![readKey,writeKey].every(k=>/^[a-f0-9]{48}$/.test(k)))throw Error('Invalid transfer ticket.');
    sessionStorage.setItem(ticketName,readKey);
    sessionStorage.setItem(ticketName+'-route',location.hash);
    return navigate('http://127.0.0.1:4174/index.html?move#'+writeKey);
   }
   progress('Checking your workspace…');
   const data=await collect();
   data.stores.settings=data.stores.settings.filter(r=>r.key!==marker);
   await finish(data);
  }
  await request('end','',sessionStorage.getItem(ticketName)).catch(()=>{});
  const route=sessionStorage.getItem(ticketName+'-route');
  sessionStorage.removeItem(ticketName);
  sessionStorage.removeItem(ticketName+'-route');
  return navigate(target+'/'+(route?.startsWith('#')?route:'#timer'));
 }catch(error){
  await choose(error.message+' Your original browser data is unchanged.',['Retry']);
  return navigate(target+'/#timer');
 }
}
