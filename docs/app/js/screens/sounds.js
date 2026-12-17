import {djButton} from './dj.js?v=2.9.1';
import {extensionMusic,findVideos} from '../extension-music.js?v=2.9.1';
import {mixEnabled,setMixEnabled} from '../audio.js?v=2.9.1';
import {fitPages} from '../fit-pages.js?v=2.9.1';
import {music} from '../windows-music.js?v=2.9.1';
import {musicScreen} from './music.js?v=2.9.1';
import {featurePanel,ritualCard,streakBadge} from './discover.js?v=2.9.1';
import {listeningEvents} from '../listening.js?v=2.9.1';
import {audioEvents} from '../audio.js?v=2.9.1';
import {h,button,panel,field,inputDialog} from '../dom.js?v=2.9.1';
import {positionYoutube,stations,videos,volume,nowPlaying,playing,playRadio,playLocal,playSavedLocal,playYoutube,setVolume,saveStations,saveVideos,defaultStations,defaultVideos,youtubeId,mediaUrl} from '../audio.js?v=2.9.1';
function refreshDesk(){document.querySelector('.listen-web')?.refreshListening();}
listeningEvents.addEventListener('change',refreshDesk);
audioEvents.addEventListener('change',refreshDesk);
export function soundsScreen(){
  if(music.available)return musicScreen();
  function stationForm(station){inputDialog(station?'Edit station':'Add a station',[{name:'name',label:'Name',required:true,value:station?.name},{name:'url',label:'HTTPS stream address',type:'url',required:true,value:station?.url}],async values=>{const item={id:station?.id||crypto.randomUUID(),name:values.name,url:mediaUrl(values.url)};await saveStations(station?stations.map(s=>s.id===station.id?item:s):[...stations,item]);window.dispatchEvent(new Event('render-screen'));});}
  function videoForm(video){inputDialog(video?'Edit YouTube video':'Add YouTube video',[{name:'name',label:'Name',required:true,value:video?.name},{name:'url',label:'YouTube video or live link',type:'url',required:true,value:video?`https://www.youtube.com/watch?v=${video.id}`:''}],async values=>{const item={id:youtubeId(values.url),name:values.name};await saveVideos(video?videos.map(v=>v.id===video.id?item:v):[...videos.filter(v=>v.id!==item.id),item]);window.dispatchEvent(new Event('render-screen'));});}
  function addList(card,label,rows){
    const list=h('div',{class:'fallback-list'}),pages=fitPages(list,label,58);
    card.firstChild.append(pages.controls);
    card.append(list);
    pages.update(rows,h('p',{class:'muted'},'Nothing saved yet.'));
  }
  const radio=panel('Radio stations');
  addList(radio,'stations',stations.map(station=>h('div',{class:'station-row'},h('div',{},h('strong',{},station.name),h('small',{class:'muted'},station.description||'Your station')),h('div',{class:'actions wrap'},button(nowPlaying===station.name&&playing?'Playing':'Play',()=>playRadio(station),nowPlaying===station.name&&playing?'primary small':'small'),button('Edit',()=>stationForm(station),'small'),button('Remove',async()=>{await saveStations(stations.filter(s=>s.id!==station.id));window.dispatchEvent(new Event('render-screen'));},'small')))));
  radio.append(h('div',{class:'actions wrap'},button('Add station',()=>stationForm(),'primary'),button('Restore defaults',async()=>{await saveStations(defaultStations);window.dispatchEvent(new Event('render-screen'));})),h('h3',{},'Local audio & direct streams'));
  const local=h('input',{type:'file',accept:'audio/*,video/*',hidden:true,onchange:e=>playLocal(e.target.files[0])});radio.append(local,h('div',{class:'actions wrap'},button('Choose local audio',()=>local.click()),button('Play saved audio',playSavedLocal)),button('Play a direct stream',()=>inputDialog('Direct stream',[{name:'url',label:'HTTP or HTTPS audio/video URL',type:'url',required:true}],async values=>playRadio({name:'Your direct stream',url:mediaUrl(values.url)})),'full'));
  const youtube=panel(extensionMusic?'YouTube':'YouTube live and videos',h('div',{class:'youtube-slot'},h('span',{},'YouTube player'),h('small',{class:'muted'},'Choose a video below to start watching.')));
  addList(youtube,'videos',videos.map(video=>h('div',{class:'station-row'},h('strong',{},video.name),h('div',{class:'actions wrap'},button('Play',()=>playYoutube(video),'primary small'),button('Edit',()=>videoForm(video),'small'),button('Remove',async()=>{await saveVideos(videos.filter(v=>v.id!==video.id));window.dispatchEvent(new Event('render-screen'));},'small')))));
  youtube.append(h('div',{class:'actions wrap'},button('Add YouTube link',()=>videoForm()),button('Restore defaults',async()=>{await saveVideos(defaultVideos);window.dispatchEvent(new Event('render-screen'));})));
  radio.firstChild.after(field('Audio volume',h('input',{type:'range',min:0,max:100,value:volume,'aria-label':'Audio volume',style:'--fill:'+volume+'%',oninput:e=>{e.target.style.setProperty('--fill',e.target.value+'%');setVolume(e.target.value);}})));
  youtube.append(h('p',{class:'muted small-text'},'YouTube volume is controlled inside its visible player. Live links can change; use Edit to update them.'));
  {
    const mix=button('Autoplay',()=>{
      const save=setMixEnabled(!mixEnabled);
      mix.setAttribute('aria-pressed',String(mixEnabled));
      return save;
    },'small mix-auto',{'aria-pressed':String(mixEnabled),title:extensionMusic?'Include similar songs when you start a video':'Play saved videos next, ranked by Pip DJ'});
    if(extensionMusic)youtube.firstChild.append(button('Search',()=>findVideos(playYoutube),'small'));
    youtube.firstChild.append(mix);
  }
  const screen=h('div',{class:'sounds-grid'},radio,youtube);
  const switchSource=button('YouTube',()=>{
    const video=screen.classList.toggle('show-video');
    switchSource.textContent=video?'Radio & files':'YouTube';
    positionYoutube();
  },'small');
  const toolbar=h('div',{class:'workspace-tools fallback-switch'},streakBadge(),djButton(),switchSource);
  const desk=h('div',{class:'listen-desk listen-web'},toolbar,featurePanel(),ritualCard(),screen);
  desk.refreshListening=()=>{
    toolbar.firstChild.replaceWith(streakBadge());
    desk.querySelector('.music-feature').replaceWith(featurePanel());
    desk.querySelector('.listen-ritual').replaceWith(ritualCard());
  };
  return desk;
}
