import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBackup} from '../js/backup.js';
import {STORES} from '../js/db.js';
function backup(){return{format:'stillroom-backup',version:2,stores:Object.fromEntries(STORES.map(name=>[name,[]]))};}
test('backup validation accepts an export and rejects duplicate IDs before writes',()=>{const data=backup();data.stores.tasks=[{id:'a',title:'Read',status:'todo'}];assert.equal(validateBackup(data),data);data.stores.tasks.push({...data.stores.tasks[0]});assert.throws(()=>validateBackup(data),/duplicate ID/);});
test('backup validation rejects unsafe links, malformed files and media settings',()=>{const data=backup();data.stores.nodes=[{id:'x',type:'link',name:'Link',url:'javascript:alert(1)',tags:[]}];assert.throws(()=>validateBackup(data),/unsafe URL/);data.stores.nodes[0]={id:'x',type:'note',name:'Notes',content:'hello',tags:'wrong'};assert.throws(()=>validateBackup(data),/invalid/);data.stores.nodes=[];data.stores.settings=[{key:'stations',value:[{name:'Bad URL',url:'data:text/html,x'}]}];assert.throws(()=>validateBackup(data),/station is invalid/);});
