// Keep only the last observed state. Restored, already-finished tasks aren't new wins.
export function milestones(tasks,timer){
  return {
    open:new Set(tasks.filter(t=>!t.archived&&t.status!=='done').map(t=>t.id)),
    completed:timer.completed||0,
    focusEnd:timer.mode==='focus'?timer.endAt:null
  };
}

export function winsSince(before,tasks,timer,now=Date.now()){
  const finished=tasks.filter(t=>t.status==='done'&&!t.archived&&before.open.has(t.id));
  const focused=!!before.focusEnd&&now>=before.focusEnd&&timer.completed>before.completed;
  if(!focused&&!finished.length)return null;
  return {focused,count:finished.length,title:finished[0]?.title||''};
}

// Find the widest clear part of the strip along the bottom of the window.
export function walkingLane(width,height,size,obstacles){
  const y=height-size-10;
  let start=8,best;
  function gap(end){
    const length=end-start-size;
    if(length>=0&&(!best||length>best.length))best={start,length,y};
  }
  for(const r of obstacles.filter(r=>r.width&&r.height&&r.bottom>y-5&&r.top<y+size+5).sort((a,b)=>a.left-b.left)){
    gap(r.left-10);
    start=Math.max(start,r.right+10);
  }
  gap(width-8);
  return best;
}

// Keep the speech tail attached to Pip while leaving the central timer controls clear.
export function chatSpot(width,bubble,size,x,lane,controls){
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const center=x+size/2;
  const left=clamp(center-bubble/2,9,width-bubble-9);
  if(!controls.length)return {x,left};
  const near=Math.min(...controls.map(r=>r.left))-14;
  const far=Math.max(...controls.map(r=>r.right))+14;
  const options=[];
  for(const [start,end] of [[9,near],[far,width-9]]){
    if(end-start<bubble)continue;
    const min=Math.max(start+30,lane.start+size/2);
    const max=Math.min(end-30,lane.start+lane.length+size/2);
    if(min>max)continue;
    const anchor=clamp(center,min,max);
    options.push({x:anchor-size/2,left:clamp(anchor-bubble/2,start,end-bubble)});
  }
  return options.sort((a,b)=>Math.abs(x-a.x)-Math.abs(x-b.x))[0]||{x,left};
}
