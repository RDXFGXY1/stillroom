import test from 'node:test';
import assert from 'node:assert/strict';
import {focusHistory} from '../js/screens/stats.js';
import {dayKey} from '../js/store.js';

const now=new Date(2026,0,1,10);
const session=(offset,hour,seconds,completed=true)=>({
  startedAt:new Date(2026,0,1+offset,hour).getTime(),seconds,completed
});
test('activity keeps partial time and counts only completed days toward the streak',()=>{
 const result=focusHistory([session(0,9,200,false),session(-1,9,300),session(-1,10,150),session(-2,10,400),session(-4,16,100)],now);
 assert.equal(result.today,200);
 assert.equal(result.streak,2);
 assert.equal(result.hours[9],500);
 assert.equal(result.hours[10],550);
 assert.equal(result.days.get(dayKey(result.dates.at(-2))),450);
 assert.equal(result.dates.length,14);
 assert.equal(dayKey(result.dates.at(-1)),dayKey(now));
});
test('multiple sessions today count as one streak day, and no activity starts at zero',()=>{
 assert.equal(focusHistory([],now).streak,0);
 assert.equal(focusHistory([],now).today,0);
 assert.equal(focusHistory([session(0,8,600),session(0,9,800),session(-1,8,600)],now).streak,2);
});
