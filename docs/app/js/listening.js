import {setting,setSetting} from './db.js?v=2.9.1';
import {dayKey} from './store.js?v=2.9.1';
import {dj,initDJ,djEvents} from './dj.js?v=2.9.1';
import {audioEvents,stations,nowPlaying,playing} from './audio.js?v=2.9.1';
import {music,currentMusic,musicEvents,isMusicPlaying} from './windows-music.js?v=2.9.1';
import {musicTrack} from './music-core.js?v=2.9.1';

export const listening={days:new Set(),get recent(){return dj.recent;},saved:[]};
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
const saveRecent=()=>setSetting('listening-recent',dj.recent);
export async function clearHistory(){
 dj.recent=[];
 await saveRecent();
 djEvents.dispatchEvent(new Event('change'));
}
function remember(item){
 if(!dj.remember||!item)return;
 dj.recent=[item,...dj.recent.filter(r=>r.source!==item.source||r.track.id!==item.track.id)].slice(0,40);
 saveRecent();notify();
}
export async function initListening(){
 await initDJ();
 djEvents.addEventListener('change',notify);
 const headphones=()=>document.body?.classList.toggle('pip-listening',isMusicPlaying()||playing);
 musicEvents.addEventListener('change',headphones);
 audioEvents.addEventListener('change',headphones);
 audioEvents.addEventListener('video-selected',e=>remember(recentItem('youtube',e.detail,0)));
 const [days,recent,saved]=await Promise.all(['listening-days','listening-recent','listening-favorites'].map(key=>setting(key,[])));
 listening.days=new Set(Array.isArray(days)?days:[]);
 listening.saved=Array.isArray(saved)?saved:[];
 dj.recent=(Array.isArray(recent)?recent:[]).slice(0,40).map(item=>{
  try{return recentItem(item.source,item.track,item.position);}catch{return null;}
 }).filter(Boolean);
 musicEvents.addEventListener('deckchange',()=>watchListening(document.getElementById('windows-music-audio')));
 watchListening(document.getElementById('audio-player'));
 watchListening(document.getElementById('windows-music-audio'));
}
function watchListening(media){
  if(!media)return;
  let active=null,last=0;
  const save=()=>{if(dj.remember&&dj.recent.includes(active))return saveRecent();};
  media.addEventListener('playing',()=>{
   rememberDay();
   const native=media===document.getElementById('windows-music-audio');
   const track=native?currentMusic():stations.find(s=>s.name===nowPlaying);
   active=dj.remember&&track&&recentItem(native?'youtube':'radio',track,media.currentTime);
   if(!active)return;
   last=active.position||0;
   remember(active);
  });
  media.addEventListener('timeupdate',()=>{
   if(!media.paused&&media.readyState>=3)rememberDay();
   if(!dj.remember||active?.source!=='youtube'||!media.currentSrc||media.currentTime<=0)return;
   active.position=media.currentTime;
   if(Math.abs(last-active.position)>=10){last=active.position;save();}
  });
  media.addEventListener('pause',()=>{
   if(!dj.remember||active?.source!=='youtube')return;
   if(media.currentTime>0)active.position=media.currentTime;
   save();notify();
  });
  media.addEventListener('ended',()=>{if(dj.remember&&active?.source==='youtube'){active.position=0;save();notify();}active=null;});
  media.addEventListener('emptied',()=>{active=null;});
}
