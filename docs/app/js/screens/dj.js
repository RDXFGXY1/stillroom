import {dj,genres,rankMusic,saveDJ} from '../dj.js?v=2.9.1';
import {listening,clearHistory} from '../listening.js?v=2.9.1';
import {character} from '../pip-companion.js?v=2.9.1';
import {stations,videos,playYoutube,playRadio,nowPlaying} from '../audio.js?v=2.9.1';
import {music,currentMusic,playMusic,playMusicRadio} from '../windows-music.js?v=2.9.1';
import {h,button,dialog,toast} from '../dom.js?v=2.9.1';
import {activeScene} from '../video.js?v=2.9.1';
import {timer,running} from '../timer.js?v=2.9.1';

function play(item,resume=false){
 if(item.source==='radio')return (music.available?playMusicRadio:playRadio)(item.track);
 const t=item.track;
 if(!music.available)return playYoutube({id:t.id,name:t.title});
 return playMusic(t,{from:resume&&!t.live&&item.position<t.duration-2?item.position:0});
}
function history(){
 return listening.recent.map(r=>r.source==='radio'?{...r,track:stations.find(s=>s.id===r.track.id)}:r).filter(r=>r.track);
}
export function stationPicks(){
 const saved=stations.filter(s=>listening.saved.includes(s.id));
 const seed=/rain|lake|night/.test(activeScene)?{title:'ambient'}:{};
 return rankMusic(stations,seed,saved);
}
export function surprise(){
 const tracks=music.available?music.favorites:videos.map(v=>({id:v.id,title:v.name}));
 const library=new Map();
 for(const item of [...history(),...tracks.map(track=>({track,source:'youtube'})),...stations.map(track=>({track,source:'radio'}))]){
  const {track,source}=item;
  if(source==='youtube'&&music.available&&!music.ready)continue;
  if(currentMusic()?.id===track.id||nowPlaying===(track.name||track.title))continue;
  library.set(track.id,item);
 }
 const choices=rankMusic([...library.values()].map(item=>item.track),{title:running()&&timer.mode==='focus'?'instrumental piano ambient':/rain|night/.test(activeScene)?'ambient':''},[...tracks,...stations.filter(s=>listening.saved.includes(s.id))]);
 if(!choices.length)return toast('Save another song or station for Pip to pick.');
 const pick=choices[Math.floor(Math.random()**2*Math.min(choices.length,4))];
 toast('Pip DJ  ·  '+(pick.name||pick.title));
 return play(library.get(pick.id));
}
export function djButton(){
 return button([character(),h('span',{},'Pip DJ')],openDJ,'dj-button',{'aria-label':'Pip DJ · Preferences and history',title:'Music preferences and history'});
}
function openDJ(){
 dialog('Pip DJ',(box,close)=>{
  box.classList.add('dj-dialog');
  const chosen=new Set(dj.genres);
  const artists=h('input',{value:dj.artists.join(', '),maxlength:780,placeholder:'Artists separated by commas','aria-label':'Favorite artists'});
  const remember=h('input',{type:'checkbox',checked:dj.remember});
  const intro=running()&&timer.mode==='focus'?'You focus. I’ll handle the music.':new Date().getHours()>=21?'Late night? I’ve got the quiet stuff.':'Tiny headphones. Big opinions.';
  const body=h('div',{class:'dj-body'});
  const taste=button('My taste',showTaste);
  const past=button('History',showHistory);
  const chips=h('div',{class:'dj-genres'},Object.keys(genres).map(name=>button(name,e=>{
   if(chosen.has(name))chosen.delete(name);else chosen.add(name);
   e.currentTarget.setAttribute('aria-pressed',String(chosen.has(name)));
  },'',{'aria-pressed':String(chosen.has(name))})));
  function switchTab(isTaste){
   taste.setAttribute('aria-pressed',String(isTaste));past.setAttribute('aria-pressed',String(!isTaste));
  }
  function showTaste(){
   switchTab(true);
   body.replaceChildren(h('strong',{},'Favorite genres'),chips,h('label',{},'Favorite artists',artists),
    h('label',{class:'dj-remember'},remember,'Remember my last 40 tracks and stations'),
    h('small',{},'Pip ranks music on this device. Searches and playback go to the provider, including playlist IDs for autoplay.'),
    button('Save preferences',async()=>{
     const names=artists.value.split(',').map(v=>v.trim()).filter(Boolean);
     artists.setCustomValidity(names.length>12?'Choose up to 12 artists.':names.some(x=>x.length>64)?'Use up to 64 characters per artist.':'');
     if(!artists.reportValidity())return;
     await saveDJ({genres:[...chosen],artists:names,remember:remember.checked});close();
    },'primary'));
  }
  let offset=0;
  function showHistory(){
   switchTab(false);
   const items=history(),size=5;
   const rows=items.slice(offset,offset+size).map(item=>button([
    h('strong',{},item.track.name||item.track.title),
    h('small',{},item.source==='radio'?'Radio':item.track.artist||'YouTube'),'▶'
   ],()=>{close();return play(item,true);},'dj-row'));
   body.replaceChildren(...rows,
    !items.length?h('p',{},dj.remember?'Play a track or station to see it here.':'Listening history is paused.'):h('div',{class:'dj-pages'},
     button('Clear history',e=>{
      if(e.currentTarget.textContent==='Clear history'){e.currentTarget.textContent='Confirm clear';return;}
      return clearHistory().then(()=>{offset=0;showHistory();});
     }),button('‹',()=>{offset-=size;showHistory();},'',{disabled:offset===0,'aria-label':'Previous history page'}),
     h('span',{},1+offset/size+' / '+Math.ceil(items.length/size)),
     button('›',()=>{offset+=size;showHistory();},'',{disabled:offset+size>=items.length,'aria-label':'Next history page'})));
  }
  box.append(h('div',{class:'dj-intro'},character(),h('strong',{},intro),button('Surprise me',()=>{close();return surprise();})),
   h('div',{class:'dj-tabs'},taste,past),body);
  showTaste();
 });
}
