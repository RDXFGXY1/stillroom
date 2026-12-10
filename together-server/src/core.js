export const uuidPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export class ApiError extends Error {constructor(status,message){super(message);this.status=status;}}
export function requireValue(value,status,message){if(!value)throw new ApiError(status,message);}
export function text(value,max=80){return typeof value==='string'?value.trim().slice(0,max):'';}
export function username(value){const name=text(value,40).toLowerCase();requireValue(/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name),400,'Use a username with 3–32 letters, numbers, dots, dashes or underscores.');return name;}
export function password(value){requireValue(typeof value==='string'&&value.length>=12&&new TextEncoder().encode(value).length<=72,400,'Use a password of at least 12 characters and at most 72 UTF-8 bytes.');return value;}
export function json(value,status=200,headers={}){return Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});}
export async function body(request){
 requireValue(Number(request.headers.get('Content-Length')||0)<=8192,413,'Request too large.');
 const reader=request.body?.getReader(),decoder=new TextDecoder();let source='',bytes=0;
 if(reader)try{for(;;){const chunk=await reader.read();if(chunk.done)break;bytes+=chunk.value.byteLength;if(bytes>8192){await reader.cancel();throw new ApiError(413,'Request too large.');}source+=decoder.decode(chunk.value,{stream:true});}source+=decoder.decode();}finally{reader.releaseLock();}
 let value;try{value=JSON.parse(source);}catch{throw new ApiError(400,'Send valid JSON.');}requireValue(value&&typeof value==='object'&&!Array.isArray(value),400,'Send a JSON object.');return value;
}
export async function digest(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,'0')).join('');}
export function randomToken(){return [...crypto.getRandomValues(new Uint8Array(32))].map(v=>v.toString(16).padStart(2,'0')).join('');}
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
export function chatMessage(input,actor,now=Date.now()){
 requireValue(uuidPattern.test(input.id||''),400,'Invalid message ID.');
 requireValue(typeof input.text==='string',400,'Write a message first.');
 const message=input.text.replace(/\r\n?/g,'\n').trim();
 requireValue(message.length>0&&message.length<=500,400,'Messages must contain 1–500 characters.');
 requireValue(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message),400,'This message contains unsupported control characters.');
 return{id:input.id,authorId:actor.id,name:actor.name,text:message,createdAt:now};
}
export function chatRate(previous,now=Date.now()){
 const current=previous&&now-previous.start<10000?previous:{start:now,count:0};
 requireValue(current.count<5,429,'A little slower — you can send five messages every ten seconds.');
 return{start:current.start,count:current.count+1};
}
export function roomSnapshot(room,now=Date.now()){
 const running=room.mode==='stopwatch'?!!room.startedAt:!!room.endsAt&&room.endsAt>now;
 const remainingMs=room.endsAt?Math.max(0,room.endsAt-now):room.remainingMs;
 return {...room,remainingMs,running,serverNow:now};
}
export function controlRoom(room,command,now=Date.now()){
 requireValue(command.version===room.version,409,'The room changed. Please try again.');
 const next={...room};
 if(next.endsAt){next.remainingMs=Math.max(0,next.endsAt-now);next.endsAt=null;}
 if(next.startedAt){next.elapsedMs+=Math.max(0,now-next.startedAt);next.startedAt=null;}
 const duration=()=>next.mode==='focus'?next.focusMinutes*60000:next.mode==='long'?15*60000:next.mode==='short'?next.breakMinutes*60000:0;
 switch(command.action){
  case 'start':if(next.mode==='stopwatch')next.startedAt=now;else next.endsAt=now+(next.remainingMs||duration());break;
  case 'pause':break;
  case 'reset':next.remainingMs=duration();next.elapsedMs=0;break;
  case 'mode':requireValue(['focus','short','long','stopwatch'].includes(command.mode),400,'Unknown timer mode.');next.mode=command.mode;next.remainingMs=duration();next.elapsedMs=0;break;
  case 'plan':requireValue([25,50].includes(command.minutes),400,'Choose 25 or 50 minutes.');next.focusMinutes=command.minutes;next.breakMinutes=command.minutes/5;next.mode='focus';next.remainingMs=duration();next.elapsedMs=0;break;
  default:throw new ApiError(400,'Unknown timer action.');
 }
 next.version++;next.updatedAt=now;return next;
}
