import test from 'node:test';
import assert from 'node:assert/strict';
import {offsetDay,monthDays,validDay,onDay,endItem,toggleDay,readJournal,entryKey,itemKey} from '../js/journal-core.js';

test('journal dates are local calendar days with Monday-first month grids',()=>{
  assert.equal(validDay('2024-02-29'),true);
  assert.equal(validDay('2025-02-29'),false);
  assert.equal(validDay('undefined'),false);
  assert.equal(offsetDay('2026-01-01',-1),'2025-12-31');
  assert.equal(offsetDay('2024-02-29',1),'2024-03-01');
  assert.deepEqual(monthDays('2026-12').slice(0,3),[null,'2026-12-01','2026-12-02']);
  assert.equal(monthDays('2024-02').at(-1),'2024-02-29');
});

test('daily checks are independent and ending a routine preserves earlier days',()=>{
  const day='2026-12-16',next=offsetDay(day,1),prior=offsetDay(day,-1);
  const item={id:'a',title:'Read',start:day,repeat:true,done:[]};
  assert.equal(onDay(item,prior),false);
  assert.equal(onDay(item,next),true);
  assert.equal(onDay({...item,repeat:false},next),false);
  const checked=toggleDay(item,day);
  assert.deepEqual(checked.done,[day]);
  assert.deepEqual(toggleDay(checked,day).done,[]);
  const ended=endItem(toggleDay(checked,next),next);
  assert.equal(onDay(ended,next),false);
  assert.equal(onDay(ended,day),true);
  assert.deepEqual(ended.done,[day]);
  assert.equal(endItem(item,day),null);
});

test('journal reads dated entries and routines independently of other settings',()=>{
  const day='2026-12-16',entry={text:'What I learned',mood:'Good'};
  const routine={id:'abc',title:'Read',repeat:true,start:day,done:[]};
  const {entries,items}=readJournal([{key:entryKey(day),value:entry},{key:itemKey(routine.id),value:routine},
    {key:entryKey('2026-02-31'),value:entry},{key:'timer',value:{}},{key:itemKey('x'),value:null}]);
  assert.deepEqual([...entries],[[day,entry]]);
  assert.deepEqual([...items],[['abc',routine]]);
});
