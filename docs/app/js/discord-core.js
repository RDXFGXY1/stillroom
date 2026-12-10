// Whitelist timer fields so task names, notes, and identifiers never leave the app.
export function discordTimer(timer) {
  const mode=['focus','short','long','stopwatch'].includes(timer.mode)?timer.mode:'focus';
  const running=mode==='stopwatch'?!!timer.stopwatchStartedAt:!!timer.endAt;
  return {mode,running,end_at:running&&mode!=='stopwatch'?timer.endAt:0,started_at:running&&mode==='stopwatch'?timer.stopwatchStartedAt-(timer.stopwatchElapsed||0):0};
}
export function discordPreview(timer) {
  const details={focus:'Focus session',short:'Short break',long:'Long break',stopwatch:'Stopwatch'}[timer.mode]||'Focus session';
  const running=!!(timer.endAt||timer.stopwatchStartedAt);
  return {details,state:running?(timer.mode==='focus'?'Time to focus':timer.mode==='stopwatch'?'Finding my flow':'Taking a breather'):'Paused'};
}
