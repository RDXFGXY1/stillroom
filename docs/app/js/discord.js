import {h,button,dialog,toast} from './dom.js?v=2.9.4';
import {timer,seconds,formatTime,running} from './timer.js?v=2.9.4';
import {events} from './store.js?v=2.9.4';
import {discordTimer,discordPreview} from './discord-core.js?v=2.9.4';

let token='',status=null,paint=null,active=false,last='',lastSent=0,busy=false,retryAt=0;
const client=globalThis.crypto?.randomUUID?.()||`tab-${Math.random().toString(36).slice(2)}`;
async function request(body){
  const response=await fetch('/_stillroom/discord',{method:body?'POST':'GET',cache:'no-store',headers:body?{'Content-Type':'application/json','X-Stillroom-Token':token}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw new Error((await response.text()).slice(0,200)||'The Windows launcher is unavailable.');
  status=await response.json();token=status.token;paint?.();return status;
}
async function sync(force=false){
  if(!active||busy||!timer||Date.now()<retryAt)return;
  const snapshot=discordTimer(timer),signature=JSON.stringify(snapshot);
  if(!force&&signature===last&&Date.now()-lastSent<15000)return;
  busy=true;
  try{await request({action:'timer',client,timer:snapshot});last=signature;lastSent=Date.now();}
  catch{retryAt=Date.now()+15000;token='';try{await request();}catch{/* Reconnect after the launcher restarts. */}}
  finally{busy=false;}
}
function showDiscord(){
  const box=dialog('Discord',(node)=>{
    const connection=h('p',{class:'discord-connection',role:'status'});
    const preview=discordPreview(timer);
    const previewDetails=h('strong',{},preview.details),previewState=h('span',{},preview.state),previewTime=h('span',{class:'discord-preview-time'});
    const enabled=h('input',{type:'checkbox',checked:status.enabled&&status.configured,disabled:!status.configured});
    const save=button('Save preferences',async()=>{
      save.disabled=true;
      try{await request({action:'configure',config:{enabled:enabled.checked}});await sync(true);toast(enabled.checked?'Discord presence enabled.':'Discord presence turned off.');}
      finally{save.disabled=!status.configured;}
    },'primary full',{disabled:!status.configured});
    node.append(h('p',{class:'muted'},'Let friends see when you’re finding your flow.'),
      h('div',{class:'discord-preview'},h('img',{class:'discord-avatar',src:'assets/pip-happy.svg',alt:'Pip'}),h('div',{class:'discord-preview-copy'},h('small',{},'PLAYING'),h('b',{},'Stillroom'),previewDetails,previewState,previewTime,h('a',{class:'discord-download',href:'https://stillroom.nullstudio.org/',target:'_blank',rel:'noopener noreferrer'},'Get started'))),
      connection,h('label',{class:'discord-switch'},h('span',{},h('strong',{},'Share my timer on Discord'),h('small',{},'Focus, breaks, and stopwatch')),enabled),
      status.configured?null:h('p',{class:'muted small-text'},'Discord sharing will be available in an upcoming Stillroom update.'),save,
      h('p',{class:'discord-privacy'},'Only your timer mode and live time are shared. Your tasks, notes, and files stay private. Keep the Discord desktop app open.'),
      h('p',{class:'muted small-text'},'Friends see the Get started button on your activity. Discord hides buttons on your own profile preview.'));
    paint=()=>{
      connection.textContent=status.message||'Ready to connect';connection.dataset.phase=status.phase;
      const p=discordPreview(timer);previewDetails.textContent=p.details;previewState.textContent=p.state;
      previewTime.hidden=!running();previewTime.textContent=running()?`${formatTime(seconds(),timer.mode==='stopwatch')} ${timer.mode==='stopwatch'?'elapsed':'remaining'}`:'';
    };paint();
  });
  const poll=setInterval(()=>request().catch(()=>{status={...status,phase:'waiting',message:'Reconnecting to the Windows launcher…'};paint?.();}),3000);
  const cleanup=()=>{clearInterval(poll);paint=null;};box.addEventListener('close',cleanup);box.addEventListener('cancel',cleanup);
}
export async function initDiscord(){
  if(globalThis.chrome?.runtime?.id||!['127.0.0.1','stillroom.localhost'].includes(location.hostname))return;
  try{await request();}catch{return}
  active=true;
  try{
    if(status.enabled&&!localStorage.getItem('stillroom.discord.intro')){
      toast('Discord timer sharing is on. You can turn it off under Discord.');
      localStorage.setItem('stillroom.discord.intro','1');
    }
  }catch{}
  const toggle=button('Discord',async()=>{await request();showDiscord();},'utility',{'aria-label':'Discord Rich Presence',id:'discord-toggle'});
  document.getElementById('backup-toggle').before(toggle);
  events.addEventListener('timer',()=>sync());events.addEventListener('tick',()=>{paint?.();sync();});
  window.addEventListener('pageshow',()=>{active=true;last='';sync(true);});
  window.addEventListener('pagehide',()=>{
    active=false;
    fetch('/_stillroom/discord',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-Stillroom-Token':token},body:JSON.stringify({action:'leave',client})}).catch(()=>{});
  });
  await sync(true);
  if(new URL(location.href).searchParams.get('discord')==='1'){
    const url=new URL(location.href);url.searchParams.delete('discord');history.replaceState(null,'',url);showDiscord();
  }
}
