import {ApiError, requireValue} from './core.js';
import {participants} from './discord.js';

// One in-memory cache per Discord instance. No network calls in the shared account lock.
export async function roster(owner,instance){
 const now=Date.now();
 if(owner.cached?.until>now)return owner.cached;
 if(owner.retryAt>now)throw new ApiError(503,'Discord is reconnecting. Please wait.');
 try{
  owner.cached={...await participants(owner.env,instance),until:now+30000};
  return owner.cached;
 }catch(error){
  owner.retryAt=now+5000;
  if(error.status===403||error.status===400)throw error;
  throw new ApiError(503,'Discord is reconnecting. Please wait.');
 }
}

export function limit(owner,key,max,period=60000){
 const now=Date.now();
 owner.windows??=new Map();
 if(owner.windows.size>500)for(const [id,w] of owner.windows)if(w.end<=now)owner.windows.delete(id);
 let window=owner.windows.get(key);
 if(!window||window.end<=now){
  window={end:now+period,n:0};
  owner.windows.set(key,window);
 }
 requireValue(++window.n<=max,429,'Please slow down and try again.');
}

export async function roomAction(owner,room,actor,data){
 const store=owner.ctx.storage;
 requireValue(room.activity,403,'Discord only.');
 const members=(await owner.members()).filter(m=>m.online);
 requireValue(members.some(m=>m.id===actor.id),409,'Reconnect first.');
 const choice=data.choice;
 if(data.action==='pip'){
  requireValue(['classic','mint','berry','sky','gold'].includes(choice),400,'Unknown Pip.');
  const key='member:'+actor.id;
  await store.put(key,{...await store.get(key),pip:choice});
 }else if(data.action==='host'){
  requireValue(room.hostId===actor.id,403,'Only the host can pass the timer.');
  requireValue(members.some(m=>m.id===choice),409,'Choose someone still online.');
  room.hostId=choice;
  const changes={room};
  for(const {online,...m} of await owner.members())changes['member:'+m.id]={...m,isHost:m.id===choice};
  await store.put(changes);
 }else if(data.action==='vote'){
  requireValue(['focus','short','long'].includes(choice),400,'Choose a session.');
  const votes=room.votes?.version===room.version?room.votes:{version:room.version,by:{}};
  votes.by[actor.id]=choice;
  room.votes=votes;
  await store.put('room',room);
 }else if(data.action==='sound'){
  requireValue(room.hostId===actor.id,403,'Only the host sets the room sound.');
  requireValue(['rain','waves','quiet'].includes(choice),400,'Unknown sound.');
  room.sound=choice;
  await store.put('room',room);
 }else throw new ApiError(400,'Unknown room action.');
 await owner.broadcast();
 return {ok:true};
}

export function visibleRoom(room,members){
 const {votes,...safe}=room;
 if(!room.activity)return safe;
 const counts={focus:0,short:0,long:0};
 if(votes?.version===room.version)for(const m of members){
  const vote=votes.by[m.id];
  if(m.online&&Object.hasOwn(counts,vote))counts[vote]++;
 }
 return {...safe,counts};
}
