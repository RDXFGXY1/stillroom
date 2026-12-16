import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {STORES,transact,all,put,read,migrateLegacy,setting} from '../js/db.js';
import {DEFAULT_TIMER,finishDue,getTimer,duration,displaySeconds,logSegment} from '../js/timer-core.js';
import {parsePlan} from '../js/yaml-import.js';
import {state,remainingSessions,stepsFor} from '../js/store.js';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),vm=require('node:vm'),fs=require('node:fs');
const yamlScope={};vm.runInNewContext(fs.readFileSync(new URL('../vendor/js-yaml.min.js',import.meta.url),'utf8'),yamlScope);globalThis.jsyaml=yamlScope.jsyaml;
const storage=new Map();globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value))};
beforeEach(async()=>{storage.clear();await transact(STORES,'readwrite',tx=>STORES.forEach(s=>tx.objectStore(s).clear()));});
test('legacy migration keeps the original, is atomic across tabs, and runs once',async()=>{
  const old={tasks:[{id:'old-task',text:'Existing task',done:true}],notes:'Saved thoughts',history:[{at:123,text:'Earlier focus'}],focusSeconds:1234};storage.set('stillroom-v1',JSON.stringify(old));storage.set('stillroom-volume','30');
  await Promise.all([migrateLegacy(),migrateLegacy()]);
  assert.equal((await all('tasks')).length,1);assert.equal((await all('nodes')).length,1);assert.equal((await all('tasks'))[0].status,'done');assert.equal((await all('nodes'))[0].content,'Saved thoughts');assert.equal(await setting('starting-seconds'),1234);assert.equal(await setting('volume'),30);assert.deepEqual(JSON.parse(storage.get('stillroom-v1')),old);await migrateLegacy();assert.equal((await all('nodes')).length,1);
});
test('alarm and tab completion race logs once and increments only the linked subtask',async()=>{
  const end=Date.now()-1000;await put('subtasks',{id:'step',taskId:'task',sessions:2,sessionsDone:0,done:false});
  await put('settings',{key:'timer',value:{...DEFAULT_TIMER,endAt:end,segmentStart:end-60000,segmentLimit:60,taskId:'task',moduleId:'math',subtaskId:'step'}});
  const results=await Promise.all([finishDue(end),finishDue(end)]);assert.equal(results.filter(Boolean).length,1);
  const sessions=await all('sessions');assert.equal(sessions.length,1);assert.equal(sessions[0].seconds,60);assert.equal(sessions[0].completed,true);assert.equal(sessions[0].moduleId,'math');assert.equal((await read('subtasks','step')).sessionsDone,1);assert.equal((await getTimer()).mode,'short');assert.equal((await getTimer()).remaining,600);assert.equal((await getTimer()).finishedRounds,1);
});
test('fourth focus keeps the plan break and adds a long rest before resetting',async()=>{
  const end=Date.now()-1000;await put('settings',{key:'timer',value:{...DEFAULT_TIMER,preset:'25',focusMinutes:25,round:3,finishedRounds:7,completed:3,endAt:end,segmentStart:end-1500000,segmentLimit:1500}});await finishDue();let t=await getTimer();assert.equal(t.mode,'short');assert.equal(t.remaining,300);assert.equal(t.finishedRounds,15);assert.equal(t.completed,4);
  await put('settings',{key:'timer',value:{...t,endAt:Date.now()-1}});await finishDue();
  t=await getTimer();assert.equal(t.mode,'long');assert.equal(t.remaining,1800);assert.equal(t.finishedRounds,15);
  await put('settings',{key:'timer',value:{...t,endAt:Date.now()-1}});await finishDue();assert.equal((await getTimer()).mode,'focus');assert.equal((await getTimer()).round,0);assert.equal((await getTimer()).finishedRounds,0);assert.equal((await getTimer()).completed,4);assert.equal((await all('sessions')).length,1);
});
test('stale alarms cannot finish a new session and short segments are excluded',async()=>{
  const end=Date.now()+100000;await put('settings',{key:'timer',value:{...DEFAULT_TIMER,endAt:end}});assert.equal(await finishDue(end-1000),false);assert.equal((await getTimer()).endAt,end);
  const t={...DEFAULT_TIMER,segmentStart:Date.now()-4000,segmentLimit:60};await transact(['sessions'],'readwrite',tx=>logSegment(tx,t,false));assert.equal((await all('sessions')).length,0);
});
test('reload countdown uses an end timestamp and custom break lengths stay within rules',()=>{
  assert.ok(displaySeconds({...DEFAULT_TIMER,remaining:1500,endAt:Date.now()+2500})<=3);assert.equal(duration({...DEFAULT_TIMER,mode:'short',focusMinutes:1}),60);assert.equal(duration({...DEFAULT_TIMER,mode:'long',focusMinutes:50}),1800);
});
test('YAML keeps dates as strings, validates sessions, rejects impossible dates and unsafe tags',()=>{
  const plan=parsePlan('tasks:\n  - title: Read\n    due: 2026-12-12\n    subtasks:\n      - title: Chapter one\n        sessions: 2');assert.equal(plan.tasks[0].due,'2026-12-12');assert.equal(plan.tasks[0].subtasks[0].sessions,2);
  assert.throws(()=>parsePlan('tasks:\n  - title: Read\n    due: 2026-02-31'),/real date/);
  assert.throws(()=>parsePlan('tasks:\n  - title: Read\n    subtasks:\n      - title: Chapter one\n        sessions: 0'),/whole number/);
  assert.throws(()=>parsePlan('tasks: !!js/function function() {}'));
});
test('subtask order and remaining-session totals respect completed work',()=>{
  state.subtasks=[{id:'b',taskId:'t',order:1,sessions:2,sessionsDone:2,done:true},{id:'a',taskId:'t',order:0,sessions:1,sessionsDone:1,done:true}];assert.equal(stepsFor('t')[0].id,'a');assert.equal(remainingSessions({id:'t',status:'todo'}),0);assert.equal(remainingSessions({id:'none',status:'done'}),0);state.subtasks=[];
});
