import {h,button,dialog,toast} from './dom.js?v=2.8.2';
import {createUpdateChecker,compareVersions} from './updates-core.js?v=2.8.2';
import {setting,setSetting} from './db.js?v=2.8.2';
import {flushWorkspace} from './workspace.js?v=2.8.2';

const webVersion=document.querySelector('meta[name="stillroom-version"]')?.content;
let latestStatus=null,previewChecker,refreshDialog=null;
let desktopLauncher=false,desktopVersion='',reloadNotice=false;
let pendingVersion='',reloadTimer,lastInput=0;
document.addEventListener('input',()=>{lastInput=Date.now()},{capture:true});
const safeToReload=()=>Date.now()-lastInput>2000&&!document.querySelector('dialog[open]')&&!document.activeElement?.closest('input,textarea,select,[contenteditable]');
async function reloadUpdatedWorkspace(){await flushWorkspace();location.reload();}
async function checkNativeVersion(){
  if(globalThis.chrome?.runtime?.id||!['127.0.0.1','stillroom.localhost'].includes(location.hostname))return;
  try{
    const response=await fetch('/_stillroom/health',{cache:'no-store',signal:AbortSignal.timeout(1500)});if(!response.ok)return;
    const health=await response.json();if(health.app!=='stillroom-local-launcher')return;desktopLauncher=true;
    const version=health.version;
    if(desktopVersion&&version!==desktopVersion){pendingVersion=version;if(!reloadNotice){reloadNotice=true;document.getElementById('toasts').append(h('div',{class:'toast',role:'status'},h('span',{},`Stillroom updated to ${version}. Your workspace will refresh when you finish editing.`),button('Reload now',reloadUpdatedWorkspace,'small primary')));}}
    desktopVersion=version;
    if(pendingVersion&&!reloadTimer&&safeToReload())reloadTimer=setTimeout(async()=>{reloadTimer=null;if(safeToReload())await reloadUpdatedWorkspace();},2000);
  }catch{/* A server restart or offline check must not interrupt the workspace. */}
}
async function request(type,extra={}){
  if(globalThis.chrome?.runtime?.id){const response=await chrome.runtime.sendMessage({type,...extra});if(!response?.ok)throw new Error(response?.error||'Reload the extension to finish enabling Updates.');return response.status;}
  if(!previewChecker){
    const response=await fetch(new URL('../update-config.json',import.meta.url)),config=await response.json();
    const manifest=await(await fetch(new URL('../manifest.json',import.meta.url))).json();
    previewChecker=createUpdateChecker({loadConfig:async()=>({...config,enabled:await setting('updates-enabled',config.enabled!==false)}),getVersion:()=>webVersion||manifest.version,readState:()=>setting('update-state',{}),saveState:state=>setSetting('update-state',state),broadcast:async status=>applyStatus(status)});
  }
  if(type==='updates:get')return previewChecker.status();
  if(type==='updates:check')return previewChecker.check({force:extra.force===true});
  if(type==='updates:dismiss')return previewChecker.dismiss();
  await setSetting('updates-enabled',extra.enabled);return previewChecker.status();
}
function applyStatus(status){
  latestStatus=status;const node=document.getElementById('updates-toggle');
  const unseen=status.available&&status.dismissedVersion!==status.latest.version;
  if(webVersion){
    node.classList.toggle('has-update',unseen);
    node.setAttribute('aria-label',unseen?'About Stillroom online, update available':'About Stillroom online');
    refreshDialog?.(status);
    return;
  }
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
        if(available&&webVersion)content.append(h('p',{class:'muted'},'Refresh after the new web version is live. Your workspace stays in this browser.'),link('View release',release.release_url,'primary'));
        else if(available)content.append(h('div',{class:'actions wrap'},link(desktopLauncher?'View release':release.download_url?'Download update':'View release',desktopLauncher?release.release_url:release.download_url||release.release_url,'primary'),button('Remind me next version',async()=>applyStatus(await request('updates:dismiss')),'small')));
        else content.append(link('View release on GitHub ↗',release.release_url,'update-source'));
      }
      if(available&&!webVersion)content.append(h('p',{class:'muted small-text'},desktopLauncher?'To install automatically, choose Check for updates in the Windows launcher or its tray menu, then approve Update and restart. Your browser workspace stays saved.':'For a browser extension, replace its files in the same folder and click Reload on the extensions page. Windows app users can install with Check for updates in the launcher. Keep the same browser profile to return to your saved workspace.'));
      content.append(check,desktopLauncher?h('p',{class:'muted small-text'},'The Windows launcher also checks automatically every 10 minutes, including while hidden in the tray.'):h('label',{class:'update-automatic'},automatic,h('span',{},`Check automatically every ${status.config.checkIntervalMinutes} minutes`)),h('p',{class:'muted small-text update-last-check'},status.lastCheckedAt?`Last checked ${new Date(status.lastCheckedAt).toLocaleString()}`:'No successful checks yet'),link(status.config.repository,status.config.repositoryUrl,'update-source'));
    }
    refreshDialog=paint;paint(latestStatus);
  });
  box.addEventListener('close',()=>{refreshDialog=null;});box.addEventListener('cancel',()=>{refreshDialog=null;});
}
export async function initUpdates(){
  await checkNativeVersion();setInterval(checkNativeVersion,15000);
  document.getElementById('updates-toggle').addEventListener('click',showUpdates);
  globalThis.chrome?.runtime?.onMessage?.addListener((message,sender,respond)=>{if(message.type==='updates:changed')applyStatus(message.status);if(message.type==='updates:open'){showUpdates();respond({opened:true});}});
  try{
    applyStatus(await request('updates:get'));
    const check=async()=>applyStatus(await request('updates:check'));
    if(globalThis.chrome?.runtime?.id||desktopLauncher)check().catch(()=>{});
    else scheduleChecks(check);
    if(new URL(location.href).searchParams.get('updates')==='1'){
      const url=new URL(location.href);url.searchParams.delete('updates');history.replaceState(null,'',url);await showUpdates();
    }
  }catch{/* Offline GitHub or a stale service worker must not block the timer. */}
}

// Remember the first version seen, including visits between a web deploy and feed publication.
export function initWebReleases(){
  const key='stillroom.pip.release';
  try{if(!localStorage.getItem(key))localStorage.setItem(key,webVersion);}catch{return;}
  async function check(){
    if(document.hidden)return;
    try{
      const status=await request('updates:check');
      applyStatus(status);
      const release=status.latest;
      if(document.hidden||!status.config.enabled||!release||status.error||
        status.dismissedVersion===release.version||compareVersions(release.version,webVersion)<0)return;
      const announce=()=>{
        if(document.hidden||compareVersions(release.version,localStorage.getItem(key)||webVersion)<=0)return;
        localStorage.setItem(key,release.version);
        document.querySelector('.pip-release')?.remove();
        const card=h('aside',{class:'pip-release',role:'status','aria-label':'Pip release news'},
          h('img',{src:'assets/pip-happy.svg',alt:'',width:50,height:50}),
          h('div',{},h('small',{},'Pip  ·  New release'),h('strong',{},'Stillroom '+release.version+' is here!'),
            button('See what’s new  →',()=>{card.remove();return showUpdates();},'pip-release-link')),
          button('×',()=>card.remove(),'pip-release-close',{'aria-label':'Dismiss release news'}));
        document.body.append(card);
        setTimeout(()=>{if(!card.matches(':hover,:focus-within'))card.remove();},15000);
      };
      if(navigator.locks)await navigator.locks.request(key,announce);else announce();
    }catch{/* Offline visits and blocked storage must never interrupt the timer. */}
  }
  scheduleChecks(check);
}

function scheduleChecks(check){
  let timer;
  async function run(){
    clearTimeout(timer);
    if(document.hidden)return;
    try{await check();}catch{/* Retry on the next interval. */}
    clearTimeout(timer);
    if(document.hidden)return;
    const interval=(latestStatus?.config.checkIntervalMinutes||10)*60000;
    const elapsed=Date.now()-latestStatus?.lastAttemptAt;
    const delay=latestStatus?.config.enabled&&elapsed>=0&&elapsed<interval?interval-elapsed:interval;
    timer=setTimeout(run,delay);
  }
  document.addEventListener('visibilitychange',run);
  run();
}
