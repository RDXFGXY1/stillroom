import {h,button,confirmAction,timeLabel} from '../dom.js?v=2.7.0';
import {state,dayKey} from '../store.js?v=2.7.0';
import {timer} from '../timer.js?v=2.7.0';
import {transact} from '../db.js?v=2.7.0';
import {editModule,afterChange} from './shared.js?v=2.7.0';
import {daysUntil,focusFor,weekOf} from '../study-core.js?v=2.7.0';
import {moduleProgress,moduleTasks} from '../module-core.js?v=2.7.0';
import {fitPages} from '../fit-pages.js?v=2.7.0';
import {add,blank,color,dateText,glyph,tool,study,progressRing} from './study.js?v=2.7.0';

let lastOpened='',filter='All',order='Exam date',query='';
function deleteModule(module){
  confirmAction('Delete module?','Remove “'+module.name+'”? Its files and tasks will be kept without a module.',async()=>{
    await transact(['modules','nodes','tasks','deadlines','blocks'],'readwrite',tx=>{
      tx.objectStore('modules').delete(module.id);
      for(const store of ['nodes','tasks','deadlines','blocks']){
        for(const item of state[store])if(item.moduleId===module.id)tx.objectStore(store).put({...item,moduleId:''});
      }
    });
    await afterChange();
  });
}

function examLabel(key){
  if(!key)return 'No exam date';
  const days=daysUntil(key);
  if(days===0)return 'Exam today';
  if(days===1)return 'Exam tomorrow';
  return days>1?'Exam in '+days+' days':'Exam · '+dateText(key);
}

function card(module,counts){
  const {tasks,done,chapters,completedChapters,progress}=counts;
  const details=[];
  if(chapters)details.push(completedChapters+' of '+chapters+(chapters===1?' chapter':' chapters'));
  if(tasks)details.push(done+' of '+tasks+(tasks===1?' task':' tasks'));
  const open=()=>{lastOpened=module.id;location.hash='#module/'+module.id;};
  const label='Study '+timer.focusMinutes+' min';
  const next=moduleTasks(state,module.id).find(t=>t.status!=='done');
  const size=Math.min(tasks||chapters,16);
  const caption=next?'Next: '+next.title:progress===1?'All done':tasks?'':'Add tasks';
  return h('article',{class:'course-card',style:'--course:'+color(module.color)},
    h('div',{class:'course-summary'},progressRing(Math.round(progress*100)),
      h('div',{class:'course-info'},
        h('strong',{title:module.name},module.name),
        h('span',{},details.join(' · ')||'No tasks yet'),
        h('span',{class:'course-exam',title:module.examDate?dateText(module.examDate):''},examLabel(module.examDate)))),
    h('div',{class:'course-tools'},tool('edit','Edit '+module.name,()=>editModule(module)),tool('trash','Delete '+module.name,()=>deleteModule(module))),
    h('div',{class:'course-segments','aria-hidden':'true'},Array.from({length:size},(_,i)=>
      h('i',{style:'--fill:'+Math.min(100,Math.max(0,Math.round((progress*size-i)*100)))+'%'}))),
    h('div',{class:'course-actions'},h('span',{title:caption},caption),
      button('Open',open,'study-add',{'aria-label':'Open '+module.name}),
      button([glyph('clock'),timer.focusMinutes+' min'],()=>study(module,next),'study-small',{'aria-label':label+' · '+module.name})));
}

function importModule(){editModule(null,{importPlan:true});}
function newModuleCard(create){
  return h('article',{class:'new-course'},
    button([glyph('add'),'Add module'],create,'new-course-add'),
    button('Import from YAML',importModule,'new-course-import'));
}

export function modulesScreen(){
  const create=()=>editModule();
  const toolbar=h('div',{class:'workspace-tools'},add('Add module',create));
  if(!state.modules.length){query='';filter='All';}
  if(!state.modules.length)return h('div',{class:'course-desk is-empty'},toolbar,
    h('section',{class:'study-art course-welcome'},h('span',{class:'studio-kicker'},glyph('book'),'Study library'),
      h('h2',{},'Your first module'),h('p',{},'Start with a subject, then add chapters, tasks and exam dates.'),
      h('div',{class:'study-actions'},button(['Create module',glyph('arrow')],create,'study-add'),button('Import from YAML',importModule,'study-small'))));
  const counts=state.modules.map(m=>moduleProgress(state,m.id));
  const total=key=>counts.reduce((n,item)=>n+item[key],0);
  const today=dayKey();
  const weekly=focusFor(state.sessions,weekOf(today));
  const upcoming=state.modules.map(m=>m.examDate).filter(key=>key>=today).sort();
  const days=daysUntil(upcoming[0],today);
  const stats=h('section',{class:'study-art course-overview'},h('div',{},h('span',{class:'studio-kicker'},'Study library'),
    h('h2',{},state.modules.length+(state.modules.length===1?' module':' modules'))),
    h('div',{class:'course-totals'},h('span',{},h('strong',{},total('completedChapters')+' / '+total('chapters')),'Chapters done'),
      h('span',{},h('strong',{},total('done')+' / '+total('tasks')),'Tasks done'),
      h('a',{href:'#stats',title:'View focus stats'},h('strong',{},weekly.seconds?timeLabel(weekly.seconds).replace(/h 0m$/,'h'):'0m'),'Focus this week'),
      h('a',{href:'#planner',title:upcoming.length?dateText(upcoming[0])+' - Open Planner':'Open Planner'},h('strong',{},!upcoming.length?'—':days===0?'Today':days===1?'1 day':days+' days'),'Next exam')));
  const grid=h('div',{class:'course-grid'});
  const pages=fitPages(grid,'modules',(w,h)=>{
    const cols=Math.max(1,Math.min(3,Math.floor((w+16)/322)));
    const rows=Math.max(1,Math.min(2,Math.floor((h+12)/155)));
    grid.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
    grid.style.gridTemplateRows='repeat('+rows+',minmax(0,1fr))';
    return cols*rows;
  });
  toolbar.prepend(pages.controls);
  const search=h('input',{type:'search',placeholder:'Find a module…',value:query,'aria-label':'Find a module',
    oninput:()=>{query=search.value;draw();}});
  const options=['All','Exam soon','In progress','Done'];
  const chips=options.map(name=>button(name,()=>{filter=name;draw();},'course-filter',
    {title:name==='Exam soon'?'Exams in the next 14 days':name}));
  const sort=h('select',{'aria-label':'Sort modules',onchange:e=>{order=e.target.value;draw();}},
    ['Exam date','Name','Progress'].map(name=>h('option',{value:name,selected:name===order},name)));
  const cards=state.modules.map((module,i)=>({module,progress:counts[i].progress,node:card(module,counts[i])}));
  const newCard=newModuleCard(create);
  function draw(restore=false){
    chips.forEach((chip,i)=>chip.setAttribute('aria-pressed',String(options[i]===filter)));
    const matches=cards.filter(({module,progress})=>{
      if(!module.name.toLowerCase().includes(query.trim().toLowerCase()))return false;
      if(filter==='Exam soon')return module.examDate>=today&&daysUntil(module.examDate,today)<=14;
      if(filter==='In progress')return progress>0&&progress<1;
      if(filter==='Done')return progress===1;
      return true;
    });
    matches.sort((a,b)=>{
      const key=m=>m.examDate>=today?m.examDate:'9999';
      const delta=order==='Exam date'?key(a.module).localeCompare(key(b.module)):order==='Progress'?b.progress-a.progress:0;
      return delta||a.module.name.localeCompare(b.module.name);
    });
    const nodes=matches.map(item=>item.node);
    if(!query&&filter==='All')nodes.push(newCard);
    pages.update(nodes,blank('search','No matches','Try another name or filter.'),restore?Math.max(0,matches.findIndex(m=>m.module.id===lastOpened)):0);
  }
  draw(true);
  return h('div',{class:'course-desk'},toolbar,stats,
    h('div',{class:'course-bar'},h('label',{},glyph('search'),search),
      h('div',{class:'course-filters',role:'group','aria-label':'Filter modules'},chips),
      h('div',{class:'course-sort'},h('span',{},'Sort by'),sort)),grid);
}
