// Run against a fresh wrangler dev database; all people and keys here are disposable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.TEST_TOGETHER_URL||'http://127.0.0.1:8787';
const admin=process.env.TEST_ADMIN_TOKEN||fs.readFileSync(new URL('../.dev.vars',import.meta.url),'utf8').match(/ADMIN_TOKEN="([^"]+)"/)[1];
const origin='http://127.0.0.1:4195',suffix=Date.now().toString(36);
async function request(path,data,token,expected=200,extra={}){const response=await fetch(base+'/api'+path,{method:data===undefined?'GET':'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:data===undefined?undefined:JSON.stringify(data)});const result=await response.json();assert.equal(response.status,expected,`${path}: ${JSON.stringify(result)}`);return result;}
const beta=await request('/admin/keys',{kind:'beta',uses:10},admin),activation=await request('/admin/keys',{kind:'activation',uses:2},admin);
await request('/admin/keys',{kind:'beta'},'invalid',403);
const admission=await request('/beta/unlock',{code:beta.key});
const host=await request('/auth/register',{admission:admission.admission,username:'host_'+suffix,name:'Host',password:'local-test-password-123'});
await request('/rooms',undefined,host.token,403);
await request('/activate',{key:'invalid'},host.token,403);
await request('/activate',{key:activation.key},host.token);
const guestAdmission=await request('/beta/unlock',{code:beta.key});
const guest=await request('/auth/register',{admission:guestAdmission.admission,username:'guest_'+suffix,name:'Guest',password:'local-test-password-456'});
await request('/activate',{key:activation.key},guest.token);
await request('/auth/login',{username:'host_'+suffix,password:'wrong-password-123'},undefined,401);
const login=await request('/auth/login',{username:'host_'+suffix,password:'local-test-password-123'});assert.equal(login.user.id,host.user.id);
const created=await request('/rooms',{name:'Integration room',minutes:50},host.token),id=created.room.id;
await request('/rooms/'+id,undefined,guest.token,403);
const invite=await request('/rooms/'+id+'/invite',{},host.token);
await request('/rooms/join',{invite:invite.invite},guest.token);
assert.equal((await request('/rooms',undefined,guest.token)).rooms[0].id,id);
await request('/rooms/'+id+'/control',{action:'start',version:1},guest.token,403);
await request('/rooms/'+id+'/invite',{},guest.token,403);
const {ticket:hostTicket}=await request('/rooms/'+id+'/socket-ticket',{},host.token),{ticket:guestTicket}=await request('/rooms/'+id+'/socket-ticket',{},guest.token);
async function socket(ticket){const url=base.replace('http','ws')+'/api/rooms/'+id+'/socket?ticket='+ticket;const {WebSocket}=await import('ws');const ws=new WebSocket(url,{origin});await new Promise((resolve,reject)=>{ws.once('open',resolve);ws.once('error',reject);});return ws;}
const hostWS=await socket(hostTicket),guestWS=await socket(guestTicket);
await assert.rejects(()=>socket(hostTicket),/401/);
async function waitState(ws,version){return new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{ws.off('message',listener);reject(new Error('No room broadcast.'));},5000);function listener(raw){const packet=JSON.parse(String(raw));if(packet.room?.version===version){clearTimeout(timeout);ws.off('message',listener);resolve(packet);}}ws.on('message',listener);});}
const hostUpdate=waitState(hostWS,2),guestUpdate=waitState(guestWS,2);
const started=await request('/rooms/'+id+'/control',{action:'start',version:1},host.token);const [h,g]=await Promise.all([hostUpdate,guestUpdate]);assert.equal(h.room.endsAt,g.room.endsAt);assert.equal(h.members.filter(m=>m.online).length,2);
await request('/rooms/'+id+'/control',{action:'pause',version:1},host.token,409);
const paused=await request('/rooms/'+id+'/control',{action:'pause',version:2},host.token);assert.equal(paused.room.endsAt,null);assert.ok(paused.room.remainingMs>2990000);
const replacement=await request('/rooms/'+id+'/invite',{},host.token);assert.notEqual(replacement.invite,invite.invite);await request('/rooms/join',{invite:invite.invite},guest.token,403);
const blocked=await fetch(base+'/api/rooms',{headers:{Origin:'https://unapproved.example',Authorization:'Bearer '+host.token}});assert.equal(blocked.status,403);assert.equal(blocked.headers.get('Access-Control-Allow-Origin'),null);
await request('/admin/keys',{revoke:activation.id},admin);assert.equal((await request('/me',undefined,host.token)).user.active,false);await request('/rooms/'+id+'/control',{action:'start',version:3},host.token,403);
hostWS.terminate();guestWS.terminate();await request('/auth/logout',{},login.token);await request('/me',undefined,login.token,401);await request('/admin/keys',{revoke:beta.id},admin);
console.log('PASS: registration/login, invitation and activation, membership, owner permissions, two-client broadcasts, stale command rejection, CORS, key revocation and logout.');
