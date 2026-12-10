import {migrateLegacy,setting} from './db.js?v=2.6.0-beta.4';
import {refresh,events} from './store.js?v=2.6.0-beta.4';
import {initTimer,timer,seconds,formatTime} from './timer.js?v=2.6.0-beta.4';
import {initVideo,saveVideo} from './video.js?v=2.6.0-beta.4';
import {initAudio,positionYoutube} from './audio.js?v=2.6.0-beta.4';
import {currentRoute,syncDock} from './router.js?v=2.6.0-beta.4';
import {h,toast} from './dom.js?v=2.6.0-beta.4';
import {timerScreen,updateClocks} from './screens/timer.js?v=2.6.0-beta.4';
import {tasksScreen} from './screens/tasks.js?v=2.6.0-beta.4';
import {modulesScreen} from './screens/modules.js?v=2.6.0-beta.4';
import {moduleScreen} from './screens/module.js?v=2.6.0-beta.4';
import {filesScreen,cleanupFiles} from './screens/files.js?v=2.6.0-beta.4';
import {importScreen} from './screens/import.js?v=2.6.0-beta.4';
import {plannerScreen} from './screens/planner.js?v=2.6.0-beta.4';
import {statsScreen} from './screens/stats.js?v=2.6.0-beta.4';
import {soundsScreen} from './screens/sounds.js?v=2.6.0-beta.4';
import {scenesScreen} from './screens/scenes.js?v=2.6.0-beta.4';
import {backupDialog} from './backup.js?v=2.6.0-beta.4';
import {searchDialog} from './search.js?v=2.6.0-beta.4';
import {initFullscreen} from './fullscreen.js?v=2.6.0-beta.4';
import {initUpdates} from './updates.js?v=2.6.0-beta.4';
import {initDiscord} from './discord.js?v=2.6.0-beta.4';
import {initWorkspace} from './workspace.js?v=2.6.0-beta.4';
import {isWebEdition,initWebEdition} from './web-edition.js?v=2.6.0-beta.4';
import {initTogether,togetherScreen,syncTogetherChrome,syncRoomChatPortal,captureChatFocus,restoreChatFocus} from './together.js?v=2.6.0-beta.4';
const screen=document.getElementById('screen');
let renderId=0;
async function render(){
  const ticket=++renderId;
  try{
    const route=currentRoute();
    const [goal,startingSeconds,legacyHistory,blur,dim]=await Promise.all([setting('daily-goal',120),setting('starting-seconds',0),setting('legacy-history',[]),setting('blur',0),setting('dim',15)]);
    if(ticket!==renderId)return;
    cleanupFiles();syncDock();
    const screens={timer:timerScreen,tasks:tasksScreen,modules:modulesScreen,module:()=>moduleScreen(route.id,route.detail),notes:()=>filesScreen(),inventory:()=>filesScreen(),import:()=>importScreen({moduleId:route.id,folderId:route.detail}),planner:plannerScreen,stats:()=>statsScreen({goal,startingSeconds,legacyHistory}),sounds:soundsScreen,scenes:()=>scenesScreen({blur,dim})};
    const content=route.name==='together'?await togetherScreen(route):screens[route.name]();
    if(ticket!==renderId)return;
    const chatFocus=captureChatFocus();
    screen.replaceChildren(content);
    syncTogetherChrome(route.name==='together');
    syncRoomChatPortal();
    restoreChatFocus(chatFocus);
    positionYoutube();
    updateClocks(screen);
  }catch(error){toast(error.message,true);console.error(error);}
}
const changeFullscreen=initFullscreen(async()=>{if(!['timer','together'].includes(currentRoute().name)){location.hash='#timer';await render();}});
initTogether();
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchDialog();}});
document.getElementById('load-video').addEventListener('click',()=>document.getElementById('video-file').click());
document.getElementById('video-file').addEventListener('change',async event=>{try{if(event.target.files[0]){await saveVideo(event.target.files[0]);await render();}}catch(error){toast(error.message,true);}});
document.getElementById('search-toggle').addEventListener('click',searchDialog);
document.getElementById('backup-toggle').addEventListener('click',backupDialog);
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.getElementById('main').focus();});
window.addEventListener('hashchange',()=>{if(!['timer','together'].includes(currentRoute().name)&&document.body.classList.contains('immersive'))changeFullscreen(false);render();document.getElementById('screen').scrollTop=0;});
window.addEventListener('render-screen',render);events.addEventListener('change',render);
events.addEventListener('tick',()=>{updateClocks();if(currentRoute().name!=='together')document.title=`${formatTime(seconds(),timer.mode==='stopwatch')} · Stillroom`;});
window.addEventListener('unhandledrejection',event=>{toast(event.reason?.message||'A change could not be saved.',true);});
try{await migrateLegacy();if(!isWebEdition)await initWorkspace();await Promise.all([refresh(),initTimer(),initVideo(),initAudio()]);await render();if(isWebEdition)initWebEdition();else{initUpdates().catch(()=>{});initDiscord().catch(()=>{});}}catch(error){console.error(error);screen.replaceChildren(h('section',{class:'glass startup-error'},h('h1',{},'Your space needs a moment.'),h('p',{},error.message),h('p',{class:'muted'},'Reload Stillroom to try again. Your previous local data is still kept.')));}
