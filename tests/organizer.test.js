import test from 'node:test';
import assert from 'node:assert/strict';
import {organizerRecords,folderRemoval} from '../js/organizer-core.js';
import {moduleProgress,taskLocation} from '../js/module-core.js';

test('organizer searches note bodies, filters folders and keeps pins first without mutating records',()=>{
 const notes=[{id:'a',type:'note',name:'Algebra',content:'Review vectors',parentId:'math',updatedAt:10},{id:'b',type:'note',name:'Biology',parentId:'science',updatedAt:20,pinned:true},{id:'c',type:'note',name:'Archived',archived:true,updatedAt:30},{id:'d',type:'folder',name:'Folder'}];
 assert.deepEqual(organizerRecords(notes).map(n=>n.id),['b','a']);
 assert.deepEqual(organizerRecords(notes,{query:'vectors'}).map(n=>n.id),['a']);
 assert.deepEqual(organizerRecords(notes,{folder:'math',sort:'az'}).map(n=>n.id),['a']);
 assert.deepEqual(notes.map(n=>n.id),['a','b','c','d']);
 const tasks=[{id:'a',title:'Zebra',folderId:'',order:0},{id:'b',title:'Apple',folderId:'math',order:1}];
 assert.deepEqual(organizerRecords(tasks,{kind:'tasks',sort:'az'}).map(n=>n.id),['b','a']);
 assert.deepEqual(organizerRecords(tasks,{kind:'tasks',folder:''}).map(n=>n.id),['a']);
});

test('deleting a folder reparents its contents without losing module links or task progress',()=>{
 const folder={id:'child',type:'folder',parentId:'parent',moduleId:'m'},parent={id:'parent',type:'folder',moduleId:'m'};
 const data={modules:[{id:'m'}],nodes:[parent,folder,{id:'note',type:'note',parentId:'child',moduleId:'m',content:'Keep me'},{id:'nested',type:'folder',parentId:'child',moduleId:'m'}],tasks:[{id:'task',moduleId:'m',folderId:'child',status:'done'},{id:'other',moduleId:'m',folderId:'parent',status:'todo'}]};
 const moved=folderRemoval(data,folder),next={...data,nodes:data.nodes.filter(n=>n.id!==folder.id).map(n=>moved.nodes.find(x=>x.id===n.id)||n),tasks:data.tasks.map(t=>moved.tasks.find(x=>x.id===t.id)||t)};
 assert.equal(next.nodes.find(n=>n.id==='note').content,'Keep me');
 assert.equal(next.nodes.find(n=>n.id==='nested').parentId,'parent');
 assert.deepEqual(taskLocation(next,next.tasks[0]),{moduleId:'m',folderId:'parent'});
 assert.equal(moduleProgress(next,'m').done,1);assert.equal(next.tasks.length,2);
 assert.equal(data.tasks[0].folderId,'child');
});
