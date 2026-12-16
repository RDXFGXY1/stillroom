// Use local calendar dates throughout. UTC conversion can change the selected day.
const pad=n=>String(n).padStart(2,'0');
export const dateKey=date=>[String(date.getFullYear()).padStart(4,'0'),pad(date.getMonth()+1),pad(date.getDate())].join('-');
const dateAt=(year,month,day)=>{
  const date=new Date(2000,0,1,12);
  date.setFullYear(year,month,day);
  return date;
};
const readDate=value=>{
  const [year,month,day]=value.split('-').map(Number);
  return dateAt(year,month-1,day);
};
export function shiftMonth(date,amount){
  const end=dateAt(date.getFullYear(),date.getMonth()+amount+1,0);
  return dateAt(end.getFullYear(),end.getMonth(),Math.min(date.getDate(),end.getDate()));
}
export function monthGrid(date){
  const year=date.getFullYear(),month=date.getMonth(),start=dateAt(year,month,1).getDay();
  return Array.from({length:42},(_,i)=>dateAt(year,month,1-start+i));
}
const pretty=date=>date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
function element(tag,cls,text){
  const node=document.createElement(tag);
  node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
function action(text,run,cls='',label=''){
  const node=element('button',cls,text);
  node.type='button';
  if(label)node.setAttribute('aria-label',label);
  if(run)node.addEventListener('click',run);
  return node;
}

function calendar(panel,input,choose){
  const today=new Date(),key=dateKey(today);
  let cursor=input.value?readDate(input.value):today;
  let view='days';
  const header=element('div','picker-head'),grid=element('div','picker-grid'),footer=element('div','picker-foot');
  const title=action('',()=>{
    view=view==='days'?'months':view==='months'?'years':'days';
    draw();
  },'picker-title');
  title.setAttribute('aria-live','polite');
  const previous=action('‹',()=>move(-1),'picker-nav'),next=action('›',()=>move(1),'picker-nav');
  header.append(title,previous,next);
  const clear=action('Clear',()=>choose(''),'picker-clear');
  clear.disabled=!input.value;clear.hidden=input.required;
  const current=action('Today',()=>choose(key),'picker-primary');
  footer.append(clear,current);
  panel.replaceChildren(header,grid,footer);
  function allowed(date){
    const value=dateKey(date);
    return date.getFullYear()>0&&date.getFullYear()<=9999&&(!input.min||value>=input.min)&&(!input.max||value<=input.max);
  }
  current.disabled=!allowed(today);
  function move(n){
    const date=shiftMonth(cursor,n*(view==='days'?1:view==='months'?12:144));
    if(date.getFullYear()<1||date.getFullYear()>9999)return;
    cursor=date;draw();
  }
  function draw(focus=false){
    const year=cursor.getFullYear(),month=cursor.getMonth(),start=Math.floor(year/12)*12;
    grid.replaceChildren();grid.dataset.view=view;
    const unit=view==='days'?'month':view==='months'?'year':'12 years';
    previous.setAttribute('aria-label','Previous '+unit);next.setAttribute('aria-label','Next '+unit);
    if(view!=='days'){
      title.textContent=view==='years'?start+' – '+(start+11):String(year);
      for(let i=0;i<12;i++){
        const years=view==='years';
        const label=years?start+i:dateAt(year,i,1).toLocaleDateString('en',{month:'short'});
        const cell=action(label,()=>{
          cursor=shiftMonth(cursor,years?(start+i-year)*12:i-month);
          view=years?'months':'days';draw(true);
        },'picker-cell');
        cell.disabled=years&&(label<1||label>9999);
        cell.setAttribute('aria-pressed',String(years?year===label:month===i));
        grid.append(cell);
      }
    }else{
      title.textContent=cursor.toLocaleDateString('en',{month:'long',year:'numeric'});
      for(const name of ['Su','Mo','Tu','We','Th','Fr','Sa'])grid.append(element('span','weekday',name));
      for(const date of monthGrid(cursor)){
        const value=dateKey(date);
        const day=action(date.getDate(),()=>choose(value),'picker-cell',pretty(date));
        day.disabled=!allowed(date);
        day.classList.toggle('other-month',date.getMonth()!==month);
        day.setAttribute('aria-pressed',String(value===input.value));
        if(value===key)day.setAttribute('aria-current','date');
        day.tabIndex=value===dateKey(cursor)?0:-1;
        day.dataset.day=value;
        grid.append(day);
      }
    }
    if(focus)grid.querySelector(view==='days'?'[tabindex="0"]':'[aria-pressed=true]')?.focus({preventScroll:true});
  }
  grid.onkeydown=event=>{
    if(!event.target.dataset.day)return;
    const date=readDate(event.target.dataset.day);
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7,Home:-date.getDay(),End:6-date.getDay()};
    let target;
    if(Object.hasOwn(offsets,event.key)){
      target=date;target.setDate(date.getDate()+offsets[event.key]);
    }else if(['PageUp','PageDown'].includes(event.key)){
      target=shiftMonth(date,(event.key==='PageUp'?-1:1)*(event.shiftKey?12:1));
    }else return;
    event.preventDefault();
    if(allowed(target)){cursor=target;draw(true);}
  };
  draw();
  return grid.querySelector('[tabindex="0"]');
}

function timePicker(panel,input,choose){
  const values=(input.value||'00:00').split(':');
  const row=element('div','picker-clock');
  const fields=[24,60].map((limit,index)=>{
    const name=index?'Minute':'Hour',field=element('input','clock-part');
    field.type='text';field.maxLength=2;field.inputMode='numeric';field.value=values[index];
    field.setAttribute('aria-label',name);
    field.onfocus=()=>field.select();
    field.oninput=()=>{field.value=field.value.replace(/\D/g,'').slice(0,2);};
    const number=()=>Math.min(limit-1,Number(field.value));
    field.onblur=()=>field.value=pad(number());
    const step=n=>field.value=pad((number()+n+limit)%limit);
    field.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();field.blur();save();}
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1);}
    };
    const group=element('div','clock-group');
    group.append(action('⌃',()=>step(1),'picker-nav','Increase '+name),field,action('⌄',()=>step(-1),'picker-nav','Decrease '+name));
    if(index)row.append(':');
    row.append(group);
    return field;
  });
  const save=()=>choose(fields.map(field=>pad(Number(field.value))).join(':'));
  const footer=element('div','picker-foot');
  footer.append(action('Now',()=>{const date=new Date();choose(pad(date.getHours())+':'+pad(date.getMinutes()));},'picker-clear'),
    action('Done',save,'picker-primary'));
  panel.replaceChildren(element('strong','clock-caption','Time · 24 hours'),row,footer);
  return fields[0];
}

// Keep the actual form control for its name, value and validation. The top layer
// lets the calendar escape scrolling workspaces and native modal boundaries.
export function pickerControl(input,label){
  if(!['date','time'].includes(input.type)||!HTMLElement.prototype.showPopover)return input;
  const isDate=input.type==='date';
  const root=element('div','picker-field'),panel=element('div','field-picker');
  const trigger=action('',null,'picker-trigger');
  panel.popover='auto';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',label);
  trigger.popoverTargetElement=panel;
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-expanded','false');
  trigger.disabled=input.disabled;
  trigger.dataset.type=input.type;
  input.hidden=true;
  function sync(){
    const text=isDate&&input.value?pretty(readDate(input.value)):input.value;
    trigger.textContent=text||input.getAttribute('aria-label')||(isDate?'Select a date':'Select a time');
    trigger.classList.toggle('is-empty',!text);
    trigger.setAttribute('aria-label',text?label+', '+text:label);
    if(input.validity.valid)trigger.removeAttribute('aria-invalid');
  }
  input.addEventListener('input',sync);
  input.addEventListener('change',sync);
  input.addEventListener('invalid',event=>{
    event.preventDefault();
    trigger.setAttribute('aria-invalid','true');
    trigger.focus();
    if(!panel.matches(':popover-open'))trigger.click();
  });
  function choose(value){
    panel.hidePopover();
    trigger.focus({preventScroll:true});
    if(input.value===value)return;
    input.value=value;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function place(){
    const rect=trigger.getBoundingClientRect(),gap=7;
    const above=rect.top-gap,below=innerHeight-rect.bottom-gap;
    const height=panel.offsetHeight,width=panel.offsetWidth;
    const y=below<height&&above>below?above-height:rect.bottom+gap;
    panel.style.left=Math.max(gap,Math.min(rect.left,innerWidth-width-gap))+'px';
    panel.style.top=Math.max(gap,Math.min(y,innerHeight-height-gap))+'px';
  }
  let listeners;
  panel.addEventListener('beforetoggle',event=>{
    const open=event.newState==='open';
    trigger.setAttribute('aria-expanded',String(open));
    listeners?.abort();
    if(!open)return;
    const initial=(isDate?calendar:timePicker)(panel,input,choose);
    listeners=new AbortController();
    const {signal}=listeners;
    requestAnimationFrame(()=>{
      if(signal.aborted||!panel.matches(':popover-open'))return;
      place();panel.classList.add('positioned');
      initial?.focus({preventScroll:true});
    });
    panel.classList.remove('positioned');
    const observer=new ResizeObserver(place);
    observer.observe(panel);
    signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
    window.addEventListener('resize',place,{signal});
    document.addEventListener('scroll',place,{signal,capture:true});
    root.closest('dialog')?.addEventListener('close',()=>{listeners.abort();panel.hidePopover();},{signal});
    root.addEventListener('focusout',event=>{
      // The active element can briefly be the body between pointerdown and click.
      // The popover itself handles clicks outside and Escape.
      if(event.relatedTarget&&!root.contains(event.relatedTarget))panel.hidePopover();
    },{signal});
  });
  trigger.addEventListener('keydown',event=>{
    if(event.key==='ArrowDown'){event.preventDefault();trigger.click();}
  });
  root.append(input,trigger,panel);sync();
  return root;
}
