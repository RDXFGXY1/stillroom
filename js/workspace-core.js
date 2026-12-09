export function recoveredTimer(value,now=Date.now()){
  const timer={...value};
  if(timer.endAt)timer.remaining=Math.max(0,Math.ceil((timer.endAt-now)/1000));
  if(timer.stopwatchStartedAt)timer.stopwatchElapsed=(timer.stopwatchElapsed||0)+Math.max(0,now-timer.stopwatchStartedAt);
  timer.endAt=null;timer.stopwatchStartedAt=null;timer.segmentStart=null;return timer;
}
