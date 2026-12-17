// Tab-local measurements only. No URLs, tickets or account data are recorded.
export const timings = new EventTarget();
export const history = [];
const active = new Map();
const changed = () => timings.dispatchEvent(new Event('change'));
export const currentTiming = () => active.get('play');
export const visibleTiming = () => [...active.values()].at(-1) || history[0];

export function begin(kind, title, start = performance.now(), search = null) {
 const slot = kind === 'Search' ? 'search' : 'play';
 finish(active.get(slot), 'Canceled', start);
 const row = {kind, slot, title, start, search, retries:0};
 active.set(slot,row);
 changed();
 return row;
}
export function finish(row, outcome = 'Done', end = performance.now()) {
 if (!row || active.get(row.slot) !== row) return;
 active.delete(row.slot);
 row.end = end;
 row.outcome = outcome;
 history.unshift(row);
 history.length = Math.min(20,history.length);
 changed();
}
export function duration(ms) {
 return ms < 1000 ? Math.round(ms)+' ms' : (ms/1000).toFixed(2)+' s';
}
export function summary(row, now = performance.now()) {
 if (!row) return 'Timings';
 return (row.outcome && row.outcome !== 'Done' ? row.outcome : row.kind)+' '+duration((row.end ?? now)-row.start);
}
export function details(row) {
 const lines=[];
 if (row.search) {
  lines.push('Search '+duration(row.search.end-row.search.start));
  lines.push('Choosing '+duration(row.start-row.search.end));
  if (row.outcome==='Done') lines.push('Search to playback '+duration(row.end-row.search.start));
 }
 if (row.resolved != null && row.end != null) {
  lines.push('Until stream ready '+duration(row.resolved-row.start));
  lines.push('Player startup '+duration(row.end-row.resolved));
 }
 if (row.preparation) lines.push(row.preparation);
 if (row.retries) lines.push('Reconnects '+row.retries);
 return lines.join(' · ');
}
