import {fitPages} from '../fit-pages.js?v=2.7.1';
import {h,button,inputDialog,timeLabel} from '../dom.js?v=2.7.1';
import {state,dayKey} from '../store.js?v=2.7.1';
import {streaks,focusFor} from '../study-core.js?v=2.7.1';
import {offsetDay} from '../journal-core.js?v=2.7.1';
import {setSetting} from '../db.js?v=2.7.1';

const paths={
  target:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M12 12h.1',
  star:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z',
  flame:'M12 2C14 9 5 9 9 15C10 13 12 13 13 10C23 19 10 26 5 18C1 11 10 9 12 2Z M12 2Q21 7 20 15Q19 21 12 22',
  chart:'M4 20V10h3v10z M11 20V4h3v16z M18 20v-7h3v7z',
  layers:'M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  date:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',
  edit:'M4 16 16 4l4 4L8 20l-5 1z M14 6l4 4',
  check:'M4 12l5 5 11-11'
};
function symbol(name){
  const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  icon.setAttribute('class','insight-icon');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[name]);icon.append(path);return icon;
}
const duration=seconds=>seconds?timeLabel(seconds).replace(/h 0m$/,'h'):'0m';
const heading=(icon,title,...items)=>h('div',{class:'insight-heading'},h('h2',{},symbol(icon),title),...items);
const sum=values=>values.reduce((a,b)=>a+b,0);

export function focusHistory(sessions,now=new Date()){
  const days=new Map(),completed=new Set(),hours=Array(24).fill(0);
  for(const session of sessions){
    const date=new Date(session.startedAt),key=dayKey(date);
    days.set(key,(days.get(key)||0)+session.seconds);
    if(session.completed)completed.add(key);
    hours[date.getHours()]+=session.seconds;
  }
  const dates=Array.from({length:14},(_,i)=>{
    const date=new Date(now);
    date.setDate(now.getDate()+i-13);
    return date;
  });
  const {current:streak,best}=streaks(completed,dayKey(now));
  const {seconds:today,completed:count}=focusFor(sessions,[dayKey(now)]);
  return {days,completed,hours,dates,streak,best,today,count};
}

function focusBanner(sessions,goal,{today,count,days}){
  const record=Math.max(0,...days.values());
  const percent=Math.min(100,Math.round(today/(goal*60)*100));
  const edit=button(['Goal · '+duration(goal*60),symbol('edit')],()=>inputDialog('Daily focus goal',[
    {label:'Goal in minutes',name:'goal',type:'number',value:goal,min:5,max:1440,required:true}
  ],async values=>{
    await setSetting('daily-goal',Number(values.goal));
    window.dispatchEvent(new Event('render-screen'));
  }),'goal-edit',{'aria-label':'Edit daily goal, '+goal+' minutes'});
  const sky=h('div',{class:'session-sky','aria-label':'Session constellation'});
  for(const session of sessions.slice(-150)){
    const seed=[...session.id].reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619)>>>0,2166136261);
    const x=(Math.imul(seed,2654435761)>>>0)%960/10;
    const y=(Math.imul(seed,2246822519)>>>0)%780/10;
    sky.append(h('span',{style:'left:'+x+'%;top:'+y+'%;width:'+Math.min(5,1.8+session.seconds/1200)+'px',
      title:new Date(session.startedAt).toLocaleDateString()+' · '+duration(session.seconds)}));
  }
  return h('section',{class:'focus-banner insight-card'},sky,
    h('div',{class:'focus-summary'},
      h('span',{class:'studio-kicker'},symbol('target'),'Today’s focus'),
      h('strong',{},duration(today)),
      h('div',{class:'goal-line'},edit,h('span',{},percent+'%')),
      h('progress',{max:goal*60,value:Math.min(today,goal*60),'aria-label':'Daily goal progress'})),
    h('div',{class:'daily-records'},
      h('a',{href:'#journal',title:'Open today’s journal'},symbol('star'),count+' session'+(count===1?'':'s')),
      h('span',{title:'Most focus time in one day'},'Best: '+duration(record))));
}

function streakCard({dates,completed,streak,best}){
  const week=dates.slice(-7).map((date,i)=>{
    const done=completed.has(dayKey(date));
    return h('div',{class:(done?'day-done ':'')+(i===6?'day-today':''),title:date.toLocaleDateString()+(done?' · Completed':'')},
      h('span',{},date.getDate()),h('small',{},date.toLocaleDateString('en',{weekday:'short'})));
  });
  return h('section',{class:'insight-card streak-card'},heading('flame','Focus streak',h('span',{class:'personal-best'},'Best: '+best+(best===1?' day':' days'))),
    h('div',{class:'streak-count'},h('strong',{},streak),streak===1?' day':' days'),
    h('div',{class:'streak-week'},week),
    h('p',{},completed.has(dayKey(dates.at(-1)))?'Today’s session counts toward your streak.':streak?'Finish a session today to keep your streak.':'Finish a session to start your streak.'));
}

function activityChart({days,dates,hours},goal){
  const insights=h('div',{class:'period-details'});
  const chart=h('div',{class:'focus-chart'}),metric=h('strong',{}),caption=h('span',{});
  const views=[['7 days',7],['14 days',14],['Hours',24]];
  const choices=views.map(([label,count])=>button(label,()=>draw(count)));
  function draw(count){
    choices.forEach((node,i)=>node.setAttribute('aria-pressed',String(views[i][1]===count)));
    const hourly=count===24,range=dates.slice(-count);
    const values=hourly?hours:range.map(date=>days.get(dayKey(date))||0);
    const max=Math.max(...values),scale=Math.max(3600,hourly?0:goal*60,Math.ceil(max/1800)*1800)*1.25;
    const previous=sum(range.map(date=>days.get(offsetDay(dayKey(date),-count))||0));
    const change=previous?Math.round(100*(sum(values)-previous)/previous):null;
    const span=count===7?'last week':'the prior 14 days';
    const comparison=change===null?'No data for '+span:change===0?'Same as '+span:Math.abs(change)+'% '+(change>0?'more':'less')+' than '+span;
    insights.replaceChildren();
    if(!hourly)insights.append(h('span',{},comparison),h('span',{},'Avg '+duration(Math.round(sum(values)/count))+' a day'));
    const hour=i=>String(i).padStart(2,'0')+':00';
    metric.textContent=hourly?(max?hour(hours.indexOf(max)):'—'):duration(sum(values));
    caption.textContent=hourly?'Peak hour · all time':'Total focus · last '+count+' days';
    const summary=caption.textContent,total=metric.textContent;
    function showValue(index,label){
      metric.textContent=duration(values[index]);
      caption.textContent=label;
    }
    function restore(){metric.textContent=total;caption.textContent=summary;}
    const guide=h('div',{class:'chart-guide',hidden:hourly,style:'--target:'+100*goal*60/scale+'%'},h('span',{},'Goal '+duration(goal*60)));
    const bars=values.map((value,i)=>{
      const date=range[i];
      const label=hourly?(i%4===0?hour(i):''):count===7?date.toLocaleDateString('en',{weekday:'short'}):date.getDate();
      const interval=hourly?hour(i)+' - '+hour((i+1)%24):date.toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric'});
      const text=interval+' · '+duration(value);
      return h(hourly?'div':'a',{class:'chart-column'+((hourly?value&&value===max:i===count-1)?' peak':''),role:hourly?'img':null,tabindex:0,href:hourly?null:'#journal/'+dayKey(date),
        title:hourly?text:'Open journal for '+interval,'aria-label':text+(hourly?'':', open journal'),
        onpointerenter:()=>showValue(i,interval),onpointerleave:restore,
        onfocus:()=>showValue(i,interval),onblur:restore},
        h('div',{class:'bar-track'},h('span',{style:'height:'+value/scale*100+'%'},count===7&&value>0&&h('b',{},duration(value)))),
        h('small',{},label));
    });
    chart.replaceChildren(h('div',{class:'chart-columns','data-count':count},guide,bars));
  }
  draw(7);
  return h('section',{class:'insight-card chart-card'},
    heading('chart','Focus activity',h('div',{class:'chart-choices',role:'group','aria-label':'Chart view'},choices)),
    h('div',{class:'chart-metric'},metric,caption),insights,chart);
}

function moduleCard(settings,hours){
  const pairs=hours.map((value,i)=>value+hours[(i+1)%24]);
  const peak=pairs.indexOf(Math.max(...pairs));
  const hour=i=>String(i%24).padStart(2,'0')+':00';
  const {sessions,modules,tasks}=state,totals=new Map();
  sessions.forEach(s=>{
    const id=s.moduleId||tasks.find(task=>task.id===s.taskId)?.moduleId||'';
    totals.set(id,(totals.get(id)||0)+s.seconds);
  });
  const total=sum([...totals.values()]);
  const list=h('div',{class:'stats-breakdown'}),pages=fitPages(list,'activity',(_,height)=>{
    const rowHeight=Math.min(52,Math.max(37,Math.floor(height/5)));
    list.style.setProperty('--row-height',rowHeight+'px');
    return Math.floor(height/rowHeight);
  });
  const times=[...totals].sort((a,b)=>b[1]-a[1]).map(([id,seconds],i)=>{
    const module=modules.find(item=>item.id===id),name=module?.name||'Personal focus';
    const color=/^#[0-9a-f]{6}$/i.test(module?.color)?module.color:['#91d9c7','#f2ae89','#c1afea','#e8cd88'][i%4];
    return h('div',{class:'module-time',style:'--bar:'+color},
      h('div',{},h(module?'a':'span',{title:name,href:module?'#module/'+id:null},name),h('span',{},duration(seconds))),
      h('progress',{value:seconds,max:Math.max(1,total),'aria-label':name+' · '+duration(seconds)}));
  });
  const footer=h('div',{class:'stats-total'},h('span',{},'All-time focus'),h('strong',{},duration(total+(settings.startingSeconds||0))));
  const empty=h('div',{class:'module-blank'},symbol('layers'),h('p',{},'See your time by module after your first focus session.'),h('a',{href:'#timer'},'Start focusing →'));
  pages.update(times,empty);
  if(settings.legacyHistory?.length){
    const history=settings.legacyHistory.slice(0,30).map(item=>{
      const text=item.text+' · '+new Date(item.at).toLocaleDateString();
      return h('p',{class:'earlier-activity',title:text},text);
    });
    let earlier=false;
    const toggle=button('Earlier activity',()=>{
      earlier=!earlier;
      toggle.textContent=earlier?'Modules':'Earlier activity';
      pages.update(earlier?history:times,empty,0);
    },'small');
    footer.append(toggle);
  }
  return h('section',{class:'insight-card module-insights'},heading('layers','Time by module',pages.controls),list,footer,
    h('div',{class:'stats-total best-hours',title:'Based on the start hours of all recorded focus sessions'},
      h('span',{},'Best hours'),h('strong',{},pairs[peak]?hour(peak)+' – '+hour(peak+2):'—')));
}

export function statsScreen(settings={}){
  const now=new Date(),history=focusHistory(state.sessions,now);
  const grid=h('div',{class:'stats-grid'});
  const cards=fitPages(grid,'stats',(width,height)=>{
    const wide=width>=725,columns=wide?2:1;
    const rows=height>=395?2:1;
    grid.style.gridTemplateColumns=wide?'minmax(0,1.65fr) minmax(300px,1fr)':'minmax(0,1fr)';
    grid.style.gridTemplateRows=rows===2?'minmax(0,.77fr) minmax(0,1.23fr)':'minmax(0,1fr)';
    return columns*rows;
  },{keepMounted:true});
  const cardsInOrder=[focusBanner(state.sessions,settings.goal||120,history),streakCard(history),activityChart(history,settings.goal||120),moduleCard(settings,history.hours)];
  cards.update(cardsInOrder);
  const date=h('span',{class:'insight-date'},symbol('date'),now.toLocaleDateString('en',{weekday:'short',month:'short',day:'numeric',year:'numeric'}));
  return h('div',{class:'stats-screen'},h('div',{class:'workspace-tools'},date,cards.controls),grid);
}
