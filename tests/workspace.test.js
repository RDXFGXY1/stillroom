import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {STORES,transact,put,all,read} from '../js/db.js';
import {createBackup} from '../js/backup.js';
import {restoreSnapshot} from '../js/workspace.js';
import {recoveredTimer} from '../js/workspace-core.js';
test('recovery pauses timers and retains elapsed time without phantom sessions',()=>{
  const clock=recoveredTimer({endAt:100000,segmentStart:100,remaining:99},90000);assert.equal(clock.remaining,10);assert.equal(clock.endAt,null);assert.equal(clock.segmentStart,null);
  const stopwatch=recoveredTimer({stopwatchStartedAt:80000,stopwatchElapsed:10000},90000);assert.equal(stopwatch.stopwatchElapsed,20000);assert.equal(stopwatch.stopwatchStartedAt,null);
});
test('Windows backup restores tasks and notes while preserving unrelated current records',async()=>{
  await transact(STORES,'readwrite',tx=>STORES.forEach(name=>tx.objectStore(name).clear()));
  await put('tasks',{id:'saved',title:'Saved task',status:'todo'});await put('nodes',{id:'note',name:'Saved.md',type:'note',tags:[],content:'Local notes'});
  const snapshot=await createBackup();await transact(STORES,'readwrite',tx=>STORES.forEach(name=>tx.objectStore(name).clear()));
  await put('tasks',{id:'new',title:'New task',status:'todo'});await restoreSnapshot(snapshot);
  assert.equal((await all('tasks')).length,2);assert.equal((await read('nodes','note')).content,'Local notes');
});
test('invalid recovery data leaves the existing workspace untouched',async()=>{
  const before=await all('tasks');await assert.rejects(()=>restoreSnapshot({format:'wrong',stores:{}}));assert.deepEqual(await all('tasks'),before);
});
