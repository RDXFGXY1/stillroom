import {stationPicks,surprise} from './dj.js?v=2.9.3';
import {dj,rankMusic} from '../dj.js?v=2.9.3';
import {h,button} from '../dom.js?v=2.9.3';
import {musicIcon as icon} from '../music-icons.js?v=2.9.3';
import {listening,listeningWeek,toggleStation} from '../listening.js?v=2.9.3';
import {state,dayKey} from '../store.js?v=2.9.3';
import {timer,running} from '../timer.js?v=2.9.3';
import {music,currentMusic,isMusicPlaying,toggleMusic,playMusicRadio,playMusic,favoriteMusic,isFavorite} from '../windows-music.js?v=2.9.3';
import {stations,nowPlaying,playing as audioPlaying,playRadio,toggleAudio} from '../audio.js?v=2.9.3';

const moods=[
 ['Lantern jazz','Late-night jazz','lanterns','Late night jazz instrumental study'],
 ['Rainy café','Rain & ambience','cafe','Rainy cafe ambience for studying'],
 ['Soft piano','Instrumental','piano','Soft ambient piano for focus'],
 ['Lo-fi nights','Chill beats','lofi','Lofi hip hop beats to study']
];

export function moodGrid(search,ready){
 const cards=moods.map(([name,style,image,query])=>({name,style,image,query}));
 const covers=['lanterns','piano','stargaze','midnight','ivy','lofi'];
 const genres=dj.genres.filter(g=>!['Jazz','Piano','Lo-fi','Ambient'].includes(g));
 genres.forEach((name,i)=>cards.push({name,style:'Your genres',image:covers[i%covers.length],query:name+' study music'}));
 const picks=rankMusic(cards,{},music.favorites);
 const artists=dj.artists.slice(0,2).map((name,i)=>({name,style:'Your artists',image:['study','neon'][i],query:name+' music'}));
 return h('div',{class:'mood-grid'},[...artists,...picks].slice(0,4).map(({name,style,image,query})=>button([
   h('img',{alt:'',src:'assets/'+image+'.webp'}),
   h('span',{},h('strong',{},name),h('small',{},style)),icon('search')
 ],()=>search(query),'mood-card',{'aria-label':'Search YouTube for '+query,disabled:!ready})));
}

const covers={groove:'study',fluid:'midnight',classic:'ivy',drone:'stargaze'};
export const coverFor=station=>'assets/'+(covers[station?.id]||'moonlight')+'.webp';
export function dailyStation(){
 const active=stations.find(s=>music.available?music.source==='radio'&&currentMusic()?.id===s.id:nowPlaying===s.name);
 if(active)return active;
 const choices=stationPicks();
 if(!choices.length)return null;
 if(dj.genres.length||listening.saved.length||dj.recent.length)return choices[0];
 return choices[Math.floor(Date.parse(dayKey())/86400000)%choices.length];
}
export function stationButton(station){
 return button([
  h('img',{alt:'',src:coverFor(station)}),
  h('span',{},h('strong',{},station.name),h('small',{},station.description||'Radio station')),icon('play')
 ],()=>playMusicRadio(station),'quick-station',{'aria-label':'Play '+station.name});
}
export function quickStations(){
 return h('section',{class:'quick-radio',hidden:!stations.length},
  h('h3',{},icon('radio'),'Live radio'),h('div',{class:'radio-strip'},stations.slice(0,4).map(stationButton)));
}
export function streakBadge(){
 const {streak}=listeningWeek(listening.days);
 return h('span',{class:'listening-streak',title:'Play music each day to continue your streak'},icon('flame'),streak?streak+'-day listening streak':'Start a listening streak');
}
export function ritualCard(){
 const today=dayKey(),played=listening.days.has(today);
 const sessions=state.sessions.filter(s=>dayKey(new Date(s.startedAt))===today);
 const finished=sessions.filter(s=>s.completed).length;
 const goals=[
  [played,'Play music',null],
  [!!sessions.length||timer.mode==='focus'&&running(),'Start a focus session','#timer'],
  [finished>=2,'Finish two sessions','#timer']
 ];
 const completed=goals.filter(([done])=>done).length;
 const {week}=listeningWeek(listening.days);
 return h('section',{class:'listen-ritual'},
   h('h3',{},'Today’s ritual',streakBadge()),
   h('div',{class:'ritual-body'},
    h('div',{class:'ritual-ring',style:'--fraction:'+completed/3+'turn'},h('strong',{},completed+' / 3')),
    h('div',{class:'ritual-tasks'},goals.map(([done,label,href])=>h(href?'a':'span',{href,class:done?'complete':''},
      h('i',{},done?icon('check'):null),label)))),
   h('div',{class:'listen-week','aria-label':'Listening days this week'},week.map(({key,listened,today},i)=>
    h('span',{class:listened?'listened':'','aria-current':today?'date':null,title:key+(listened?' · Listened':'')},'MTWTFSS'[i]))));
}
export function featuredTrack(){
 if(!music.available||!music.ready)return null;
 if(music.source==='radio'&&currentMusic())return null;
 const saved=music.favorites;
 const pool=new Map([...saved,...dj.recent.filter(r=>r.source==='youtube').map(r=>r.track)].map(t=>[t.id,t]));
 if(!pool.size)return null;
 if(music.source==='youtube'&&currentMusic()&&isMusicPlaying())return currentMusic();
 const tracks=rankMusic([...pool.values()],{},saved);
 const match=tracks.find(t=>dj.artists.some(a=>(t.artist+' '+t.title).toLowerCase().includes(a.toLowerCase())));
 return match||tracks[0];
}
export function featurePanel(){
 const track=featuredTrack();
 const station=dailyStation(),saved=track?isFavorite(track.id):listening.saved.includes(station?.id);
 const playing=track?currentMusic()?.id===track.id&&isMusicPlaying():station&&(music.available?music.source==='radio'&&currentMusic()?.id===station.id&&isMusicPlaying():audioPlaying&&nowPlaying===station.name);
 const toggle=music.available?toggleMusic:toggleAudio,start=music.available?playMusicRadio:playRadio;
 const stack=h('div',{class:'album-stack','aria-hidden':'true'},['assets/piano.webp','assets/lanterns.webp',track?.thumbnail||coverFor(station)].map(src=>h('img',{src,alt:'',referrerpolicy:'no-referrer',onerror:e=>{if(src.startsWith('https:')&&e.target.src===src)e.target.src='assets/lofi.webp';}})));
 return h('section',{class:'music-feature'},
  h('img',{src:'assets/moonlight.webp',alt:''}),stack,
  h('div',{class:'feature-copy'},streakBadge(),h('h2',{},'Made for you'),
    h('p',{title:track?.title},track?(track.artist+' · '+track.title):station?station.name+' · Live radio for '+timer.focusMinutes+' min of focus':'Explore your music library'),
    (track||station)&&h('div',{class:'feature-actions'},
     button([icon(playing?'pause':'play'),playing?'Pause':track?'Play pick':'Play mix'],()=>playing||(track&&currentMusic()?.id===track.id&&music.status==='paused')?toggle():track?playMusic(track):start(station),'feature-play'),
     button('Surprise me',surprise,'mix-save'),
     button([icon('heart'),saved?'Saved':'Save'],()=>track?favoriteMusic(track):toggleStation(station.id),'mix-save',{'aria-pressed':String(saved),'aria-label':saved?'Remove featured pick from favorites':'Save featured pick'}))));
}

export function continueGrid(items,play,format){
 return h('div',{class:'mood-grid recent-grid'},items.map(({source,track,position})=>{
  const radio=source==='radio';
  const title=radio?track.name:track.title;
  const from=!radio&&!track.live&&position<track.duration-2?position:0;
  const hint=radio||track.live?'Live radio':from?format(track.duration-from)+' left':track.artist;
  return button([h('img',{alt:'',src:radio?coverFor(track):track.thumbnail,referrerpolicy:'no-referrer',onerror:e=>e.target.hidden=true}),
   h('span',{},h('strong',{},title),h('small',{},hint)),icon('play'),
   from>0?h('i',{style:'width:'+100*from/track.duration+'%'}):null],
   ()=>radio?playMusicRadio(track):play(track,{from}),'mood-card',{title});
 }));
}
