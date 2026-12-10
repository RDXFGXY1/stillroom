import {read,transact,uid} from './db.js?v=2.6.0-beta.2';
export const DEFAULT_TIMER={mode:'focus',focusMinutes:25,preset:'25',remaining:1500,endAt:null,segmentStart:null,segmentLimit:0,stopwatchElapsed:0,stopwatchStartedAt:null,completed:0,taskId:'',subtaskId:'',moduleId:''};
export const duration = t => t.mode==='short'?Math.max(1,Math.round(t.focusMinutes/5))*60:t.mode==='long'?Math.max(15,Math.round(t.focusMinutes/5)*3)*60:t.focusMinutes*60;
export const displaySeconds = t => t.mode==='stopwatch'?Math.floor((t.stopwatchElapsed+(t.stopwatchStartedAt?Date.now()-t.stopwatchStartedAt:0))/1000):t.endAt?Math.max(0,Math.ceil((t.endAt-Date.now())/1000)):t.remaining;
export function formatTime(seconds,stopwatch=false) {const s=Math.max(0,Math.floor(seconds));return stopwatch?`${String(Math.floor(s/3600)).padStart(2,'0')}:${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;}
export const getTimer = async()=>({...DEFAULT_TIMER,...(await read('settings','timer'))?.value});
export function logSegment(tx,t,completed,at=Date.now()) {
  if(t.mode!=='focus' || !t.segmentStart)return;
  const seconds=Math.min(t.segmentLimit,Math.max(0,Math.floor((at-t.segmentStart)/1000)));
  if(seconds>=5)tx.objectStore('sessions').put({id:uid(),startedAt:t.segmentStart,seconds,completed,taskId:t.taskId||'',moduleId:t.moduleId||''});
  t.segmentStart=null;t.segmentLimit=0;
}
// The alarm and open tabs share this transaction; only one can finish an end timestamp.
export async function finishDue(expectedEnd) {
  let finished=false;
  await transact(['settings','sessions','subtasks','tasks'],'readwrite',tx=>{
    const request=tx.objectStore('settings').get('timer');
    request.onsuccess=()=>{
      const t=request.result?.value;
      if(!t?.endAt || (expectedEnd && t.endAt!==expectedEnd) || t.endAt>Date.now())return;
      finished=true;
      const focused=t.mode==='focus';
      logSegment(tx,t,focused,t.endAt);
      if(focused){
        t.completed=(t.completed||0)+1;
        if(t.subtaskId){const step=tx.objectStore('subtasks').get(t.subtaskId);step.onsuccess=()=>{if(step.result){
          const s=step.result;s.sessionsDone=Math.min(s.sessions,(s.sessionsDone||0)+1);s.done=s.sessionsDone>=s.sessions;tx.objectStore('subtasks').put(s);
          const siblings=tx.objectStore('subtasks').getAll();siblings.onsuccess=()=>{
            const steps=siblings.result.filter(item=>item.taskId===s.taskId);
            if(steps.length&&steps.every(item=>item.done)){const parent=tx.objectStore('tasks').get(s.taskId);parent.onsuccess=()=>{if(parent.result)tx.objectStore('tasks').put({...parent.result,status:'done'});};}
          };
        }};}
      }
      t.mode=focused?(t.completed%4===0?'long':'short'):'focus';t.endAt=null;t.remaining=duration(t);t.segmentStart=null;
      tx.objectStore('settings').put({key:'timer',value:t});
    };
  });
  return finished;
}
