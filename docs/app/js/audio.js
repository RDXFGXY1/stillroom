import {rankMusic} from './dj.js?v=2.9.0';
import {extensionMusic,relatedVideos} from './extension-music.js?v=2.9.0';
import {setting,setSetting,put,read,uid} from './db.js?v=2.9.0';
import {h,button,toast} from './dom.js?v=2.9.0';
export const defaultStations=[{id:'groove',name:'Groove Salad',url:'https://ice1.somafm.com/groovesalad-128-mp3',description:'Chill downtempo beats'},{id:'fluid',name:'Fluid',url:'https://ice1.somafm.com/fluid-128-mp3',description:'Instrumental hip-hop'},{id:'classic',name:'Groove Salad Classic',url:'https://ice1.somafm.com/gsclassic-128-mp3',description:'Early 2000s downtempo'},{id:'drone',name:'Drone Zone',url:'https://ice1.somafm.com/dronezone-128-mp3',description:'Calm ambient, few beats'}];
export const defaultVideos=[{id:'rFZHOHl-L8A',name:'Lofi Girl: study radio'}];
export let stations=[],videos=[],nowPlaying='',sourceType='',playing=false,volume=45;
let localUrl, media, yt, playbackId=0;
export let mixEnabled=true;
export function setMixEnabled(value){mixEnabled=value;return setSetting('music-autoplay',value);}
export const audioEvents=new EventTarget();
export function positionYoutube(){
  if(!yt)return;
  const slot=document.querySelector('.youtube-slot'),rect=slot?.getBoundingClientRect();
  const docked=!!rect&&rect.top>=80&&rect.bottom<innerHeight-95;
  yt.classList.toggle('docked',docked);
  yt.style.left=docked?`${rect.left}px`:'';yt.style.top=docked?`${rect.top}px`:'';yt.style.width=docked?`${rect.width}px`:'';
}
const update=()=>{audioEvents.dispatchEvent(new Event('change'));document.getElementById('now-playing-label').textContent=nowPlaying||'No sound playing';document.getElementById('now-playing-toggle').textContent=sourceType==='youtube'?'Stop':playing?'Pause':'Play';document.getElementById('now-playing').hidden=!nowPlaying;positionYoutube();};
export function mediaUrl(value){let url;try{url=new URL(value);}catch{throw new Error('Enter a complete HTTPS stream URL.');}if(!['https:','http:'].includes(url.protocol))throw new Error('Use an HTTP or HTTPS media URL.');return url.href;}
export function youtubeId(value){try{const url=new URL(value);const host=url.hostname.replace(/^www\./,'');let id=host==='youtu.be'?url.pathname.slice(1):['youtube.com','m.youtube.com'].includes(host)?url.searchParams.get('v')||url.pathname.split('/').filter(Boolean).pop():'';if(!/^[\w-]{11}$/.test(id||''))throw 0;return id;}catch{throw new Error('Paste a valid YouTube video or live link.');}}
export function stopAudio(){stopSources();sourceType='';nowPlaying='';update();}
function stopSources(){playbackId++;media.pause();media.removeAttribute('src');media.load();yt.replaceChildren();yt.hidden=true;if(localUrl){URL.revokeObjectURL(localUrl);localUrl=null;}playing=false;}
export async function playRadio(station){stopSources();sourceType='audio';nowPlaying=station.name;media.src=mediaUrl(station.url);try{await media.play();playing=true;}catch{toast('The station could not be reached. Try another stream.',true);}update();}
export async function playLocal(file){if(!file)return;stopSources();if(!file.type.startsWith('audio/')&&!file.type.startsWith('video/'))throw new Error('Choose an audio or video file.');const id='audio:'+uid();await put('blobs',{id,blob:file});await setSetting('local-audio',{id,name:file.name});localUrl=URL.createObjectURL(file);sourceType='audio';nowPlaying=file.name;media.src=localUrl;await media.play().catch(()=>toast('Press Play to start your file.'));playing=!media.paused;update();}
export async function playSavedLocal(){const saved=await setting('local-audio',null);if(!saved)throw new Error('Choose a local audio file first.');const record=await read('blobs',saved.id);if(!record)throw new Error('That audio file is unavailable.');stopSources();localUrl=URL.createObjectURL(record.blob);media.src=localUrl;nowPlaying=saved.name;sourceType='audio';await media.play().catch(()=>toast('This media could not be played.',true));playing=!media.paused;update();}
export async function playYoutube(video){
 stopSources();
 const id=playbackId;
 sourceType='youtube';nowPlaying=video.name;
 let playlist='';
 if(extensionMusic&&mixEnabled){
  update();
  const ids=await relatedVideos(video.id,video).catch(()=>[]);
  if(id!==playbackId)return;
  if(ids.length)playlist='&playlist='+ids.join(',');
 }
 if(!extensionMusic&&mixEnabled&&!playlist){
  const saved=videos.filter(v=>v.id!==video.id&&/^[a-zA-Z0-9_-]{11}$/.test(v.id));
  const next=rankMusic(saved,video).slice(0,24);
  if(next.length)playlist='&playlist='+next.map(t=>t.id).join(',');
 }
 yt.hidden=false;const frame=h('iframe',{src:`https://www.youtube.com/embed/${encodeURIComponent(video.id)}?autoplay=1${playlist}`,title:video.name,allow:'autoplay; encrypted-media; picture-in-picture',referrerpolicy:'strict-origin-when-cross-origin',allowfullscreen:true});yt.append(frame,h('p',{class:'youtube-help'},'If YouTube is unavailable, ',h('a',{href:`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`,target:'_blank',rel:'noopener'},'open on YouTube ↗')));playing=true;update();audioEvents.dispatchEvent(new CustomEvent('video-selected',{detail:video}));}
export async function toggleAudio(){if(sourceType==='youtube'){stopSources();sourceType='';nowPlaying='';}else if(!media.src){await playRadio(stations[0]||defaultStations[0]);return;}else if(media.paused){await media.play().catch(()=>toast('This audio source could not be played.',true));}else media.pause();playing=sourceType==='audio'&&!media.paused;update();}
export async function setVolume(value){volume=Number(value);media.volume=volume/100;await setSetting('volume',volume);}
export async function saveStations(value){stations=value;await setSetting('stations',stations);}
export async function saveVideos(value){videos=value;await setSetting('youtube-videos',videos);}
export async function initAudio(){mixEnabled=await setting('music-autoplay',extensionMusic);stations=await setting('stations',defaultStations);videos=await setting('youtube-videos',defaultVideos);volume=await setting('volume',45);media=document.getElementById('audio-player');yt=document.getElementById('youtube-player');media.volume=Math.max(0,Math.min(1,volume/100));media.addEventListener('play',()=>{playing=true;update();});media.addEventListener('pause',()=>{playing=false;update();});media.addEventListener('error',()=>{playing=false;toast('This stream is unavailable. You can edit its URL in Sounds.',true);update();});document.getElementById('now-playing-toggle').addEventListener('click',()=>toggleAudio().catch(e=>toast(e.message,true)));window.addEventListener('resize',positionYoutube);document.addEventListener('scroll',positionYoutube,true);}
