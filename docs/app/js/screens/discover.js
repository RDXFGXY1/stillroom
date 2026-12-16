import {h,button} from '../dom.js?v=2.7.1';
import {musicIcon as icon} from '../music-icons.js?v=2.7.1';
import {listening,listeningWeek,toggleStation} from '../listening.js?v=2.7.1';
import {state,dayKey} from '../store.js?v=2.7.1';
import {timer,running} from '../timer.js?v=2.7.1';
import {music,currentMusic,isMusicPlaying,toggleMusic,playMusicRadio} from '../windows-music.js?v=2.7.1';
import {stations,nowPlaying,playing as audioPlaying,playRadio,toggleAudio} from '../audio.js?v=2.7.1';

const moods=[
 ['Lantern jazz','Late-night jazz','lanterns','Late night jazz instrumental study'],
 ['Rainy café','Rain & ambience','cafe','Rainy cafe ambience for studying'],
 ['Soft piano','Instrumental','piano','Soft ambient piano for focus'],
 ['Lo-fi nights','Chill beats','lofi','Lofi hip hop beats to study']
];

export function moodGrid(search,ready){
 return h('div',{class:'mood-grid'},moods.map(([name,style,image,query])=>button([
   h('img',{alt:'',src:'assets/'+image+'.webp'}),
   h('span',{},h('strong',{},name),h('small',{},style)),icon('search')
 ],()=>search(query),'mood-card',{'aria-label':'Search YouTube for '+query,disabled:!ready})));
}

const covers={groove:'study',fluid:'midnight',classic:'ivy',drone:'stargaze'};
export const coverFor=station=>'assets/'+(covers[station?.id]||'moonlight')+'.webp';
export const dailyStation=()=>stations.length?stations[Math.floor(Date.parse(dayKey())/86400000)%stations.length]:null;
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
export function featurePanel(){
 const station=dailyStation(),saved=listening.saved.includes(station?.id);
 const playing=station&&(music.available?music.source==='radio'&&currentMusic()?.id===station.id&&isMusicPlaying():audioPlaying&&nowPlaying===station.name);
 const toggle=music.available?toggleMusic:toggleAudio,start=music.available?playMusicRadio:playRadio;
 const stack=h('div',{class:'album-stack','aria-hidden':'true'},['assets/piano.webp','assets/lanterns.webp',coverFor(station)].map(src=>h('img',{src,alt:''})));
 return h('section',{class:'music-feature'},
  h('img',{src:'assets/moonlight.webp',alt:''}),stack,
  h('div',{class:'feature-copy'},streakBadge(),h('h2',{},'Today’s focus mix'),
    h('p',{},station?station.name+' · Live radio for your '+timer.focusMinutes+' min session':'Explore your music library'),
    station&&h('div',{class:'feature-actions'},
     button([icon(playing?'pause':'play'),playing?'Pause mix':'Play mix'],()=>playing?toggle():start(station),'feature-play'),
     music.available&&button([icon('heart'),saved?'Saved':'Save'],()=>toggleStation(station.id),'mix-save',{'aria-pressed':String(saved)}))));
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
