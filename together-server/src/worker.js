import {limit,roster,roomAction,visibleRoom} from './activity.js';
import {initRanks,ranks,monday} from './rank.js';
import {activityOrigin, exchange, identity, participants, authorizeRoom} from './discord.js';
import {allowedOrigin} from './origin.js';
import {DurableObject} from 'cloudflare:workers';
import bcrypt from 'bcryptjs';
import {ApiError,requireValue,text,username,password,json,body,digest,randomToken,safeEqual,uuidPattern,roomSnapshot,controlRoom} from './core.js';
import {initChatTables,readRoomChat,saveRoomChat} from './chat-store.js';

const SESSION_MS=12*60*60*1000;
function accounts(env,key='stillroom-accounts-v1'){return env.ACCOUNTS.get(env.ACCOUNTS.idFromName(key));}
// Finish the existing UTC leaderboard week in its original database.
function board(env,guild){
 return Date.now()<Number(env.BOARD_SHARD_FROM??Date.UTC(2026,11,21))?accounts(env):accounts(env,'board:'+guild);
}
async function verified(env,sessionHash){
 const session=await call(accounts(env),'/session',{sessionHash});
 if(session.activityRoom){
  const current=await call(accounts(env,'roster:'+session.activityRoom),'/roster',{instance:session.instance});
  requireValue(current.ids.includes(session.discordId),401,'You left this Discord Activity.');
  session.guild=current.guild;
 }
 return session;
}
async function manage(env,session,action){
 const uid=session.user.id;
 const profile=await call(accounts(env),'/profile',{uid,discordId:session.discordId});
 const scores=[];
 for(const guild of profile.guilds){
  const entry=await call(board(env,guild),'/record',{uid,guild,action});
  if(entry.week)scores.push(entry);
 }
 if(action==='export')return {profile:profile.user,discordId:session.discordId,scores};
 const removed=await call(accounts(env),'/erase',{uid,discordId:session.discordId});
 for(const id of removed.rooms)await call(roomStub(env,id,true),'/forget',{uid}).catch(()=>console.warn('Room cleanup deferred'));
 return {deleted:true};
}
function roomStub(env,id,activity=false){requireValue(uuidPattern.test(id),400,'Invalid room.');return env.ROOMS.get(env.ROOMS.idFromName(activity?'discord:'+id:id));}
async function call(stub,path,data={}){const response=await stub.fetch(new Request('https://internal'+path,{method:'POST',body:JSON.stringify(data)}));const result=await response.json();if(!response.ok)throw new ApiError(response.status,result.error||'The server could not complete this request.');return result;}
function bearer(request){const match=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization')||'');requireValue(match,401,'Please sign in.');return match[1];}

export default {async fetch(request,env){
 const start=Date.now();
 const response=await serve(request,env);
 const action=new URL(request.url).pathname.split('/').pop();
 if(response.status>=400||Math.random()<.05)console.log(JSON.stringify({
  event:'together',action:['token','session','socket','control','rank','leave','social','account'].includes(action)?action:'other',
  status:response.status,ms:Date.now()-start
 }));
 return response;
}};
async function serve(request,env){
 const origin=request.headers.get('Origin'),url=new URL(request.url),activity=url.pathname.startsWith('/api/discord/'),originEnabled=activity?(!origin||origin===activityOrigin):allowedOrigin(origin,env,{owner:url.pathname.startsWith('/api/admin/')});
 const cors={'Vary':'Origin','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'600','X-Content-Type-Options':'nosniff'};
 if(origin&&originEnabled)cors['Access-Control-Allow-Origin']=origin;
 try{
  requireValue(originEnabled,403,'This Stillroom address is not enabled for the beta.');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(url.pathname==='/api/health')return json({ok:true,service:'Stillroom Together',storage:'sqlite-durable-objects',features:{roomChat:true}},200,cors);
  requireValue(url.pathname.startsWith('/api/'),404,'Not found.');
  let result;
  if(activity){
   if(url.pathname==='/api/discord/token'||url.pathname==='/api/discord/session'){
    requireValue(request.method==='POST',405,'Use POST.');
    const data=await body(request);
    const ip=await digest(request.headers.get('CF-Connecting-IP')||'local');
    await call(accounts(env,'limits:'+ip.slice(0,2)),'/discord/rate',{ip});
    if(url.pathname.endsWith('/token'))return json(await exchange(env,data.code),200,cors);
    const profile=await identity(env,data.accessToken,data.instance);
    await call(accounts(env,'roster:'+profile.roomId),'/invalidate');
    const session=await call(accounts(env),'/discord/register',profile);
    const actor={id:session.user.id,name:session.user.name};
    await call(roomStub(env,profile.roomId,true),'/activity-join',{id:profile.roomId,actor});
    return json(session,200,cors);
   }
   requireValue(url.pathname.startsWith('/api/discord/rooms/'),404,'Unknown Activity route.');
   url.pathname=url.pathname.replace('/api/discord/','/api/');
  }
  if(url.pathname==='/api/admin/keys'||url.pathname==='/api/admin/reset-password'){
   requireValue(request.method==='POST',405,'Use POST.');
   requireValue(env.ADMIN_TOKEN?.length>=32&&safeEqual(request.headers.get('Authorization'),'Bearer '+env.ADMIN_TOKEN),403,'Owner authorization required.');
   result=await call(accounts(env),url.pathname.endsWith('keys')?'/admin/keys':'/admin/reset-password',await body(request));
  }else if(['/api/beta/unlock','/api/auth/register','/api/auth/login'].includes(url.pathname)){
   requireValue(request.method==='POST',405,'Use POST.');
   const data=await body(request);data.ip=await digest(request.headers.get('CF-Connecting-IP')||'local');
   result=await call(accounts(env),url.pathname.replace('/api',''),data);
  }else{
   const socketMatch=/^\/api\/rooms\/([^/]+)\/socket$/.exec(url.pathname);
   if(socketMatch){requireValue((activity||origin)&&originEnabled,403,'An approved browser origin is required.');return await roomStub(env,socketMatch[1],activity).fetch(new Request('https://internal/socket?ticket='+encodeURIComponent(url.searchParams.get('ticket')||''),{headers:{Upgrade:request.headers.get('Upgrade')||''}}));}
   const sessionHash=await digest(bearer(request));
   const session=await verified(env,sessionHash);
   authorizeRoom(session,activity,url.pathname);
   if(activity&&url.pathname.endsWith('/account')){
    requireValue(request.method==='POST',405,'Use POST.');
    const {action,confirm}=await body(request);
    requireValue(action==='export'||(action==='delete'&&confirm==='DELETE'),400,'Confirm deletion first.');
    return json(await manage(env,session,action),200,cors);
   }
   if(activity&&url.pathname.endsWith('/social')){
    requireValue(request.method==='POST',405,'Use POST.');
    const {action,choice}=await body(request);
    const actor={id:session.user.id,sessionHash};
    return json(await call(roomStub(env,session.activityRoom,true),'/social',{actor,action,choice}),200,cors);
   }
   if(activity&&url.pathname.endsWith('/rank')){
    requireValue(session.guild,403,'Join from a Discord server.');
    requireValue(request.method==='POST',405,'Use POST.');
    const {action}=await body(request);
    const {room}=await call(roomStub(env,session.activityRoom,true),'/presence',{actor:{id:session.user.id,sessionHash}});
    if(action==='join')await call(accounts(env),'/enroll',{uid:session.user.id,guild:session.guild,discordId:session.discordId});
    return json(await call(board(env,session.guild),'/discord/rank',{guild:session.guild,user:session.user,action,room}),200,cors);
   }
   if(url.pathname==='/api/me'){requireValue(request.method==='GET',405,'Use GET.');result={user:session.user,expiresAt:session.expiresAt};}
   else if(url.pathname==='/api/auth/logout'){requireValue(request.method==='POST',405,'Use POST.');result=await call(accounts(env),'/logout',{sessionHash});}
   else if(url.pathname==='/api/activate'){requireValue(request.method==='POST',405,'Use POST.');result=await call(accounts(env),'/activate',{...(await body(request)),sessionHash});}
   else{
    requireValue(session.user.active,403,'Activate your Together account first.');
    const actor={id:session.user.id,name:session.user.name,sessionHash,expiresAt:session.expiresAt};
    if(url.pathname==='/api/rooms'&&request.method==='GET'){
     const list=await call(accounts(env),'/rooms',{userId:actor.id});const rooms=[];
     for(const id of list.ids){try{rooms.push((await call(roomStub(env,id),'/state',{actor})).room);}catch(error){if(error.status!==404&&error.status!==403)throw error;}}
     result={rooms};
    }else if(url.pathname==='/api/rooms'&&request.method==='POST'){
     const data=await body(request);const list=await call(accounts(env),'/rooms',{userId:actor.id});requireValue(list.ids.length<30,409,'Your account has reached the beta room limit.');
     const id=crypto.randomUUID();result=await call(roomStub(env,id),'/create',{id,name:data.name,actor,minutes:data.minutes});await call(accounts(env),'/rooms/add',{userId:actor.id,id});
    }else if(url.pathname==='/api/rooms/join'&&request.method==='POST'){
     const data=await body(request),invite=text(data.invite,200),[id,secret]=invite.split('.');requireValue(uuidPattern.test(id)&&/^[a-f0-9]{64}$/.test(secret||''),400,'This invite link is invalid.');
     const list=await call(accounts(env),'/rooms',{userId:actor.id});requireValue(list.ids.includes(id)||list.ids.length<30,409,'Your account has reached the beta room limit.');
     result=await call(roomStub(env,id),'/join',{actor,secret});await call(accounts(env),'/rooms/add',{userId:actor.id,id});
    }else{
     const match=/^\/api\/rooms\/([^/]+)(?:\/(control|invite|socket-ticket|leave|chat))?$/.exec(url.pathname);requireValue(match,404,'Not found.');
     const [,id,action]=match;requireValue(request.method===(action?'POST':'GET'),405,'Unsupported method.');
     result=await call(roomStub(env,id,activity),'/'+({control:'control',invite:'invite','socket-ticket':'ticket',leave:'leave',chat:'chat'}[action]||'state'),{...(action?await body(request):{}),actor});
     if(action==='leave'&&activity)await call(accounts(env),'/logout',{sessionHash});
     else if(action==='leave')await call(accounts(env),'/rooms/remove',{userId:actor.id,id});
    }
   }
  }
  return json(result,200,cors);
 }catch(error){if(!(error instanceof ApiError))console.error('Together request failed');return json({error:error instanceof ApiError?error.message:'The server could not complete this request.'},error.status||500,cors);}
}

export class TogetherAccounts extends DurableObject {
 constructor(ctx,env){super(ctx,env);this.ctx=ctx;this.env=env;initRanks(ctx.storage.sql);}
 async fetch(request){return this.ctx.blockConcurrencyWhile(async()=>{try{return json(await this.handle(new URL(request.url).pathname,await body(request)));}catch(error){return json({error:error.status?error.message:'Account request failed.'},error.status||500);}});}
 async rate(scope,max=10,period=600000){const key='rate:'+scope,now=Date.now(),entry=await this.ctx.storage.get(key)||{count:0,end:now+period};if(entry.end<=now){entry.count=0;entry.end=now+period;}requireValue(entry.count<max,429,'Too many attempts. Please wait before trying again.');entry.count++;await this.ctx.storage.put(key,entry);if(!await this.ctx.storage.getAlarm())await this.ctx.storage.setAlarm(now+3600000);}
 async session(hash){const session=await this.ctx.storage.get('session:'+hash);requireValue(session&&session.expiresAt>Date.now(),401,'Your session has expired. Please sign in again.');if(session.activityRoom){
   const user=await this.ctx.storage.get('discord:'+session.discordId);
   requireValue(user,401,'Sign in again in Discord.');
   return {user:{id:user.id,name:user.name,active:true},expiresAt:session.expiresAt,activityRoom:session.activityRoom,instance:session.instance,discordId:session.discordId};
  }
  const user=await this.ctx.storage.get('user:'+session.userId);requireValue(user,401,'Please sign in again.');const activation=user.activationHash?await this.ctx.storage.get('key:'+user.activationHash):null;return{user:{id:user.id,username:user.username,name:user.name,active:!!activation&&!activation.revoked},expiresAt:session.expiresAt};}
 async newSession(user){const token=randomToken(),expiresAt=Date.now()+SESSION_MS;await this.ctx.storage.put('session:'+await digest(token),{userId:user.id,expiresAt});return {token,...await this.session(await digest(token))};}
 async handle(path,data){
  const store=this.ctx.storage,now=Date.now();
  if(path==='/batch'){
   const keys=data.hashes.map(hash=>'session:'+hash);
   const sessions=await store.get(keys);
   return keys.map(key=>{const s=sessions.get(key);return s?.activityRoom&&s.expiresAt>now?{activityRoom:s.activityRoom,instance:s.instance,discordId:s.discordId}:null;});
  }
  if(path==='/invalidate'){this.cached=null;this.retryAt=0;return {ok:true};}
  if(path==='/roster')return roster(this,data.instance);
  if(path==='/discord/rank'){
   limit(this,data.user.id,60);
   if(data.action==='join'&&!await store.getAlarm())await store.setAlarm(monday(now)+604800000);
   return store.transactionSync(()=>ranks(store.sql,data));
  }
  if(path==='/record'){
   const {uid,guild}=data;
   const item=store.sql.exec('SELECT guild,week,total FROM focus_week WHERE uid=? AND guild=? AND week=?',uid,guild,monday(now)).toArray()[0];
   if(data.action==='delete'){
    store.sql.exec('DELETE FROM focus_week WHERE uid=? AND guild=?',uid,guild);
    store.sql.exec('DELETE FROM focus_day WHERE uid=? AND guild=?',uid,guild);
   }
   return {...item,days:store.sql.exec('SELECT day,ms FROM focus_day WHERE uid=? AND guild=?',uid,guild).toArray()};
  }
  if(['/profile','/erase','/enroll'].includes(path)){
   const {uid,discordId}=data,key='discord:'+discordId,user=await store.get(key);
   requireValue(user&&user.id===uid,401,'Session ended.');
   if(path==='/enroll'){
    store.sql.exec('INSERT OR REPLACE INTO enrolled VALUES (?,?,?)',uid,data.guild,monday(now));
    return {ok:true};
   }
   if(path==='/profile'){
    limit(this,'export:'+uid,10);
    const guilds=store.sql.exec('SELECT guild FROM enrolled WHERE uid=? AND week=? UNION SELECT guild FROM focus_week WHERE uid=? AND week=?',uid,monday(now),uid,monday(now)).toArray().map(row=>row.guild);
    return {user,guilds};
   }
   const rooms=new Set();
   for(const [k,v] of await store.list({prefix:'session:'}))if(v.discordId===discordId){
    rooms.add(v.activityRoom);
    await store.delete(k);
   }
   store.sql.exec('DELETE FROM enrolled WHERE uid=?',uid);
   await store.delete(key);
   return {rooms:[...rooms]};
  }
  if(path==='/discord/rate'){await this.rate('discord:'+data.ip,180,60000);return {ok:true};}
  if(path==='/discord/register'){
   const key='discord:'+data.discordId,previous=await store.get(key);
   const user={id:previous?.id||crypto.randomUUID(),name:data.name};
   const token=randomToken(),expiresAt=now+SESSION_MS;
   await store.put({[key]:user,['session:'+await digest(token)]:{discordId:data.discordId,activityRoom:data.roomId,instance:data.instance,expiresAt}});
   if(!await store.getAlarm())await store.setAlarm(now+3600000);
   return {user:{...user,active:true},token,expiresAt,roomId:data.roomId,server:!!data.guild};
  }
  if(path==='/admin/keys'){
   if(data.revoke){const key=await store.get('key:'+data.revoke);requireValue(key,404,'Key not found.');key.revoked=true;await store.put('key:'+data.revoke,key);return{revoked:true};}
   requireValue(['beta','activation'].includes(data.kind),400,'Choose beta or activation.');const uses=Number(data.uses||1),days=Number(data.days||30);requireValue(Number.isInteger(uses)&&uses>=1&&uses<=100&&Number.isInteger(days)&&days>=1&&days<=365,400,'Use 1–100 uses and 1–365 days.');
   const key=(data.kind==='beta'?'STB-':'STA-')+randomToken(),id=await digest(key);await store.put('key:'+id,{kind:data.kind,uses,used:0,expiresAt:now+days*86400000,revoked:false,createdAt:now});return{key,id,kind:data.kind,uses,expiresAt:now+days*86400000};
  }
  if(path==='/admin/reset-password'){
   const name=username(data.username),userId=await store.get('name:'+name);requireValue(userId,404,'Account not found.');const user=await store.get('user:'+userId);user.passwordHash=await bcrypt.hash(password(data.password),12);await store.put('user:'+userId,user);const sessions=await store.list({prefix:'session:'});for(const[key,s]of sessions)if(s.userId===userId)await store.delete(key);return{reset:true};
  }
  if(path==='/beta/unlock'){
   await this.rate('beta:'+data.ip);
   const code=text(data.code,100);
   requireValue(!code.startsWith('STA-'),400,'This is an activation key. Enter your STB- invitation code here, then use the activation key after registration.');
   const hash=await digest(code),key=await store.get('key:'+hash);requireValue(key?.kind==='beta'&&!key.revoked&&key.expiresAt>now&&key.used<key.uses,403,'That beta invitation code is invalid, expired or already used.');const token=randomToken();await store.put('admission:'+await digest(token),{keyHash:hash,expiresAt:now+1800000});return{admission:token,expiresAt:now+1800000};
  }
  if(path==='/auth/register'){
   await this.rate('register:'+data.ip,5,3600000);const admissionHash=await digest(text(data.admission,80)),admission=await store.get('admission:'+admissionHash);requireValue(admission&&admission.expiresAt>now,403,'Enter a beta invitation code first.');const key=await store.get('key:'+admission.keyHash);requireValue(key&&!key.revoked&&key.expiresAt>now&&key.used<key.uses,403,'This beta invitation is no longer available.');
   const name=username(data.username),nameLabel=text(data.name,40);requireValue(nameLabel.length>=1,400,'Enter a display name.');requireValue(!await store.get('name:'+name),409,'That username is already taken.');const hash=await bcrypt.hash(password(data.password),12),user={id:crypto.randomUUID(),username:name,name:nameLabel,passwordHash:hash,createdAt:now};key.used++;
   await store.put({['user:'+user.id]:user,['name:'+name]:user.id,['key:'+admission.keyHash]:key});await store.delete('admission:'+admissionHash);return await this.newSession(user);
  }
  if(path==='/auth/login'){
   await this.rate('login:'+data.ip);const name=username(data.username),candidate=password(data.password);await this.rate('login-name:'+await digest(name),20,3600000);const id=await store.get('name:'+name),user=id?await store.get('user:'+id):null;
   // Run the same work for unknown usernames to avoid revealing registered accounts.
   const valid=await bcrypt.compare(candidate,user?.passwordHash||'$2b$12$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');requireValue(user&&valid,401,'Username or password is incorrect.');return await this.newSession(user);
  }
  if(path==='/session')return await this.session(data.sessionHash);
  if(path==='/logout'){await store.delete('session:'+data.sessionHash);return{ok:true};}
  if(path==='/activate'){
   const session=await this.session(data.sessionHash);await this.rate('activate:'+session.user.id);const hash=await digest(text(data.key,100)),key=await store.get('key:'+hash),user=await store.get('user:'+session.user.id);
   if(user.activationHash===hash&&key&&!key.revoked)return{user:session.user};
   requireValue(!session.user.active,409,'Your account is already activated.');requireValue(key?.kind==='activation'&&!key.revoked&&key.expiresAt>now&&key.used<key.uses,403,'That activation key is invalid, expired or already used.');user.activationHash=hash;key.used++;await store.put({['user:'+user.id]:user,['key:'+hash]:key});return await this.session(data.sessionHash);
  }
  if(path==='/rooms')return{ids:(await store.get('rooms:'+data.userId))||[]};
  if(path==='/rooms/add'||path==='/rooms/remove'){const ids=new Set(await store.get('rooms:'+data.userId)||[]);if(path.endsWith('add'))ids.add(data.id);else ids.delete(data.id);await store.put('rooms:'+data.userId,[...ids]);return{ok:true};}
  throw new ApiError(404,'Not found.');
 }
 async alarm(){const now=Date.now();
  this.ctx.storage.sql.exec('DELETE FROM focus_day WHERE day<?',monday(now)/86400000);
  this.ctx.storage.sql.exec('DELETE FROM enrolled WHERE week<?',monday(now));
  this.ctx.storage.sql.exec('DELETE FROM focus_week WHERE week<?',monday(now));for(const prefix of ['rate:','session:','admission:']){const list=await this.ctx.storage.list({prefix});for(const[key,value]of list)if((value.end||value.expiresAt)<=now)await this.ctx.storage.delete(key);}if((await this.ctx.storage.list({limit:1})).size)await this.ctx.storage.setAlarm(now+3600000);
  else if(this.ctx.storage.sql.exec('SELECT 1 FROM focus_week LIMIT 1').toArray().length)await this.ctx.storage.setAlarm(monday(now)+604800000);
 }
}

export class TogetherRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);this.ctx=ctx;this.env=env;
  ctx.blockConcurrencyWhile(async()=>initChatTables(ctx.storage));
 }
 async fetch(request){return this.ctx.blockConcurrencyWhile(()=>this.handleRequest(request));}
 async member(actor){requireValue(actor?.id,401,'Please sign in.');requireValue(await this.ctx.storage.get('member:'+actor.id),403,'Join this room using an invite first.');}
 async members(){const members=await this.ctx.storage.list({prefix:'member:'}),online=new Set(this.ctx.getWebSockets().filter(ws=>ws.readyState===1).map(ws=>ws.deserializeAttachment()?.id));return [...members.values()].map(m=>({...m,online:online.has(m.id)}));}
 history(){return readRoomChat(this.ctx.storage);}
 async packet(includeChat=false){const room=await this.ctx.storage.get('room'),members=await this.members();return{type:'state',room:roomSnapshot(visibleRoom(room,members)),members,...(includeChat&&!room.activity?{chat:this.history()}: {})};}
 async handOver(){
  const store=this.ctx.storage,room=await store.get('room');
  if(!room?.activity)return;
  const members=await this.members(),next=members.find(m=>m.online);
  if(!next||members.some(m=>m.id===room.hostId&&m.online))return;
  room.hostId=next.id;
  const changes={room};
  for(const {online,...member} of members)changes['member:'+member.id]={...member,isHost:member.id===next.id};
  await store.put(changes);
 }
 async broadcast(payload){
  await this.handOver();
  const sockets=this.ctx.getWebSockets().filter(ws=>ws.readyState===1),authorized=new Map();
  if(!sockets.length)return;
  const hashes=[...new Set(sockets.map(ws=>ws.deserializeAttachment()?.sessionHash))];
  try{
   if((await this.ctx.storage.get('room'))?.activity){
    if(Math.random()<.05)console.log(JSON.stringify({event:'room_sample',connections:sockets.length}));
    const sessions=await call(accounts(this.env),'/batch',{hashes});
    const first=sessions.find(Boolean);
    if(first){
     const roster=await call(accounts(this.env,'roster:'+first.activityRoom),'/roster',{instance:first.instance});
     sessions.forEach((s,i)=>authorized.set(hashes[i],!!s&&s.activityRoom===first.activityRoom&&roster.ids.includes(s.discordId)));
    }
   }else await Promise.all(hashes.map(async hash=>{
    try{const s=await call(accounts(this.env),'/session',{sessionHash:hash});authorized.set(hash,s.user.active);}
    catch(error){if(error.status!==401)throw error;}
   }));

  }catch(error){
   if(error.status!==403&&error.status!==401){
    // Never send unverified state. Let existing sockets wait for the next verified snapshot.
    for(const ws of sockets)try{ws.send(JSON.stringify({type:'retry'}));}catch{}
    return;
   }
  }
  const packet=JSON.stringify(payload||await this.packet());
  for(const ws of sockets)try{if(authorized.get(ws.deserializeAttachment()?.sessionHash))ws.send(packet);else ws.close(1008,'Sign in with an activated account again.');}catch{try{ws.close(1011,'Reconnect to the room.');}catch{}}
 }
 async handleRequest(request){try{
  const url=new URL(request.url),store=this.ctx.storage;
  if(url.pathname==='/socket'){
   requireValue(request.headers.get('Upgrade')?.toLowerCase()==='websocket',426,'Use WebSocket.');
   const hash=await digest(url.searchParams.get('ticket')||'');let ticket;
   await store.transaction(async tx=>{ticket=await tx.get('ticket:'+hash);requireValue(ticket&&ticket.ticketExpires>Date.now(),401,'This connection ticket has expired.');await tx.delete('ticket:'+hash);});
   const session=await verified(this.env,ticket.sessionHash);requireValue(session.user.active,403,'Your activation is no longer valid.');await this.member(ticket);
   requireValue(this.ctx.getWebSockets().length<90,429,'This room has too many connections.');const pair=new WebSocketPair(),[client,server]=Object.values(pair);this.ctx.acceptWebSocket(server);server.serializeAttachment(ticket);server.send(JSON.stringify(await this.packet(true)));await this.broadcast();return new Response(null,{status:101,webSocket:client});
  }
  const data=await body(request),{actor}=data;
  if(url.pathname==='/forget'){
   const existing=await store.get('room');
   if(!existing?.activity)return json({ok:true});
   await store.delete('member:'+data.uid);
   if(existing.votes?.by)delete existing.votes.by[data.uid];
   if(existing.hostId===data.uid)existing.hostId=null;
   await store.put('room',existing);
   for(const ws of this.ctx.getWebSockets())if(ws.deserializeAttachment()?.id===data.uid)ws.close(1008,'Account removed.');
   await this.broadcast();
   return json({ok:true});
  }
  if(url.pathname==='/activity-join'){
   const existing=await store.get('room');
   const room=existing||{id:data.id,name:'Discord study room',activity:true,hostId:actor.id,mode:'focus',focusMinutes:25,breakMinutes:5,remainingMs:1500000,endsAt:null,elapsedMs:0,startedAt:null,version:1,updatedAt:Date.now()};
   requireValue(room.activity&&room.id===data.id,403,'Invalid Activity.');
   const members=await this.members();
   for(const member of members)if(!member.online && member.joined<Date.now()-60000)await store.delete('member:'+member.id);
   const current=await this.members();
   requireValue(current.length<30||current.some(m=>m.id===actor.id),409,'This room is full.');
   if(!current.some(m=>m.id===room.hostId))room.hostId=actor.id;
   const previous=await store.get('member:'+actor.id);
   await store.put({room,['member:'+actor.id]:{id:actor.id,name:actor.name,isHost:actor.id===room.hostId,pip:previous?.pip||'classic',joined:Date.now()}});
   if(!await store.getAlarm())await store.setAlarm(Date.now()+86400000);
   return json({ok:true});
  }
  if(url.pathname==='/create'){
   requireValue(!await store.get('room'),409,'Room already exists.');const name=text(data.name,60);requireValue(name,400,'Name your room.');const minutes=data.minutes===25?25:50;
   const room={id:data.id,name,hostId:actor.id,mode:'focus',focusMinutes:minutes,breakMinutes:minutes/5,remainingMs:minutes*60000,endsAt:null,elapsedMs:0,startedAt:null,version:1,updatedAt:Date.now()};await store.put({room,['member:'+actor.id]:{id:actor.id,name:actor.name,isHost:true}});return json({room:roomSnapshot(room)});
  }
  let room=await store.get('room');requireValue(room,404,'Room not found.');
  if(url.pathname==='/join'){
   const invite=await store.get('invite');requireValue(invite&&invite.expiresAt>Date.now()&&safeEqual(invite.hash,await digest(data.secret)),403,'This room invite has expired or was replaced.');
   const members=await store.list({prefix:'member:'});requireValue(members.has('member:'+actor.id)||members.size<30,409,'This beta room is full (30 people).');await store.put('member:'+actor.id,{id:actor.id,name:actor.name,isHost:actor.id===room.hostId});await this.broadcast();return json({room:roomSnapshot(visibleRoom(room,await this.members()))});
  }
  await this.member(actor);
  if(room.activity){
   limit(this,actor.id,120);
   if(url.pathname==='/social'||url.pathname==='/control')limit(this,'changes:'+actor.id,20,10000);
   if(url.pathname==='/social')return json(await roomAction(this,room,actor,data));
  }
  if(url.pathname==='/presence'){
   const connected=this.ctx.getWebSockets().some(ws=>ws.readyState===1&&ws.deserializeAttachment()?.sessionHash===actor.sessionHash);
   return json({room:connected&&room.activity?room:null});
  }
  if(url.pathname==='/state')return json(await this.packet(true));
  if(url.pathname==='/chat'){
   requireValue(!room.activity,403,'Use Discord chat in this Activity.');
   const {message,created}=saveRoomChat(store,data,actor);
   if(created)await this.broadcast({type:'chat',roomId:room.id,message});return json({message});
  }
  if(url.pathname==='/ticket'){
   const tickets=await store.list({prefix:'ticket:'});for(const[key,t]of tickets)if(t.ticketExpires<Date.now())await store.delete(key);requireValue(tickets.size<120,429,'Please wait before reconnecting.');const ticket=randomToken();await store.put('ticket:'+await digest(ticket),{...actor,ticketExpires:Date.now()+30000});return json({ticket});
  }
  if(url.pathname==='/leave'){
   requireValue(room.activity||actor.id!==room.hostId,409,'The host keeps this room. Use Back to rooms to leave the session.');await store.delete('member:'+actor.id);for(const ws of this.ctx.getWebSockets())if(ws.deserializeAttachment()?.id===actor.id)ws.close(1000,'Left room.');await this.broadcast();return json({ok:true});
  }
  requireValue(actor.id===room.hostId,403,'Only the host can change the timer or invite link.');
  if(url.pathname==='/invite'){const secret=randomToken(),expiresAt=Date.now()+7*86400000;await store.put('invite',{hash:await digest(secret),expiresAt});return json({invite:room.id+'.'+secret,expiresAt});}
  if(url.pathname==='/control'){
   await store.transaction(async tx=>{room=controlRoom(await tx.get('room'),data);await tx.put('room',room);if(room.endsAt)await tx.setAlarm(room.endsAt);else if(room.activity)await tx.setAlarm(Date.now()+86400000);else await tx.deleteAlarm();});await this.broadcast();return json({room:roomSnapshot(room)});
  }
  throw new ApiError(404,'Not found.');
 }catch(error){return json({error:error.status?error.message:'The room could not complete this request.'},error.status||500);}}
 async webSocketMessage(ws,message){const actor=ws.deserializeAttachment();if(!actor||actor.expiresAt<Date.now()){ws.close(1008,'Sign in again.');return;}if(!actor.messageWindow||actor.messageWindow<Date.now()-60000){actor.messageWindow=Date.now();actor.messageCount=0;}actor.messageCount++;ws.serializeAttachment(actor);if(actor.messageCount>10){ws.close(1008,'Too many messages.');return;}if(message==='ping')ws.send('pong');else ws.close(1008,'This connection only receives room updates.');}
 async webSocketClose(ws,code){try{ws.close(code===1006?1000:code,'Disconnected.');}catch{}await this.broadcast();}
 async webSocketError(ws){try{ws.close(1011,'Reconnect.');}catch{}}
 async alarm(){const room=await this.ctx.storage.get('room');if(room?.activity){
   if(!this.ctx.getWebSockets().length&&!room.endsAt){await this.ctx.storage.deleteAll();return;}
   await this.ctx.storage.setAlarm(Date.now()+86400000);
  }
  if(room?.endsAt&&room.endsAt<=Date.now()){room.remainingMs=0;room.endsAt=null;room.version++;room.updatedAt=Date.now();await this.ctx.storage.put('room',room);await this.broadcast();}}
}
