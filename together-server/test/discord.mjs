import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import {activityOrigin,applicationId} from '../src/discord.js';

const script=(await build({entryPoints:['src/worker.js'],bundle:true,write:false,format:'esm',external:['cloudflare:workers']})).outputFiles[0].text;
const users=['111111111111111111','222222222222222222'];
const load=process.argv.includes('--load');
let outage=false;
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,script,compatibilityDate:'2026-12-01',
 bindings:{BOARD_SHARD_FROM:process.argv.includes('--legacy')?'4102444800000':'0',DISCORD_CLIENT_SECRET:'fake',DISCORD_BOT_TOKEN:'fake'},
 durableObjects:{ACCOUNTS:{className:'TogetherAccounts',useSQLite:true},ROOMS:{className:'TogetherRoom',useSQLite:true}},
 outboundService:async req=>{
  const path=new URL(req.url).pathname,auth=req.headers.get('authorization');
  if(load){
   if(path.endsWith('/oauth2/@me'))return Response.json({application:{id:applicationId},scopes:['identify'],user:{id:auth.slice(7),global_name:'Study'}});
   const instance=path.split('/').pop(),group=Number(instance.slice(2));
   return Response.json({application_id:applicationId,instance_id:instance,location:{guild_id:String(700000000000000000n+BigInt(group))},
    users:Array.from({length:20},(_,i)=>String(400000000000000000n+BigInt(group*20+i)))});
  }
  if(path.endsWith('/oauth2/token'))return Response.json({access_token:'host',scope:'identify'});
  if(path.endsWith('/oauth2/@me'))return Response.json({application:{id:auth==='Bearer wrong'?'wrong':applicationId},scopes:['identify'],
   user:{id:auth==='Bearer host'?users[0]:auth==='Bearer guest'?users[1]:'333333333333333333',global_name:'Test'}});
  assert.equal(auth,'Bot fake');
  if(outage)return new Response('Unavailable',{status:503});
  return Response.json({application_id:applicationId,instance_id:path.split('/').pop(),location:{guild_id:path.endsWith('i-other')?users[1]:users[0]},users});
 }
}));
const base='https://local/api/discord';
async function request(path,data,token,status=200,origin=activityOrigin){
 const response=await mf.dispatchFetch(base+path,{method:data?'POST':'GET',headers:{Origin:origin,...load&&{'CF-Connecting-IP':'192.0.2.'+Number(BigInt(data?.accessToken||1)%200n+1n)},...token&&{Authorization:'Bearer '+token}},body:JSON.stringify(data)});
 const value=await response.json();
 assert.equal(response.status,status,path+' '+JSON.stringify(value));
 return value;
}
async function simulate(){
 const sockets=[],started=Date.now(),times=[];
 const groups=await Promise.all(Array.from({length:10},async(_,group)=>{
  const people=[];
  for(let i=0;i<20;i++){
   const t=Date.now();
   const session=await request('/session',{accessToken:String(400000000000000000n+BigInt(group*20+i)),instance:'i-'+group});
   const room='/rooms/'+session.roomId;
   const {ticket}=await request(room+'/socket-ticket',{},session.token);
   const ws=(await mf.dispatchFetch(base+room+'/socket?ticket='+ticket,{headers:{Upgrade:'websocket',Origin:activityOrigin}})).webSocket;
   ws.accept();sockets.push(ws);
   await request(room+'/rank',{action:'join'},session.token);
   people.push(session);times.push(Date.now()-t);
  }
  return people;
 }));
 assert.equal(sockets.length,200);
 await Promise.all(groups.map(async group=>{
  const host=group[0],room='/rooms/'+host.roomId;
  const state=await request(room,undefined,host.token);
  assert.equal(state.members.filter(m=>m.online).length,20);
  await request(room+'/control',{action:'start',version:state.room.version},host.token);
  await Promise.all(group.map(s=>request(room+'/rank',{action:'pulse'},s.token)));
  const board=await request(room+'/rank',{action:'read'},host.token);
  assert.equal(board.count,20);
 }));
 times.sort((a,b)=>a-b);
 console.log('200 participants across 10 rooms verified in',Date.now()-started,'ms. Local join+socket+rank p95',times[189],'ms');
 for(const ws of sockets)ws.close();
}
try{
 if(load)await simulate();
 else{
 await request('/token',{code:'fake'},null,403,'https://stillroom.nullstudio.org');
 const {access_token}=await request('/token',{code:'fake'});
 const login=(accessToken,instance='i-room',status=200)=>request('/session',{accessToken,instance},null,status);
 await login('wrong','i-room',403);
 await login('outsider','i-room',403);
 const host=await login(access_token),guest=await login('guest'),other=await login('host','i-other');
 assert.equal(host.user.id,other.user.id);
 assert.equal(host.roomId,guest.roomId);
 assert.notEqual(host.roomId,other.roomId);
 const room='/rooms/'+host.roomId;
 await request(room,undefined,other.token,403);
 await request('/rooms',undefined,host.token,404);
 await request(room+'/invite',{},host.token,403);
 await request('/../me',undefined,host.token,403,'https://stillroom.nullstudio.org');
 await request('/../me',undefined,host.token,403,'');
 const state=await request(room,undefined,guest.token);
 assert.equal(state.members.length,2);
 const command={version:state.room.version,action:'start'};
 await request(room+'/control',command,guest.token,403);
 await request(room+'/control',command,host.token);
 assert.equal((await request(room,undefined,guest.token)).room.running,true);
 await request(room+'/chat',{id:crypto.randomUUID(),text:'Hello'},host.token,403);
 assert.ok(!('chat' in state));
 const {ticket}=await request(room+'/socket-ticket',{},guest.token);
 const ws=(await mf.dispatchFetch(base+room+'/socket?ticket='+ticket,{headers:{Upgrade:'websocket',Origin:activityOrigin}})).webSocket;
 const firstPacket=new Promise(resolve=>ws.addEventListener('message',e=>resolve(JSON.parse(e.data)),{once:true}));
 ws.accept();
 assert.ok(!('chat' in await firstPacket));
 await request(room+'/social',{action:'pip',choice:'mint'},guest.token);
 await request(room+'/social',{action:'vote',choice:'short'},guest.token);
 await request(room+'/social',{action:'vote',choice:'short'},guest.token);
 const changed=await request(room,undefined,guest.token);
 assert.equal(changed.room.counts.short,1);
 assert.ok(!changed.room.votes);
 assert.equal(changed.members.find(m=>m.id===guest.user.id).pip,'mint');
 await request(room+'/social',{action:'sound',choice:'rain'},guest.token);
 assert.equal((await request(room,undefined,guest.token)).room.sound,'rain');
 const board=action=>request(room+'/rank',{action,total:99999999,guild:users[1]},guest.token);
 assert.equal((await board('read')).joined,false);
 assert.equal((await board('join')).total,0);
 await new Promise(resolve=>setTimeout(resolve,120));
 await board('pulse');
 const score=await request(room+'/rank',{action:'read'},host.token);
 assert.equal(score.count,1);
 assert.ok(score.total>=100&&score.total<30000);
 assert.equal((await request('/rooms/'+other.roomId+'/rank',{action:'read'},other.token)).count,0);
 assert.equal((await board('remove')).count,0);
 console.log('Verified server isolation, opt-in, clock and removal.');
 const second=(await request(room+'/socket-ticket',{},host.token)).ticket;
 const hostWs=(await mf.dispatchFetch(base+room+'/socket?ticket='+second,{headers:{Upgrade:'websocket',Origin:activityOrigin}})).webSocket;
 hostWs.accept();
 await request(room+'/social',{action:'sound',choice:'rain'},host.token,403);
 await request(room+'/social',{action:'host',choice:host.user.id},guest.token);
 await request(room+'/social',{action:'host',choice:guest.user.id},guest.token,403);
 await request(room+'/social',{action:'sound',choice:'waves'},host.token);
 await request(room+'/leave',{},host.token);
 await request(room,undefined,host.token,401);
 assert.equal((await request(room,undefined,guest.token)).room.hostId,guest.user.id);
 await board('join');
 const profile=await request(room+'/account',{action:'export'},guest.token);
 assert.equal(profile.discordId,users[1]);assert.equal(profile.scores.length,1);assert.ok(!profile.token);
 await request(room+'/account',{action:'delete'},guest.token,400);
 await request(room+'/account',{action:'delete',confirm:'DELETE'},guest.token);
 await request(room,undefined,guest.token,401);
 const fresh=await login('guest');
 assert.notEqual(fresh.user.id,guest.user.id);
 assert.equal((await request(room+'/rank',{action:'read'},fresh.token)).count,0);
 outage=true;
 await login('guest','i-room',503);
 outage=false;
 console.log('Room voting, Pip, audio, privacy, host transfer and provider error checks passed.');
 ws.close();
 console.log('Discord sign-in, isolation, shared timer, chat exclusion, socket and handover passed.');
 }
}finally{await mf.dispose();}
