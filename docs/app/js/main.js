if(location.origin==='http://stillroom.localhost:4175'||(location.origin==='http://127.0.0.1:4174'&&location.search==='?move')){
  const {prepareAddress}=await import('./address.js');
  await prepareAddress();
}
import {initGuide,addHints} from './guide.js?v=2.9.4';
import {initWorkspaceNav} from './workspace-nav.js?v=2.9.4';
import {initCursor} from './cursor.js?v=2.9.4';
import {initAssistant,pipScreen} from './assistant.js?v=2.9.4';
import {syncNavigation,viewPresentation} from './navigation.js?v=2.9.4';
import {watchPages} from './fit-pages.js?v=2.9.4';
import {journalScreen} from './screens/journal.js?v=2.9.4';
import {organizerScreen} from './screens/organizer.js?v=2.9.4';
import {initListening} from './listening.js?v=2.9.4';
import {initWindowsMusic} from './windows-music.js?v=2.9.4';
import {initMusicMini,syncMusicMini} from './music-mini.js?v=2.9.4';
import {initMotion,captureScreenMotion,playScreenMotion,transitionWorkspace} from './motion.js?v=2.9.4';
import {migrateLegacy,setting} from './db.js?v=2.9.4';
import {refresh,events} from './store.js?v=2.9.4';
import {initTimer,timer,seconds,formatTime} from './timer.js?v=2.9.4';
import {initVideo,saveVideo} from './video.js?v=2.9.4';
import {initAudio,positionYoutube} from './audio.js?v=2.9.4';
import {currentRoute,syncDock} from './router.js?v=2.9.4';
import {h,toast} from './dom.js?v=2.9.4';
import {timerScreen,updateClocks} from './screens/timer.js?v=2.9.4';
import {tasksScreen} from './screens/tasks.js?v=2.9.4';
import {modulesScreen} from './screens/modules.js?v=2.9.4';
import {moduleScreen} from './screens/module.js?v=2.9.4';
import {filesScreen,cleanupFiles} from './screens/files.js?v=2.9.4';
import {importScreen} from './screens/import.js?v=2.9.4';
import {plannerScreen} from './screens/planner.js?v=2.9.4';
import {statsScreen} from './screens/stats.js?v=2.9.4';
import {soundsScreen} from './screens/sounds.js?v=2.9.4';
import {scenesScreen} from './screens/scenes.js?v=2.9.4';
import {backupDialog} from './backup.js?v=2.9.4';
import {searchDialog} from './search.js?v=2.9.4';
import {initFullscreen} from './fullscreen.js?v=2.9.4';
import {initUpdates} from './updates.js?v=2.9.4';
import {initDiscord} from './discord.js?v=2.9.4';
import {initWorkspace} from './workspace.js?v=2.9.4';
import {isWebEdition,initWebEdition} from './web-edition.js?v=2.9.4';
import {inActivity,initTogether,togetherScreen,syncTogetherChrome,syncRoomChatPortal,captureChatFocus,restoreChatFocus} from './together.js?v=2.9.4';
const screen=document.getElementById('screen');
let renderId=0,stopWatchingPages;
async function render(){
  const ticket=++renderId;
  try{
    const route=currentRoute();
    // Leave the chat composer and in-flight requests intact on store refreshes.
    const desk=screen.querySelector('.pip-studio');
    if(route.name==='pip'&&desk?.dataset.routeId===route.id){desk.refresh();return;}
    const [goal,startingSeconds,legacyHistory,blur,dim]=await Promise.all([setting('daily-goal',120),setting('starting-seconds',0),setting('legacy-history',[]),setting('blur',0),setting('dim',15)]);
    if(ticket!==renderId)return;
    const motionBefore=captureScreenMotion(screen);
    cleanupFiles();
    const screens={pip:()=>pipScreen(route.id),timer:timerScreen,tasks:()=>route.id==='flow'?tasksScreen():organizerScreen('tasks'),modules:modulesScreen,module:()=>moduleScreen(route.id,route.detail,route.example),notes:()=>organizerScreen('notes'),journal:()=>journalScreen(route.id),inventory:()=>filesScreen(),import:()=>importScreen({moduleId:route.id,folderId:route.detail}),planner:plannerScreen,stats:()=>statsScreen({goal,startingSeconds,legacyHistory}),sounds:soundsScreen,scenes:()=>scenesScreen({blur,dim})};
    let content=route.name==='together'?await togetherScreen(route):await screens[route.name]();
    if(ticket!==renderId)return;
    const presentation=viewPresentation(route);
    if(route.name==='tasks'&&route.id==='flow')presentation.title='Study flow';
    if(!presentation.timer){
      const toolbar=content.querySelector(':scope > .workspace-tools');
      content=h('section',{class:'workspace-view','aria-label':presentation.title},h('header',{class:'workspace-bar'},h('h1',{},presentation.title),toolbar,!presentation.full&&h('a',{href:'#timer',class:'workspace-close','aria-label':'Close '+presentation.title},'\u00d7')),h('div',{class:'workspace-content'},content));
    }
    await transitionWorkspace(route.name,presentation,transitioning=>{
      if(ticket!==renderId)return;
      syncDock();
      const chatFocus=captureChatFocus();
      stopWatchingPages?.();
      screen.querySelector(".scene-studio")?.dispose();
      desk?.dispose();
      screen.replaceChildren(content);
      addHints(screen,route.name);
      screen.querySelector('.pip-studio')?.mount();
      const pip=document.querySelector('.pip-trigger');
      pip?.classList.toggle('active',route.name==='pip');
      if(route.name==='pip')pip?.setAttribute('aria-current','page');
      else pip?.removeAttribute('aria-current');
      const studio=presentation.full||presentation.floating;
      document.body.classList.toggle('full-desk',presentation.full);
      document.body.classList.toggle('floating-desk',presentation.floating);
      document.body.classList.toggle('studio-desk',studio);
      stopWatchingPages=studio?watchPages(screen):null;
      syncTogetherChrome(route.name==='together');
      syncNavigation();
      updateNavigation();
      syncRoomChatPortal();
      restoreChatFocus(chatFocus);
      positionYoutube();
      syncMusicMini();
      updateClocks(screen);
      playScreenMotion(screen,motionBefore,`${route.name}/${route.id}/${route.detail}`,transitioning);
    });
  }catch(error){toast(error.message,true);console.error(error);}
}
const changeFullscreen=initFullscreen(async()=>{if(!['timer','together'].includes(currentRoute().name)){location.hash='#timer';await render();}});
syncDock();
const updateNavigation=initWorkspaceNav();
initCursor();
initMotion();
initTogether();
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchDialog();}});
document.getElementById('load-video').addEventListener('click',()=>document.getElementById('video-file').click());
document.getElementById('video-file').addEventListener('change',async event=>{try{if(event.target.files[0]){await saveVideo(event.target.files[0]);event.target.value="";await render();}}catch(error){toast(error.message,true);}});
document.getElementById('search-toggle').addEventListener('click',searchDialog);
document.getElementById('backup-toggle').addEventListener('click',backupDialog);
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.getElementById('main').focus();});
window.addEventListener('hashchange',()=>{if(!['timer','together'].includes(currentRoute().name)&&document.body.classList.contains('immersive'))changeFullscreen(false);render();document.getElementById('screen').scrollTop=0;});
window.addEventListener('render-screen',render);events.addEventListener('change',render);
events.addEventListener('tick',()=>{updateClocks();if(currentRoute().name!=='together')document.title=`${formatTime(seconds(),timer.mode==='stopwatch')} · Stillroom`;});
window.addEventListener('unhandledrejection',event=>{toast(event.reason?.message||'A change could not be saved.',true);});
try{await migrateLegacy();if(!isWebEdition)await initWorkspace();await Promise.all([refresh(),initTimer(),initVideo(),initAudio()]);await initWindowsMusic();await initListening();await initMusicMini();initAssistant();await render();if(!inActivity)initGuide(render);if(isWebEdition)initWebEdition();else{initUpdates().catch(()=>{});initDiscord().catch(()=>{});}}catch(error){console.error(error);screen.replaceChildren(h('section',{class:'glass startup-error'},h('h1',{},'Your space needs a moment.'),h('p',{},error.message),h('p',{class:'muted'},'Reload Stillroom to try again. Your previous local data is still kept.')));}
