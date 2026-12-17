import {dayKey} from './store.js?v=2.8.2';
import {offsetDay,dateFor} from './journal-core.js?v=2.8.2';

// Compare local calendar keys as whole days, independent of DST.
export const daysUntil=(key,today=dayKey())=>(Date.parse(key)-Date.parse(today))/86400000;
export function weekOf(day){
  const monday=offsetDay(day,-((dateFor(day).getDay()+6)%7));
  return Array.from({length:7},(_,i)=>offsetDay(monday,i));
}
export function focusFor(sessions,keys){
  const dates=new Set(keys);
  let seconds=0,completed=0;
  for(const s of sessions){
    if(!dates.has(dayKey(new Date(s.startedAt))))continue;
    seconds+=s.seconds;
    if(s.completed)completed++;
  }
  return {seconds,completed};
}
export function streaks(keys,through=dayKey()){
  let best=0,current=0,last='';
  for(const key of [...new Set(keys)].filter(k=>k<=through).sort()){
    current=daysUntil(key,last)===1?current+1:1;
    best=Math.max(best,current);
    last=key;
  }
  return {best,current:daysUntil(through,last)<=1?current:0};
}
export function blockLinks({tasks,modules},block){
  const task=tasks.find(t=>t.id===block.taskId);
  const module=modules.find(m=>m.id===(task?task.moduleId:block.moduleId));
  return {task,module};
}
export const minuteOf=time=>Number(time.slice(0,2))*60+Number(time.slice(3,5));

// Pack overlapping blocks side by side. Use a paged agenda if a label wouldn't fit.
export function timeline(blocks,width,height,now=null){
  if(!blocks.length)return null;
  const slots=blocks.map(block=>{
    const start=minuteOf(block.start);
    return {start,end:start+Number(block.minutes)};
  });
  const start=Math.floor(Math.min(540,now??540,...slots.map(s=>s.start))/60)*60;
  const end=Math.ceil(Math.max(1140,now==null?0:now+1,...slots.map(s=>s.end))/60)*60;
  const scale=(height-16)/(end-start),lanes=[];
  if(scale*60<12||width<330)return null;
  for(const slot of slots){
    let lane=lanes.findIndex(last=>last<=slot.start);
    if(lane<0)lane=lanes.length;
    lanes[lane]=Math.max(slot.end,slot.start+30/scale);
    slot.lane=lane;
    slot.top=(slot.start-start)*scale;
    slot.height=Math.max(27,(slot.end-slot.start)*scale-2);
    if(slot.top+slot.height>height-6)return null;
  }
  if((width-58)/lanes.length<200)return null;
  return {start,end,scale,slots,columns:lanes.length};
}
