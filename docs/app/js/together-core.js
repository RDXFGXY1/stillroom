// Presentation only: server invitations and account activation enforce access.
export class BetaUnlock {
 constructor(){this.reset();}
 reset(){this.stage='idle';this.clicks=[];this.index=0;this.deadline=0;this.holdAt=null;}
 click(now){
  if(this.stage!=='idle')this.reset();
  this.clicks=this.clicks.filter(time=>now-time<=5000);this.clicks.push(now);
  if(this.clicks.length===7){this.stage='modes';this.deadline=now+10000;this.index=0;return true;}return false;
 }
 mode(mode,now){
  if(this.stage!=='modes')return false;if(now>this.deadline){this.reset();return false;}
  if(mode!==['long','focus','short','focus'][this.index]){this.reset();return false;}
  this.index++;if(this.index===4){this.stage='hold';this.deadline=now+15000;return true;}return false;
 }
 hold(now){if(this.stage!=='hold'||now>this.deadline){this.reset();return false;}this.holdAt=now;return true;}
 release(now){const unlocked=this.stage==='hold'&&this.holdAt!==null&&now-this.holdAt>=3000&&now<=this.deadline;this.reset();return unlocked;}
}
export function sharedSeconds(room,serverOffset=0,now=Date.now()){
 const serverNow=now+serverOffset;
 if(room.mode==='stopwatch')return Math.floor((room.elapsedMs+(room.startedAt?Math.max(0,serverNow-room.startedAt):0))/1000);
 return Math.ceil(Math.max(0,room.endsAt?room.endsAt-serverNow:room.remainingMs)/1000);
}
export function inviteFromHash(hash){const match=/^#together\/join\/([a-f0-9-]{36}\.[a-f0-9]{64})$/i.exec(hash);return match?.[1]||'';}
export function clockParts(value){const index=value.indexOf(':');return index<0?[value,'','']:[value.slice(0,index),':',value.slice(index+1)];}
