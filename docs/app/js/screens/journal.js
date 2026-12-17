import {h,button,confirmAction,inputDialog,toast} from '../dom.js?v=2.8.1';
import {transact,setSetting,remove,uid} from '../db.js?v=2.8.1';
import {dayKey,state} from '../store.js?v=2.8.1';
import {pickerControl} from '../pickers.js?v=2.8.1';
import {fitPages} from '../fit-pages.js?v=2.8.1';
import {focusFor,streaks} from '../study-core.js?v=2.8.1';
import {blank,dateText,glyph,heading,text,tool,progressRing} from './study.js?v=2.8.1';
import {dateFor,offsetDay,monthDays,validDay,onDay,toggleDay,endItem,entryKey,itemKey,journalPrefix,readJournal} from '../journal-core.js?v=2.8.1';

const wordCount=value=>value.trim()?value.trim().split(/\s+/).length:0;
const daysLabel=n=>n+(n===1?' day':' days');
const moods=['Rough','Low','Okay','Good','Great'];
function face(index){
  const svg=glyph('clock');
  const mouth=['M8 17q4-5 8 0','M9 16q3-2 6 0','M9 15h6','M8 14q4 5 8 0','M8 14h8a4 4 0 0 1-8 0Z'][index];
  svg.querySelector('path').setAttribute('d','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M8.5 9.5v1 M15.5 9.5v1 '+mouth);
  return svg;
}
async function loadJournal(){
  let records;
  await transact(['settings'],'readonly',tx=>{
    const range=IDBKeyRange.bound(journalPrefix,journalPrefix+'\uffff');
    const request=tx.objectStore('settings').getAll(range);
    request.onsuccess=()=>{records=request.result;};
  });
  return readJournal(records);
}

function calendar(day,entries,select){
  const title=h('strong'),grid=h('div',{class:'journal-days'});
  let month=day.slice(0,7);
  function paint(delta=0){
    const first=dateFor(month+'-01');
    first.setMonth(first.getMonth()+delta);
    month=dayKey(first).slice(0,7);
    title.textContent=first.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
    grid.replaceChildren(...monthDays(month).map(key=>{
      if(!key)return h('span');
      const hasEntry=entries.has(key);
      return button(String(Number(key.slice(-2))),()=>select(key),hasEntry?'has-entry':'',{
        'aria-label':dateText(key)+(hasEntry?', has entry':''),
        'aria-pressed':String(key===day),'aria-current':key===dayKey()?'date':null
      });
    }));
  }
  paint();
  return {paint,node:h('div',{class:'journal-calendar'},
    h('div',{class:'study-head'},title,tool('back','Previous month',()=>paint(-1)),tool('next','Next month',()=>paint(1))),
    h('div',{class:'journal-week'},[...'MTWTFSS'].map(letter=>h('span',{},letter))),grid)};
}

function archive(day,entries,select){
  const dates=calendar(day,entries,select);
  const streak=h('span',{class:'writing-streak'});
  const search=h('input',{type:'search',placeholder:'Search entries','aria-label':'Search journal entries'});
  const list=h('div',{class:'study-list journal-entries'});
  const pages=fitPages(list,'entries',56);
  function paint(reset=false){
    const writingDays=[...entries.keys()].filter(key=>entries.get(key).text.trim());
    const count=streaks(writingDays).current;
    streak.textContent=count?count+'-day writing streak':'Write today to start a streak';
    const q=search.value.toLowerCase().trim();
    const rows=[...entries.keys()].sort().reverse().flatMap(key=>{
      const {text:body,mood}=entries.get(key);
      const title=dateText(key);
      if(q&&![body,mood,title,key].join(' ').toLowerCase().includes(q))return [];
      return button([text(title,body.trim()||mood),h('small',{},wordCount(body)+(wordCount(body)===1?' word':' words'))],
        ()=>select(key),'study-row journal-history',{'aria-pressed':String(day===key)});
    });
    pages.update(rows,blank('book',q?'No matches':'No entries yet',q?'Try another search.':'Your writing will appear here.'),reset?0:undefined);
  }
  search.addEventListener('input',()=>paint(true));
  paint();
  return {update:()=>{dates.paint();paint();},node:h('aside',{class:'study-pane journal-archive'},
    dates.node,streak,heading('book','Entries',pages.controls),h('label',{class:'library-search'},glyph('search'),search),list)};
}

function editor(day,entries,update){
  const draft=entries.get(day)||{text:'',mood:''};
  const status=h('span',{role:'status'},entries.has(day)?'Saved':'');
  const count=h('span'),writing=h('textarea',{'aria-label':'Journal entry',placeholder:'What’s on your mind?',value:draft.text,spellcheck:'true'});
  let revision=0,feedback;
  function words(){
    const total=wordCount(draft.text);
    count.textContent=total+' word'+(total===1?'':'s');
  }
  async function save(){
    const version=++revision,keep=!!(draft.text.trim()||draft.mood);
    if(keep)entries.set(day,draft);else entries.delete(day);
    words();
    clear.disabled=!keep;
    clearTimeout(feedback);
    feedback=setTimeout(()=>{status.textContent='Saving…';},180);
    try{
      if(keep)await setSetting(entryKey(day),{...draft});
      else await remove('settings',entryKey(day));
      if(revision!==version)return;
      clearTimeout(feedback);
      status.textContent=keep?'Saved':'';
      // Writes are immediate. Rebuild the calendar and history after typing stops.
      feedback=setTimeout(()=>{if(writing.isConnected)update();},180);
    }catch{
      if(revision!==version)return;
      clearTimeout(feedback);
      status.textContent='Unsaved';
      toast('Could not save this entry. Copy your writing before leaving.',true);
    }
  }
  const options=moods.map((mood,i)=>button(face(i),()=>{
    draft.mood=draft.mood===mood?'':mood;
    options.forEach((node,j)=>node.setAttribute('aria-pressed',String(draft.mood===moods[j])));
    return save();
  },'journal-face',{title:mood,'aria-label':mood,'aria-pressed':String(draft.mood===mood)}));
  const clear=tool('trash','Delete journal entry',()=>confirmAction('Delete journal entry?',
    'Remove the writing and mood for '+dateText(day)+'? Your dailies will stay.',async()=>{
      writing.value=draft.text=draft.mood='';
      options.forEach(node=>node.setAttribute('aria-pressed','false'));
      clear.disabled=true;
      await save();
    }));
  clear.disabled=!entries.has(day);
  writing.addEventListener('input',()=>{draft.text=writing.value;save();});
  const prompts=['What went well?','What was hard?','One thing I learned','Tomorrow I will…'];
  const suggestions=h('div',{class:'journal-prompts'},prompts.map(prompt=>button(prompt,()=>{
    const pos=writing.selectionEnd;
    const insert=(pos?'\n\n':'')+prompt+'\n';
    writing.setRangeText(insert,pos,pos,'end');
    writing.focus();
    writing.dispatchEvent(new Event('input'));
  })));
  const moodsBar=h('div',{class:'journal-moods',role:'group','aria-label':'Mood'},options);
  words();
  return h('section',{class:'study-pane journal-writing'},heading('edit','Reflection',clear),
    h('div',{class:'journal-feeling'},h('span',{},'How are you feeling?'),moodsBar),
    suggestions,writing,h('footer',{},count,status));
}

function dailies(day,items){
  const input=h('input',{placeholder:'Add a daily…','aria-label':'New daily',maxlength:160,required:true,autocomplete:'off'});
  const repeat=h('input',{type:'checkbox',checked:true});
  const list=h('div',{class:'study-list'}),pages=fitPages(list,'dailies',(_,height)=>{
    const rowHeight=Math.min(58,Math.max(40,Math.floor(height/5)));
    list.style.setProperty('--row-height',rowHeight+'px');
    return Math.floor(height/rowHeight);
  });
  const total=h('span'),ring=h('div',{class:'habit-percent'});
  async function change(item,next){
    if(next){await setSetting(itemKey(next.id),next);items.set(next.id,next);}
    else{await remove('settings',itemKey(item.id));items.delete(item.id);}
    paint();
  }
  function edit(item){
    inputDialog(item.repeat?'Rename routine':'Edit daily',[{name:'title',label:item.repeat?'Name for all dates':'Title',value:item.title,required:true,maxlength:160}],
      ({title})=>{
        if(!title.trim())throw new Error('Enter a name first.');
        return change(item,{...item,title:title.trim()});
      });
  }
  function discard(item){
    confirmAction(item.repeat?'Stop repeating?':'Delete daily?',item.repeat?
      'Remove “'+item.title+'” from '+dateText(day)+' onwards? Earlier days will stay.':
      'Remove “'+item.title+'” from this day?',()=>change(item,endItem(item,day)));
  }
  function paint(anchor){
    const active=[...items.values()].filter(item=>onDay(item,day)).sort((a,b)=>a.createdAt-b.createdAt);
    const done=active.filter(item=>item.done.includes(day)).length;
    total.textContent=active.length?done+' of '+active.length+' done':'Add your first daily below';
    ring.replaceChildren(progressRing(active.length?Math.round(100*done/active.length):0));
    const rows=active.map(item=>{
      const checked=item.done.includes(day);
      const check=h('input',{type:'checkbox',checked,'aria-label':item.title,onchange:async()=>{
        check.disabled=true;
        try{await change(item,toggleDay(item,day));}catch(error){check.checked=checked;check.disabled=false;toast(error.message,true);}
      }});
      return h('div',{class:'study-row journal-daily'},check,
        button(text(item.title),()=>edit(item),'study-open',{'aria-label':'Edit '+item.title}),
        h('small',{title:item.repeat?'Daily streak through '+dateText(day):'Does not repeat'},item.repeat?daysLabel(streaks(item.done,day).current):'Once'),
        tool('trash','Remove '+item.title,()=>discard(item)));
    });
    pages.update(rows,blank('flag','No dailies yet','Add a routine or a one-time task.'),anchor);
  }
  const form=h('form',{onsubmit:async event=>{
    event.preventDefault();
    const title=input.value.trim();
    if(!title||input.disabled)return;
    const item={id:uid(),createdAt:Date.now(),title,start:day,repeat:repeat.checked,done:[]};
    input.disabled=true;
    try{
      await setSetting(itemKey(item.id),item);
      items.set(item.id,item);
      input.value='';
      paint([...items.values()].filter(row=>onDay(row,day)).length-1);
    }catch(error){toast(error.message,true);}
    finally{input.disabled=false;input.focus();}
  }},h('div',{class:'study-capture'},input,h('button',{type:'submit','aria-label':'Add daily'},glyph('add'))),
  h('label',{},repeat,'Repeat every day'));
  paint();
  return h('section',{class:'study-pane journal-dailies'},heading('flag','Dailies',pages.controls,ring),
    h('div',{class:'journal-total'},total),list,form);
}

export async function journalScreen(id){
  const day=validDay(id)?id:dayKey();
  const {entries,items}=await loadJournal();
  const root=h('div',{class:'study-layout journal-desk','data-pane':'write'});
  const panes=['write','daily','history'];
  const tabs=panes.map((name,i)=>button(['Write','Dailies','History'][i],()=>show(name),'study-tab',{'aria-pressed':String(i===0)}));
  function show(pane){
    root.dataset.pane=pane;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(panes[i]===pane)));
  }
  function select(key){
    if(key===day){show('write');return;}
    location.hash='#journal/'+key;
  }
  const jump=pickerControl(h('input',{type:'date',value:day,required:true,'aria-label':'Jump to date',
    onchange:event=>{if(validDay(event.target.value))select(event.target.value);}
  }),'Jump to date');
  jump.title='Jump to date';
  const history=archive(day,entries,select);
  const date=dateFor(day);
  const {completed,seconds}=focusFor(state.sessions,[day]);
  const mood=h('span');
  function updateMood(){
    mood.textContent=entries.get(day)?.mood?'Mood: '+entries.get(day).mood:'';
    mood.hidden=!mood.textContent;
  }
  updateMood();
  const banner=h('section',{class:'study-art journal-banner'},
    h('div',{},h('div',{class:'studio-kicker'},day===dayKey()?'Today':date.toLocaleDateString('en-GB',{year:'numeric'})),
      h('h2',{},date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}))),
    h('div',{class:'journal-badges'},mood,h('a',{href:'#stats',title:Math.round(seconds/60)+' minutes focused · Open Stats'},
      completed+(completed===1?' session':' sessions')+(day===dayKey()?' today':''))));
  root.append(h('div',{class:'workspace-tools'},jump,tool('back','Previous day',()=>select(offsetDay(day,-1))),
      button('Today',()=>select(dayKey()),'study-small'),tool('next','Next day',()=>select(offsetDay(day,1)))),
    h('div',{class:'study-tabs'},tabs),history.node,banner,editor(day,entries,()=>{history.update();updateMood();}),dailies(day,items));
  return root;
}
