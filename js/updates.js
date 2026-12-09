import {h,button,dialog,toast} from './dom.js';
import {createUpdateChecker} from './updates-core.js';
import {setting,setSetting} from './db.js';

let latestStatus=null,previewChecker,refreshDialog=null;
async function request(type,extra={}){
  if(globalThis.chrome?.runtime?.id){const response=await chrome.runtime.sendMessage({type,...extra});if(!response?.ok)throw new Error(response?.error||'Reload the extension to finish enabling Updates.');return response.status;}
  if(!previewChecker){
    const response=await fetch(new URL('../update-config.json',import.meta.url)),config=await response.json();
    const manifest=await(await fetch(new URL('../manifest.json',import.meta.url))).json();
    previewChecker=createUpdateChecker({loadConfig:async()=>({...config,enabled:await setting('updates-enabled',config.enabled!==false)}),getVersion:()=>manifest.version,readState:()=>setting('update-state',{}),saveState:state=>setSetting('update-state',state),broadcast:async status=>applyStatus(status)});
  }
  if(type==='updates:get')return previewChecker.status();
  if(type==='updates:check')return previewChecker.check({force:extra.force===true});
  if(type==='updates:dismiss')return previewChecker.dismiss();
  await setSetting('updates-enabled',extra.enabled);return previewChecker.status();
}
function applyStatus(status){
  latestStatus=status;const node=document.getElementById('updates-toggle');
  const unseen=status.available&&status.dismissedVersion!==status.latest.version;
  node.classList.toggle('has-update',unseen);node.setAttribute('aria-label',unseen?`Updates: version ${status.latest.version} available`:'Updates');
  refreshDialog?.(status);
}
function link(text,url,className=''){return h('a',{href:url,target:'_blank',rel:'noopener noreferrer',class:className},text);}
export async function showUpdates(){
  try{applyStatus(await request('updates:get'));}catch(error){toast(error.message,true);return;}
  const box=dialog('Stillroom updates',(node)=>{
    const content=h('div',{class:'update-content'});node.append(content);
    function paint(status){
      const available=status.available,release=status.latest;
      const heading=available?`Version ${release.version} is available`:status.error?'Update check unavailable':status.lastCheckedAt?'You’re up to date':'Ready to check for updates';
      const headline=h('div',{class:'update-summary'},h('span',{class:'update-symbol','aria-hidden':'true'},available?'↗':status.lastCheckedAt&&!status.error?'✓':'↻'),h('div',{},h('h3',{},heading),h('p',{class:'muted'},`Installed version ${status.installedVersion}`)));
      const check=button('Check now',async()=>{check.disabled=true;check.textContent='Checking…';try{applyStatus(await request('updates:check',{force:true}));}finally{check.disabled=false;check.textContent='Check now';}},'full');
      const automatic=h('input',{type:'checkbox',checked:status.config.enabled,'aria-label':'Check for updates automatically',onchange:async event=>{try{applyStatus(await request('updates:configure',{enabled:event.target.checked}));}catch(error){toast(error.message,true);event.target.checked=!event.target.checked;}}});
      content.replaceChildren(headline);
      if(status.error)content.append(h('p',{class:'update-error',role:'status'},`Couldn’t check GitHub: ${status.error}`,status.lastCheckedAt?h('small',{},'Showing the last successfully checked release.'):null));
      else if(!status.lastCheckedAt)content.append(h('p',{class:'muted'},'Check GitHub to see the latest release.'));
      if(release){
        content.append(h('div',{class:'release-notes'},h('span',{class:'eyebrow'},available?'WHAT’S NEW':'LATEST RELEASE'),h('h3',{},release.title),release.published_at?h('time',{class:'muted small-text',datetime:release.published_at},release.published_at.slice(0,10)):null,h('ul',{},release.changes.map(note=>h('li',{},note)))));
        if(available)content.append(h('div',{class:'actions wrap'},link(release.download_url?'Download update':'View release',release.download_url||release.release_url,'primary'),button('Remind me next version',async()=>applyStatus(await request('updates:dismiss')),'small')));
        else content.append(link('View release on GitHub ↗',release.release_url,'update-source'));
      }
      if(available)content.append(h('p',{class:'muted small-text'},'Windows app: stop the launcher, replace its files, then reopen Stillroom.exe. Browser extension: replace its files in the same folder and click Reload on the extensions page. Keep the same browser profile to return to your saved workspace.'));
      content.append(check,h('label',{class:'update-automatic'},automatic,h('span',{},`Check automatically every ${status.config.checkIntervalHours} hours`)),h('p',{class:'muted small-text update-last-check'},status.lastCheckedAt?`Last checked ${new Date(status.lastCheckedAt).toLocaleString()}`:'No successful checks yet'),link(status.config.repository,status.config.repositoryUrl,'update-source'));
    }
    refreshDialog=paint;paint(latestStatus);
  });
  box.addEventListener('close',()=>{refreshDialog=null;});box.addEventListener('cancel',()=>{refreshDialog=null;});
}
export async function initUpdates(){
  document.getElementById('updates-toggle').addEventListener('click',showUpdates);
  globalThis.chrome?.runtime?.onMessage?.addListener((message,sender,respond)=>{if(message.type==='updates:changed')applyStatus(message.status);if(message.type==='updates:open'){showUpdates();respond({opened:true});}});
  try{
    applyStatus(await request('updates:get'));
    request('updates:check').then(status=>applyStatus(status)).catch(()=>{});
    if(new URL(location.href).searchParams.get('updates')==='1'){
      const url=new URL(location.href);url.searchParams.delete('updates');history.replaceState(null,'',url);await showUpdates();
    }
  }catch{/* Offline GitHub or a stale service worker must not block the timer. */}
}
