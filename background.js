import {finishDue,getTimer} from './js/timer-core.js';
import {configureUpdates} from './js/updates-background.js';
chrome.action.onClicked.addListener(async () => {
  const url=chrome.runtime.getURL('index.html');
  const tabs=await chrome.tabs.query({url:url+'*'});
  if(tabs.length){await chrome.tabs.update(tabs[0].id,{active:true});await chrome.windows.update(tabs[0].windowId,{focused:true});}
  else await chrome.tabs.create({url});
});
async function notifySession(){await chrome.notifications.create('stillroom-session',{type:'basic',iconUrl:'icon-128.png',title:'A little progress, made.',message:'Your session is complete. Take a breath and choose your next step.'});}
chrome.runtime.onMessage.addListener((message,sender)=>{if(message.type==='notify-session'&&sender.id===chrome.runtime.id)notifySession().catch(console.error);});
chrome.alarms.onAlarm.addListener(async alarm=>{
  if(alarm.name!=='stillroom-timer')return;
  if(await finishDue()){
    await notifySession();
    chrome.runtime.sendMessage({type:'timer-finished'}).catch(()=>{});
  }
});
chrome.notifications.onClicked.addListener(id=>{if(id==='stillroom-session')chrome.tabs.create({url:chrome.runtime.getURL('index.html')});});
async function configure(){
  await chrome.declarativeNetRequest.updateDynamicRules({removeRuleIds:[1],addRules:[{id:1,priority:1,action:{type:'modifyHeaders',requestHeaders:[{header:'Referer',operation:'set',value:'https://www.youtube.com/'}]},condition:{requestDomains:['youtube.com'],initiatorDomains:[chrome.runtime.id],resourceTypes:['sub_frame']}}]});
  const timer=await getTimer();
  if(timer.endAt){if(timer.endAt<=Date.now())await finishDue();else await chrome.alarms.create('stillroom-timer',{when:timer.endAt});}
}
chrome.runtime.onInstalled.addListener(()=>{configure().catch(console.error);configureUpdates().catch(console.error);});
chrome.runtime.onStartup.addListener(()=>{configure().catch(console.error);configureUpdates().catch(console.error);});
