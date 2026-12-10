import {enterChatMessage} from './motion.js?v=2.6.0-beta.5';
import {h,button} from './dom.js?v=2.6.0-beta.5';
import {togetherIcon} from './together-icons.js?v=2.6.0-beta.5';
import {mergeChatMessages} from './together-chat-core.js?v=2.6.0-beta.5';

const rooms=new Map(),contexts=new WeakMap();
let mounted=null;
const time=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'});
function state(id){if(!rooms.has(id))rooms.set(id,{messages:[],open:false,draft:'',unread:0,userId:'',ready:false,sending:false,pending:null,error:'',scrollTop:0,atBottom:true,view:null});return rooms.get(id);}
export function detachRoomChat(){if(!mounted)return;mounted.cleanup();mounted=null;document.body.classList.remove('together-chat-visible');}
export function clearRoomChats(){detachRoomChat();rooms.clear();}
export function syncRoomChatPortal(){
 const layout=document.querySelector('.together-live'),ctx=contexts.get(layout);
 if(!ctx){detachRoomChat();return;}
 if(mounted?.roomId===ctx.roomId){mounted.update(ctx);return;}
 detachRoomChat();mounted=mountRoomChat(ctx);
}
export function updateRoomChat(id,messages,userId,{history=false}={}){
 const chat=state(id),known=new Set(chat.messages.map(m=>m.id));chat.userId=userId;
 chat.messages=mergeChatMessages(chat.messages,messages);
 if(chat.ready||!history)for(const message of chat.messages)if(!known.has(message.id)&&message.authorId!==userId&&!chat.open)chat.unread++;
 chat.ready=true;
 if(chat.view?.panel.isConnected)chat.view.render();
}
export function captureChatFocus(){
 const active=document.activeElement;
 return active?.matches('[data-room-chat-input]')?{roomId:active.dataset.roomChatInput,start:active.selectionStart,end:active.selectionEnd}:null;
}
export function restoreChatFocus(saved){if(!saved)return;const input=document.querySelector('[data-room-chat-input]');if(input?.dataset.roomChatInput===saved.roomId){input.focus({preventScroll:true});input.setSelectionRange(saved.start,saved.end);}}
export function attachRoomChat(layout,options){contexts.set(layout,options);return layout;}
function mountRoomChat(options){
 const {roomId,userId}=options;let {connected,send}=options;
 const narrow=matchMedia('(max-width: 999px)');
 const chat=state(roomId);chat.userId=userId;
 const toggle=button(h('span',{class:'together-chat-handle-content'},togetherIcon('chat'),h('span',{},'Chat'),h('span',{class:'together-chat-unread'})),()=>setOpen(!chat.open),'together-chat-toggle',{'aria-controls':'together-room-chat','aria-expanded':String(chat.open)});
 const list=h('div',{class:'together-chat-messages',role:'log','aria-label':'Room messages','aria-live':'polite','aria-relevant':'additions text','aria-atomic':'false'});
 const input=h('textarea',{rows:2,maxlength:500,placeholder:'Say hi, share a small win…','aria-label':'Message the room','data-room-chat-input':roomId,value:chat.draft});
 const counter=h('span',{class:'together-chat-counter'},'0 / 500'),error=h('p',{class:'together-chat-error',role:'alert'});
 const submit=h('button',{type:'submit',class:'primary small'},'Send');
 const form=h('form',{class:'together-chat-compose'},input,h('div',{class:'together-chat-compose-footer'},h('span',{class:'together-chat-shortcut'},'Enter to send · Shift+Enter for a new line'),counter,submit),error);
 const panel=h('aside',{id:'together-room-chat',class:'glass together-chat-panel','aria-label':'Room chat'},
  h('div',{class:'together-chat-heading'},h('div',{},h('span',{class:'eyebrow'},'YOUR STUDY CIRCLE'),h('h2',{},'Room chat')),button(togetherIcon('close'),()=>setOpen(false),'icon-button',{'aria-label':'Close room chat'})),
  h('p',{class:'together-chat-private'},'Just the people in this room · Last 100 messages'),list,form);
 const empty=h('div',{class:'together-chat-empty'},h('span',{'aria-hidden':'true'},'✦'),h('p',{},'Your friends are a message away.'),h('small',{},'Say hello, or celebrate a little progress.'));
 let initialized=false;
 const backdrop=button('',()=>setOpen(false),'together-chat-backdrop',{'aria-label':'Close room chat',tabindex:'-1'});
 function setOpen(open){
  chat.open=open;if(open)chat.unread=0;render();
  if(open)requestAnimationFrame(()=>{if(!chat.open||!panel.isConnected)return;list.scrollTop=chat.atBottom?list.scrollHeight:chat.scrollTop;input.focus({preventScroll:true});});
  else toggle.focus({preventScroll:true});
 }
 function keys(event){
  if(!chat.open||document.querySelector('dialog[open]'))return;
  if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();setOpen(false);}
  if(event.key==='Tab'&&narrow.matches){
   const nodes=[...panel.querySelectorAll('button:not(:disabled),textarea:not(:disabled),[tabindex="0"]')],first=nodes[0],last=nodes.at(-1);
   if(event.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){event.preventDefault();last?.focus();}
   else if(!event.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){event.preventDefault();first?.focus();}
  }
 }
 function messageNode(message){
  const own=message.authorId===userId;
  return h('article',{class:'together-chat-message'+(own?' is-own':''),'data-message-id':message.id},
   h('div',{class:'together-chat-message-meta'},h('strong',{},own?'You':message.name),h('time',{datetime:new Date(message.createdAt).toISOString()},time.format(message.createdAt))),h('p',{},message.text));
 }
 function render(){
  const nearBottom=initialized?list.scrollHeight-list.scrollTop-list.clientHeight<70:chat.atBottom;
  panel.classList.toggle('is-open',chat.open);panel.inert=!chat.open;panel.setAttribute('aria-hidden',String(!chat.open));
  panel.setAttribute('role',narrow.matches?'dialog':'complementary');if(narrow.matches&&chat.open)panel.setAttribute('aria-modal','true');else panel.removeAttribute('aria-modal');
  backdrop.classList.toggle('is-open',chat.open&&narrow.matches);backdrop.inert=!(chat.open&&narrow.matches);
  document.body.classList.toggle('together-chat-visible',chat.open);toggle.classList.toggle('is-open',chat.open);
  toggle.querySelector('.together-chat-unread').textContent=chat.unread?String(Math.min(chat.unread,100)):'';
  toggle.setAttribute('aria-expanded',String(chat.open));toggle.setAttribute('aria-label',chat.unread?`Room chat, ${chat.unread} unread ${chat.unread===1?'message':'messages'}`:'Room chat');
  if(!chat.messages.length){if(!list.contains(empty))list.replaceChildren(empty);}
  else{
   empty.remove();const wanted=new Set(chat.messages.map(m=>m.id));for(const node of [...list.children])if(!wanted.has(node.dataset.messageId))node.remove();
   const existing=new Map([...list.children].map(node=>[node.dataset.messageId,node]));
   chat.messages.forEach((message,index)=>{const node=existing.get(message.id)||messageNode(message);if(list.children[index]!==node)list.insertBefore(node,list.children[index]||null);if(initialized&&chat.open&&!existing.has(message.id)&&index>=chat.messages.length-3)enterChatMessage(node,message.authorId===userId);});
  }
  if(!initialized||nearBottom)requestAnimationFrame(()=>{if(chat.open)list.scrollTop=nearBottom?list.scrollHeight:chat.scrollTop;});initialized=true;
  if(input.value!==chat.draft)input.value=chat.draft;
  counter.textContent=chat.draft.length+' / 500';submit.textContent=chat.sending?'Sending…':'Send';submit.disabled=!connected||chat.sending||!chat.draft.trim();
  input.placeholder=connected?'Say hi, share a small win…':'Reconnecting… your draft stays here';error.textContent=chat.error;
 }
 list.addEventListener('scroll',()=>{chat.scrollTop=list.scrollTop;chat.atBottom=list.scrollHeight-list.scrollTop-list.clientHeight<70;});
 input.addEventListener('input',()=>{chat.draft=input.value;chat.error='';counter.textContent=chat.draft.length+' / 500';submit.disabled=!connected||chat.sending||!chat.draft.trim();error.textContent='';});
 input.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();if(!submit.disabled)form.requestSubmit();}});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!connected||chat.sending||!chat.draft.trim())return;
  const draft=chat.draft;if(!chat.pending||chat.pending.draft!==draft)chat.pending={id:crypto.randomUUID(),draft};const pending=chat.pending;
  chat.sending=true;chat.error='';render();
  try{const result=await send({id:pending.id,text:pending.draft});if(rooms.get(roomId)!==chat)return;updateRoomChat(roomId,[result.message],userId);if(chat.draft===draft)chat.draft='';chat.pending=null;}
  catch(failure){if(rooms.get(roomId)===chat)chat.error=failure.message||'Your message could not be sent. Try again.';}
  finally{chat.sending=false;if(chat.view?.panel.isConnected)chat.view.render();}
 });
 document.addEventListener('keydown',keys,true);narrow.addEventListener('change',render);
 chat.view={panel,render};document.body.append(backdrop,toggle,panel);render();
 return {roomId,update(ctx){connected=ctx.connected;send=ctx.send;render();},cleanup(){document.removeEventListener('keydown',keys,true);narrow.removeEventListener('change',render);panel.remove();toggle.remove();backdrop.remove();chat.view=null;}};
}
