import {h,button} from './dom.js?v=2.9.4';
import {character} from './pip-companion.js?v=2.9.4';
import {running} from './timer.js?v=2.9.4';
import {setTourRoute} from './router.js?v=2.9.4';

const key='stillroom-live-guide';
const example={
  modules:[{id:'tour-math',name:'Math · Example',color:'#c1a5ff'}],
  nodes:[{id:'tour-algebra',moduleId:'tour-math',type:'folder',name:'Algebra'}],
  tasks:[{id:'tour-task',moduleId:'tour-math',folderId:'tour-algebra',title:'Solve five equations',status:'todo',priority:'medium'}]
};
const add='.workspace-tools .study-add';
const tourSteps=[
  ['timer','.mode-tabs','Pick a rhythm','Hi, I’m Pip! Use Focus for a countdown or Stopwatch to count up. I’ll show you the real buttons using a temporary example. Your work stays untouched.'],
  ['timer','.study-plan','Plan your breaks','Below the clock, choose your focus and break lengths. Try 25 minutes of study and 5 minutes of rest, or choose a custom plan.'],
  ['timer','[data-timer-toggle]','Start a focus round','Press Start when you’re ready to study. The marks below count four rounds. After the fourth, take a longer break.'],
  ['timer','.nav-grid','Find your workspaces','These four squares open the rest of Stillroom. Let’s turn a math assignment into a study session.'],
  ['modules',add,'One module per subject','Start here with Add module. Think of a module as a binder for a subject like Math. It holds chapters, tasks, notes and files.'],
  ['modules','[data-field=name]','Name your subject','Give it a name and choose a color to recognize it in Planner. Add an exam date if you know it. Normally you’d save and open the module. I’ll use a temporary example.','module'],
  ['module','.chapter-pane .study-add','Organize chapters','Here’s our example Math module. Use Add chapter for a topic like Algebra. Choose a parent chapter only if you want a smaller topic inside it.','Chapters'],
  ['module','.chapter-pane .study-select:last-child','Open Algebra','Click a chapter to see just its tasks. The count beside Algebra tells you how many are done. Choose All tasks to see the entire subject again.','Chapters'],
  ['module','.task-pane .study-add','Choose a concrete task','Select Algebra, then Add task. Give yourself a clear finish line, like “Solve five equations”. Add a due date if you have one.','Tasks'],
  ['module','.task-pane .study-row','Work in smaller steps','Open the task title to add smaller steps. Focus selects the task for your timer. Check the box when you finish to update your module progress.','Tasks'],
  ['planner','.plan-day[aria-pressed=true]','Choose a study day','Modules hold what you want to learn. Planner gives it time. Pick a day here. The number below each date shows how much time you’ve already planned.','Schedule'],
  ['planner',add,'Reserve a study block','Choose Study block to put one session on the selected day. Let’s set aside 25 minutes for those five equations.'],
  ['planner','[data-field=start], [data-field=minutes]','Set a start and duration','Check the day, then enter a start time and the number of minutes. Our example begins at 19:00 and ends at 19:25.','block'],
  ['planner','[data-field=moduleId], [data-field=taskId]','Connect it to your task','Choose Math first to narrow the task list. Then pick Solve five equations under Linked task. Save puts the block on your schedule. I’ll close this example without saving.','block'],
  ['planner','.plan-agenda .study-head','Follow your schedule','Your blocks appear here in time order. Use a block’s play button to focus, or drag the block onto another day to reschedule it.','Schedule'],
  ['planner','.plan-inbox input','Capture a loose idea','Type a reminder in Inbox, like “Ask about question 4”. Later, choose Sort to turn it into a task or note and assign it to a module.','Inbox'],
  ['planner','.study-deadlines .study-head','Plan before a deadline','Use + to add a due date. Select a deadline or drag it onto a day to plan study time. The deadline stays where it is.','Deadlines'],
  ['tasks',add,'Make a quick to-do','Use Add to-do for a quick reminder. Pin an important item or set a target date. You can get back to your timer by closing this panel.'],
  ['notes',add,'Keep a note close','Use Add note to jot down a formula. Pin it if you’d like it beside your timer while you work.'],
  ['sounds','.radio-strip button, .music-library-tabs .music-tab:last-child, .station-row button','Choose a soundtrack','Open Radio & files or pick a live station. Start or pause playback here, then switch tabs while you listen.'],
  ['scenes','[aria-label="Background blur"]','Soften the view','Select a wallpaper, then adjust Background blur and Dim the scene to keep the clock easy to read.'],
  ['stats','.goal-line','Check your progress','Set your daily focus goal here. After a session, come back to see how much time you studied and how close you are.'],
  ['journal','.journal-moods','Reflect on your day','Choose a mood and write down what you learned. Try a small daily habit like reviewing one chapter.'],
  ['pip','.pip-tabs','Meet your study buddy','My Agenda helps you spot upcoming work. Open Chat to ask a question, or use Settings to choose how I help.'],
  ['together','.room-hub .actions .soft','Study with friends','Paste your friend’s invite using Join with a link. You can visit Modules or Planner without leaving. Click the shared timer to return.'],
  ['timer','#backup-toggle','Keep your work safe','Use Backup → Export backup before changing browsers or devices. Keep your original videos separately. You can call me back anytime with Guide.']
];

const visible=node=>node&&node.getClientRects().length&&node.getBoundingClientRect().width>0;
const find=(selector,root=document)=>[...root.querySelectorAll(selector)].find(visible);
const clamp=(x,max)=>Math.max(10,Math.min(x,max-10));

function place(stage,targets){
  const [ring,pip,card]=stage.children;
  const rects=targets.map(t=>t.getBoundingClientRect());
  const left=Math.min(...rects.map(r=>r.left)),right=Math.max(...rects.map(r=>r.right));
  const top=Math.min(...rects.map(r=>r.top)),bottom=Math.max(...rects.map(r=>r.bottom));
  const cx=(left+right)/2,cy=(top+bottom)/2;
  const w=card.offsetWidth,h=card.offsetHeight,W=innerWidth,H=innerHeight;
  const x=clamp(cx-w/2,W-w),y=clamp(cy-h/2,H-h);
  const options=[[x,bottom+66],[x,top-h-66],[right+70,y],[left-w-70,y]];
  const [a,b]=options.find(([u,v])=>u>=8&&v>=8&&u+w<W-7&&v+h<H-7)
    ||[x,cy>H/2?10:H-h-10];
  const px=clamp(cx-30,W-60);
  const py=b>=bottom?b-60:b+h<=top?b+h:cy-30;
  const move=(node,u,v)=>node.style.transform='translate3d('+Math.round(u)+'px,'+Math.round(v)+'px,0)';
  ring.style.width=right-left+12+'px';
  ring.style.height=bottom-top+12+'px';
  move(ring,left-6,top-6);
  move(pip,a>=right?a-64:a+w<=left?a+w+4:px,clamp(py,H-60));
  move(card,a,b);
}

function openGuide(render,start=0,replay=false){
  if(document.querySelector('.pip-tour,dialog[open]'))return;
  const steps=tourSteps.filter(([name,selector])=>{
    if(name==='together')return document.querySelector('#together-dock')?.hidden===false;
    return selector!=='.study-plan'||!document.querySelector('[data-solo-mode=stopwatch][aria-pressed=true]');
  });
  let index=0,busy=false,form,route,frame,walkTimer,closed=false;
  let trackPosition=()=>{};
  const resize=()=>trackPosition();
  window.addEventListener('resize',resize);
  const pip=h('div',{class:'guide-pip','aria-hidden':'true'},character());
  const progress=h('div',{class:'guide-progress'},h('i'));
  const count=h('b'),copy=h('div',{'aria-live':'polite','aria-atomic':'true'});
  const prev=button('← Previous',()=>show(index-1),'guide-prev');
  const next=button('Next →',()=>index===steps.length-1?finish():show(index+1),'guide-next',{autofocus:true});
  const card=h('section',{class:'guide-card'},
    h('div',{},count,button(replay?'Close':'Skip tour',finish,'guide-skip')),progress,copy,h('footer',{},prev,next));
  const stage=h('dialog',{class:'pip-tour','aria-labelledby':'guide-title','aria-describedby':'guide-description'},
    h('div',{class:'guide-ring'}),pip,card);
  function save(value){
    if(!replay||value==='done')try{localStorage.setItem(key,value);}catch{}
  }
  function dismissForm(){
    form?.close();
    form?.remove();
    form=null;
  }
  async function finish(){
    if(closed)return;
    closed=true;
    window.removeEventListener('hashchange',finish);
    window.removeEventListener('resize',resize);
    cancelAnimationFrame(frame);
    clearTimeout(walkTimer);
    save('done');
    dismissForm();
    setTourRoute(null);
    await render();
    stage.close();
    stage.remove();
  }
  function preview(kind){
    const trigger=find(add);
    if(!trigger)return;
    stage.close();
    try{
      trigger.click();
      form=document.querySelector('dialog.org-modal[open]');
    }finally{stage.showModal();}
    if(!form)return;
    // The tour owns these example dialogs. Never pass their values to a save handler.
    form.inert=true;
    form.addEventListener('submit',event=>{event.preventDefault();event.stopImmediatePropagation();},true);
    const fields=form.querySelector('form').elements;
    if(kind==='module')fields.name.value='Math';
    else{
      fields.title.value='Solve five equations';
      fields.start.value='19:00';
      fields.minutes.value=25;
      for(const [name,label] of [['moduleId','Math'],['taskId','Solve five equations']]){
        const field=fields[name];
        field.append(new Option(label,'tour',true,true));
        field.dispatchEvent(new Event('change'));
      }
    }
  }
  async function show(n){
    if(closed||busy||!steps[n])return;
    busy=true;
    cancelAnimationFrame(frame);
    const [name,selector,title,text,detail]=steps[n];
    const isForm=detail==='module'||detail==='block';
    const sameForm=form&&detail===steps[index][4];
    index=n;
    trackPosition=()=>{};
    try{
      if(!sameForm)dismissForm();
      if(route!==name){
        route=name;
        setTourRoute({name,id:name==='module'?'tour-math':'',detail:'',example:name==='module'?example:undefined});
        await render();
        if(closed)return;
      }
      if(isForm&&!sameForm)preview(detail);
      const desk=document.querySelector('.chapter-desk,.planner-desk');
      if(desk&&detail&&!isForm){
        desk.dataset.section=detail;
        for(const tab of desk.querySelectorAll('.study-tab'))tab.setAttribute('aria-pressed',String(tab.textContent===detail));
      }
      count.textContent=(name==='module'?'Modules':name[0].toUpperCase()+name.slice(1))+'   ·   '+(n+1)+' / '+steps.length;
      progress.firstChild.style.width=(n+1)/steps.length*100+'%';
      copy.replaceChildren(h('h2',{id:'guide-title'},title),h('p',{id:'guide-description'},text));
      prev.disabled=n===0;
      next.textContent=n===steps.length-1?'Finish ✓':'Next →';
      if((prev.disabled&&document.activeElement===prev)||!card.contains(document.activeElement))next.focus({preventScroll:true});
      save(String(n));
      pip.classList.add('walking');
      clearTimeout(walkTimer);
      walkTimer=setTimeout(()=>pip.classList.remove('walking'),650);
      const track=()=>{
        cancelAnimationFrame(frame);
        const until=performance.now()+800;
        function position(){
          if(closed)return;
          const root=form||document;
          const targets=[...root.querySelectorAll(selector)].filter(visible);
          if(!targets.length)targets.push(find('.workspace-bar h1')||document.querySelector('.brand'));
          place(stage,form?targets:targets.slice(0,1));
          if(performance.now()<until)frame=requestAnimationFrame(position);
        }
        position();
      };
      trackPosition=track;
      track();
    }finally{busy=false;}
  }
  stage.addEventListener('cancel',event=>{event.preventDefault();finish();});
  stage.addEventListener('keydown',event=>{
    event.stopPropagation();
    if(event.key==='ArrowLeft')show(index-1);
    if(event.key==='ArrowRight')show(index+1);
  });
  window.addEventListener('hashchange',finish);
  document.body.append(stage);
  stage.showModal();
  const first=typeof start==='object'?steps.findIndex(([name,selector])=>
    name===start.name&&(!start.selector||selector===start.selector)):start;
  show(steps[first]?first:0);
}

export function initGuide(render){
  initHints(render);
  const launch=button('Guide',()=>openGuide(render,0,true),'utility',{id:'guide-toggle',title:'Replay Pip’s guide','aria-label':'Replay Pip’s guide'});
  document.querySelector('#search-toggle').before(launch);
  let saved;
  try{saved=localStorage.getItem(key);}catch{return;}
  if(saved==='done'||(location.hash&&location.hash!=='#timer')||running())return;
  openGuide(render,Number(saved)||0);
}

// Each hint can start the live tour at its matching screen or control.
const hints={
  timer:['Focus rounds','Pick a round below the clock to resume there. The fourth round ends with a longer break.','[data-timer-toggle]'],
  modules:['Your study library','Use one module per subject. Add an exam date to see it in Planner, then open the module to organize chapters.'],
  planner:['Planning your week','Pick a day, then choose Study block. Select a module first to narrow the list of tasks you can link.'],
  tasks:['To-dos','Use a target date for when something is due. Reserve time to work on it separately in Planner.'],
  notes:['Pinned notes','Pin a note with a formula or reminder to keep it beside your focus timer.'],
  stats:['Focus goal','Set your goal in minutes. For example, four 25-minute focus rounds add up to 100 minutes.'],
  journal:['Daily reflection','Pick a date to revisit a reflection. Try one sentence about what worked and one about what to try next.'],
  sounds:['Background music','Open Radio & files to pick a station. You can switch back to your timer while the music plays.'],
  scenes:['Your wallpaper','Increase blur to soften details. Increase dimming if the clock is hard to read on a bright scene.'],
  pip:['Pip shortcuts','Right-click the walking Pip for quick chat. Drag Pip to move him out of your way.']
};
const sections=[
  ['.chapter-pane','Chapters','Choose a chapter before adding a task to file it there. All tasks shows the entire subject.','.chapter-pane .study-add'],
  ['.task-pane','Task steps','Open a task title to split it into smaller steps. Use Focus to select it for your timer.','.task-pane .study-row'],
  ['.plan-agenda','Study blocks','Drag an existing block to another day to move it. Use its play button to focus on the linked task.','.plan-agenda .study-head'],
  ['.plan-inbox','Inbox','Capture a thought now. Choose Sort later to turn it into a task or note and assign a subject.','.plan-inbox input'],
  ['.study-deadlines','Deadlines','A deadline is when work is due. In Planner, drag it onto an earlier day to schedule study time without changing the due date.','.study-deadlines .study-head']
];
const tips=new WeakMap();
export function addHints(screen,name){
  function attach(parent,topic,text,selector,route=name){
    if(!parent)return;
    const trigger=h('button',{type:'button',class:'pip-hint','aria-label':'Hint for '+topic,'aria-expanded':'false','aria-haspopup':'dialog'},'?');
    tips.set(trigger,{topic,text,name:route,selector});
    if(parent.tagName==='H1')parent.after(trigger);
    else parent.append(trigger);
  }
  if(name==='timer'&&screen.querySelector('.solo-hero[data-mode=stopwatch]')){
    attach(screen.querySelector('.session-tools'),'Stopwatch','Start counts up from zero. Switch to Focus for timed rounds with scheduled breaks.','.mode-tabs');
  }else if(hints[name])attach(screen.querySelector(name==='timer'?'.session-tools':'.workspace-bar h1'),...hints[name]);
  if(name==='planner'||name==='module'){
    for(const [panel,topic,text,selector] of sections){
      attach(screen.querySelector(panel+' .study-head h2'),topic,text,selector,panel==='.study-deadlines'?'planner':name);
    }
  }
}

function initHints(render){
  let active,pinned=false,timeout;
  const title=h('strong',{id:'hint-topic'}),message=h('p',{id:'hint-text'});
  const closeButton=button('×',()=>close(true),'hint-close',{'aria-label':'Close hint'});
  const explain=button('Show me →',()=>{
    const start=tips.get(active);
    close();
    openGuide(render,start,true);
  },'hint-demo');
  const pop=h('aside',{class:'pip-tip',hidden:true,id:'pip-tip',role:'dialog','aria-labelledby':'hint-topic','aria-describedby':'hint-text'},
    h('header',{},h('img',{src:'assets/pip-happy.svg',alt:''}),title,closeButton),message,explain);
  document.body.append(pop);
  function close(restore=false){
    clearTimeout(timeout);
    if(!active)return;
    const previous=active;
    previous.setAttribute('aria-expanded','false');
    previous.removeAttribute('aria-controls');
    if(restore)previous.focus({preventScroll:true});
    active=null;
    pinned=false;
    pop.hidden=true;
  }
  function position(){
    if(!active)return;
    if(!active.isConnected||!visible(active)){close();return;}
    const box=active.getBoundingClientRect(),height=pop.offsetHeight;
    pop.style.left=clamp(box.left+box.width/2-pop.offsetWidth/2,innerWidth-pop.offsetWidth)+'px';
    pop.style.top=clamp(box.bottom+height+20<=innerHeight&&(!active.closest('.session-tools')||box.top<height+20)?box.bottom+9:box.top-height-9,innerHeight-height)+'px';
  }
  function open(trigger){
    clearTimeout(timeout);
    if(active===trigger)return;
    close();
    const tip=tips.get(trigger);
    if(!tip)return;
    active=trigger;
    title.textContent=tip.topic;
    message.textContent=tip.text;
    trigger.setAttribute('aria-expanded','true');
    trigger.setAttribute('aria-controls',pop.id);
    pop.hidden=false;
    position();
  }
  function deferClose(){
    clearTimeout(timeout);
    timeout=setTimeout(()=>{if(!pinned&&!pop.matches(':hover,:focus-within'))close();},220);
  }
  document.addEventListener('pointerover',e=>{
    if(!pinned&&e.pointerType==='mouse'&&tips.has(e.target))open(e.target);
  });
  document.addEventListener('pointerout',e=>{if(e.target===active)deferClose();});
  pop.addEventListener('pointerenter',()=>clearTimeout(timeout));
  pop.addEventListener('pointerleave',deferClose);
  document.addEventListener('focusin',e=>{
    if(tips.has(e.target))open(e.target);
    else if(!pop.contains(e.target))close();
  });
  document.addEventListener('pointerdown',e=>{
    if(e.target!==active&&!pop.contains(e.target))close();
  });
  document.addEventListener('click',e=>{
    if(!tips.has(e.target))return;
    if(active===e.target&&pinned){close();return;}
    open(e.target);
    pinned=true;
    if(!e.detail)explain.focus({preventScroll:true});
  });
  document.addEventListener('keydown',e=>{
    if(active&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}
  },true);
  window.addEventListener('resize',position);
  window.addEventListener('scroll',position,true);
  new MutationObserver(()=>{if(active&&!active.isConnected)close();}).observe(document.querySelector('#screen'),{childList:true});
}
