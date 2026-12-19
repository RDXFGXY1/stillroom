import {timingButton} from './music-timing.js?v=2.9.4';
import {djButton} from './dj.js?v=2.9.4';
import {listening,listeningEvents,toggleStation} from '../listening.js?v=2.9.4';
import {featurePanel,quickStations,moodGrid,ritualCard,dailyStation,coverFor,stationButton,continueGrid} from './discover.js?v=2.9.4';
import {fitPages} from '../fit-pages.js?v=2.9.4';
import {h,button} from '../dom.js?v=2.9.4';
import {musicIcon as icon} from '../music-icons.js?v=2.9.4';
import {musicTime,musicTitle} from '../music-core.js?v=2.9.4';
import {music,currentMusic,isMusicPlaying,isFavorite,bindMusicView,trackReadiness,toggleAutoplay,previewMusic,searchMusic,playMusic,playMusicIndex,addMusic,toggleMusic,nextMusic,previousMusic,seekMusic,moveMusic,removeMusic,clearMusicQueue,favoriteMusic,musicVolume,musicTab,refreshMusicTools,playMusicRadio,playMusicFile,playMusicSaved} from '../windows-music.js?v=2.9.4';
import {stations} from '../audio.js?v=2.9.4';

const action=(name,label,run,style='')=>button(icon(name),run,'music-button '+style,{'aria-label':label,title:label});
const artwork=track=>h('img',{src:track.thumbnail,alt:'',loading:'lazy',referrerpolicy:'no-referrer',onerror:event=>{event.target.hidden=true;}});
listeningEvents.addEventListener('change',()=>document.querySelector('.music-screen')?.refreshListening());
export function musicScreen(){
 const root=h('section',{class:'music-screen'}),results=h('div',{class:'music-results'}),queue=h('div',{class:'music-queue-list'});
 const status=timingButton(),tools=h('div',{class:'music-tools glass',hidden:music.ready});
 const search=h('input',{type:'search',maxlength:160,value:music.query,placeholder:'Search YouTube, or paste a link…','aria-label':'Search YouTube music',autocomplete:'off'});
 const submit=h('button',{type:'submit',class:'primary music-search-submit'},'Search');
 const form=h('form',{class:'music-search',onsubmit:event=>{event.preventDefault();showQueue(false);showRitual(false);searchMusic(search.value);}},icon('search'),search,submit);
 const art=h('div',{class:'listen-art'}),title=h('h2'),artist=h('p'),badge=h('span',{class:'listen-badge'});
 const favorite=action('heart','Save to favorites',()=>{
  const track=currentMusic()||music.queue[0];
  if(track&&music.source==='youtube')return favoriteMusic(track);
  const id=track?.id||dailyStation()?.id;
  if(id)return toggleStation(id);
 },'music-favorite');
 const previous=action('previous','Previous track',previousMusic),play=action('play','Play music',()=>{
  if(!currentMusic()&&!music.queue.length)return playMusicRadio(dailyStation());
  return toggleMusic();
 },'music-main-play primary'),next=action('next','Next track',nextMusic);
 const elapsed=h('span',{},'0:00'),duration=h('span',{},'0:00');
 const seek=h('input',{type:'range',min:0,max:1000,step:1,value:0,'aria-label':'Seek track',oninput:event=>{elapsed.textContent=musicTime(Number(event.target.value)/1000*music.duration);rail.style.setProperty('--progress',Number(event.target.value)/10+'%');},onchange:event=>seekMusic(Number(event.target.value)/1000*music.duration)});
 const error=h('p',{class:'music-playback-error',role:'status'}),youtube=h('a',{class:'music-youtube-link','aria-label':'Open on YouTube',title:'Open on YouTube',target:'_blank',rel:'noopener noreferrer'},'Open on YouTube ↗');
 const eyebrow=h('span',{class:'studio-kicker'});
 const wave=h('div',{class:'listen-wave','aria-hidden':'true'},Array.from({length:55},(_,i)=>
  h('i',{style:'height:'+Math.round(20+62*Math.abs(Math.sin(i*.32)*Math.cos(i*.082))+15*Math.sin(i*17))+'%;--n:'+i})));
 const rail=h('div',{class:'listen-seek'},wave,seek);
 const queueSwitch=button('',()=>showQueue(!root.classList.contains('show-queue')),'listen-switch',{'aria-pressed':'false'});
 const quickRadio=quickStations();
 let feature=featurePanel(),ritual=ritualCard(),featureKey='';
 const libraryPages=fitPages(results,'library',heightCapacity),queuePages=fitPages(queue,'queue',56);
 function heightCapacity(width,height){
  const columns=width>=840?2:1;
  results.style.setProperty('--columns',columns);
  return columns*Math.max(1,Math.floor(height/56));
 }
 const radioTab=button('Radio & files',()=>musicTab('radio'),'music-tab');
 const recentTab=button('Jump back in',()=>musicTab('recent'),'music-tab');
 const searchTab=button('For you',()=>{search.value='';musicTab('discover');},'music-tab'),
  resultsTab=button('Results',()=>{search.value=music.query;musicTab('search');},'music-tab'),favoritesTab=button('Favorites',()=>musicTab('favorites'),'music-tab');
 const resultLabel=h('p',{class:'music-result-label',role:'status'}),listHeader=h('div',{class:'music-library-heading'},h('div',{class:'music-library-tabs',role:'group','aria-label':'Music library'},searchTab,recentTab,resultsTab,favoritesTab,radioTab),resultLabel,libraryPages.controls);
 const queueCaption=h('p',{class:'music-queue-caption'},'Music for the way ahead.'),queueCount=h('span',{class:'music-queue-count'}),clear=button('Clear',clearMusicQueue,'small music-clear');
 const volume=h('input',{type:'range',min:0,max:100,value:music.volume,'aria-label':'Music volume',oninput:event=>musicVolume(event.target.value)}),volumeLabel=h('span',{},music.volume+'%');
 let lastVolume=music.volume||45;
 const mute=action('volume','Mute music',()=>musicVolume(music.volume?0:lastVolume));
 const level=h('div',{class:'player-level'},mute,volume,volumeLabel);

 function paintVolume(){
  if(music.volume)lastVolume=music.volume;
  const label=music.volume?'Mute music':'Unmute music';
  if(mute.title!==label){
    mute.title=label;
    mute.setAttribute('aria-label',label);
    mute.replaceChildren(icon(music.volume?'volume':'mute'));
  }
  if(document.activeElement!==volume)volume.value=music.volume;
  volumeLabel.textContent=Math.round(music.volume)+'%';
  volume.style.setProperty('--fill',volumeLabel.textContent);
 }
 const autoplay=button('Smart autoplay',toggleAutoplay,'mix-auto',{title:'Continue with similar songs when the queue ends'});
 const queuePanel=h('aside',{class:'glass music-queue'},h('div',{class:'music-queue-heading'},h('h2',{},icon('queue'),'Your queue'),queueCount,autoplay,clear),h('div',{class:'music-queue-info'},queueCaption,queuePages.controls),queue);
 const file=h('input',{type:'file',accept:'audio/*,video/*',hidden:true,onchange:event=>playMusicFile(event.target.files[0])});
 const sourceActions=h('div',{class:'music-source-actions',hidden:true},file,
  button([icon('file'),'Choose audio file'],()=>file.click(),'small soft'),button('Play saved audio',playMusicSaved,'small soft'));
 const now=h('article',{class:'listen-player'},
   h('div',{class:'listen-meta'},art,h('div',{class:'listen-title'},eyebrow,title,artist),favorite),
   h('div',{class:'listen-timeline'},rail,h('div',{class:'music-seek-times'},elapsed,badge,duration)),
   h('div',{class:'listen-controls'},previous,play,next,queueSwitch),
   h('div',{class:'listen-footer'},level,youtube),error);
 const ritualSwitch=button([icon('flame'),'Streak'],()=>showRitual(!root.classList.contains('show-ritual')),'ritual-switch',{'aria-label':'Listening streak and daily progress','aria-pressed':'false'});
 function showRitual(open){
  if(open)showQueue(false);
  root.classList.toggle('show-ritual',open);
  ritualSwitch.setAttribute('aria-pressed',String(open));
 }
 function showQueue(open){
  if(open)showRitual(false);
  root.classList.toggle('show-queue',open);
  queueSwitch.setAttribute('aria-pressed',String(open));
  paintSwitch();
 }
 function paintSwitch(){
  const open=root.classList.contains('show-queue');
  queueSwitch.replaceChildren(icon(open?'close':'queue'),open?'Close':'Queue '+music.queue.length);
 }
 const library=h('section',{class:'music-library'},listHeader,results,sourceActions);
 root.append(h('div',{class:'workspace-tools'},form,status,djButton(),ritualSwitch),tools,
  h('div',{class:'listen-desk'},feature,library,quickRadio,now,ritual,queuePanel));
 root.refreshListening=()=>{
  featureKey='';resultSignature='';
  ritual.replaceWith(ritual=ritualCard());
  paint();
 };

 let previousTab='',previousQuery='',previousTrack='';
 let resultSignature='',queueSignature='',artID='';
 const indicators=[];
 const statusLabels={idle:'Loads on play',loading:'Preparing audio�',ready:'Ready to play',playing:'Now playing'};
 function paintReadiness(){
  for(const {id,node} of indicators){
   const state=trackReadiness(id);
   if(node.dataset.state===state)continue;
   node.dataset.state=state;
   node.title=statusLabels[state];
   node.setAttribute('aria-label',node.title);
  }
 }
 function trackRow(track){
  const indicator=h('span',{class:'music-readiness',role:'img'});
  indicators.push({id:track.id,node:indicator});
  const key=track.id;return h('article',{class:'music-track-row','data-track-id':track.id,onpointerenter:()=>previewMusic(track),onpointerleave:()=>previewMusic(null)},button(artwork(track),()=>playMusic(track),'music-track-cover',{'aria-label':'Play '+musicTitle(track)}),button(h('span',{},h('strong',{},musicTitle(track)),h('small',{},track.artist)),()=>playMusic(track),'music-track-copy'),indicator,h('span',{class:'music-track-duration'},track.live?'LIVE':musicTime(track.duration)),action('heart',isFavorite(key)?'Remove from favorites':'Save to favorites',()=>favoriteMusic(track),'music-favorite '+(isFavorite(key)?'is-saved':'')),action('plus','Add to queue',event=>{addMusic(track);const target=event.currentTarget;target.replaceChildren(icon('check'));target.setAttribute('aria-label','Added to queue');setTimeout(()=>{if(target.isConnected){target.replaceChildren(icon('plus'));target.setAttribute('aria-label','Add to queue');}},1200);},'music-add'),action('play','Play '+musicTitle(track),()=>playMusic(track),'music-row-play'));
 }
 function paintResults(){
  const tracks=music.tab==='favorites'?music.favorites:music.results;
  const signature=JSON.stringify([listening.saved,listening.recent.map(item=>item.track.id),music.tab,music.ready,music.query,music.searching,music.searchError,tracks,music.favorites.map(track=>track.id)]);if(signature===resultSignature)return;resultSignature=signature;
  indicators.length=0;
  const recent=listening.recent.slice(0,4).map(item=>item.source==='radio'?{...item,track:stations.find(s=>s.id===item.track.id)}:item).filter(item=>item.track);
  const home=music.tab==='search'&&!music.query&&!music.searching&&!music.searchError&&!tracks.length;
  recentTab.hidden=!recent.length;
  const resume=recent.length&&(music.tab==='recent');
  const discover=music.tab==='discover'||(!resume&&(home||music.tab==='recent'));
  const radio=music.tab==='radio';
  resultsTab.hidden=!music.query&&!music.searching&&!music.searchError&&!music.results.length;
  for(const [tab,selected] of [[searchTab,discover],[recentTab,!!resume],[resultsTab,!discover&&!resume&&music.tab==='search'],[favoritesTab,music.tab==='favorites'],[radioTab,radio]]){
   tab.classList.toggle('active',selected);tab.setAttribute('aria-pressed',String(selected));
  }
  resultLabel.textContent=music.tab==='favorites'?tracks.length+' saved':music.searching?'Searching...':music.query&&!music.searchError?tracks.length+' results':'';
  const reset=previousTab!==music.tab||previousQuery!==music.query;
  previousTab=music.tab;previousQuery=music.query;
  sourceActions.hidden=!radio;
  if(resume){
   resultLabel.textContent='Pick up where you left off';
   libraryPages.update([],continueGrid(recent,playMusic,musicTime));
   return;
  }
  if(discover){
   resultLabel.textContent='Explore on YouTube';
   libraryPages.update([],moodGrid(query=>{search.value=query;return searchMusic(query);},music.ready));
   return;
  }
  if(radio){
   resultLabel.textContent='';
   libraryPages.update(stations.map(station=>button([icon('radio'),h('span',{},station.name),icon('play')],()=>playMusicRadio(station),'music-radio-chip')),h('p',{class:'muted'},'No saved stations.'),reset?0:undefined);
   return;
  }
  if(music.searching&&music.tab==='search'){libraryPages.update(Array.from({length:4},()=>h('div',{class:'music-skeleton','aria-hidden':'true'},h('span',{}),h('span',{}))));return;}
  if(music.searchError&&music.tab==='search'){libraryPages.update([],h('div',{class:'music-empty'},icon('note'),h('h3',{},'A quiet moment.'),h('p',{role:'status'},music.searchError),button('Try again',()=>searchMusic(music.query),'small soft')));return;}
  if(music.tab==='favorites'){
   const saved=stations.filter(station=>listening.saved.includes(station.id));
   if(saved.length){
    resultLabel.textContent=(tracks.length+saved.length)+' saved';
    libraryPages.update([...saved.map(stationButton),...tracks.map(trackRow)],null,reset?0:undefined);
    return;
   }
  }
  if(!tracks.length){
   const saved=music.tab==='favorites';
   libraryPages.update([],h('div',{class:'music-empty'},icon(saved?'heart':'note'),
    h('h3',{},saved?'No favorites yet':'No tracks found'),
    h('p',{},saved?'Tap the heart on a track to save it here.':'Try another search or paste a YouTube link.'),
    button('Explore music',()=>searchTab.click(),'small soft')));
   return;
  }
  libraryPages.update(tracks.map(trackRow),null,reset?0:undefined);
 }
 function paintQueue(){
  const signature=JSON.stringify([music.queue,music.index,music.source]);if(signature===queueSignature)return;queueSignature=signature;
  const count=music.queue.length;
  queueCount.textContent=String(count);
  const seconds=music.queue.reduce((sum,item)=>sum+(item.live?0:item.duration||0),0);
  const remaining=music.index>=0&&music.source==='youtube'?Math.max(0,count-music.index-1):count;
  queueCaption.textContent=count?remaining+' up next'+(seconds?' \u00b7 '+musicTime(seconds)+' total':''):'';
  clear.disabled=!count;
  paintSwitch();
  if(!count){
   previousTrack='';
   queuePages.update([],h('div',{class:'music-queue-empty'},h('div',{class:'queue-symbol'},icon('queue')),
    h('strong',{},'Your queue is empty'),h('p',{},'Use + on a track to add it here.')));
   return;
  }
  const playingId=music.queue[music.index]?.qid||'';
  const follow=playingId!==previousTrack&&music.index>=0;
  previousTrack=playingId;
  queuePages.update(music.queue.map((track,index)=>{
   const current=index===music.index&&music.source==='youtube';
   const up=action('up','Move track up',()=>moveMusic(index,index-1),'music-tiny'),down=action('down','Move track down',()=>moveMusic(index,index+1),'music-tiny');up.disabled=index===0;down.disabled=index===music.queue.length-1;
   return h('article',{class:'music-queue-row'+(current?' is-current':'')+(index<music.index?' is-past':''),'data-queue-id':track.qid},
    h('span',{class:'music-queue-number'+(current?' is-current':'')},artwork(track),current?h('span',{class:'music-equalizer','aria-hidden':'true'},h('i'),h('i'),h('i')):null),
    button(h('span',{},h('strong',{},musicTitle(track)),h('small',{},track.artist)),()=>playMusicIndex(index),'music-queue-copy',{'aria-label':'Play '+musicTitle(track)}),
    h('div',{class:'music-queue-tools'},up,down,action('close','Remove track',()=>removeMusic(index),'music-tiny')));
  }),null,follow?music.index:undefined);
 }
 function paintProgress(){
  const usable=music.seekable&&music.duration>0&&music.source==='youtube';seek.disabled=!usable;seek.max=1000;if(document.activeElement!==seek)seek.value=usable?String(Math.round(music.position/music.duration*1000)):'0';seek.style.setProperty('--music-progress',usable?Math.min(100,music.position/music.duration*100)+'%':'0%');rail.style.setProperty('--progress',usable?Math.min(100,music.position/music.duration*100)+'%':'0%');
  const preview=currentMusic()||music.queue[0];
  const live=preview?.live||(!preview&&dailyStation());
  elapsed.textContent=live||music.source==='local'?'':musicTime(music.position);
  duration.textContent=live?'LIVE':music.source==='local'?'Local audio':musicTime(music.duration||preview?.duration);
 }
 function paint(){
  const track=currentMusic(),preview=track||music.queue[0];
  const station=dailyStation();
  const key=[music.source,track?.id,isMusicPlaying(),music.favorites.map(t=>t.id).join(',')].join('/');
  if(key!==featureKey){featureKey=key;feature.replaceWith(feature=featurePanel());}
  eyebrow.textContent=track?(isMusicPlaying()?'Now playing':'Selected'):preview?'First in queue':'Ready to play';
  tools.hidden=music.ready;
  if(!music.ready&&!tools.children.length)tools.append(icon('note'),h('div',{},h('strong',{},'Your player is almost ready.'),h('p',{},'Install '+music.missing.join(' and ')+' on Windows, then check again. The Windows guide has the setup steps.')),button('Check again',refreshMusicTools,'small primary'),h('a',{href:'https://github.com/RDXFGXY1/stillroom/blob/main/WINDOWS-APP.md',target:'_blank',rel:'noopener noreferrer'},'Setup guide ↗'));
  submit.disabled=!music.ready||music.searching;submit.textContent=music.searching?'Searching…':'Search';search.disabled=!music.ready;
  root.dataset.playback=music.status;title.textContent=preview?musicTitle(preview):station?.name||'Choose a track';title.title=title.textContent;artist.textContent=preview?.artist||station?.description||'';
  const artKey=music.source+':'+(preview?.id||station?.id);
  if(artKey!==artID){
   artID=artKey;
   art.replaceChildren(preview?.thumbnail?artwork(preview):h('img',{alt:'',src:coverFor(preview||station)}));
  }
  art.classList.toggle('is-playing',isMusicPlaying());
  const saved=preview&&music.source==='youtube'?isFavorite(preview.id):listening.saved.includes(preview?.id||station?.id);
  favorite.hidden=music.source==='local'||(!preview&&!station);
  favorite.classList.toggle('is-saved',saved);
  favorite.setAttribute('aria-pressed',String(saved));
  favorite.title=saved?'Remove from favorites':'Save to favorites';
  favorite.setAttribute('aria-label',favorite.title);
  play.replaceChildren(icon(isMusicPlaying()||music.status==='buffering'?'pause':'play'));play.disabled=music.status==='loading'||(!track&&!music.queue.length&&!station);play.classList.toggle('is-loading',music.status==='loading');play.setAttribute('aria-label',music.status==='loading'?'Loading track':isMusicPlaying()?'Pause music':'Play music');
  previous.disabled=!music.queue.length;next.disabled=!music.queue.length;badge.classList.toggle('is-live',!!track?.live);badge.textContent=music.status==='loading'?'Finding your stream…':music.status==='buffering'?'Buffering…':isMusicPlaying()?'Playing':track?'Paused':'';
  error.textContent=music.error;error.title=music.error;youtube.hidden=!track||music.source!=='youtube';if(track&&music.source==='youtube')youtube.href='https://www.youtube.com/watch?v='+track.id;
  autoplay.setAttribute('aria-pressed',String(music.autoplay));
  paintVolume();paintResults();paintReadiness();paintQueue();paintProgress();
 }
 bindMusicView(root,paint,paintProgress,paintReadiness);paint();return root;
}
