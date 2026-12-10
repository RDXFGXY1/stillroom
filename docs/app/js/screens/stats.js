import {h,button,panel,ring,field,timeLabel} from '../dom.js?v=2.6.0-beta.2';
import {state,dayKey} from '../store.js?v=2.6.0-beta.2';
import {setting,setSetting} from '../db.js?v=2.6.0-beta.2';
const svgNS='http://www.w3.org/2000/svg';
function svg(tag,attrs={},...children){const node=document.createElementNS(svgNS,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,String(v));children.flat().forEach(c=>node.append(c));return node;}
function streak(){const days=new Set(state.sessions.filter(s=>s.completed).map(s=>dayKey(new Date(s.startedAt))));let count=0,date=new Date();if(!days.has(dayKey(date)))date.setDate(date.getDate()-1);while(days.has(dayKey(date))){count++;date.setDate(date.getDate()-1);}return count;}
export function statsScreen(settings={}){
  const now=new Date(),today=dayKey(),sessions=state.sessions,goal=settings.goal||120,todaySeconds=sessions.filter(s=>dayKey(new Date(s.startedAt))===today).reduce((n,s)=>n+s.seconds,0);
  const dates=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(now.getDate()-6+i);return d;});const values=dates.map(d=>sessions.filter(s=>dayKey(new Date(s.startedAt))===dayKey(d)).reduce((n,s)=>n+s.seconds,0));
  const phases=h('div',{class:'moon-row'},dates.map((d,i)=>{const done=sessions.some(s=>s.completed&&dayKey(new Date(s.startedAt))===dayKey(d));return h('div',{},h('span',{class:`moon ${done?'lit':''}`,style:`--phase:${i%3===0?'35%':i%3===1?'18%':'0%'}`}),h('small',{class:'muted'},d.toLocaleDateString([],{weekday:'short'})));}));
  const streakCard=panel(`${streak()} night streak`,phases);
  const goalRing=ring(todaySeconds/(goal*60),`${Math.min(100,Math.round(todaySeconds/(goal*60)*100))}%`);
  const goalInput=h('input',{type:'number',min:5,max:1440,value:goal,'aria-label':'Daily focus goal in minutes',onchange:async e=>{await setSetting('daily-goal',Math.min(1440,Math.max(5,Number(e.target.value)||120)));window.dispatchEvent(new Event('render-screen'));}});
  const goalCard=panel('Daily goal',h('div',{class:'daily-goal'},goalRing,h('div',{},h('strong',{},timeLabel(todaySeconds)),h('p',{class:'muted'},`of ${timeLabel(goal*60)} today`))),field('Goal in minutes',goalInput));
  const max=Math.max(...values,3600),points=values.map((v,i)=>[25+i*85,165-(v/max)*125]),chart=svg('svg',{viewBox:'0 0 560 215',role:'img','aria-label':'Focus time over the last seven days'});
  const line=points.map((p,i)=>`${i?'L':'M'}${p.join(',')}`).join(' ');
  chart.append(svg('path',{d:`${line} L535,180 L25,180 Z`,fill:'rgba(255,217,199,.16)'}),svg('path',{d:line,fill:'none',stroke:'#ffd9c7','stroke-width':2}));
  points.forEach((p,i)=>{const label=svg('text',{x:p[0],y:205,'text-anchor':'middle',fill:'#e4ddf0','font-size':11});label.textContent=dates[i].toLocaleDateString([],{weekday:'short'});const title=svg('title');title.textContent=timeLabel(values[i]);chart.append(svg('circle',{cx:p[0],cy:p[1],r:3,fill:'#ffd9c7'},title),label);});
  const tide=panel('Focus tide',h('p',{class:'muted small-text'},`Last 7 days · ${timeLabel(values.reduce((n,v)=>n+v,0))}`),chart);tide.classList.add('tide');
  const hours=Array.from({length:24},(_,hour)=>sessions.filter(s=>new Date(s.startedAt).getHours()===hour).reduce((n,s)=>n+s.seconds,0)),hourMax=Math.max(...hours,1),dial=svg('svg',{viewBox:'0 0 200 200',role:'img','aria-label':'Focus time by hour of day'});
  hours.forEach((value,i)=>{const a=(i/24)*Math.PI*2-Math.PI/2,r1=47,r2=52+(value/hourMax)*35;dial.append(svg('line',{x1:100+Math.cos(a)*r1,y1:100+Math.sin(a)*r1,x2:100+Math.cos(a)*r2,y2:100+Math.sin(a)*r2,stroke:i===hours.indexOf(hourMax)?'#ffd9c7':'#b9a7f0','stroke-width':5,'stroke-linecap':'round'}));});const center=svg('text',{x:100,y:105,'text-anchor':'middle',fill:'#e4ddf0','font-size':14});center.textContent='24h';dial.append(center);
  const best=panel('Your best hours',dial,h('p',{class:'muted center small-text'},sessions.length?`Most focus at ${String(hours.indexOf(Math.max(...hours))).padStart(2,'0')}:00`:'Your rhythm will appear as you focus.'));
  const constellation=panel('Your constellation',h('p',{class:'muted small-text'},'Every star, a focus session. Bigger stars, longer focus.')),stars=h('div',{class:'constellation'});
  sessions.slice(-150).forEach((session,i)=>{const hash=[...session.id].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);stars.append(h('span',{class:'constellation-star',style:`left:${3+(hash%940)/10}%;top:${8+((hash>>>8)%800)/10}%;width:${Math.min(9,2+session.seconds/900)}px;height:${Math.min(9,2+session.seconds/900)}px`,title:`${new Date(session.startedAt).toLocaleDateString()} · ${timeLabel(session.seconds)}`}));});if(!sessions.length)stars.append(h('p',{class:'muted'},'Your first focus session will light up a star.'));constellation.append(stars);
  const modules=panel('Where time went'),totals=new Map();sessions.forEach(s=>{const moduleId=s.moduleId||state.tasks.find(t=>t.id===s.taskId)?.moduleId||'';totals.set(moduleId,(totals.get(moduleId)||0)+s.seconds);});const total=Math.max(1,[...totals.values()].reduce((a,b)=>a+b,0));
  [...totals].sort((a,b)=>b[1]-a[1]).forEach(([id,seconds])=>{const module=state.modules.find(m=>m.id===id);modules.append(h('div',{class:'module-time'},h('div',{},h('span',{},module?.name||'Personal focus'),h('span',{class:'muted'},timeLabel(seconds))),h('progress',{value:seconds,max:total,'aria-label':`${module?.name||'Personal focus'}: ${timeLabel(seconds)}`})));});
  if(!totals.size)modules.append(h('p',{class:'muted'},'Focus on a module task to see your time here.'));
  const totalFocus=sessions.reduce((n,s)=>n+s.seconds,0)+(settings.startingSeconds||0);modules.append(h('p',{class:'muted small-text'},`All-time focus: ${timeLabel(totalFocus)}`));
  if(settings.legacyHistory?.length)modules.append(h('details',{},h('summary',{},'Earlier activity'),settings.legacyHistory.slice(0,30).map(item=>h('p',{class:'muted small-text'},`${item.text} · ${new Date(item.at).toLocaleDateString()}`))));
  return h('div',{class:'stats-grid'},streakCard,goalCard,tide,best,constellation,modules);
}
