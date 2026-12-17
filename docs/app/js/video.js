import {all,put,read,setSetting,setting,uid,remove} from './db.js?v=2.8.2';
import {toast} from './dom.js?v=2.8.2';
import {createSceneTheme} from './theme.js?v=2.8.2';
import {createScenePoster} from './scene-poster.js?v=2.8.2';
export const builtInScenes=[
  ['', 'Dusk by the lake', 'dusk.svg'],
  ['a-cozy-lo-fi-night-for-study-moewalls-com.mp4', 'Cozy study night', 'study.webp'],
  ['depressed-anime-girl-coffee-shop-rainy-night-moewalls-com.mp4', 'Rainy coffee shop', 'coffee.webp'],
  ['girl-and-cat-midnight-lofi-moewalls-com.mp4', 'Midnight with a cat', 'lofi.webp'],
  ['girl-watching-rain-in-cyberpunk-city-moewalls-com.mp4', 'Cyberpunk rain', 'piano.webp'],
  ['hacker-room-rainy-night-moewalls-com.mp4', 'Rainy hacker room', 'hacker.webp'],
  ['japanese-lanterns-street-moewalls-com.mp4', 'Lantern street', 'lanterns.webp'],
  ['lofi-girl-looking-at-the-stars-moewalls-com.mp4', 'Looking at the stars', 'stars.webp'],
  ['neon-dreams-and-rainy-nights-moewalls-com.mp4', 'Neon dreams', 'neon.webp'],
  ['neon-purple-midnight-chill-moewalls-com.mp4', 'Purple midnight', 'midnight.webp'],
  ['pixel-room-rainy-night-moewalls-com.mp4', 'Pixel rain room', 'pixel-rain.webp'],
  ['rainy-cat-cafe-moewalls-com.mp4', 'Rainy cat café', 'cafe.webp'],
  ['stargazing-midnight-moewalls-com.mp4', 'Midnight stargazing', 'stargaze.webp'],
  ['the-hidden-ivy-cafe-moewalls-com.mp4', 'Hidden ivy café', 'ivy.webp'],
  ['ukinami-yuzuhas-pixelated-lofi-moewalls-com.mp4', 'Pixel lo-fi', 'pixel-lofi.webp'],
  ['vecteezy_ai-generated-cat-in-kitchen-with-pot-and-cup-in-the-style_35644727.mp4', 'Cat in the kitchen', 'moonlight.webp']
];
export let scenes=[],activeScene='',videoPaused=false;
let objectUrl=null,sceneTheme,scenePoster,sceneLoad=0;
const video=()=>document.getElementById('wallpaper');
export async function loadScene(id) {
  const ticket=++sceneLoad;
  const oldUrl=objectUrl;objectUrl=null;activeScene=id;const element=video();element.pause();element.removeAttribute('src');element.load();
  if(oldUrl?.startsWith('blob:'))URL.revokeObjectURL(oldUrl);
  if(id.startsWith('local:')){const record=await read('blobs',id);if(ticket!==sceneLoad)return;if(record)objectUrl=URL.createObjectURL(record.blob);else{activeScene='';toast('That saved scene is missing. Choose another scene.',true);}}
  else if(id && builtInScenes.some(([file])=>file===id))objectUrl=`wallpapers/${encodeURIComponent(id)}`;
  sceneTheme?.scene(activeScene);
  scenePoster?.select(activeScene);
  if(objectUrl){element.src=objectUrl;element.load();element.hidden=false;if(!videoPaused && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.hidden)element.play().catch(()=>toast('Press Play scene to start the video.'));}else element.hidden=true;
  await setSetting('active-scene',activeScene);
}
export async function saveVideo(file){if(!file?.type.startsWith('video/'))throw new Error('Choose a video file.');const id='local:'+uid();await put('blobs',{id,blob:file});scenes.push({id,name:file.name});await setSetting('saved-scenes',scenes);await loadScene(id);toast('Video saved on this device.');}
export async function deleteScene(id){if(activeScene===id)await loadScene('');await remove('blobs',id);scenes=scenes.filter(s=>s.id!==id);await setSetting('saved-scenes',scenes);}
export async function toggleScene(){videoPaused=!video().paused;if(videoPaused)video().pause();else if(video().src)await video().play().catch(()=>{videoPaused=true;toast('This video could not be played.',true);});await setSetting('scene-paused',videoPaused);}
export async function setBlur(value){document.documentElement.style.setProperty('--scene-blur',`${value}px`);scenePoster?.settings({blur:Number(value)});await setSetting('blur',Number(value));}
export async function setDim(value){document.documentElement.style.setProperty('--scene-dim',String(value/100));scenePoster?.settings({dim:Number(value)});await setSetting('dim',Number(value));}
export async function initVideo(){sceneTheme=createSceneTheme(video());scenePoster=createScenePoster(video());scenes=await setting('saved-scenes',[]);videoPaused=await setting('scene-paused',false);await setBlur(await setting('blur',0));await setDim(await setting('dim',15));await loadScene(await setting('active-scene',''));document.addEventListener('visibilitychange',()=>{if(document.hidden)video().pause();else if(!videoPaused && !matchMedia('(prefers-reduced-motion: reduce)').matches && video().src)video().play().catch(()=>{});});video().addEventListener('error',()=>toast('This video format cannot be played. Try an MP4 or WebM.',true));}
