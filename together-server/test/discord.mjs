import assert from 'node:assert/strict';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {build} from 'esbuild';
import {activityOrigin,applicationId} from '../src/discord.js';

const script=(await build({entryPoints:['src/worker.js'],bundle:true,write:false,format:'esm',external:['cloudflare:workers']})).outputFiles[0].text;
const users=['111111111111111111','222222222222222222'];
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,script,compatibilityDate:'2026-12-01',
 bindings:{DISCORD_CLIENT_SECRET:'fake',DISCORD_BOT_TOKEN:'fake'},
 durableObjects:{ACCOUNTS:{className:'TogetherAccounts',useSQLite:true},ROOMS:{className:'TogetherRoom',useSQLite:true}},
 outboundService:async req=>{
  const path=new URL(req.url).pathname,auth=req.headers.get('authorization');
  if(path.endsWith('/oauth2/token'))return Response.json({access_token:'host',scope:'identify'});
  if(path.endsWith('/oauth2/@me'))return Response.json({application:{id:auth==='Bearer wrong'?'wrong':applicationId},scopes:['identify'],
   user:{id:auth==='Bearer host'?users[0]:auth==='Bearer guest'?users[1]:'333333333333333333',global_name:'Test'}});
  assert.equal(auth,'Bot fake');
  return Response.json({application_id:applicationId,instance_id:path.split('/').pop(),location:{guild_id:path.endsWith('i-other')?users[1]:users[0]},users});
 }
}));
const base='https://local/api/discord';
async function request(path,data,token,status=200,origin=activityOrigin){
 const response=await mf.dispatchFetch(base+path,{method:data?'POST':'GET',headers:{Origin:origin,...token&&{Authorization:'Bearer '+token}},body:JSON.stringify(data)});
 const value=await response.json();
 assert.equal(response.status,status,path+' '+JSON.stringify(value));
 return value;
}
try{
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
 await request(room+'/leave',{},host.token);
 await request(room,undefined,host.token,401);
 assert.equal((await request(room,undefined,guest.token)).room.hostId,guest.user.id);
 ws.close();
 console.log('Discord sign-in, isolation, shared timer, chat exclusion, socket and handover passed.');
}finally{await mf.dispose();}
