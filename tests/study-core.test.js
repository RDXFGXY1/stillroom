import test from 'node:test';
import assert from 'node:assert/strict';
import {weekOf,daysUntil,focusFor,streaks,blockLinks,timeline} from '../js/study-core.js';

test('calendar weeks are Monday to Sunday across years, inclusive of the selected day',()=>{
  const keys=weekOf('2027-01-03');
  assert.equal(keys[0],'2026-12-28');
  assert.equal(keys[6],'2027-01-03');
  assert.deepEqual(weekOf(keys[0]),keys);
  assert.equal(daysUntil('2026-03-30','2026-03-28'),2);
});
test('each partial segment contributes time but only completions contribute sessions',()=>{
  const sessions=[['2026-12-13',12,true],['2026-12-14',50,false],['2026-12-15',80,true]]
    .map(([key,seconds,completed])=>({startedAt:new Date(key+'T00:01:00').getTime(),seconds,completed}));
  assert.deepEqual(focusFor(sessions,weekOf('2026-12-15')),{seconds:130,completed:1});
  assert.deepEqual(focusFor(sessions,['2026-12-14']),{seconds:50,completed:0});
});
test('streaks skip duplicate and future keys and allow finishing today',()=>{
  const keys=['2026-12-14','2026-12-15','2026-12-15','2026-12-17'];
  assert.deepEqual(streaks(keys,'2026-12-16'),{best:2,current:2});
  assert.deepEqual(streaks(keys,'2026-12-19'),{best:2,current:0});
  assert.deepEqual(streaks([],'2026-12-16'),{best:0,current:0});
});
test('block follows a reassigned task and can be scheduled by module alone',()=>{
  const data={modules:[{id:'a'},{id:'b'}],tasks:[{id:'t',moduleId:'b'}]};
  assert.equal(blockLinks(data,{taskId:'t',moduleId:'a'}).module.id,'b');
  assert.equal(blockLinks(data,{moduleId:'a'}).module.id,'a');
});
test('timeline fits overlapping blocks in separate lanes and falls back on small screens',()=>{
  const blocks=[{start:'09:00',minutes:120},{start:'09:30',minutes:30},{start:'18:00',minutes:60}];
  const layout=timeline(blocks,720,385,420);
  assert.equal(layout.start,420);
  assert.equal(layout.columns,2);
  assert.equal(layout.slots[2].lane,0);
  assert.equal(timeline(blocks,400,380),null);
  assert.equal(timeline(blocks,740,120),null);
});
