// A ride turns dizzy after five quick sweeps. Track the turning points so
// several small moves in the same direction count as a single sweep.
export function shakeGesture(start){
  let extreme=start,direction=0,turns=0,last=0;
  return (x,time)=>{
    const shift=x-extreme;
    if(shift*direction>0)extreme=x;
    else if(Math.abs(shift)>55){
      if(time-last>400)turns=0;
      last=time;
      direction=Math.sign(shift);
      extreme=x;
      return ++turns===5;
    }
    return false;
  };
}

// A loop can start partway through a stroke. Look back for a near-closed
// path with enough signed area to rule out scribbling back and forth.
export function loopGesture(){
  const path=[];
  return {
    reset(){path.length=0;},
    move(x,y,now){
      const end=path.at(-1);
      if(end&&now-end.time>350)path.length=0;
      else if(end&&Math.hypot(x-end.x,y-end.y)<8)return false;
      path.push({x,y,time:now});
      while(path.length>192||now-path[0].time>1800)path.shift();
      let left=x,right=x,top=y,bottom=y,area=0,length=0;
      for(let i=path.length-2;i>=0;i--){
        const a=path[i],b=path[i+1];
        left=Math.min(left,a.x);right=Math.max(right,a.x);
        top=Math.min(top,a.y);bottom=Math.max(bottom,a.y);
        length+=Math.hypot(a.x-b.x,a.y-b.y);
        area+=(a.x-x)*(b.y-y)-(a.y-y)*(b.x-x);
        const w=right-left,h=bottom-top;
        if(Math.min(w,h)<78||Math.min(w,h)<.55*Math.max(w,h))continue;
        if(path.length-i<9||Math.hypot(x-a.x,y-a.y)>.22*Math.min(w,h))continue;
        if(Math.abs(area)>1.15*w*h&&length<2.1*(w+h)){
          path.length=0;
          return true;
        }
      }
      return false;
    }
  };
}
