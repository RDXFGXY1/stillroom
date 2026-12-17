import {setting,setSetting,read} from './db.js?v=2.8.1';
import {toast} from './dom.js?v=2.8.1';
import {musicLibrary,musicTrack,moveMusicQueue,removeMusicQueue} from './music-core.js?v=2.8.1';
import {stopAudio,playRadio,playLocal,playSavedLocal,toggleAudio,setVolume,volume,audioEvents,playing as legacyPlaying} from './audio.js?v=2.8.1';

export const musicEvents=new EventTarget();
export const music={autoplay:true,available:false,ready:false,liveReady:false,missing:[],queue:[],favorites:[],index:-1,position:0,duration:0,volume:45,status:'idle',source:'youtube',external:null,seekable:false,error:'',query:'',results:[],searching:false,searchError:'',tab:'search'};
let token='',media,requestId=0,loading,searchRequest,searchId=0,saving=Promise.resolve(),view=null,lastSavedPosition=0;
export const currentMusic=()=>music.source==='youtube'?music.queue[music.index]||null:music.external;
export const isMusicPlaying=()=>music.status==='playing';
export const isFavorite=id=>music.favorites.some(track=>track.id===id);
export function bindMusicView(root,paint,progress){view={root,paint,progress};}
const progress=()=>{musicEvents.dispatchEvent(new Event('progress'));if(view?.root.isConnected)view.progress();};
function emit(){musicEvents.dispatchEvent(new Event('change'));if(view?.root.isConnected)view.paint();updateMediaSession();}
function persist(){const snapshot=musicLibrary({queue:music.queue,favorites:music.favorites,index:music.index,position:music.position});saving=saving.catch(()=>{}).then(()=>setSetting('music-library-v1',snapshot));saving.catch(()=>toast('Your music is still available in this tab, but the library could not be saved.',true));return saving;}
async function connection(){const response=await fetch('/_stillroom/music',{cache:'no-store',signal:AbortSignal.timeout(2500)});if(!response.ok)throw new Error('Open the new Windows launcher to use the music player.');const data=await response.json();token=data.token;music.canRefresh=data.canRefresh===true;music.available=data.available===true;music.ready=data.ready===true;music.liveReady=data.live===true;music.missing=data.missing||[];return data;}
async function api(body,signal,retry=true){
 const response=await fetch('/_stillroom/music',{method:'POST',headers:{'Content-Type':'application/json','X-Stillroom-Token':token},body:JSON.stringify(body),signal});
 if(response.status===403&&retry){await connection();return api(body,signal,false);}
 const data=await response.json().catch(()=>({error:'The Windows music service is unavailable.'}));if(!response.ok)throw new Error(data.error||'This track could not be loaded.');return data;
}
// One speculative resolution at a time. A click adopts the same in-flight request.
let reconnects=0,retryTimer;
let warm,upcoming,hoverTimer,queuedWarm;
function cancelWarm(){
 clearTimeout(hoverTimer);
 warm?.controller.abort();
 warm=null;
}
function prepare(track){
 if(!track||track.live||music.status==='loading')return;
 if(warm?.id===track.id&&warm.until>Date.now())return;
 cancelWarm();
 const controller=new AbortController();
 const entry={id:track.id,controller,until:Date.now()+600000};
 warm=entry;
 entry.result=api({action:'resolve',id:track.id},controller.signal).catch(()=>{
  if(warm===entry)warm=null;
  return null;
 });
}
export function previewMusic(track){
 clearTimeout(hoverTimer);
 if(track)hoverTimer=setTimeout(()=>prepare(track),220);
}
function cancelUpcoming(){
 upcoming?.controller.abort();
 upcoming=null;
 queuedWarm=null;
}
export function toggleAutoplay(){
 music.autoplay=!music.autoplay;
 if(!music.autoplay){
  cancelUpcoming();cancelWarm();
 }
 emit();
 return setSetting('music-autoplay',music.autoplay);
}
async function related(track,signal){
 const filter=data=>{
  const used=new Set(music.queue.map(item=>item.id));
  return (data.tracks||[]).map(musicTrack).filter(item=>!used.has(item.id)&&!item.live);
 };
 try{
  const mix=filter(await api({action:'mix',id:track.id},signal));
  if(mix.length)return mix;
 }catch(error){if(signal.aborted)throw error;}
 const artist=track.artist.replace(/ - Topic$/i,'').trim();
 const query=((artist&&artist!=='YouTube'?artist:track.title)+' songs').slice(0,160);
 return filter(await api({action:'search',query},signal));
}
function planNext(){
 const track=currentMusic();
 if(music.source!=='youtube'||!track)return;
 const queued=music.queue[music.index+1];
 if(queued){
  if(queued.qid!==queuedWarm){queuedWarm=queued.qid;prepare(queued);}
  return;
 }
 if(!music.autoplay||music.queue.length>=200)return;
 if(upcoming?.qid===track.qid)return upcoming;
 cancelUpcoming();
 const controller=new AbortController();
 const plan=upcoming={controller,qid:track.qid};
 plan.tracks=related(track,controller.signal).then(tracks=>{
  if(plan===upcoming&&!music.queue[music.index+1])prepare(tracks[0]);
  return tracks;
 }).catch(()=>[]);
 return plan;
}
export async function searchMusic(value){
 const query=value.trim();if(!query)return;const id=++searchId;searchRequest?.abort();searchRequest=new AbortController();music.query=query;music.tab='search';music.searching=true;music.searchError='';emit();
 try{const data=await api({action:'search',query},searchRequest.signal);if(id!==searchId)return;music.results=(data.tracks||[]).map(musicTrack);prepare(music.results[0]);}
 catch(error){if(id===searchId&&error.name!=='AbortError'){music.searchError=error.message;music.results=[];}}
 finally{if(id===searchId){music.searching=false;emit();}}
}
function stopNative(){clearTimeout(retryTimer);cancelUpcoming();cancelWarm();requestId++;loading?.abort();if(media){media.pause();media.removeAttribute('src');media.load();}}
export function stopMusic(){stopNative();stopAudio();music.index=-1;music.source='youtube';music.external=null;music.status='idle';music.position=0;music.duration=0;music.error='';persist();emit();}
export function addMusic(raw){if(music.queue.length>=200)throw new Error('Your queue is full. Remove a few tracks first.');const track={...musicTrack(raw),qid:crypto.randomUUID()};music.queue.push(track);persist();emit();return music.queue.length-1;}
export async function playMusic(raw,options){const track=musicTrack(raw);let index=music.queue.findIndex(item=>item.id===track.id);if(index<0)index=addMusic(track);return playMusicIndex(index,options);}
export async function playMusicIndex(index,{resume=false,from=0,resolved=null,reconnect=false}={}){
 if(index<0||index>=music.queue.length)return;
 if(!reconnect)reconnects=0;
 const prepared=!reconnect&&warm?.id===music.queue[index].id&&warm.until>Date.now()?warm:null;
 if(prepared)warm=null;
 stopNative();const id=requestId;loading=prepared?.controller||new AbortController();const track=music.queue[index],position=resume?music.position:from;
 music.source='youtube';music.external=null;stopAudio();music.index=index;music.position=position;music.duration=track.duration;music.status='loading';music.error='';music.seekable=false;persist();emit();
 try{
  const result=resolved||(prepared&&await prepared.result)||(id===requestId&&await api({action:'resolve',id:track.id,refresh:music.canRefresh&&reconnect||undefined},loading.signal));if(id!==requestId)return;
  const resolvedIndex=music.queue.findIndex(item=>item.qid===track.qid);if(resolvedIndex<0)return;music.index=resolvedIndex;music.queue[resolvedIndex]={...musicTrack(result.track),qid:track.qid};music.seekable=result.seekable===true;music.duration=result.track.duration||0;media.src=result.url;media.volume=music.volume/100;
  if(position>0&&music.seekable)media.addEventListener('loadedmetadata',()=>{if(id===requestId&&media.duration>position)media.currentTime=position;},{once:true});
  await media.play();if(id!==requestId)return;music.status='playing';persist();emit();
 }catch(error){if(id!==requestId||error.name==='AbortError')return;music.status=error.name==='NotAllowedError'?'paused':'error';music.error=error.name==='NotAllowedError'?'Press play to start your music.':error.message;emit();}
}
export async function toggleMusic(force){
 if(music.status==='loading')return;
 if(music.source!=='youtube'){if(force===false&&legacyPlaying||force===true&&!legacyPlaying||force===undefined)await toggleAudio();music.status=legacyPlaying?'playing':'paused';emit();return;}
 if(!currentMusic()){if(music.queue.length)await playMusicIndex(0);return;}
 if(force===false||force===undefined&&!media.paused){media.pause();music.status='paused';persist();emit();return;}
 if(!media.hasAttribute('src')||music.status==='error'||music.status==='ended'){await playMusicIndex(music.index,{resume:music.status!=='ended'});return;}
 await media.play();music.status='playing';music.error='';emit();
}
export async function nextMusic(){
 if(music.index+1<music.queue.length||music.source!=='youtube'&&music.queue.length){
  return playMusicIndex(music.source==='youtube'?music.index+1:0);
 }
 const plan=planNext();
 if(plan){
  const id=requestId;
  music.status='loading';emit();
  const tracks=await plan.tracks;
  if(id!==requestId)return;
  if(music.index+1<music.queue.length)return playMusicIndex(music.index+1);
  if(plan===upcoming&&music.autoplay&&music.queue.length<200){
   // Only append a recommendation after it resolves. A queue edit wins even mid-request.
   for(const next of tracks.slice(0,3)){
    if(music.queue.some(t=>t.id===next.id))continue;
    const ready=warm?.id===next.id&&warm.until>Date.now()?warm:null;
    const result=await (ready?ready.result:api({action:'resolve',id:next.id},plan.controller.signal).catch(()=>null));
    if(id!==requestId)return;
    if(music.index+1<music.queue.length)return playMusicIndex(music.index+1);
    if(plan!==upcoming||!music.autoplay||music.queue.length>=200)break;
    if(!result?.url||result.track.live)continue;
    return playMusicIndex(addMusic(result.track),{resolved:result});
   }
   if(music.autoplay)music.error='No playable recommendations found. Try another song.';
  }
 }
 cancelUpcoming();media?.pause();music.status='ended';music.position=0;persist();emit();
}
export async function previousMusic(){if(music.source==='youtube'&&music.seekable&&music.position>3){seekMusic(0);return;}if(music.index>0)await playMusicIndex(music.index-1);else if(music.queue.length)await playMusicIndex(0);}
export function seekMusic(seconds){if(!music.seekable||music.source!=='youtube'||!media?.hasAttribute('src'))return;const value=Math.max(0,Math.min(music.duration||0,Number(seconds)||0));media.currentTime=value;music.position=value;progress();persist();}
export function moveMusic(from,to){const changed=moveMusicQueue(music.queue,from,to,music.index);Object.assign(music,changed);persist();emit();}
export async function removeMusic(at){const playing=isMusicPlaying(),changed=removeMusicQueue(music.queue,at,music.index);music.queue=changed.queue;music.index=changed.index;if(changed.removedCurrent&&music.source==='youtube'){stopNative();music.position=0;music.duration=currentMusic()?.duration||0;music.status=music.index<0?'idle':'paused';if(playing&&music.index>=0){await playMusicIndex(music.index);return;}}persist();emit();}
export function clearMusicQueue(){if(music.source==='youtube')stopMusic();music.queue=[];music.index=-1;persist();emit();}
export function favoriteMusic(raw){const track=musicTrack(raw);if(isFavorite(track.id))music.favorites=music.favorites.filter(item=>item.id!==track.id);else{if(music.favorites.length>=500)throw new Error('Your favorites are full. Remove a track first.');music.favorites.push(track);}persist();emit();}
export async function musicVolume(value){music.volume=Math.max(0,Math.min(100,Number(value)||0));if(media)media.volume=music.volume/100;const saved=setVolume(music.volume);emit();await saved;}
export async function playMusicRadio(station){stopNative();music.source='radio';music.external={id:station.id,title:station.name,artist:'Radio station',live:true,duration:0};music.error='';music.seekable=false;music.position=0;music.duration=0;await playRadio(station);music.status=legacyPlaying?'playing':'error';if(!legacyPlaying)music.error='This station could not connect. Try another one.';emit();}
export async function playMusicFile(file){if(!file)return;if(!file.type.startsWith('audio/')&&!file.type.startsWith('video/'))throw new Error('Choose an audio or video file.');stopNative();music.source='local';music.external={id:'local',title:file.name,artist:'Your local audio',duration:0};music.error='';music.seekable=false;music.position=0;music.duration=0;await playLocal(file);music.status=legacyPlaying?'playing':'paused';emit();}
export async function playMusicSaved(){const saved=await setting('local-audio',null);if(!saved||!await read('blobs',saved.id))throw new Error('Choose a local audio file first.');stopNative();music.source='local';music.external={id:'local',title:saved.name,artist:'Your local audio',duration:0};music.seekable=false;music.position=0;music.duration=0;music.error='';await playSavedLocal();music.status=legacyPlaying?'playing':'paused';emit();}
export function musicTab(tab){music.tab=tab;emit();}
export async function refreshMusicTools(){await connection();emit();}
function updateMediaSession(){
 if(!('mediaSession'in navigator))return;const track=currentMusic();if(!track){navigator.mediaSession.metadata=null;return;}
 try{navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:track.artist||'Stillroom',album:'Stillroom',artwork:track.thumbnail?[{src:track.thumbnail,sizes:'480x360',type:'image/jpeg'}]:[]});navigator.mediaSession.playbackState=isMusicPlaying()?'playing':'paused';}catch{}
}
export async function initWindowsMusic(){
 if(location.protocol!=='http:'||!['127.0.0.1','localhost','stillroom.localhost'].includes(location.hostname))return false;
 try{await connection();}catch{return false;}if(!music.available)return false;
 media=document.createElement('audio');media.preload='metadata';media.id='windows-music-audio';document.body.append(media);document.body.classList.add('windows-music');
 music.autoplay=await setting('music-autoplay',true);
 const saved=await setting('music-library-v1',null),library=musicLibrary(saved||{});if(!saved){const old=await setting('youtube-videos',null);library.favorites=musicLibrary({favorites:Array.isArray(old)?old:[]}).favorites;}
 Object.assign(music,library);music.volume=volume;music.duration=currentMusic()?.duration||0;music.status=currentMusic()?'paused':'idle';media.volume=music.volume/100;
 media.addEventListener('timeupdate',()=>{if(music.source!=='youtube'||!media.hasAttribute('src'))return;music.position=media.currentTime||0;progress();
 if(isMusicPlaying()&&music.duration>0&&music.duration-music.position<=45&&!currentMusic()?.live)planNext();
 if(Math.abs(music.position-lastSavedPosition)>=10){lastSavedPosition=music.position;persist();}});
 media.addEventListener('durationchange',()=>{if(music.source==='youtube'){music.duration=Number.isFinite(media.duration)?media.duration:currentMusic()?.duration||0;progress();}});
 media.addEventListener('playing',()=>{if(music.source!=='youtube')return;music.status='playing';music.error='';emit();});
 media.addEventListener('pause',()=>{if(music.source!=='youtube'||music.status==='loading'||music.status==='idle'||music.status==='ended'||music.status==='error')return;music.status='paused';emit();});
 media.addEventListener('waiting',()=>{if(music.source==='youtube'&&music.status==='playing'){music.status='buffering';emit();}});
 media.addEventListener('ended',()=>{if(music.source!=='youtube')return;nextMusic().catch(error=>{music.status='error';music.error=error.message;emit();});});
 media.addEventListener('error',()=>{
  if(music.source!=='youtube'||!media.hasAttribute('src')||!currentMusic()||!media.error)return;
  if(reconnects>=2){music.status='error';music.error='Could not reconnect to this track. Press play to try a fresh stream.';emit();return;}
  const track=currentMusic().qid,position=media.currentTime||music.position;
  stopNative();const generation=requestId;
  music.status='buffering';music.error='Reconnecting…';emit();
  retryTimer=setTimeout(()=>{
   if(requestId!==generation||currentMusic()?.qid!==track||music.status!=='buffering')return;
   playMusicIndex(music.index,{from:position,reconnect:true});
  },++reconnects*600);
 });
 audioEvents.addEventListener('change',()=>{if(music.source!=='youtube'&&music.external){music.status=legacyPlaying?'playing':'paused';emit();}});
 if('mediaSession'in navigator)for(const [name,handler]of Object.entries({play:()=>toggleMusic(true),pause:()=>toggleMusic(false),nexttrack:nextMusic,previoustrack:previousMusic,seekto:details=>seekMusic(details.seekTime),seekbackward:details=>seekMusic(music.position-(details.seekOffset||10)),seekforward:details=>seekMusic(music.position+(details.seekOffset||10))})){try{navigator.mediaSession.setActionHandler(name,details=>Promise.resolve(handler(details)).catch(()=>{}));}catch{}}
 window.addEventListener('pagehide',()=>persist());return true;
}
