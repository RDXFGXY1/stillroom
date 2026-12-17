import {initTimerMusic} from './timer-music.js?v=2.9.3';
import {h,button} from './dom.js?v=2.9.3';
import {musicIcon as icon} from './music-icons.js?v=2.9.3';
import {musicTime,musicTitle} from './music-core.js?v=2.9.3';
import {music,musicEvents,currentMusic,isMusicPlaying,isFavorite,toggleMusic,nextMusic,previousMusic,favoriteMusic,stopMusic} from './windows-music.js?v=2.9.3';
let player,paintMini,paintTimer;
export function syncMusicMini(){paintMini?.();paintTimer?.();}
export async function initMusicMini(){
 paintTimer??=await initTimerMusic();
 if(!music.available||player)return;
 const cover=h('div',{class:'music-mini-cover'},icon('note')),title=h('strong',{},''),artist=h('span',{},''),time=h('span',{class:'music-mini-time'},''),line=h('span',{class:'music-mini-progress'});
 const transport=(name,label,run,style='')=>button(icon(name),run,'music-button '+style,{'aria-label':label,title:label});
 const previous=transport('previous','Previous track',previousMusic),play=transport('play','Play music',()=>toggleMusic(),'music-mini-play primary'),next=transport('next','Next track',nextMusic),favorite=transport('heart','Save to favorites',()=>favoriteMusic(currentMusic()),'music-favorite'),close=transport('close','Stop music',stopMusic,'music-mini-stop');
 player=h('aside',{id:'music-mini',class:'glass music-mini',hidden:true,'aria-label':'Music mini player'},h('a',{href:'#sounds',class:'music-mini-track','aria-label':'Open music player'},cover,h('span',{},title,artist)),close,h('div',{class:'music-mini-bottom'},favorite,h('div',{class:'music-mini-transport'},previous,play,next),time),line);
 document.body.append(player);let lastArt='',wasHidden=true;
 const progress=()=>{line.style.transform=`scaleX(${music.duration&&music.seekable?Math.min(1,music.position/music.duration):0})`;time.textContent=currentMusic()?.live?'LIVE':musicTime(music.position);};
 paintMini=()=>{
  const track=currentMusic();player.hidden=!track||location.hash==='#sounds'||document.body.dataset.route==='timer';if(!player.hidden&&wasHidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)player.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});wasHidden=player.hidden;if(!track)return;
  title.textContent=musicTitle(track);artist.textContent=music.status==='loading'?'Finding your stream…':music.error?'Press play to reconnect':track.artist;
  if(lastArt!==track.id){lastArt=track.id;cover.replaceChildren(track.thumbnail?h('img',{src:track.thumbnail,alt:'',referrerpolicy:'no-referrer',onerror:event=>event.target.hidden=true}):icon('note'));}
  favorite.hidden=music.source!=='youtube';favorite.classList.toggle('is-saved',isFavorite(track.id));favorite.setAttribute('aria-pressed',String(isFavorite(track.id)));
  play.replaceChildren(icon(isMusicPlaying()||music.status==='buffering'?'pause':'play'));play.disabled=music.status==='loading';play.classList.toggle('is-loading',music.status==='loading');play.setAttribute('aria-label',isMusicPlaying()?'Pause music':'Play music');previous.disabled=!music.queue.length;next.disabled=!music.queue.length;progress();
 };
 musicEvents.addEventListener('change',paintMini);musicEvents.addEventListener('progress',progress);window.addEventListener('hashchange',paintMini);paintMini();
}
