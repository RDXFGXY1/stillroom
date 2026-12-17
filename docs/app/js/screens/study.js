import {timer,running,duration,studyModule} from '../timer.js?v=2.8.1';
import {daysUntil} from '../study-core.js?v=2.8.1';
import {h,button,confirmAction} from '../dom.js?v=2.8.1';
import {fitPages} from '../fit-pages.js?v=2.8.1';
import {remove} from '../db.js?v=2.8.1';
import {afterChange,deadlineForm} from './shared.js?v=2.8.1';
import {dayKey,state} from '../store.js?v=2.8.1';

const paths={
  play:'M6 4v16l13-8z',
  archive:'M3 4h18v5H3z M5 9v11h14V9 M10 13h4',
  open:'M13 5h6v6 M19 5 9 15 M9 5H4v15h15v-5',
  calendar:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  inbox:'M3 14l4-10h10l4 10v6H3z M3 14h5l2 3h4l2-3h5',
  folder:'M3 5h7l2 2h9v13H3z M3 10h18',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  edit:'M4 16L16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z M14 6l4 4',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  add:'M5 12h14M12 5v14',next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',
  arrow:'M4 12h16m-6-6 6 6-6 6',close:'M6 6l12 12M18 6 6 18',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 5 5'
};
export function glyph(name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('class','study-icon');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d',paths[name]);
  svg.append(path);
  return svg;
}
export const tool=(icon,label,action,disabled=false)=>button(glyph(icon),action,'study-tool',{title:label,'aria-label':label,disabled});
export const add=(label,action,disabled=false)=>button([glyph('add'),label],action,'study-add',{disabled});
export const heading=(icon,title,...actions)=>h('div',{class:'study-head'},h('h2',{title},glyph(icon),h('span',{},title)),...actions);
export const blank=(icon,title,hint)=>h('div',{class:'study-blank'},glyph(icon),h('strong',{},title),hint&&h('small',{},hint));
export const text=(title,subtitle)=>h('span',{class:'study-text',title:[title,subtitle].filter(Boolean).join(' · ')},h('strong',{},title),subtitle&&h('small',{},subtitle));
export const color=value=>/^#[0-9a-f]{6}$/i.test(value)?value:'#90d9c6';
export const redraw=()=>window.dispatchEvent(new Event('render-screen'));
export const dateText=key=>new Date(key+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});

export function study(module,task,title){
  const start=()=>studyModule(module?.id||'',task?.id||'');
  if(!running()&&timer.mode!=='stopwatch'&&timer.remaining!==duration(timer)){
    return confirmAction('Start a new session?','This replaces your paused countdown with a fresh focus session for '+(title||task?.title||module.name)+'. Time already logged stays in Stats.',start);
  }
  return start();
}

export function progressRing(percent){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 80 80');
  svg.setAttribute('aria-hidden','true');
  const circle=document.createElementNS(svg.namespaceURI,'circle');
  for(const [name,value] of Object.entries({cx:40,cy:40,r:35,pathLength:100}))circle.setAttribute(name,value);
  svg.append(circle);
  if(percent){
    const arc=circle.cloneNode();
    arc.setAttribute('stroke-dasharray',percent+' 100');
    svg.append(arc);
  }
  return h('div',{class:'course-ring'},svg,h('b',{},percent+'%'));
}

export function pagedList(label,items,empty,anchor=0){
  const list=h('div',{class:'study-list'});
  const pages=fitPages(list,label,56);
  pages.update(items,empty,anchor);
  return {list,controls:pages.controls};
}
export function deadlines(moduleId='',plan){
  const today=dayKey();
  const items=state.deadlines.filter(d=>moduleId?d.moduleId===moduleId:d.date>=today);
  if(plan){
    for(const m of state.modules)if(m.examDate>=today){
      items.push({id:'exam-'+m.id,moduleId:m.id,title:m.name+' exam',date:m.examDate});
    }
    for(const t of state.tasks)if(t.status!=='done'&&t.due>=today){
      items.push({id:'due-'+t.id,moduleId:t.moduleId,taskId:t.id,title:t.title,date:t.due});
    }
  }
  const rows=items.sort((a,b)=>a.date.localeCompare(b.date)).map(d=>{
    const subject=state.modules.find(m=>m.id===d.moduleId);
    const label=text(d.title,[dateText(d.date),!moduleId&&subject?.name].filter(Boolean).join(' · '));
    const days=daysUntil(d.date,today);
    const row=h('div',{class:'study-row',style:'--subject:'+color(subject?.color)},
      h('i',{class:'study-dot',style:'background:var(--subject)'}),
      plan?button(label,()=>plan.open(d),'study-open',{'aria-label':'Schedule '+d.title}):label,
      plan&&h('strong',{},days===0?'Today':days===1?'Tomorrow':'In '+days+' days'),
      moduleId&&tool('close','Delete deadline '+d.title,async()=>{await remove('deadlines',d.id);await afterChange();}));
    if(plan){
      row.draggable=true;
      row.ondragstart=e=>plan.drag(e,d);
    }
    return row;
  });
  const {list,controls}=pagedList('deadlines',rows,blank('flag','No upcoming deadlines'));
  return h('section',{class:'study-pane study-deadlines'},
    heading('flag','Deadlines',controls,tool('add','Add deadline',()=>deadlineForm(moduleId))),list,
    !!plan&&!!rows.length&&h('small',{class:'plan-hint'},'Select a deadline or drag it onto a day to plan study time.'));
}
