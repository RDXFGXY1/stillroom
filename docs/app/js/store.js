import {all} from './db.js?v=2.6.0-beta.3';
export const state = {modules:[],nodes:[],tasks:[],subtasks:[],deadlines:[],blocks:[],inbox:[],sessions:[]};
export const events = new EventTarget();
export async function refresh() {
  const names=Object.keys(state);
  const values=await Promise.all(names.map(all));
  names.forEach((name,i)=>state[name]=values[i]);
}
export function changed() {events.dispatchEvent(new Event('change'));}
export const dayKey = (date=new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
export const sortedTasks = () => [...state.tasks].sort((a,b)=>(a.order||0)-(b.order||0));
export const stepsFor = id => state.subtasks.filter(s=>s.taskId===id).sort((a,b)=>(a.order||0)-(b.order||0));
export const remainingSessions = task => task.status==='done'?0:stepsFor(task.id).length?stepsFor(task.id).reduce((n,s)=>n+(s.done?0:Math.max(0,s.sessions-(s.sessionsDone||0))),0):1;
