import test from 'node:test';
import assert from 'node:assert/strict';
import {dateKey,monthGrid,shiftMonth} from '../js/pickers.js';

test('month view aligns weekdays and includes adjacent dates at the year boundary',()=>{
  const days=monthGrid(new Date(2026,11,15));
  assert.equal(days.length,42);
  assert.equal(dateKey(days[0]),'2026-11-29');
  assert.equal(dateKey(days[16]),'2026-12-15');
  assert.equal(dateKey(days.at(-1)),'2027-01-09');
  days.forEach((date,i)=>assert.equal(date.getDay(),i%7));
});

test('calendar navigation clamps end of month and respects leap years',()=>{
  const leapDay=shiftMonth(new Date(2024,0,31),1);
  assert.equal(dateKey(leapDay),'2024-02-29');
  assert.equal(dateKey(shiftMonth(leapDay,12)),'2025-02-28');
  assert.equal(dateKey(shiftMonth(new Date(2027,0,1),-1)),'2026-12-01');
  assert.equal(dateKey(shiftMonth(new Date(2026,11,31),1)),'2027-01-31');
});

test('saving a day uses local time, even near midnight',()=>{
  assert.equal(dateKey(new Date(2026,2,8,0,5)),'2026-03-08');
  assert.equal(dateKey(new Date(2026,2,8,23,55)),'2026-03-08');
});
