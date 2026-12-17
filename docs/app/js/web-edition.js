import {h,button,dialog} from './dom.js?v=2.8.2';
import {initWebReleases,showUpdates} from './updates.js?v=2.8.2';
export const isWebEdition=typeof document!=='undefined'&&document.querySelector('meta[name="stillroom-edition"]')?.content==='web';
export function initWebEdition(){
  if(!isWebEdition)return;
  initWebReleases();
  const toggle=document.getElementById('updates-toggle');toggle.textContent='Online';toggle.setAttribute('aria-label','About Stillroom online');
  toggle.addEventListener('click',()=>dialog('Your space, in this browser',box=>{
    box.append(h('p',{},'Your tasks, chapters, notes, files, and focus history are saved in this browser on this device.'),h('p',{class:'muted'},'Use Backup to export your workspace or move it between the website, Windows app, and extension. There is no automatic account sync.'),h('p',{class:'muted'},'Keep this tab open for the timer. An internet connection loads the app and its scenes. The Windows app adds tray controls, Windows startup, and Discord sharing.'),h('div',{class:'actions wrap'},button('Updates',showUpdates),h('a',{href:'../',class:'primary'},'Stillroom website'),h('a',{href:'../#download'},'Get the Windows app')),h('p',{class:'muted small-text'},'Stillroom '+document.querySelector('meta[name="stillroom-version"]').content));
  }));
}
