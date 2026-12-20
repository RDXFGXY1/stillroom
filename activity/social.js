import styles from './social.css';

const duration=ms=>ms>=3600000?Math.floor(ms/3600000)+'h '+Math.floor(ms/60000)%60+'m':ms>=60000?Math.floor(ms/60000)+'m':Math.floor(ms/1000)+'s';

export function social(sdk,ui,api,initial,session){
 const {h,dialog,button,toast}=ui;
 const rank=action=>api('/rooms/'+session.roomId+'/rank',{action});
 const external=(label,url)=>button(label+' ↗',async()=>{
  const result=await sdk.commands.openExternalLink({url});
  if(result.opened===false)toast('Link stayed closed.');
 },'sr-external');
 const panel=h('section',{class:'sr-content'});
 const board=button('Leaderboard',()=>show('board'),'');
 const friends=button('Invite',()=>show('friends'),'');
 const extra=[['progress','Stats'],['studio','Room'],['privacy','Data']].map(([key,title])=>button(title,()=>show(key),'',{'data-tab':key}));
 const box=dialog('Together',node=>{
  node.classList.add('sr-social');
  node.append(h('style',{},styles),h('div',{class:'sr-switch'},board,friends,...extra),panel,
   h('footer',{},h('span',{},'Made by NullStudio'),external('Community','https://discord.gg/p8ykRRvj8e'),external('Website','https://nullstudio.org'),
    external('Privacy','https://stillroom.nullstudio.org/privacy/'),external('Terms','https://stillroom.nullstudio.org/terms/')));
 });
 box.addEventListener('close',()=>{ui.state.refreshStudio=null;},{once:true});
 let request=0,page=0;
 const size=innerHeight<620?2:innerHeight<790?3:5;
 const active=id=>box.open&&id===request;
 function show(tab){
  page=0;request++;
  board.setAttribute('aria-pressed',tab==='board');
  friends.setAttribute('aria-pressed',tab==='friends');
  ui.state.refreshStudio=null;
  for(const el of extra)el.setAttribute('aria-pressed',String(el.dataset.tab===tab));
  if(tab==='board')load('read');
  else if(tab==='studio')studio();
  else if(tab==='progress')progress();
  else if(tab==='privacy')privacy();
  else invite();
 }
 function list(rows,render){
  const grid=h('div',{class:'sr-rows'}),pager=h('div',{class:'sr-page'});
  function paint(){
   page=Math.min(page,Math.max(0,Math.ceil(rows.length/size)-1));
   grid.replaceChildren(...rows.slice(page*size,page*size+size).map(render));
   if(rows.length>size)pager.replaceChildren(
    button('‹',()=>{page--;paint();},'soft',{'aria-label':'Previous page',disabled:!page}),
    h('span',{},(page+1)+' / '+Math.ceil(rows.length/size)),
    button('›',()=>{page++;paint();},'soft',{'aria-label':'Next page',disabled:(page+1)*size>=rows.length}));
   else pager.replaceChildren();
  }
  paint();return h('div',{},grid,pager);
 }
 async function load(action){
  if(!session.server){panel.replaceChildren(h('p',{},'Launch Stillroom in a server to see its leaderboard. Private calls stay unranked.'));return;}
  const id=++request;
  panel.replaceChildren(h('p',{role:'status'},'Checking the standings…'));
  try{
   const data=await rank(action);
   session.ranked=data.joined;
   if(!active(id))return;
   const top=data.rows[0]?.total||1;
   panel.replaceChildren(h('div',{class:'sr-banner'},
    h('div',{},h('small',{},'THIS SERVER · THIS WEEK'),h('strong',{},duration(data.total)+' together'),
     h('span',{},data.count+' studying · Resets Monday UTC')),
    h('img',{src:'icon-128.png',alt:''})),
    h('div',{class:'sr-line'},h('b',{},data.joined?'Your focus · '+duration(data.personal):'Top 50'),button('Refresh',()=>load('read'),'sr-external')),
    data.rows.length?list(data.rows,row=>h('div',{class:'sr-row'+(row.me?' mine':'')},
     h('b',{class:'sr-place'},row.total?'#'+row.place:'—'),
     h('div',{class:'sr-name'},h('div',{},row.name+(row.me?' · You':'')),h('div',{class:'sr-track'},h('i',{style:'width:'+100*row.total/top+'%'}))),
     h('strong',{},duration(row.total)))):h('p',{},'Be the first to study on this server’s board.'),
    h('p',{},data.joined?'Focus and stopwatch time count while connected. Updates about every 30 seconds. Leaving the board deletes your score.':'Join to share your display name and focus time with this server’s Activity participants this week. Breaks stay off the clock.'),
    button(data.joined?'Remove my score':'Join this week’s board',()=>load(data.joined?'remove':'join'),data.joined?'soft':'primary'));
  }catch{if(active(id))panel.replaceChildren(h('p',{role:'alert'},'The board is unavailable. Your room still works.'),button('Try again',()=>load('read'),'soft'));}
 }
 function invite(){
  const status=h('p',{role:'status'},'Pick friends in Discord. They can join this timer directly from your invitation.');
  const native=button('Open Discord invites',async()=>{
   try{await sdk.commands.openInviteDialog();}catch{status.textContent='In your voice channel, use Invite to Join on the Activity.';}
  },'primary');
  panel.replaceChildren(banner('STILLROOM TOGETHER','Bring a study buddy'),status,native);
 }
 function banner(label,title){
  return h('div',{class:'sr-banner'},h('div',{},h('small',{},label),h('strong',{},title)),h('img',{src:'icon-128.png',alt:''}));
 }
 function privacy(){
  const account=(action,confirm)=>api('/rooms/'+session.roomId+'/account',{action,confirm});
  const result=h('div',{role:'status'});
  const download=button('Export my data',async()=>{
   const json=JSON.stringify(await account('export'),null,2);
   const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
   const link=h('a',{href:url,download:'stillroom-discord.json'},'Save JSON');
   result.replaceChildren(link,h('p',{},'If downloads are blocked, copy the text below.'),
    h('textarea',{readonly:true,value:json,'aria-label':'Your exported data',rows:4}));
   link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  },'soft');
  const disconnect=button('Disconnect',async()=>{
   await api('/rooms/'+session.roomId+'/leave',{});
   ui.finish();
  },'soft');
  const remove=button('Delete my Discord profile',()=>{
   const input=h('input',{'aria-label':'Type DELETE to confirm',placeholder:'DELETE',autocomplete:'off'});
   const erase=button('Permanently delete',async()=>{
    if(input.value!=='DELETE')return;
    erase.disabled=true;
    try{await account('delete','DELETE');ui.finish();}
    catch(error){erase.disabled=false;throw error;}
   },'soft',{disabled:true});
   input.oninput=()=>erase.disabled=input.value!=='DELETE';
   result.replaceChildren(h('p',{},'This removes your Stillroom Discord profile, weekly scores across servers and active sessions. Local study materials and your Discord account stay intact. Type DELETE to confirm.'),input,erase,button('Cancel',privacy,'soft'));
   input.focus();
  },'soft');
  panel.replaceChildren(banner('PRIVACY & DATA',session.user.name),h('p',{},'Export your Discord profile and weekly results. Disconnect ends this session. To revoke access, remove Stillroom in Discord → User Settings → Authorized Apps. Launching again with permission creates a new session.'),
   h('div',{class:'actions wrap'},download,disconnect),remove,result);
 }
 function studio(){
  const status=h('p',{role:'status'});
  function paint(){
   const {members,room,user}=ui.state;
   if(!room||!user)return;
   const host=room.hostId===user.id;
   const online=members.filter(m=>m.online);
   const me=online.find(m=>m.id===user.id);
   const action=(type,choice)=>api('/rooms/'+session.roomId+'/social',{action:type,choice});
   const chips=(items,select,current)=>h('div',{class:'sr-chips'},items.map(([id,label])=>button(label,()=>select(id),'soft',{'aria-pressed':String(id===current)})));
   const modes=[['focus','Focus'],['short','Short break'],['long','Long break']];
   const pips=['classic','mint','berry','sky','gold'];
   const sound=room.sound||'quiet';
   const parts=[
    h('div',{class:'sr-line'},h('b',{},'Dress up Pip'),h('small',{},online.length+' here')),
    chips(pips.map(id=>[id,[h('img',{src:'icon-128.png',class:'pip-'+id,alt:''}),id]]),id=>action('pip',id),me?.pip||'classic'),
    h('b',{},'Vote on what’s next'),
    chips(modes.map(([id,label])=>[id,label+' · '+(room.counts?.[id]||0)]),async id=>{
     await action('vote',id);status.textContent='Vote counted. The host chooses the next timer.';
    }),
    h('b',{},'Room sound · '+sound),
    host?chips([['rain','Rain'],['waves','Waves'],['quiet','Quiet']],id=>action('sound',id),sound):h('p',{},'The host picks the sound. You choose whether to listen.'),
    button(ui.listening()?'Mute room sound':'Listen to room sound',async()=>{await ui.listen();paint();},'soft'),
    h('b',{},host?'Pass the timer':'Studying now'),
    list(online,m=>h('div',{class:'sr-row'},h('img',{class:'pip-'+(m.pip||'classic'),src:'icon-128.png',alt:'',width:24}),
     h('span',{class:'sr-name'},m.name),m.isHost?h('small',{},'Host'):host?button('Make host',async()=>{
      await action('host',m.id);status.textContent='Timer passed to '+m.name;
     },'soft'):null)),status];
   panel.replaceChildren(...parts);
  }
  paint();
  ui.state.refreshStudio=paint;
 }
 async function progress(){
  if(!session.server){panel.replaceChildren(h('p',{},'Server goals are available in a Discord server.'));return;}
  const id=++request;
  panel.replaceChildren(h('p',{},'Loading this week…'));
  try{
   const data=await rank('read');
   if(!active(id))return;
   const start=data.reset-604800000, personal=data.personal,goal=36000000;
   const days=Array.from({length:7},(_,i)=>data.days.find(row=>row.day===start/86400000+i)?.mine||0);
   const max=Math.max(60000,...days);
   const awards=[['First spark',personal>=60000,'1 minute'],['Deep focus',personal>=3600000,'1 hour'],['On a roll',data.streak>=3,'3 days'],['Team player',personal>0&&data.total>=goal,'10 hours together']];
   panel.replaceChildren(banner('WEEK OF '+new Date(start).toISOString().slice(0,10),duration(personal)+' of focus'),
    h('div',{class:'sr-line'},h('strong',{},'Server goal'),h('small',{},duration(data.total)+' / 10h')),
    h('progress',{max:goal,value:data.total,'aria-label':'Server goal'}),
    h('div',{class:'sr-line'},h('span',{},data.count+' on the board'),h('span',{},'Server streak · '+data.groupStreak+'d')),
    h('div',{class:'sr-days'},days.map((ms,i)=>h('div',{},h('small',{},duration(ms)),h('i',{style:'height:'+Math.max(3,55*ms/max)+'px'}),'MTWTFSS'[i]))),
    h('div',{class:'sr-line'},h('b',{},'Weekly badges'),h('small',{},'Your streak · '+data.streak+'d')),
    h('div',{class:'sr-awards'},awards.map(([name,earned,detail])=>h('div',{class:earned?'earned':''},h('b',{},(earned?'★ ':'☆ ')+name),h('small',{},detail)))),
    h('p',{},data.joined?'One minute counts as a streak day. New season every Monday UTC.':'Join the leaderboard to start earning badges.'));
  }catch{if(active(id))panel.replaceChildren(button('Try again',progress,'soft'));}
 }
 show(initial);
}
