import {button,dialog,h} from '../dom.js?v=2.9.4';
import {history,visibleTiming,summary,details,timings} from '../music-timing.js?v=2.9.4';

function showTimings(){
 dialog('Music timings',box=>{
  box.classList.add('timing-dialog');
  const list=h('div',{class:'timing-log'});
  function render(){
   const rows=history.slice(0,5);
   const active=visibleTiming();
   if(active&&!active.outcome)rows.unshift(active);
   list.replaceChildren(...rows.map(row=>h('div',{},
    h('strong',row.end==null?{class:'timing-live'}:{},summary(row)),
    h('span',{title:row.title},row.title),
    h('small',{},details(row)))));
   if(!rows.length)list.textContent='Search for a song or press play to start measuring.';
  }
  render();
  timings.addEventListener('change',render);
  box.addEventListener('close',()=>timings.removeEventListener('change',render),{once:true});
  box.append(h('p',{},'Play measures the wait from selection until the browser reports playback. Gap starts when the previous track ends. Search to playback includes time spent choosing.'),list,
   h('small',{},'Last five attempts in this tab. Speaker latency and silence in the recording are excluded.'));
 });
}
let timer;
function update(){
 clearTimeout(timer);
 const row=visibleTiming();
 const control=document.querySelector('.music-timing');
 if(control)control.textContent=summary(row);
 const live=document.querySelector('.timing-live');
 if(live)live.textContent=summary(row);
 if(row&&!row.outcome)timer=setTimeout(update,100);
}
if(typeof document!=='undefined')timings.addEventListener('change',update);
export function timingButton(){
 return button(summary(visibleTiming()),showTimings,'music-timing',{'aria-label':'Music timings',title:'View search, playback and transition times'});
}
