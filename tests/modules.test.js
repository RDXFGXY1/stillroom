import test,{beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {STORES,all,put,read,transact} from '../js/db.js';
import {state,refresh} from '../js/store.js';
import {moduleProgress,moduleTasks,taskLocation,tasksAfterNodeMove} from '../js/module-core.js';
import {parsePlan,planCounts,templates} from '../js/yaml-import.js';
import {importStudyPlan} from '../js/plan-import.js';
import {toggleTask,toggleStep} from '../js/screens/shared.js';
import {DEFAULT_TIMER,finishDue} from '../js/timer-core.js';
const yamlScope={};vm.runInNewContext(readFileSync(new URL('../vendor/js-yaml.min.js',import.meta.url),'utf8'),yamlScope);globalThis.jsyaml=yamlScope.jsyaml;
beforeEach(async()=>{await transact(STORES,'readwrite',tx=>STORES.forEach(name=>tx.objectStore(name).clear()));await put('modules',{id:'math',name:'Math'});});

test('module cards count linked tasks even without chapter folders and reflect reassignment',()=>{
  const data={nodes:[],tasks:[{id:'a',moduleId:'math',status:'todo'},{id:'b',moduleId:'math',status:'done'},{id:'c',moduleId:'other',status:'done'}]};
  assert.deepEqual(moduleProgress(data,'math'),{tasks:2,done:1,chapters:0,completedChapters:0,progress:.5});
  data.tasks[0].moduleId='other';assert.equal(moduleProgress(data,'math').progress,1);assert.equal(moduleProgress(data,'other').tasks,2);
});
test('chapter completion follows all nested tasks while unrelated and archived folders are excluded',()=>{
  const data={nodes:[{id:'parent',moduleId:'math',type:'folder',status:'done'},{id:'child',moduleId:'math',type:'folder',parentId:'parent'},{id:'archived',moduleId:'math',type:'folder',archived:true}],tasks:[{id:'a',moduleId:'math',folderId:'parent',status:'done'},{id:'b',moduleId:'math',folderId:'child',status:'todo'},{id:'c',moduleId:'other',folderId:'parent',status:'todo'}]};
  assert.equal(moduleTasks(data,'math','parent').length,2);assert.equal(moduleProgress(data,'math').completedChapters,0);
  data.tasks[1].status='done';assert.equal(moduleProgress(data,'math').completedChapters,2);
});
test('a task destination cannot pair a chapter with another module or an archived folder',()=>{
  const data={modules:[{id:'math'},{id:'other'}],nodes:[{id:'chapter',type:'folder',moduleId:'math'},{id:'old',type:'folder',moduleId:'math',archived:true}]};
  assert.deepEqual(taskLocation(data,{moduleId:'math',folderId:'chapter'}),{moduleId:'math',folderId:'chapter'});
  assert.throws(()=>taskLocation(data,{moduleId:'other',folderId:'chapter'}),/selected module/);assert.throws(()=>taskLocation(data,{moduleId:'math',folderId:'old'}),/selected module/);assert.throws(()=>taskLocation(data,{moduleId:'missing'}),/no longer exists/);
});
test('YAML supports task-only plans and nested chapter trees with bounded, validated input',()=>{
  assert.equal(planCounts(parsePlan(templates['Exam revision'])).tasks,2);
  const plan=parsePlan('chapters:\n  - title: Algebra\n    chapters:\n      - title: Equations\n        tasks:\n          - title: Practice\n            subtasks:\n              - title: Examples\n                sessions: 2');
  assert.deepEqual(planCounts(plan),{tasks:1,chapters:2});
  assert.throws(()=>parsePlan('chapters:\n  - &loop\n    title: Loop\n    chapters:\n      - *loop'),/refer back/);
  assert.throws(()=>parsePlan('chapters: nope'),/must be a list/);assert.throws(()=>parsePlan('tasks: []'),/Add tasks/);
  assert.throws(()=>parsePlan('chapters:\n  - title: Algebra\n    tasks:\n      - title: Read\n        subtasks:\n          - title: Work\n            sessions: 0'),/whole number/);
});
test('YAML imports chapters, nested tasks and steps atomically with real folder links and no files',async()=>{
  await put('nodes',{id:'existing',moduleId:'math',type:'folder',name:'Term one'});
  const plan=parsePlan(templates['Module with chapters']);
  const changes=await importStudyPlan(plan,{moduleId:'math',folderId:'existing',policy:'skip'});
  assert.equal(changes.nodes.length,2);assert.equal(changes.tasks.length,2);assert.equal((await all('blobs')).length,0);
  const folders=await all('nodes'),tasks=await all('tasks'),steps=await all('subtasks');
  assert.ok(folders.filter(n=>n.id!=='existing').every(n=>n.type==='folder'&&n.parentId==='existing'));
  assert.ok(tasks.every(t=>t.moduleId==='math'&&folders.some(n=>n.id===t.folderId&&n.id!=='existing')));
  assert.ok(steps.every(s=>tasks.some(t=>t.id===s.taskId)));
  await refresh();assert.equal(moduleProgress(state,'math').tasks,2);
});
test('duplicate imports reuse chapters, scope task titles to each chapter and preserve completed steps on update',async()=>{
  const plan=parsePlan('chapters:\n  - title: One\n    tasks:\n      - title: Practice\n        subtasks:\n          - title: Examples\n            sessions: 2\n  - title: Two\n    tasks:\n      - title: Practice');
  await importStudyPlan(plan,{moduleId:'math',policy:'skip'});
  assert.equal((await all('tasks')).length,2);assert.equal((await all('nodes')).length,2);
  const step=(await all('subtasks'))[0];await put('subtasks',{...step,sessionsDone:1,done:false});
  let result=await importStudyPlan(plan,{moduleId:'math',policy:'skip'});assert.equal(result.tasks.length,0);assert.equal(result.skipped,2);
  result=await importStudyPlan(plan,{moduleId:'math',policy:'update'});assert.equal(result.updated,2);assert.equal((await read('subtasks',step.id)).sessionsDone,1);assert.equal((await all('tasks')).length,2);assert.equal((await all('nodes')).length,2);
  await importStudyPlan(plan,{moduleId:'math',policy:'both'});assert.equal((await all('tasks')).length,4);assert.equal((await all('nodes')).length,2);
});
test('module and Tasks views share completion records and update chapter counts in both directions',async()=>{
  await importStudyPlan(parsePlan(templates['Module with chapters']),{moduleId:'math'});await refresh();
  const task=state.tasks.find(t=>state.subtasks.some(s=>s.taskId===t.id));
  await toggleTask(task,true);assert.equal(moduleProgress(state,'math',task.folderId).completedChapters,1);assert.ok(state.subtasks.filter(s=>s.taskId===task.id).every(s=>s.done));
  await toggleStep(state.subtasks.find(s=>s.taskId===task.id),false);assert.equal((await read('tasks',task.id)).status,'todo');assert.equal(moduleProgress(state,'math',task.folderId).completedChapters,0);
});
test('the final timed step completes its shared parent task and chapter only once',async()=>{
  await put('nodes',{id:'chapter',type:'folder',moduleId:'math'});await put('tasks',{id:'task',moduleId:'math',folderId:'chapter',status:'todo'});await put('subtasks',{id:'step',taskId:'task',sessions:1,sessionsDone:0,done:false});
  const end=Date.now()-1;await put('settings',{key:'timer',value:{...DEFAULT_TIMER,endAt:end,segmentStart:end-60000,segmentLimit:60,taskId:'task',subtaskId:'step',moduleId:'math'}});
  await Promise.all([finishDue(end),finishDue(end)]);await refresh();assert.equal((await all('sessions')).length,1);assert.equal((await read('tasks','task')).status,'done');assert.equal(moduleProgress(state,'math').completedChapters,1);
});
test('repeated task titles in one YAML update do not leave orphaned or duplicated steps',async()=>{
  const plan=parsePlan('tasks:\n  - title: Practice\n    subtasks:\n      - title: First draft\n        sessions: 1\n  - title: Practice\n    subtasks:\n      - title: Final draft\n        sessions: 2');
  await importStudyPlan(plan,{moduleId:'math',policy:'update'});const tasks=await all('tasks'),steps=await all('subtasks');
  assert.equal(tasks.length,1);assert.equal(steps.length,1);assert.equal(steps[0].title,'Final draft');assert.equal(steps[0].taskId,tasks[0].id);
});
test('an invalid import destination preserves existing notes, tasks and chapter structure',async()=>{
  await put('nodes',{id:'note',type:'note',moduleId:'math',content:'Keep my notes'});await put('tasks',{id:'existing',moduleId:'math',title:'Keep my task'});
  await assert.rejects(()=>importStudyPlan(parsePlan(templates['Module with chapters']),{moduleId:'math',folderId:'missing'}),/selected module/);
  assert.equal((await all('nodes')).length,1);assert.equal((await read('nodes','note')).content,'Keep my notes');assert.equal((await all('tasks')).length,1);
});
test('moving a folder or linked file keeps task module and chapter references together',()=>{
  const data={tasks:[{id:'inside',moduleId:'math',folderId:'child'},{id:'linked',moduleId:'math',nodeId:'file',folderId:'old-parent'},{id:'unrelated',moduleId:'math',folderId:'outside'}]};
  const moved=tasksAfterNodeMove(data,new Set(['parent','child','file']),'physics','parent','destination');
  assert.equal(moved.length,2);assert.ok(moved.every(t=>t.moduleId==='physics'));assert.equal(moved.find(t=>t.id==='inside').folderId,'child');
  const fileMove=tasksAfterNodeMove(data,new Set(['file']),'physics','file','destination');assert.equal(fileMove[0].folderId,'destination');assert.equal(data.tasks[0].moduleId,'math');
});
