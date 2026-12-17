import {setting,setSetting} from './db.js?v=2.8.2';
import {dayKey} from './store.js?v=2.8.2';
import {music,currentMusic} from './windows-music.js?v=2.8.2';
import {musicTrack} from './music-core.js?v=2.8.2';

export const listening={days:new Set(),recent:[],saved:[]};
export const listeningEvents=new EventTarget();
const notify=()=>listeningEvents.dispatchEvent(new Event('change'));

export function listeningWeek(days,now=new Date()){
 const date=new Date(now);
 date.setHours(12,0,0,0);
 const today=dayKey(date),week=[];
 // Yesterday keeps the streak alive until the end of today.
 if(!days.has(today))date.setDate(date.getDate()-1);
 let streak=0;
 while(days.has(dayKey(date))){
  streak++;date.setDate(date.getDate()-1);
 }
 const start=new Date(now);
 start.setHours(12,0,0,0);
 start.setDate(start.getDate()-(start.getDay()+6)%7);
 for(let i=0;i<7;i++){
  const key=dayKey(start);
  week.push({key,listened:days.has(key),today:key===today});
  start.setDate(start.getDate()+1);
 }
 return {streak,week};
}
export async function toggleStation(id){
 const next=listening.saved.includes(id)?listening.saved.filter(key=>key!==id):[...listening.saved,id];
 await setSetting('listening-favorites',next);
 listening.saved=next;notify();
}
function rememberDay(){
 const key=dayKey();
 if(listening.days.has(key))return;
 listening.days.add(key);
 setSetting('listening-days',[...listening.days]).catch(()=>{listening.days.delete(key);notify();});
 notify();
}
function recentItem(source,track,position){
 if(source==='youtube')return {source,track:musicTrack(track),position:Math.max(0,Number(position)||0)};
 if(source==='radio'&&typeof track?.id==='string')return {source,track:{id:track.id}};
}
export async function initListening(){
 const [days,recent,saved]=await Promise.all(['listening-days','listening-recent','listening-favorites'].map(key=>setting(key,[])));
 listening.days=new Set(Array.isArray(days)?days:[]);
 listening.saved=Array.isArray(saved)?saved:[];
 listening.recent=(Array.isArray(recent)?recent:[]).slice(0,4).map(item=>{
  try{return recentItem(item.source,item.track,item.position);}catch{return null;}
 }).filter(Boolean);
 for(const media of [document.getElementById('audio-player'),document.getElementById('windows-music-audio')]){
  if(!media)continue;
  let active=null,last=0;
  const save=()=>setSetting('listening-recent',listening.recent);
  media.addEventListener('playing',()=>{
   rememberDay();
   const track=currentMusic();
   active=track&&recentItem(music.source,track,media.currentTime);
   if(!active)return;
   last=active.position||0;
   listening.recent=[active,...listening.recent.filter(item=>item.source!==active.source||item.track.id!==active.track.id)].slice(0,4);
   save();notify();
  });
  media.addEventListener('timeupdate',()=>{
   if(!media.paused&&media.readyState>=3)rememberDay();
   if(active?.source!=='youtube'||!media.currentSrc||media.currentTime<=0)return;
   active.position=media.currentTime;
   if(Math.abs(last-active.position)>=10){last=active.position;save();}
  });
  media.addEventListener('pause',()=>{
   if(active?.source!=='youtube')return;
   if(media.currentTime>0)active.position=media.currentTime;
   save();notify();
  });
  media.addEventListener('ended',()=>{if(active?.source==='youtube'){active.position=0;save();notify();}active=null;});
  media.addEventListener('emptied',()=>{active=null;});
 }
}
