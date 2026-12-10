import {togetherIcon} from './together-icons.js?v=2.6.0-beta.4';
import {h,button,field,dialog,toast,inputDialog} from './dom.js?v=2.6.0-beta.4';
import {formatTime,running,toggleTimer} from './timer.js?v=2.6.0-beta.4';
import {BetaUnlock,sharedSeconds,inviteFromHash,clockParts} from './together-core.js?v=2.6.0-beta.4';
import {attachRoomChat,updateRoomChat,clearRoomChats,detachRoomChat} from './together-chat.js?v=2.6.0-beta.4';
export {captureChatFocus,restoreChatFocus,syncRoomChatPortal} from './together-chat.js?v=2.6.0-beta.4';

const tokenKey='stillroom-together-session';
const unlock=new BetaUnlock();
export const together={user:null,rooms:[],room:null,members:[],connected:false,loading:false,error:'',apiBase:'',admission:'',register:false,keyOpen:false,authReady:false};
let configPromise,initialized=false,connection,connectionId=0,retryTimer,retries=0,roomRequest=0,offset=0,holdingTimer,holdPointer=null;
const rerender=()=>window.dispatchEvent(new Event('render-screen'));
const token=()=>sessionStorage.getItem(tokenKey)||'';
function configured(){if(!together.apiBase)throw new Error('The private beta server is not connected yet. The owner needs to configure Together.');}
async function config(){
 if(!configPromise)configPromise=(async()=>{
  const configUrl=new URL('../together-config.json',import.meta.url),build=document.querySelector('meta[name="stillroom-version"]')?.content;
  if(build)configUrl.searchParams.set('v',build);
  const response=await fetch(configUrl,{cache:'no-store'});if(!response.ok)throw new Error('Together configuration could not be loaded.');const value=await response.json();
  let api=value.apiBase||'';
  if(['localhost','127.0.0.1'].includes(location.hostname)){const local=new URLSearchParams(location.search).get('together-api');if(local&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local))api=local;}
  if(api){const parsed=new URL(api);if(parsed.protocol!=='https:'&&!(['127.0.0.1','localhost'].includes(parsed.hostname)&&parsed.protocol==='http:'))throw new Error('Together requires an HTTPS server.');together.apiBase=parsed.origin;}
  together.webUrl=value.webUrl||'https://rdxfgxy1.github.io/stillroom/app/';
 })();return configPromise;
}
async function api(path,data,authenticated=true){
 await config();configured();const headers={'Content-Type':'application/json'};if(authenticated&&token())headers.Authorization='Bearer '+token();
 const start=Date.now();const response=await fetch(together.apiBase+'/api'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok){if(response.status===401&&authenticated){sessionStorage.removeItem(tokenKey);together.user=null;together.authReady=false;disconnect();clearRoomChats();queueMicrotask(rerender);}const error=new Error(result.error||'Together could not connect.');error.status=response.status;throw error;}
 if(result.room?.serverNow)offset=result.room.serverNow-(start+Date.now())/2;return result;
}
function transition(action){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(reduced){action();return;}
 document.body.classList.add('together-transform');
 document.querySelector('.scenery')?.animate([{transform:'scale(1)'},{transform:'scale(1.025)'},{transform:'scale(1)'}],{duration:800,easing:'cubic-bezier(.22,1,.36,1)'});
 const screen=document.querySelector('#screen');const out=screen?.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -8px'}],{duration:180});
 const reveal=()=>{out?.cancel();action();screen?.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:520,easing:'cubic-bezier(.22,1,.36,1)'});};
 if(out)out.finished.then(reveal,reveal);else reveal();
 setTimeout(()=>document.body.classList.remove('together-transform'),850);
}
async function enter(){if(running())await toggleTimer();transition(()=>{location.hash='#together';});}
function clockNode(node,value){if(node.textContent===value&&node.querySelector('[data-beta-colon]'))return;const [before,colon,after]=clockParts(value);node.replaceChildren(document.createTextNode(before),h('span',{'data-beta-colon':true},colon),document.createTextNode(after));}
export function renderSoloClock(node,value){clockNode(node,value);}
function syncUnlock(){document.body.classList.toggle('beta-armed',unlock.stage==='modes');document.body.classList.toggle('beta-hold-ready',unlock.stage==='hold');}
function cancelHold(){clearTimeout(holdingTimer);holdPointer=null;document.body.classList.remove('beta-holding');}
function finishHold(){if(unlock.release(performance.now())){cancelHold();syncUnlock();enter().catch(error=>toast(error.message,true));}else{cancelHold();syncUnlock();}}
export function initTogether(){
 if(initialized)return;initialized=true;
 const brand=document.querySelector('.brand');brand.addEventListener('click',event=>{
  if(document.body.classList.contains('together-mode')){event.preventDefault();location.hash='#together';return;}
  if(unlock.click(performance.now())){event.preventDefault();location.hash='#timer';}syncUnlock();
 });
 document.addEventListener('click',event=>{const mode=event.target.closest('[data-solo-mode]');if(mode){unlock.mode(mode.dataset.soloMode,performance.now());syncUnlock();}});
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('[data-beta-colon]')||event.button!==0)return;if(unlock.hold(performance.now())){event.preventDefault();holdPointer=event.pointerId;document.body.classList.add('beta-holding');holdingTimer=setTimeout(finishHold,3050);}});
 document.addEventListener('pointerup',()=>{if(holdPointer!==null){cancelHold();unlock.reset();syncUnlock();}});
 document.addEventListener('pointercancel',()=>{cancelHold();unlock.reset();syncUnlock();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelHold();unlock.reset();syncUnlock();}else if(together.room)connect(together.room.id).catch(()=>{});});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){cancelHold();unlock.reset();syncUnlock();}if(unlock.stage==='hold'&&event.key==='Enter'&&event.altKey&&!event.repeat){event.preventDefault();if(unlock.hold(performance.now())){document.body.classList.add('beta-holding');holdingTimer=setTimeout(finishHold,3050);}}});
 document.addEventListener('keyup',event=>{if(event.key==='Enter'&&document.body.classList.contains('beta-holding')){cancelHold();unlock.reset();syncUnlock();}});
 window.addEventListener('hashchange',()=>{detachRoomChat();if(!location.hash.startsWith('#together')){disconnect();together.room=null;roomRequest++;document.body.classList.remove('together-mode');}});
 window.addEventListener('online',()=>{if(together.room)connect(together.room.id).catch(()=>{});});
 setInterval(()=>{if(['modes','hold'].includes(unlock.stage)&&performance.now()>unlock.deadline){cancelHold();unlock.reset();syncUnlock();}updateTogetherClocks();},250);
}
export function syncTogetherChrome(active){
 document.getElementById('fullscreen-toggle').disabled=active&&!together.room;
 document.body.classList.toggle('together-mode',active);
 let badge=document.querySelector('.together-brand');if(!badge){badge=h('span',{class:'together-brand',hidden:true},'together');document.querySelector('.brand').append(badge);}badge.hidden=!active;
 let roomsLink=document.getElementById('together-dock');if(!roomsLink){roomsLink=h('a',{id:'together-dock',href:'#together',hidden:true},togetherIcon('people'),h('span',{},'Rooms'));document.querySelector('.dock').prepend(roomsLink,h('span',{class:'together-dock-divider','aria-hidden':'true'}));}roomsLink.hidden=!active;
 let access=document.getElementById('together-access');if(!access){access=button('Access',accessDialog,'together-access',{id:'together-access'});document.querySelector('.header-actions').prepend(access);}access.hidden=!active;
 let people=document.getElementById('together-people');if(!people){people=button([togetherIcon('people'),h('span',{})],peopleDialog,'together-header-control',{id:'together-people'});document.querySelector('.header-pill').prepend(people);}
 const online=together.members.filter(member=>member.online).length;
 people.hidden=!active||!together.room;people.querySelector('span').textContent=together.connected?`${online} ${together.room?.running?(together.room.mode==='focus'||together.room.mode==='stopwatch'?'studying':'on break'):'in room'}`:'Connecting…';people.setAttribute('aria-label',`People in this room, ${online} online`);
 let invite=document.getElementById('together-invite');if(!invite){invite=button([togetherIcon('link'),h('span',{},'Invite')],async event=>{const target=event.currentTarget;target.disabled=true;try{await inviteDialog();}finally{target.disabled=false;}},'together-header-control',{id:'together-invite'});people.after(invite);}invite.hidden=!active||!together.room||together.room.hostId!==together.user?.id;
 const timerLink=document.getElementById('solo-timer-dock');timerLink.href=active?(together.room?'#together/room/'+together.room.id:'#together'):'#timer';
 if(active){document.querySelectorAll('.dock a').forEach(a=>{a.classList.remove('active');a.removeAttribute('aria-current');});const selected=together.room?timerLink:roomsLink;selected.classList.add('active');selected.setAttribute('aria-current','page');}
}
function accessDialog(){
 if(!together.user||!together.user.active){location.hash='#together';return;}
 dialog('Your Together access',(box,close)=>box.append(
  h('div',{class:'together-access-profile'},h('span',{class:'together-avatar'},together.user.name.slice(0,1).toUpperCase()),h('div',{},h('strong',{},together.user.name),h('p',{class:'muted small-text'},'@'+together.user.username))),
  h('p',{class:'together-access-status'},h('span',{class:'together-online-dot'}),'Private beta · Activated'),
  h('p',{class:'muted'},'Your account can host study rooms and join friends with an invite.'),
  h('div',{class:'actions'},button('Solo study',()=>{close();transition(()=>location.hash='#timer');},'soft'),button('Sign out',async()=>{close();await logout();},'soft'))));
}
async function loadIdentity(){if(together.authReady)return;together.authReady=true;if(token()){try{together.user=(await api('/me')).user;}catch(error){together.authReady=false;throw error;}}}
export async function togetherScreen(route){
 try{
  await config();await loadIdentity();syncTogetherChrome(true);
  if(!together.apiBase)return gateScreen('Together is still being prepared. Please ask the beta owner when your invitation will be ready.');
  if(!together.user)return authScreen();
  if(!together.user.active)return activationScreen();
  if(route.id==='join'){
   const invite=inviteFromHash(location.hash);if(!invite)throw new Error('This invite link is invalid.');const result=await api('/rooms/join',{invite});location.replace('#together/room/'+result.room.id);return loading('Joining your friends…');
  }
  if(route.id==='room'&&route.detail){
   if(together.room?.id!==route.detail){const ticket=++roomRequest;const result=await api('/rooms/'+encodeURIComponent(route.detail));if(ticket!==roomRequest)return loading('Opening your room…');applyPacket(result);connect(route.detail).catch(error=>{together.error=error.message;rerender();});}
   return liveWithChat();
  }
  disconnect();together.room=null;together.rooms=(await api('/rooms')).rooms;return roomsScreen();
 }catch(error){return gateScreen(error.message,true);}
}
function loading(message){return h('section',{class:'together-entry glass'},h('p',{role:'status'},message));}
function gateScreen(message,retry=false){return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER · PRIVATE BETA'),h('h1',{},'A little room for your people.'),h('p',{class:'muted',role:retry?'alert':'status'},message),h('div',{class:'actions'},retry?button('Try again',()=>{together.authReady=false;rerender();},'primary'):null,button('Back to solo',()=>location.hash='#timer','soft')));}
function formSubmit(form,action){form.addEventListener('submit',async event=>{event.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await action();}catch(error){form.querySelector('[role=alert]').textContent=error.message;}finally{submit.disabled=false;}});return form;}
function authScreen(){
 const form=h('form',{class:'form-stack'}),error=h('p',{class:'together-error',role:'alert'});
 if(!together.admission&&!together.login){
  const code=h('input',{type:'password',required:true,autocomplete:'off',placeholder:'Your private beta invitation code'});
  form.append(field('Beta invitation code',code),error,h('button',{type:'submit',class:'primary'},'Unlock the beta'));
  formSubmit(form,async()=>{const result=await api('/beta/unlock',{code:code.value},false);code.value='';together.admission=result.admission;together.register=true;rerender();});
  return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER · PRIVATE BETA'),h('h1',{},'You found a little more room.'),h('p',{class:'muted'},'Bring your invitation code. Then make an account and activate Together.'),form,button('Already have an account? Sign in',()=>{together.login=true;together.register=false;rerender();},'soft'),button('Back to solo',()=>location.hash='#timer','soft'));
 }
 const register=together.register,name=h('input',{required:register,maxlength:40,autocomplete:'nickname'}),handle=h('input',{required:true,minlength:3,maxlength:32,pattern:'[a-zA-Z0-9][a-zA-Z0-9_.-]{2,31}',autocomplete:'username',autocapitalize:'none'}),pass=h('input',{type:'password',required:true,minlength:12,autocomplete:register?'new-password':'current-password'});
 if(register)form.append(field('Display name',name));form.append(field('Username',handle),field('Password (at least 12 characters)',pass),error,h('button',{class:'primary',type:'submit'},register?'Create your account':'Sign in'));
 formSubmit(form,async()=>{const result=await api(register?'/auth/register':'/auth/login',{name:name.value,username:handle.value,password:pass.value,admission:together.admission},false);pass.value='';sessionStorage.setItem(tokenKey,result.token);together.user=result.user;together.authReady=true;together.admission='';rerender();});
 return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER'),h('h1',{},register?'A familiar place, together.':'Welcome back.'),h('p',{class:'muted'},'Your Together account is separate from your local study data.'),form,button(register?'Already a member? Sign in':'Have a beta invitation? Create an account',()=>{together.login=!register;together.register=!register;if(!together.admission&&together.register)together.login=false;rerender();},'soft'),h('p',{class:'muted small-text'},'Forgot your password? Contact the beta owner to recover your account.'));
}
function activationScreen(){
 const key=h('input',{type:'password',required:true,autocomplete:'off',placeholder:'Paste your Stillroom activation key'}),fields=h('div',{class:'form-stack',hidden:!together.keyOpen}),form=h('form',{class:'form-stack'});
 const toggle=h('input',{type:'checkbox',checked:together.keyOpen,onchange:event=>{together.keyOpen=event.target.checked;fields.hidden=!event.target.checked;toggle.setAttribute('aria-expanded',String(event.target.checked));},'aria-expanded':String(together.keyOpen)});
 fields.append(field('Stillroom activation key',key),h('p',{role:'alert',class:'together-error'}),h('button',{type:'submit',class:'primary'},'Activate Together'));form.append(h('label',{class:'together-key-toggle'},toggle,h('span',{},'I have an activation key')),fields);
 formSubmit(form,async()=>{together.user=(await api('/activate',{key:key.value})).user;key.value='';transition(rerender);});
 return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'PRIVATE BETA ACCESS'),h('h1',{},`You're almost in, ${together.user.name}.`),h('p',{class:'muted'},'Activate your account to host rooms and join your friends. Your key belongs to your account and is never included in an invite.'),form,button('Sign out',logout,'soft'));
}
async function logout(){try{await api('/auth/logout',{});}finally{sessionStorage.removeItem(tokenKey);disconnect();clearRoomChats();together.user=null;together.room=null;together.authReady=false;together.admission='';together.login=true;together.register=false;location.hash='#together';rerender();}}
function accountActions(){return h('div',{class:'together-account-actions'},h('span',{class:'muted small-text'},together.user.name),button('Sign out',logout,'small soft'),button('Solo study',()=>{disconnect();transition(()=>location.hash='#timer');},'small soft'));}
function roomsScreen(){return h('section',{class:'together-rooms'},h('div',{class:'together-heading'},h('span',{class:'eyebrow'},'YOUR SHARED SPACE'),h('h1',{},'Your study rooms'),h('p',{class:'muted'},'The same Stillroom. A little more company.'),h('div',{class:'actions'},button('Create a room',createRoom,'primary'),button('Join with a link',joinDialog,'soft'))),h('div',{class:'together-room-grid'},together.rooms.length?together.rooms.map(room=>h('article',{class:'glass together-room-card'},h('span',{class:'eyebrow'},room.hostId===together.user.id?'YOUR ROOM':'INVITE-ONLY'),h('h2',{},room.name),h('p',{class:'muted'},`${room.focusMinutes} min focus / ${room.breakMinutes} min break`),h('div',{class:'actions'},button('Enter room ↗',()=>location.hash='#together/room/'+room.id,'primary small')))):h('div',{class:'glass together-empty'},h('h2',{},'Your friends need a place to start.'),h('p',{class:'muted'},'Create your first room, then send them an invite link.'))),accountActions());}
function createRoom(){inputDialog('Make a little room.',[{name:'name',label:'Room name',required:true,maxlength:60},{name:'minutes',label:'Session length',value:50,options:[{value:50,label:'50 / 10 min'},{value:25,label:'25 / 5 min'}]}],async values=>{const result=await api('/rooms',{name:values.name,minutes:Number(values.minutes)});location.hash='#together/room/'+result.room.id;});}
function parseInvite(value){let hash=value.trim();try{hash=new URL(hash).hash;}catch{}return inviteFromHash(hash)||(/^[a-f0-9-]{36}\.[a-f0-9]{64}$/i.test(hash)?hash:'');}
function joinDialog(){inputDialog('Someone saved you a seat.',[{name:'url',label:'Room invite link',required:true,maxlength:500}],async values=>{const invite=parseInvite(values.url);if(!invite)throw new Error('Paste a valid Stillroom Together invite link.');const result=await api('/rooms/join',{invite});location.hash='#together/room/'+result.room.id;});}
async function inviteDialog(){const result=await api('/rooms/'+together.room.id+'/invite',{});const base=new URL(together.webUrl);base.hash='#together/join/'+result.invite;dialog('Make room for your friends.',box=>{const input=h('input',{value:base.href,readonly:true,'aria-label':'Invite link'});box.append(h('p',{class:'muted'},'This link lasts seven days. Generating a new link replaces the previous one. Friends need an activated beta account.'),field('Room invite link',input),button('Copy link',async()=>{await navigator.clipboard.writeText(base.href);toast('Invite link copied.');},'primary'),h('p',{class:'muted small-text'},'Your activation key stays private.'));});}
function peopleDialog(){
 dialog('A little company.',box=>{
  const people=together.members.map(member=>h('div',{class:'together-person'},
   h('span',{class:'together-avatar'+(member.online?' is-online':'')},member.name.slice(0,1).toUpperCase()),
   h('div',{},h('strong',{},member.name+(member.id===together.user.id?' (you)':'')),h('small',{class:'muted'},`${member.isHost?'Host · ':''}${member.online?'Here now':'Away'}`))));
  box.append(h('div',{class:'together-people'},people));
 });
}
async function control(action,extra={}){
 if(!together.connected)throw new Error('Wait for the room to reconnect before changing the timer.');
 const id=together.room.id;
 try{const result=await api('/rooms/'+id+'/control',{action,version:together.room.version,...extra});if(together.room?.id===id&&result.room.version>=together.room.version){together.room=result.room;rerender();}}
 catch(error){if(error.status===409&&together.room?.id===id){applyPacket(await api('/rooms/'+id));rerender();}throw error;}
}
function liveScreen(){
 const room=together.room,host=room.hostId===together.user.id,online=together.members.filter(m=>m.online),modeName={focus:'Focus',short:'Short break',long:'Long break',stopwatch:'Stopwatch'}[room.mode];
 return h('div',{class:'timer-layout together-live'},h('section',{class:'timer-hero','aria-label':'Shared study timer'},h('div',{class:'together-room-label'},button(room.name+' ⌄',()=>location.hash='#together','small soft'),h('span',{class:'together-connection',role:'status'},together.connected?'Shared timer':'Reconnecting…')),h('div',{class:'mode-tabs',role:'group','aria-label':'Shared timer modes'},[['focus','Focus'],['short','Short break'],['long','Long break'],['stopwatch','Stopwatch']].map(([mode,label])=>button(label,()=>control('mode',{mode}),room.mode===mode?'active':'',{'aria-pressed':String(room.mode===mode),disabled:!host||!together.connected}))),h('p',{class:'fullscreen-session'},`${room.name} · ${modeName}`),h('div',{class:'clock',role:'timer','data-together-clock':true,'aria-label':'Shared time remaining'},formatTime(sharedSeconds(room,offset),room.mode==='stopwatch')),h('div',{class:'current-task'},h('span',{class:'current-task-title'},room.mode==='focus'||room.mode==='stopwatch'?'A little focus. A little company.':'A little room to breathe.')),h('div',{class:'timer-actions'},button('Reset',()=>control('reset'),'soft',{disabled:!host||!together.connected}),button(room.running?'Pause together':'Start together',()=>control(together.room.running?'pause':'start'),'primary timer-toggle',{'data-together-toggle':true,disabled:!host||!together.connected}),button('Skip',()=>control('mode',{mode:room.mode==='focus'?'short':'focus'}),'soft',{disabled:!host||!together.connected})),h('div',{class:'study-plan'},h('span',{},'Session length'),h('select',{'aria-label':'Shared study plan',disabled:!host||!together.connected,onchange:event=>control('plan',{minutes:Number(event.target.value)}).catch(error=>toast(error.message,true))},[25,50].map(minutes=>h('option',{value:minutes,selected:room.focusMinutes===minutes},minutes+' / '+minutes/5+' min'))),h('span',{class:'muted'},room.breakMinutes+' min break')),button(h('span',{class:'together-company'},h('span',{class:'together-avatar-stack'},together.members.slice(0,5).map(m=>h('span',{class:'together-avatar'},m.name.slice(0,1).toUpperCase()))),h('span',{},online.length>1?'A little company.':'Ready when you are.')),peopleDialog,'together-company-button'),h('p',{class:'together-host-hint'},host?"You're the host · One timer for everyone":'The host controls the timer. Settle in.'),together.error?h('p',{class:'together-error',role:'status'},together.error):null));
}
function liveWithChat(){
 const id=together.room.id;
 return attachRoomChat(liveScreen(),{roomId:id,userId:together.user.id,connected:together.connected,send:message=>api('/rooms/'+id+'/chat',message)});
}
function applyPacket(packet){if(!packet.room)return;if(together.room?.id!==packet.room.id||packet.room.version>=together.room.version)together.room=packet.room;together.members=packet.members||together.members;if(Array.isArray(packet.chat))updateRoomChat(packet.room.id,packet.chat,together.user?.id||'',{history:true});}
function disconnect(){connectionId++;clearTimeout(retryTimer);if(connection){connection.onclose=null;connection.close();connection=null;}together.connected=false;}
async function connect(id){
 disconnect();const ticketId=connectionId;
 try{const {ticket}=await api('/rooms/'+id+'/socket-ticket',{});if(ticketId!==connectionId||!location.hash.startsWith('#together/room/'+id))return;const url=new URL(together.apiBase);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.pathname='/api/rooms/'+id+'/socket';url.searchParams.set('ticket',ticket);const ws=new WebSocket(url);connection=ws;
 ws.onopen=()=>{if(ticketId!==connectionId)return;together.connected=true;together.error='';retries=0;rerender();};
 ws.onmessage=event=>{if(ticketId!==connectionId)return;try{const packet=JSON.parse(event.data);if(packet.type==='chat'){if(packet.roomId===id)updateRoomChat(id,[packet.message],together.user?.id||'');}else if(packet.type==='state'){if(packet.room?.id!==id)return;const before=JSON.stringify([together.room?.version,together.members]);applyPacket(packet);if(JSON.stringify([together.room?.version,together.members])!==before)rerender();else updateTogetherClocks();}}catch{}};
 ws.onclose=()=>{if(ticketId!==connectionId)return;together.connected=false;rerender();retryTimer=setTimeout(()=>connect(id).catch(()=>{}),Math.min(30000,1000*2**Math.min(5,retries++))+Math.random()*300);};ws.onerror=()=>{together.error='The room connection was interrupted. Reconnecting…';};
 }catch(error){if(ticketId===connectionId){together.connected=false;together.error=error.message;rerender();if(error.status!==401&&error.status!==403)retryTimer=setTimeout(()=>connect(id).catch(()=>{}),Math.min(30000,1000*2**Math.min(5,retries++)));}}
}
export function updateTogetherClocks(){if(!together.room||!location.hash.startsWith('#together/room/'))return;const value=sharedSeconds(together.room,offset);document.querySelectorAll('[data-together-clock]').forEach(node=>node.textContent=formatTime(value,together.room.mode==='stopwatch'));document.querySelectorAll('[data-together-toggle]').forEach(node=>node.textContent=together.room.running?'Pause together':'Start together');document.title=`${formatTime(value)} · Stillroom Together`;}
