import {renderMotionClock} from './motion-clock.js?v=2.9.4';
import {togetherIcon} from './together-icons.js?v=2.9.4';
import {h,button,field,dialog,toast,inputDialog} from './dom.js?v=2.9.4';
import {formatTime,running,toggleTimer} from './timer.js?v=2.9.4';
import {BetaUnlock,sharedSeconds,inviteFromHash} from './together-core.js?v=2.9.4';
import {attachRoomChat,updateRoomChat,clearRoomChats,detachRoomChat} from './together-chat.js?v=2.9.4';
export {captureChatFocus,restoreChatFocus,syncRoomChatPortal} from './together-chat.js?v=2.9.4';

export const inActivity=typeof window!=='undefined' && location.origin==='https://1584285450447622186.discordsays.com' && (window.parent!==window||!!window.opener);
let activitySession,rankInterval,heartbeat,lastContact=0;
function pulseRank(){
 if(!activitySession?.server||activitySession.ranked===false||!together.connected||!together.room)return;
 const session=activitySession;
 api('/rooms/'+activitySession.roomId+'/rank',{action:'pulse'}).then(data=>{if(!data.joined)session.ranked=false;}).catch(()=>{});
}
async function openSocial(tab){
 const client=await discordClient();
 if(activitySession)client.openSocial({h,dialog,button,toast,state:together,
  finish:()=>{activitySession=null;together.user=null;clearRoomChats();leaveRoom();},
  listening:client.listening,listen:()=>client.listen(together.room?.sound)
 },api,tab,activitySession);
}
const discordClient=()=>import(new URL('../discord-activity.js',import.meta.url).href);
const tokenKey='stillroom-together-session';
const unlock=new BetaUnlock();
let refreshPeople,connecting=false;
export const together={user:null,rooms:[],room:null,members:[],connected:false,loading:false,error:'',apiBase:'',admission:'',register:false,keyOpen:false,authReady:false};
let configPromise,initialized=false,connection,connectionId=0,retryTimer,retries=0,roomRequest=0,offset=0,holdingTimer,holdPointer=null;
const rerender=()=>window.dispatchEvent(new Event('render-screen'));
const token=()=>inActivity?activitySession?.token:sessionStorage.getItem(tokenKey)||'';
function configured(){if(!together.apiBase)throw new Error('The private beta server is not connected yet. The owner needs to configure Together.');}
async function config(){
 if(inActivity){together.apiBase=location.origin+'/api/discord';return;}
 if(!configPromise)configPromise=(async()=>{
  const configUrl=new URL('../update-config.json',import.meta.url),build=document.querySelector('meta[name="stillroom-version"]')?.content;
  if(build)configUrl.searchParams.set('v',build);
  const response=await fetch(configUrl,{cache:'no-store'});if(!response.ok)throw new Error('Together configuration could not be loaded.');const value=(await response.json()).together;if(!value||typeof value!=='object')throw new Error('Together configuration is missing. Please update Stillroom.');
  let api=value.apiBase||'';
  if(['localhost','127.0.0.1'].includes(location.hostname)){const local=new URLSearchParams(location.search).get('together-api');if(local&&/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local))api=local;}
  if(api){const parsed=new URL(api);if(parsed.protocol!=='https:'&&!(['127.0.0.1','localhost'].includes(parsed.hostname)&&parsed.protocol==='http:'))throw new Error('Together requires an HTTPS server.');together.apiBase=parsed.origin;}
  together.webUrl=value.webUrl||'https://rdxfgxy1.github.io/stillroom/app/';
 })();return configPromise;
}
async function api(path,data,authenticated=true){
 const sessionToken=token();await config();configured();const headers={'Content-Type':'application/json'};if(authenticated&&sessionToken)headers.Authorization='Bearer '+sessionToken;
 const start=Date.now();const response=await fetch(together.apiBase+(inActivity?'':'/api')+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(20000)});
 const result=await response.json();if(!response.ok){if(response.status===401&&authenticated&&sessionToken===token()){if(inActivity)activitySession=null;else sessionStorage.removeItem(tokenKey);together.user=null;together.authReady=false;endSession();clearRoomChats();queueMicrotask(rerender);}const error=new Error(result.error||'Together could not connect.');error.status=response.status;throw error;}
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
export function renderSoloClock(node,value){renderMotionClock(node,value,{secret:true,elapsed:node.classList.contains('stopwatch')});}
function syncUnlock(){document.body.classList.toggle('beta-armed',unlock.stage==='modes');document.body.classList.toggle('beta-hold-ready',unlock.stage==='hold');}
function cancelHold(){clearTimeout(holdingTimer);holdPointer=null;document.body.classList.remove('beta-holding');}
function finishHold(){if(unlock.release(performance.now())){cancelHold();syncUnlock();enter().catch(error=>toast(error.message,true));}else{cancelHold();syncUnlock();}}
export function initTogether(){
 if(initialized)return;initialized=true;
 if(inActivity){
  history.replaceState(null,'',location.pathname+location.search+'#together');
  discordClient().catch(()=>{});
 }
 const brand=document.querySelector('.brand');brand.addEventListener('click',event=>{
  if(document.body.classList.contains('together-mode')){event.preventDefault();location.hash='#together';return;}
  if(unlock.click(performance.now())){event.preventDefault();location.hash='#timer';}syncUnlock();
 });
 document.addEventListener('click',event=>{const mode=event.target.closest('[data-solo-mode]');if(mode){unlock.mode(mode.dataset.soloMode,performance.now());syncUnlock();}});
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('[data-beta-colon]')||event.button!==0)return;if(unlock.hold(performance.now())){event.preventDefault();holdPointer=event.pointerId;document.body.classList.add('beta-holding');holdingTimer=setTimeout(finishHold,3050);}});
 document.addEventListener('pointerup',()=>{if(holdPointer!==null){cancelHold();unlock.reset();syncUnlock();}});
 document.addEventListener('pointercancel',()=>{cancelHold();unlock.reset();syncUnlock();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelHold();unlock.reset();syncUnlock();}else resumeRoom();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){cancelHold();unlock.reset();syncUnlock();}if(unlock.stage==='hold'&&event.key==='Enter'&&event.altKey&&!event.repeat){event.preventDefault();if(unlock.hold(performance.now())){document.body.classList.add('beta-holding');holdingTimer=setTimeout(finishHold,3050);}}});
 document.addEventListener('keyup',event=>{if(event.key==='Enter'&&document.body.classList.contains('beta-holding')){cancelHold();unlock.reset();syncUnlock();}});
 window.addEventListener('hashchange',()=>{roomRequest++;detachRoomChat();});
 window.addEventListener('pagehide',disconnect);
 window.addEventListener('pageshow',resumeRoom);
 window.addEventListener('online',resumeRoom);
 setInterval(()=>{if(['modes','hold'].includes(unlock.stage)&&performance.now()>unlock.deadline){cancelHold();unlock.reset();syncUnlock();}updateTogetherClocks();},250);
}
const roomPath=id=>'#together/room/'+id;
const viewingRoom=()=>!!together.room&&location.hash===roomPath(together.room.id);
function endSession(){
 clearInterval(rankInterval);
 if(inActivity)discordClient().then(c=>c.mute()).catch(()=>{});
 document.querySelector('dialog.sr-social')?.close();
 roomRequest++;
 disconnect();
 detachRoomChat();
 together.room=null;together.members=[];together.error='';retries=0;
 document.querySelector('.room-return')?.remove();
}
function leaveRoom(){
 if(inActivity&&activitySession){
  api('/rooms/'+activitySession.roomId+'/leave',{}).catch(()=>toast('Disconnected locally.'));
  activitySession=null;together.user=null;clearRoomChats();
 }
 endSession();
 if(location.hash==='#together')rerender();
 else location.replace('#together');
}
function resumeRoom(){
 if(inActivity&&connection&&Date.now()-lastContact>45000)disconnect();
 if(together.room&&!connection&&!connecting)connect(together.room.id);
}
function syncReturn(){
 let bar=document.querySelector('.room-return');
 const room=together.room;
 if(!room||viewingRoom()){bar?.remove();return;}
 if(!bar){
  bar=h('a',{class:'room-return'},togetherIcon('people'),h('span',{}),h('strong',{}));
  document.querySelector('.brand').after(bar);
 }
 bar.href=roomPath(room.id);
 bar.title='Return to '+room.name;
 bar.setAttribute('aria-label',bar.title);
 bar.querySelector('span').textContent=room.name;
 bar.dataset.connected=String(together.connected);
 updateReturnClock(bar);
}
function updateReturnClock(bar){
 const value=together.connected?formatTime(sharedSeconds(together.room,offset),together.room.mode==='stopwatch'):'Reconnecting…';
 const label=bar.querySelector('strong');
 if(label.textContent!==value)label.textContent=value;
}
// Incoming packets must never replace an editor or form on another screen.
function roomChanged(){
 together.refreshStudio?.();
 refreshPeople?.();
 if(viewingRoom())rerender();
 else syncReturn();
}
export function syncTogetherChrome(active){
 syncReturn();
 document.getElementById('fullscreen-toggle').disabled=active&&!together.room;
 document.body.classList.toggle('together-mode',active);
 let badge=document.querySelector('.together-brand');if(!badge){badge=h('span',{class:'together-brand',hidden:true},'together');document.querySelector('.brand').append(badge);}badge.hidden=!active;
 let roomsLink=document.getElementById('together-dock');if(!roomsLink){roomsLink=h('a',{id:'together-dock',href:'#together',hidden:true},togetherIcon('people'),h('span',{},'Rooms'));document.querySelector('.dock').prepend(roomsLink,h('span',{class:'together-dock-divider','aria-hidden':'true'}));}roomsLink.hidden=!inActivity&&!active&&!together.user?.active;
 let access=document.getElementById('together-access');if(!access){access=button('Access',accessDialog,'together-access',{id:'together-access'});document.querySelector('.header-actions').prepend(access);}access.hidden=inActivity||!active;
 let people=document.getElementById('together-people');if(!people){people=button([togetherIcon('people'),h('span',{})],peopleDialog,'together-header-control',{id:'together-people'});document.querySelector('.header-pill').prepend(people);}
 const online=together.members.filter(member=>member.online).length;
 people.hidden=!viewingRoom();people.querySelector('span').textContent=together.connected?`${online} ${together.room?.running?(together.room.mode==='focus'||together.room.mode==='stopwatch'?'studying':'on break'):'in room'}`:'Connecting…';people.setAttribute('aria-label',`People in this room, ${online} online`);
 let invite=document.getElementById('together-invite');if(!invite){invite=button([togetherIcon('link'),h('span',{},'Invite')],async event=>{const target=event.currentTarget;target.disabled=true;try{await inviteDialog();}finally{target.disabled=false;}},'together-header-control',{id:'together-invite'});people.after(invite);}invite.hidden=!viewingRoom()||(!inActivity&&together.room.hostId!==together.user?.id);
 const timerLink=document.getElementById('solo-timer-dock');timerLink.href=together.room&&location.hash!=='#timer'?roomPath(together.room.id):'#timer';
 if(active){document.querySelectorAll('.dock a').forEach(a=>{a.classList.remove('active');a.removeAttribute('aria-current');});const selected=viewingRoom()?timerLink:roomsLink;selected.classList.add('active');selected.setAttribute('aria-current','page');}
}
function accessDialog(){
 if(!together.user||!together.user.active){location.hash='#together';return;}
 dialog('Your Together access',(box,close)=>box.append(
  h('div',{class:'together-access-profile'},h('span',{class:'together-avatar'},together.user.name.slice(0,1).toUpperCase()),h('div',{},h('strong',{},together.user.name),h('p',{class:'muted small-text'},'@'+together.user.username))),
  h('p',{class:'together-access-status'},h('span',{class:'together-online-dot'}),'Private beta · Activated'),
  h('p',{class:'muted'},'Your account can host study rooms and join friends with an invite.'),
  h('div',{class:'actions'},button(together.room?'Open workspace':'Solo study',()=>{close();transition(()=>location.hash='#timer');},'soft'),button('Sign out',async()=>{close();await logout();},'soft'))));
}
async function loadIdentity(){if(together.authReady)return;together.authReady=true;if(token()){try{together.user=(await api('/me')).user;}catch(error){together.authReady=false;throw error;}}}
// Launch once per Activity frame. Navigating back or leaving must never start a new session.
let launchState='idle',launchError='';
async function joinActivity(){
 if(launchState==='joining'||activitySession)return;
 const startHash=location.hash;
 launchState='joining';launchError='';
 try{
  const client=await discordClient();
  activitySession=await client.join(api);
  together.user=activitySession.user;
  together.authReady=true;
  const target=roomPath(activitySession.roomId);
  if(location.hash===startHash&&location.hash!==target)location.replace(target);
 }catch(error){
  launchError=error.status?error.message:'Discord couldn’t connect. Check your permissions and try again.';
 }finally{
  launchState='finished';
  if(location.hash===startHash)rerender();
 }
}
function discordEntry(message=''){
 const status=h('p',{role:'status',class:'muted'},message||launchError);
 const join=button(launchError?'Try again':'Rejoin room',()=>{joinActivity();rerender();},'primary');
 return h('section',{class:'together-entry glass'},
  h('span',{class:'eyebrow'},'STILLROOM TOGETHER · DISCORD'),
  h('h1',{},activitySession?'Your Discord study room':'Study with your friends'),
  h('p',{class:'muted'},activitySession?'One shared timer. Invite friends directly from Discord.':'Study on a shared timer and talk in Discord. Stillroom saves your Discord ID and display name. Your notes and tasks stay on this device.'),
  h('div',{class:'actions wrap'},...(activitySession?[
   button(message?'Retry connection':'Return to room',()=>{if(location.hash===roomPath(activitySession.roomId))rerender();else location.hash=roomPath(activitySession.roomId);},'primary'),
   button('Leaderboard',()=>openSocial('board'),'soft'),button('Invite friends',inviteDialog,'soft'),button('Privacy & data',()=>openSocial('privacy'),'soft'),button('Leave room',leaveRoom,'soft')
  ]:[join])),status);
}
export async function togetherScreen(route){
 try{
  const requested=location.hash;await config();
  if(inActivity){
   if(launchState==='idle')joinActivity();
   if(launchState==='joining')return loading('Joining your Discord room…');
   if(!activitySession||route.id!=='room'||route.detail!==activitySession.roomId)return discordEntry();
  }else await loadIdentity();if(location.hash!==requested)return loading('Opening Rooms…');
  if(!together.apiBase)return gateScreen('Together is still being prepared. Please ask the beta owner when your invitation will be ready.');
  if(!together.user)return authScreen();
  if(!together.user.active)return activationScreen();
  if(route.id==='join'){
   const invite=inviteFromHash(location.hash);if(!invite)throw new Error('This invite link is invalid.');const result=await api('/rooms/join',{invite});if(location.hash===requested)location.replace(roomPath(result.room.id));return loading('Joining your friends…');
  }
  if(route.id==='room'&&route.detail){
   if(together.room?.id!==route.detail){const ticket=++roomRequest;const result=await api('/rooms/'+encodeURIComponent(route.detail));if(ticket!==roomRequest||location.hash!==requested)return loading('Opening your room…');together.members=[];together.error='';retries=0;applyPacket(result);connect(route.detail);}
   return liveRoom();
  }
  together.rooms=(await api('/rooms')).rooms;return roomsScreen();
 }catch(error){return inActivity?discordEntry(error.message):gateScreen(error.message,true);}
}
function loading(message){return h('section',{class:'together-entry glass'},h('p',{role:'status'},message));}
function gateScreen(message,retry=false){return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER · PRIVATE BETA'),h('h1',{},'A little room for your people.'),h('p',{class:'muted',role:retry?'alert':'status'},message),h('div',{class:'actions'},retry?button('Try again',()=>{together.authReady=false;rerender();},'primary'):null,button('Back to solo',()=>location.hash='#timer','soft')));}
function formSubmit(form,action){form.addEventListener('submit',async event=>{event.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await action();}catch(error){form.querySelector('[role=alert]').textContent=error.message;}finally{submit.disabled=false;}});return form;}
function authScreen(){
 const form=h('form',{class:'form-stack'}),error=h('p',{class:'together-error',role:'alert'});
 if(!together.admission&&!together.login){
  const code=h('input',{type:'password',required:true,autocomplete:'off',placeholder:'STB- invitation code'});
  form.append(field('Beta invitation code',code),error,h('button',{type:'submit',class:'primary'},'Unlock the beta'));
  formSubmit(form,async()=>{const result=await api('/beta/unlock',{code:code.value},false);code.value='';together.admission=result.admission;together.register=true;rerender();});
  return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER · PRIVATE BETA'),h('h1',{},'You found a little more room.'),h('p',{class:'muted'},'Enter your STB- invitation code first. After you create an account, use your STA- key to activate Together.'),form,button('Already have an account? Sign in',()=>{together.login=true;together.register=false;rerender();},'soft'),button('Back to solo',()=>location.hash='#timer','soft'));
 }
 const register=together.register,name=h('input',{required:register,maxlength:40,autocomplete:'nickname'}),handle=h('input',{required:true,minlength:3,maxlength:32,pattern:'[a-zA-Z0-9][a-zA-Z0-9_.-]{2,31}',autocomplete:'username',autocapitalize:'none'}),pass=h('input',{type:'password',required:true,minlength:12,autocomplete:register?'new-password':'current-password'});
 if(register)form.append(field('Display name',name));form.append(field('Username',handle),field('Password (at least 12 characters)',pass),error,h('button',{class:'primary',type:'submit'},register?'Create your account':'Sign in'));
 formSubmit(form,async()=>{const result=await api(register?'/auth/register':'/auth/login',{name:name.value,username:handle.value,password:pass.value,admission:together.admission},false);pass.value='';sessionStorage.setItem(tokenKey,result.token);together.user=result.user;together.authReady=true;together.admission='';rerender();});
 return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER'),h('h1',{},register?'A familiar place, together.':'Welcome back.'),h('p',{class:'muted'},'Your Together account is separate from your local study data.'),form,button(register?'Already a member? Sign in':'Have a beta invitation? Create an account',()=>{together.login=!register;together.register=!register;if(!together.admission&&together.register)together.login=false;rerender();},'soft'),h('p',{class:'muted small-text'},'Forgot your password? Contact the beta owner to recover your account.'));
}
function activationScreen(){
 const key=h('input',{type:'password',required:true,autocomplete:'off',placeholder:'STA- activation key'}),fields=h('div',{class:'form-stack',hidden:!together.keyOpen}),form=h('form',{class:'form-stack'});
 const toggle=h('input',{type:'checkbox',checked:together.keyOpen,onchange:event=>{together.keyOpen=event.target.checked;fields.hidden=!event.target.checked;toggle.setAttribute('aria-expanded',String(event.target.checked));},'aria-expanded':String(together.keyOpen)});
 fields.append(field('Stillroom activation key',key),h('p',{role:'alert',class:'together-error'}),h('button',{type:'submit',class:'primary'},'Activate Together'));form.append(h('label',{class:'together-key-toggle'},toggle,h('span',{},'I have an activation key')),fields);
 formSubmit(form,async()=>{together.user=(await api('/activate',{key:key.value})).user;key.value='';transition(rerender);});
 return h('section',{class:'together-entry glass'},h('span',{class:'eyebrow'},'PRIVATE BETA ACCESS'),h('h1',{},`You're almost in, ${together.user.name}.`),h('p',{class:'muted'},'Activate your account to host rooms and join your friends. Your key belongs to your account and is never included in an invite.'),form,button('Sign out',logout,'soft'));
}
async function logout(){try{await api('/auth/logout',{});}finally{sessionStorage.removeItem(tokenKey);endSession();clearRoomChats();together.user=null;together.room=null;together.authReady=false;together.admission='';together.login=true;together.register=false;location.hash='#together';rerender();}}
function accountActions(){return h('div',{class:'together-account-actions'},h('span',{class:'muted small-text'},together.user.name),button('Sign out',logout,'small soft'),button(together.room?'Open workspace':'Solo study',()=>transition(()=>location.hash='#timer'),'small soft'));}
function roomsScreen(){
 const cards=together.rooms.map(room=>{
  const here=room.id===together.room?.id;
  return h('article',{class:'room-card'+(here?' here':'')},
   h('span',{class:'room-symbol'},togetherIcon('people')),
   h('div',{},h('h2',{},room.name),h('small',{},[here?'In session':room.hostId===together.user.id?'Hosting':'Member',room.focusMinutes+' min focus',room.breakMinutes+' min break'].join(' · '))),
   button(here?'Return':together.room?'Switch room':'Join room',()=>location.hash=roomPath(room.id),here?'room-primary':'soft'),
   here&&button('Leave',leaveRoom,'room-leave'));
 });
 return h('section',{class:'room-hub'},
  h('div',{class:'room-banner'},h('span',{class:'eyebrow'},'STILLROOM TOGETHER'),h('h1',{},'Study rooms'),
   h('p',{},'Share a timer while you work on your own tasks.'),
   h('div',{class:'actions'},button('+ Create room',createRoom,'room-primary'),button([togetherIcon('link'),'Join with a link'],joinDialog,'soft'))),
  h('div',{class:'room-list'},h('h2',{},'Your rooms · '+cards.length),
   cards.length?cards:h('p',{class:'muted'},'Create a room or paste an invitation link to get started.')),
  accountActions());
}
function createRoom(){inputDialog('Create a room',[{name:'name',label:'Room name',required:true,maxlength:60},{name:'minutes',label:'Session length',value:50,options:[{value:50,label:'50 / 10 min'},{value:25,label:'25 / 5 min'}]}],async values=>{const result=await api('/rooms',{name:values.name,minutes:Number(values.minutes)});location.hash=roomPath(result.room.id);}).classList.add('room-dialog');}
function parseInvite(value){let hash=value.trim();try{hash=new URL(hash).hash;}catch{}return inviteFromHash(hash)||(/^[a-f0-9-]{36}\.[a-f0-9]{64}$/i.test(hash)?hash:'');}
function joinDialog(){
 dialog('Join a room',(box,close)=>{
  box.classList.add('room-dialog');
  const input=h('input',{placeholder:'Paste a Stillroom invite link',required:true,maxlength:500,autocomplete:'off',spellcheck:'false'});
  const form=h('form',{class:'form-stack'},field('Room invite link',input),
   h('p',{class:'together-error',role:'alert'}),
   h('p',{class:'muted'},together.room?'Joining another room switches your live session. You can return to this one later.':'Ask the host for their latest link. Invitations last seven days.'),
   h('div',{class:'actions'},button('Cancel',close,'soft'),h('button',{type:'submit',class:'room-primary'},togetherIcon('link'),'Join room')));
  box.append(formSubmit(form,async()=>{
   const invite=parseInvite(input.value);
   if(!invite)throw new Error('Paste the full invite link from the room host.');
   const result=await api('/rooms/join',{invite});
   if(box.open){close();location.hash=roomPath(result.room.id);}
  }));
 });
}
async function inviteDialog(){
 if(inActivity){
  try{await openSocial('friends');}catch{toast('Use Discord’s Activity invite button to bring a friend.');}
  return;
 }
 const result=await api('/rooms/'+together.room.id+'/invite',{});const base=new URL(together.webUrl);base.hash='#together/join/'+result.invite;dialog('Invite friends',box=>{box.classList.add('room-dialog');const input=h('input',{value:base.href,readonly:true,'aria-label':'Invite link'});box.append(h('p',{class:'muted'},'This link lasts seven days. Generating a new link replaces the previous one. Friends need an activated beta account.'),field('Room invite link',input),button('Copy link',async()=>{await navigator.clipboard.writeText(base.href);toast('Invite link copied.');},'primary'),h('p',{class:'muted small-text'},'Your activation key stays private.'));});}
function avatar(member){
 return h('span',{class:'together-avatar'+(member.online?' is-online':''),'aria-hidden':'true'},Array.from(member.name)[0]?.toUpperCase());
}
function peopleDialog(){
 const room=together.room;
 dialog('Room members',(box,close)=>{
  box.classList.add('room-dialog');
  const count=h('span',{class:'room-count'}),list=h('div',{class:'room-members'});
  const refresh=()=>{
   if(together.room?.id!==room.id)return;
   const members=[...together.members].sort((a,b)=>Number(b.online)-Number(a.online)||Number(b.isHost)-Number(a.isHost));
   count.textContent=together.connected?members.filter(m=>m.online).length+' online':'Reconnecting…';
   list.replaceChildren(...members.map(m=>h('div',{class:'room-member'},avatar(m),
    h('div',{},h('strong',{},m.name+(m.id===together.user.id?' (you)':'')),h('small',{},m.online?'Online':'Away')),
    m.isHost&&h('span',{class:'room-role'},'Host'))));
  };
  refreshPeople=refresh;
  box.addEventListener('close',()=>{if(refreshPeople===refresh)refreshPeople=null;},{once:true});
  refresh();
  box.append(h('div',{class:'room-summary'},h('strong',{},room.name),count),list,
   h('div',{class:'actions'},button('Leave room',()=>{close();leaveRoom();},'room-leave'),
    (inActivity||room.hostId===together.user.id)&&button([togetherIcon('link'),'Invite friends'],()=>{close();return inviteDialog();},'room-primary')));
 });
}
async function control(action,extra={}){
 if(!together.connected)throw new Error('Wait for the room to reconnect before changing the timer.');
 const id=together.room.id;
 try{const result=await api('/rooms/'+id+'/control',{action,version:together.room.version,...extra});if(together.room?.id===id&&result.room.version>together.room.version){together.room=result.room;roomChanged();}}
 catch(error){if(error.status===409&&together.room?.id===id){const packet=await api('/rooms/'+id);if(together.room?.id===id){applyPacket(packet);roomChanged();}}throw error;}
}
function activityToolbar(){
 const status=together.connected?'Connected':'Reconnecting…';
 return h('div',{class:'together-room-label activity-toolbar'},
  button([h('span',{class:'activity-dot','data-online':String(together.connected),'aria-label':status,role:'img'}),
   h('span',{},together.connected?'Study room':status),togetherIcon('down')],
   ()=>location.hash='#together','room-menu',{title:'Discord study room · '+status}),
  button([togetherIcon('exit'),h('span',{},'Leave')],leaveRoom,'room-exit',{'aria-label':'Leave room',title:'Leave room'}));
}
function liveScreen(){
 const room=together.room,host=room.hostId===together.user.id,online=together.members.filter(m=>m.online),modeName={focus:'Focus',short:'Short break',long:'Long break',stopwatch:'Stopwatch'}[room.mode];
 return h('div',{class:'timer-layout together-live'+(inActivity?' discord-live':'')},h('section',{class:'timer-hero','aria-label':'Shared study timer'},inActivity?activityToolbar():(h('div',{class:'together-room-label'},button(room.name+' ⌄',()=>location.hash='#together','small soft',{title:'Browse rooms'}),h('span',{class:'together-connection',role:'status'},together.connected?'Shared timer':'Reconnecting…'),button('Leave room',leaveRoom,'room-leave'))),h('div',{class:'mode-tabs',role:'group','aria-label':'Shared timer modes'},[['focus','Focus'],['short','Short break'],['long','Long break'],['stopwatch','Stopwatch']].map(([mode,label])=>button(label,()=>control('mode',{mode}),room.mode===mode?'active':'',{'aria-pressed':String(room.mode===mode),disabled:!host||!together.connected}))),h('p',{class:'fullscreen-session'},`${room.name} · ${modeName}`),h('div',{class:'clock',role:'timer','data-together-clock':true,'aria-label':'Shared time remaining'},formatTime(sharedSeconds(room,offset),room.mode==='stopwatch')),h('div',{class:'current-task'},h('span',{class:'current-task-title'},room.mode==='focus'||room.mode==='stopwatch'?'A little focus. A little company.':'A little room to breathe.')),h('div',{class:'timer-actions'},button('Reset',()=>control('reset'),'soft',{disabled:!host||!together.connected}),button(room.running?'Pause together':'Start together',()=>control(together.room.running?'pause':'start'),'primary timer-toggle',{'data-together-toggle':true,disabled:!host||!together.connected}),button('Skip',()=>control('mode',{mode:room.mode==='focus'?'short':'focus'}),'soft',{disabled:!host||!together.connected})),h('div',{class:'room-plan',role:'group','aria-label':'Shared study plan'},
  [25,50].map(minutes=>button(minutes+' / '+minutes/5+' min',()=>control('plan',{minutes}),'',{'aria-pressed':String(room.focusMinutes===minutes),disabled:!host||!together.connected||room.focusMinutes===minutes}))),
  button(h('span',{class:'together-company'},h('span',{class:'together-avatar-stack'},[...together.members].sort((a,b)=>Number(b.online)-Number(a.online)).slice(0,5).map(avatar)),
   h('span',{},online.length+' online · View members')),peopleDialog,'together-company-button'),
h('p',{class:'together-host-hint'},host?"You're the host · One timer for everyone":'The host controls the timer. Settle in.'),together.error?h('p',{class:'together-error',role:'status'},together.error):null));
}
function liveRoom(){
 if(inActivity){
  const screen=liveScreen();
  const peers=together.members.filter(m=>m.online);
  screen.append(button([peers.slice(0,3).map(m=>h('img',{src:'icon-128.png',class:'pip-'+(m.pip||'classic'),alt:'',title:m.name})),
    !peers.length&&h('img',{src:'icon-128.png',alt:''}),h('span',{},peers.length>3?'+'+(peers.length-3):'Room')],
   ()=>openSocial('studio'),'pip-group',{title:'Room controls and Pip','aria-label':'Room controls and Pip','aria-haspopup':'dialog'}));
  screen.append(button([togetherIcon('trophy'),h('span',{},'Leaderboard')],
   ()=>openSocial('board'),'room-rank',{'aria-label':'Leaderboard','aria-haspopup':'dialog',title:'Leaderboard'}));
  return screen;
 }
 const id=together.room.id;
 return attachRoomChat(liveScreen(),{roomId:id,userId:together.user.id,connected:together.connected,send:message=>api('/rooms/'+id+'/chat',message)});
}
function applyPacket(packet){if(!packet.room)return;
 if(inActivity&&packet.room.sound!==together.room?.sound)discordClient().then(client=>client.sound(packet.room.sound));if(together.room?.id!==packet.room.id||packet.room.version>=together.room.version)together.room=packet.room;together.members=packet.members||together.members;if(!inActivity&&Array.isArray(packet.chat))updateRoomChat(packet.room.id,packet.chat,together.user?.id||'',{history:true});}
function disconnect(){clearInterval(heartbeat);connecting=false;connectionId++;clearTimeout(retryTimer);if(connection){connection.onclose=null;connection.close();connection=null;}together.connected=false;}
async function connect(id){
 disconnect();connecting=true;const ticketId=connectionId;
 try{const {ticket}=await api('/rooms/'+id+'/socket-ticket',{});if(ticketId!==connectionId||together.room?.id!==id)return;const url=new URL(together.apiBase);url.protocol=url.protocol==='https:'?'wss:':'ws:';url.pathname=(inActivity?'/api/discord/rooms/':'/api/rooms/')+id+'/socket';url.searchParams.set('ticket',ticket);const ws=new WebSocket(url);connection=ws;connecting=false;
 ws.onopen=()=>{if(ticketId!==connectionId)return;together.connected=true;together.error='';retries=0;
 if(inActivity){
  lastContact=Date.now();
  clearInterval(heartbeat);
  heartbeat=setInterval(()=>{
   if(ticketId!==connectionId||document.hidden)return;
   if(Date.now()-lastContact>55000){connect(id);return;}
   if(ws.readyState===1)ws.send('ping');
  },20000);
 }
 if(activitySession?.server){clearInterval(rankInterval);pulseRank();rankInterval=setInterval(pulseRank,30000);}
 roomChanged();};
 ws.onmessage=event=>{if(ticketId!==connectionId)return;lastContact=Date.now();if(event.data==='pong')return;
 try{const packet=JSON.parse(event.data);
 if(packet.type==='retry'){
  together.connected=false;together.error='Discord is reconnecting. Your timer is still here.';roomChanged();
  clearTimeout(retryTimer);
  retryTimer=setTimeout(()=>{if(ticketId===connectionId)connect(id);},5500+Math.random()*1500);return;
 }
 if(packet.type==='state'&&!together.connected){clearTimeout(retryTimer);together.connected=true;together.error='';roomChanged();}
 if(!inActivity&&packet.type==='chat'){if(packet.roomId===id)updateRoomChat(id,[packet.message],together.user?.id||'');}else if(packet.type==='state'){if(packet.room?.id!==id)return;const before=JSON.stringify([together.room?.version,together.room?.sound,together.room?.counts,together.members]);if(inActivity&&packet.room.version!==together.room?.version)pulseRank();applyPacket(packet);if(JSON.stringify([together.room?.version,together.room?.sound,together.room?.counts,together.members])!==before)roomChanged();else updateTogetherClocks();}}catch{}};
 ws.onclose=()=>{if(ticketId!==connectionId)return;connection=null;clearInterval(heartbeat);together.connected=false;roomChanged();retryTimer=setTimeout(()=>connect(id).catch(()=>{}),Math.min(30000,1000*2**Math.min(5,retries++))+Math.random()*300);};ws.onerror=()=>{if(ticketId!==connectionId)return;together.error='The room connection was interrupted. Reconnecting…';};
 }catch(error){if(ticketId===connectionId){connecting=false;connection=null;together.connected=false;together.error=error.message;roomChanged();if(error.status!==401&&error.status!==403)retryTimer=setTimeout(()=>connect(id).catch(()=>{}),Math.min(30000,1000*2**Math.min(5,retries++)));}}
}
export function updateTogetherClocks(){if(!together.room)return;if(!viewingRoom()){const bar=document.querySelector('.room-return');if(bar)updateReturnClock(bar);return;}const value=sharedSeconds(together.room,offset);document.querySelectorAll('[data-together-clock]').forEach(node=>renderMotionClock(node,formatTime(value,together.room.mode==='stopwatch'),{elapsed:together.room.mode==='stopwatch'}));document.querySelectorAll('[data-together-toggle]').forEach(node=>node.textContent=together.room.running?'Pause together':'Start together');document.title=`${formatTime(value)} · Stillroom Together`;}
