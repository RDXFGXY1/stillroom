import {setting,setSetting} from './db.js?v=2.6.0-beta.1';
import {createUpdateChecker,UPDATE_ALARM,UPDATE_NOTIFICATION} from './updates-core.js?v=2.6.0-beta.1';

let packaged;
async function config(){
  if(!packaged){const response=await fetch(chrome.runtime.getURL('update-config.json'));if(!response.ok)throw new Error('The packaged update settings are missing.');packaged=await response.json();}
  return{...packaged,enabled:await setting('updates-enabled',packaged.enabled!==false)};
}
async function broadcast(status){try{await chrome.runtime.sendMessage({type:'updates:changed',status});}catch{/* No Stillroom tab is open. */}}
const checker=createUpdateChecker({
  loadConfig:config,readState:()=>setting('update-state',{}),saveState:state=>setSetting('update-state',state),getVersion:()=>chrome.runtime.getManifest().version,
  notify:release=>chrome.notifications.create(UPDATE_NOTIFICATION,{type:'basic',iconUrl:'icon-128.png',title:`Stillroom ${release.version} is available`,message:release.changes.slice(0,3).map(line=>'• '+line).join('\n').slice(0,600),contextMessage:'Open Stillroom to read all release notes.',buttons:[{title:'What’s new'}],priority:0}),broadcast
});
async function schedule(){
  const status=await checker.status();
  if(status.config.enabled){const alarm=await chrome.alarms.get(UPDATE_ALARM);if(!alarm||alarm.periodInMinutes!==status.config.checkIntervalHours*60)await chrome.alarms.create(UPDATE_ALARM,{periodInMinutes:status.config.checkIntervalHours*60});}
  else await chrome.alarms.clear(UPDATE_ALARM);
}
export async function configureUpdates(){await schedule();await checker.check();}
async function openUpdates(){
  const url=chrome.runtime.getURL('index.html'),tabs=await chrome.tabs.query({url:url+'*'});
  if(tabs.length){await chrome.tabs.update(tabs[0].id,{active:true});await chrome.windows.update(tabs[0].windowId,{focused:true});let opened=false;try{opened=(await chrome.runtime.sendMessage({type:'updates:open'}))?.opened===true;}catch{/* Reload an older tab if it has no Updates listener yet. */}if(!opened)await chrome.tabs.update(tabs[0].id,{url:url+'?updates=1#timer'});}
  else await chrome.tabs.create({url:url+'?updates=1#timer'});
}
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name===UPDATE_ALARM)checker.check().catch(console.error);});
chrome.notifications.onClicked.addListener(id=>{if(id===UPDATE_NOTIFICATION)openUpdates().catch(console.error);});
chrome.notifications.onButtonClicked.addListener((id)=>{if(id===UPDATE_NOTIFICATION)openUpdates().catch(console.error);});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id||!['updates:get','updates:check','updates:dismiss','updates:configure'].includes(message.type))return;
  const work=async()=>{
    if(message.type==='updates:get'){await schedule();return checker.status();}
    if(message.type==='updates:check')return checker.check({force:message.force===true});
    if(message.type==='updates:dismiss')return checker.dismiss();
    if(typeof message.enabled!=='boolean')throw new Error('Choose whether automatic checks are enabled.');
    await setSetting('updates-enabled',message.enabled);await schedule();return checker.status();
  };
  work().then(status=>respond({ok:true,status}),error=>respond({ok:false,error:error.message}));return true;
});
// Recreate the repeating alarm when a suspended service worker starts again.
schedule().catch(console.error);
