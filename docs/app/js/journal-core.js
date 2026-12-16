import {dayKey} from './store.js?v=2.7.2';

export const journalPrefix='journal:';
export const entryKey=day=>journalPrefix+'entry:'+day;
export const itemKey=id=>journalPrefix+'item:'+id;

// Use local noon so a daylight-saving change cannot skip a calendar day.
export const dateFor=day=>new Date(day+'T12:00:00');
export function validDay(day){
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&dayKey(dateFor(day))===day;
}
export function offsetDay(day,delta){
  const date=dateFor(day);
  date.setDate(date.getDate()+delta);
  return dayKey(date);
}
export function monthDays(month){
  const date=dateFor(month+'-01');
  const leading=(date.getDay()+6)%7;
  date.setMonth(date.getMonth()+1,0);
  return Array.from({length:leading+date.getDate()},(_,i)=>i<leading?null:month+'-'+String(i-leading+1).padStart(2,'0'));
}
export function onDay(item,day){
  return item.repeat?item.start<=day&&(!item.end||day<item.end):item.start===day;
}
export function toggleDay(item,day){
  const done=item.done.includes(day)?item.done.filter(key=>key!==day):[...item.done,day];
  return {...item,done};
}
// Ending a routine leaves older checkmarks and titles in the journal.
export function endItem(item,day){
  return item.repeat&&item.start<day?{...item,end:day,done:item.done.filter(key=>key<day)}:null;
}
export function readJournal(records){
  const entries=new Map(),items=new Map();
  for(const {key,value} of records){
    const day=key.slice(entryKey('').length);
    if(key===entryKey(day)&&validDay(day)&&typeof value?.text==='string'){
      entries.set(day,{text:value.text,mood:typeof value.mood==='string'?value.mood:''});
    }else if(key===itemKey(value?.id)&&typeof value?.id==='string'&&typeof value.title==='string'&&
      validDay(value.start)&&(!value.end||validDay(value.end))&&Array.isArray(value.done)){
      items.set(value.id,value);
    }
  }
  return {entries,items};
}
