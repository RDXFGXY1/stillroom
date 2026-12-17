import {h,button,link} from './dom.js?v=2.9.0';
import {musicIcon as icon} from './music-icons.js?v=2.9.0';
import {setting,setSetting} from './db.js?v=2.9.0';
import {musicTitle,musicTime} from './music-core.js?v=2.9.0';
import {music,currentMusic,musicEvents,isMusicPlaying,isFavorite,favoriteMusic,previousMusic,nextMusic,stopMusic,toggleMusic,playMusicRadio,musicVolume} from './windows-music.js?v=2.9.0';
import {audioEvents,nowPlaying,sourceType,playing,stations,playRadio,stopAudio,toggleAudio,setVolume,volume} from './audio.js?v=2.9.0';
import {listening,listeningEvents,toggleStation} from './listening.js?v=2.9.0';
import {coverFor} from './screens/discover.js?v=2.9.0';
import {soundscapes,mixSound} from './soundscapes.js?v=2.9.0';

function control(name,label,action){
  return button(icon(name),action,'mix-control',{'aria-label':label,title:label});
}
function slider(name,action){
  return h('input',{type:'range',min:0,max:100,value:0,'aria-label':name,oninput:e=>action(+e.target.value)});
}
function paintRange(range,value){
  range.value=value;
  range.style.setProperty('--level',value+'%');
}
function setIcon(node,name,label){
  if(node.title===label)return;
  node.title=label;node.setAttribute('aria-label',label);node.replaceChildren(icon(name));
}
function sourceLink(url,title){
  return h('a',{href:url,target:'_blank',rel:'noopener noreferrer',class:'mix-control',title,'aria-label':title},icon('open'));
}
const art=src=>h('img',{src,alt:'',referrerpolicy:'no-referrer',onerror:e=>{e.target.hidden=true;}});
const activeStation=()=>music.available?
  (music.source==='radio'?stations.find(s=>s.id===currentMusic()?.id):null):
  (sourceType==='audio'?stations.find(s=>s.name===nowPlaying):null);
const playStation=station=>music.available?playMusicRadio(station):playRadio(station);
const isPlaying=()=>music.available?isMusicPlaying():playing;
const toggle=()=>music.available?toggleMusic():toggleAudio();

export async function initTimerMusic(){
  const saved=await setting('ambient-favorites',[]);
  const hearts=new Set(Array.isArray(saved)?saved:[]);
  const levels=new Map();
  let open='',lastVolume=45,lastArt='',activeKey='';
  const wrapper=h('aside',{class:'timer-mix','aria-label':'Timer audio',hidden:true});
  const list=h('div',{class:'mix-list'}),heading=h('h2',{id:'mix-title'}),hint=h('p');
  const panel=h('section',{class:'mix-popup',id:'mix-popup','aria-labelledby':'mix-title',hidden:true},
    h('header',{},h('div',{},heading,hint),control('close','Close audio panel',()=>show(''))),list);
  const tabs=['Stations','Soundscapes'].map((label,i)=>button([icon(i?'rain':'radio'),label],
    ()=>show(open===label?'':label),'mix-tab',{'aria-label':label,'aria-expanded':'false','aria-controls':'mix-popup'}));
  const badge=h('small',{hidden:true});
  tabs[1].append(badge);
  function updateBadge(){
    const count=[...levels.values()].filter(Boolean).length;
    badge.textContent=count;badge.hidden=!count;
  }
  function soundRow([id,name,image]){
    const favorite=control('heart','Favorite '+name,async()=>{
      if(hearts.has(id))hearts.delete(id);else hearts.add(id);
      favorite.setAttribute('aria-pressed',String(hearts.has(id)));
      await setSetting('ambient-favorites',[...hearts]);
    });
    favorite.setAttribute('aria-pressed',String(hearts.has(id)));
    let previous=35;
    function set(level){
      mixSound(id,level);
      levels.set(id,level);
      if(level)previous=level;
      paint();updateBadge();
    }
    const mute=control('mute','Enable '+name,()=>set(levels.get(id)?0:previous));
    const range=slider(name+' volume',set);
    const row=h('div',{class:'mix-row'},art('assets/'+image+'.webp'),h('strong',{},name),mute,range,favorite);
    function paint(){
      const level=levels.get(id)||0;
      paintRange(range,level);
      setIcon(mute,level?'volume':'mute',(level?'Mute ':'Enable ')+name);
      row.classList.toggle('active',!!level);
    }
    paint();
    return row;
  }
  function stationRow(station){
    const favorite=control('heart','Favorite '+station.name,()=>toggleStation(station.id));
    const indicator=h('span',{class:'mix-state'});
    const play=button([art(coverFor(station)),h('span',{},h('strong',{},station.name),
      h('small',{},station.description||'Radio station')),indicator],
      ()=>activeStation()===station?toggle():playStation(station),'mix-station');
    const row=h('div',{class:'mix-row'},play,favorite,
      /^https?:\/\//i.test(station.url)?sourceLink(station.url,'Open '+station.name):null);
    row.paint=()=>{
      const active=activeStation()===station,live=active&&isPlaying();
      row.classList.toggle('active',active);
      favorite.setAttribute('aria-pressed',String(listening.saved.includes(station.id)));
      play.setAttribute('aria-label',(live?'Pause ':'Play ')+station.name);
      indicator.replaceChildren(icon(live?'pause':'play'));
    };
    row.paint();
    return row;
  }
  function show(name,restore=true){
    const last=open;
    open=name;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-expanded',String(name===(i?'Soundscapes':'Stations'))));
    panel.hidden=!name;
    if(!name){
      if(last&&restore)tabs[last==='Stations'?0:1].focus({preventScroll:true});
      return;
    }
    setExpanded(false);
    const radio=name==='Stations';
    heading.replaceChildren(icon(radio?'radio':'rain'),name);
    hint.textContent=radio?'Live radio for your focus session.':'Blend a few sounds with your music.';
    const rows=radio?[...stations].sort((a,b)=>Number(listening.saved.includes(b.id))-Number(listening.saved.includes(a.id))).map(stationRow):
      [...soundscapes].sort((a,b)=>Number(hearts.has(b[0]))-Number(hearts.has(a[0]))).map(soundRow);
    list.replaceChildren(...(rows.length?rows:[link('Add a station in Sounds','#sounds')]));
    list.scrollTop=0;
    panel.querySelector('button').focus({preventScroll:true});
  }
  function step(sign){
    const station=activeStation();
    if(station)return playStation(stations[(stations.indexOf(station)+sign+stations.length)%stations.length]);
    return sign>0?nextMusic():previousMusic();
  }
  const cover=h('span',{class:'mix-cover'}),title=h('strong'),artist=h('small'),state=h('small',{class:'mix-status'});
  const details=link([cover,h('span',{},state,title,artist)],'#sounds','mix-track');
  const stop=control('close','Stop music',()=>music.available?stopMusic():stopAudio());
  const favorite=control('heart','Save to favorites',()=>activeStation()?toggleStation(activeStation().id):favoriteMusic(currentMusic()));
  const previous=control('previous','Previous track',()=>step(-1)),next=control('next','Next track',()=>step(1));
  const play=control('play','Play music',toggle);
  const changeVolume=value=>music.available?musicVolume(value):setVolume(value).then(paint);
  const mute=control('volume','Mute music',()=>changeVolume(volume?0:lastVolume));
  const range=slider('Music volume',changeVolume);
  const time=h('small'),progress=h('i');
  const transport=h('div',{class:'mix-transport'},previous,play,next,time,mute,range);
  const player=h('div',{class:'mix-player',hidden:true},h('div',{class:'mix-info'},details,favorite,stop),
    transport,h('div',{class:'mix-progress'},progress));
  function setExpanded(expanded){
    player.classList.toggle('expanded',expanded);
    expand.setAttribute('aria-expanded',String(expanded));
    setIcon(expand,expanded?'down':'up',expanded?'Hide player controls':'Show player controls');
  }
  const expand=control('up','Show player controls',()=>{
    if(open)show('',false);
    setExpanded(!player.classList.contains('expanded'));
  });
  expand.classList.add('mix-expand');
  player.firstChild.insertBefore(expand,stop);
  const notice=h('div',{class:'mix-notice',role:'status',hidden:true});
  let announced='',dismiss;
  function announce(key,image,name,artist){
    if(key===announced)return;
    announced=key;
    if(open)return;
    notice.replaceChildren(art(image),h('div',{},h('small',{},'Currently playing'),h('strong',{},name),h('small',{},artist)),
      h('span',{class:'mix-bars','aria-hidden':'true'},h('i'),h('i'),h('i'),h('i')));
    notice.hidden=false;
    clearTimeout(dismiss);
    dismiss=setTimeout(()=>notice.hidden=true,3500);
  }
  wrapper.append(notice,panel,player,h('div',{class:'mix-tabs'},tabs));
  document.body.append(wrapper);
  function position(){
    time.textContent=music.source==='youtube'&&currentMusic()&&!currentMusic().live?musicTime(music.position):'';
    progress.style.transform='scaleX('+(music.seekable&&music.duration?Math.min(1,music.position/music.duration):0)+')';
  }
  function paint(){
    wrapper.hidden=document.body.dataset.route!=='timer';
    if(wrapper.hidden){notice.hidden=true;if(open)show('',false);return;}
    if(open==='Stations')for(const row of list.children)row.paint?.();
    const station=activeStation(),track=music.available?currentMusic():null;
    const name=music.available?(track&&musicTitle(track)):nowPlaying;
    player.hidden=!name;
    if(!name){activeKey=announced='';notice.hidden=true;return;}
    const live=isPlaying(),embed=!music.available&&sourceType==='youtube';
    const key=track?.id||name;
    if(activeKey!==key){
      setExpanded(false);
      activeKey=key;
    }
    const image=track?.thumbnail||coverFor(station);
    if(image!==lastArt){cover.replaceChildren(art(image));lastArt=image;}
    title.textContent=name;title.title=name;
    artist.textContent=station?.description||track?.artist||(embed?'YouTube':'Your audio');
    state.textContent=music.error?'Could not connect':music.status==='loading'?'Connecting…':live?(station?'Live radio':'Now playing'):'Paused';
    if(live)announce(key,image,name,artist.textContent);else notice.hidden=true;
    player.classList.toggle('playing',live);
    favorite.hidden=!station&&!(track&&music.source==='youtube');
    favorite.setAttribute('aria-pressed',String(station?listening.saved.includes(station.id):isFavorite(track?.id)));
    previous.disabled=next.disabled=station?stations.length<2:!music.available||!music.queue.length;
    transport.hidden=embed;
    play.disabled=music.status==='loading';
    setIcon(play,live?'pause':'play',live?'Pause music':'Play music');
    if(volume)lastVolume=volume;
    paintRange(range,volume);
    setIcon(mute,volume?'volume':'mute',volume?'Mute music':'Unmute music');
    position();
  }
  document.addEventListener('pointerdown',e=>{if(open&&!wrapper.contains(e.target))show('',false);});
  document.addEventListener('keydown',e=>{if(open&&e.key==='Escape'){e.preventDefault();show('');}});
  musicEvents.addEventListener('change',paint);
  musicEvents.addEventListener('progress',position);
  audioEvents.addEventListener('change',paint);
  listeningEvents.addEventListener('change',paint);
  return paint;
}
