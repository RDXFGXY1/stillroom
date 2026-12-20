import styles from './social.css';

const duration=ms=>ms>=3600000?Math.floor(ms/3600000)+'h '+Math.floor(ms/60000)%60+'m':ms>=60000?Math.floor(ms/60000)+'m':Math.floor(ms/1000)+'s';

export function social(sdk,ui,api,requestFriends,initial,session){
 const {h,dialog,button,toast}=ui;
 const rank=action=>api('/rooms/'+session.roomId+'/rank',{action});
 const external=(label,url)=>button(label+' ↗',async()=>{
  const result=await sdk.commands.openExternalLink({url});
  if(result.opened===false)toast('Link stayed closed.');
 },'sr-external');
 const panel=h('section',{class:'sr-content'});
 const board=button('Leaderboard',()=>show('board'),'');
 const friends=button('Invite friends',()=>show('friends'),'');
 const box=dialog('Together',node=>{
  node.classList.add('sr-social');
  node.append(h('style',{},styles),h('div',{class:'sr-switch'},board,friends),panel,
   h('footer',{},h('span',{},'Made by NullStudio'),external('Community','https://discord.gg/p8ykRRvj8e'),external('Website','https://nullstudio.org'),
    external('Privacy','https://stillroom.nullstudio.org/privacy/'),external('Terms','https://stillroom.nullstudio.org/terms/')));
 });
 let request=0,page=0;
 const size=innerHeight<620?2:innerHeight<790?3:5;
 const active=id=>box.open&&id===request;
 function show(tab){
  page=0;request++;
  board.setAttribute('aria-pressed',tab==='board');
  friends.setAttribute('aria-pressed',tab==='friends');
  if(tab==='board')load('read');else invite();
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
  const status=h('p',{role:'status'},'Friend search asks Discord for extra permission. Only friends appear here. Stillroom never saves your list.');
  const results=h('div',{});
  const native=button('Open Discord invites',async()=>{
   try{await sdk.commands.openInviteDialog();}catch{toast('Use Invite from the Discord voice channel.');}
  },'primary');
  const connect=button('Show my friends',async()=>{
   const id=++request;
   connect.disabled=true;status.textContent='Checking with Discord…';
   try{
    const rows=await requestFriends(api);
    if(!active(id))return;
    connect.hidden=true;
    status.textContent=rows.length?'Choose a friend to invite to this room.':'No friends found. You can still use Discord invites.';
    const search=h('input',{type:'search',placeholder:'Search friends','aria-label':'Search friends'});
    const matches=h('div',{}),sent=new Set();
    function paint(){
     const filtered=rows.filter(row=>(row.name+' '+row.username).toLowerCase().includes(search.value.trim().toLowerCase()));
     matches.replaceChildren(filtered.length?list(filtered,row=>{
      const send=button(sent.has(row.id)?'Invited':'Invite',async()=>{
       send.disabled=true;
       try{await sdk.commands.inviteUserEmbedded({user_id:row.id});sent.add(row.id);send.textContent='Invited';}
       catch{send.disabled=false;status.textContent='Direct invites are unavailable. Use Open Discord invites above.';}
      },'soft',{disabled:sent.has(row.id)});
      return h('div',{class:'sr-row'},h('span',{class:'sr-place'},Array.from(row.name)[0]),h('div',{class:'sr-name'},h('div',{},row.name),h('small',{},'@'+row.username)),send);
     }):h('p',{},'No matching friends.'));
    }
    search.oninput=()=>{page=0;paint();};paint();
    if(rows.length){results.append(search,matches);search.focus();}
   }catch{if(active(id)){connect.disabled=false;status.textContent='Friend access wasn’t granted. Open Discord invites to choose friends instead.';}}
  },'soft');
  panel.replaceChildren(h('div',{class:'sr-banner'},h('div',{},h('small',{},'STILLROOM TOGETHER'),h('strong',{},'Bring a study buddy')),h('img',{src:'icon-128.png',alt:''})),
   h('div',{class:'actions wrap'},native,connect),status,results);
 }
 show(initial);
}
