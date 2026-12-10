// Motion decisions are independent from rendering and the shared timer clock.
export const motionEase='cubic-bezier(.22,1,.36,1)';
export function clockSeconds(value){
 if(!/^\d{2,}:\d{2}(?::\d{2})?$/.test(value||''))return null;
 const parts=value.split(':').map(Number);if(parts.slice(1).some(part=>part>59))return null;
 return parts.reduce((total,part)=>total*60+part,0);
}
export function shouldRollClock(previous,next,modeChanged=false){
 const before=clockSeconds(previous),after=clockSeconds(next);
 return before!==null&&after!==null&&(modeChanged||Math.abs(after-before)>1)&&previous!==next;
}
export function digitReel(from,to,column=0,direction=1){
 const start=Number(from),end=Number(to),step=direction<0?-1:1;
 if(!/^[0-9]$/.test(String(from))||!/^[0-9]$/.test(String(to))||!Number.isInteger(start)||start<0||start>9||!Number.isInteger(end)||end<0||end>9)throw new TypeError('A reel needs two decimal digits.');
 const distance=(step*(end-start)+10)%10,turns=10+(Math.abs(column)%2)*10;
 return Array.from({length:turns+distance+1},(_,index)=>(start+step*index%10+10)%10);
}
