import test from 'node:test';
import assert from 'node:assert/strict';
import {agenda,defaults,pending,studyList,planText,recentChat} from '../js/assistant-core.js';

test('chat shares only the last six complete exchanges and the current question',()=>{
 const turns=Array.from({length:16},(_,i)=>({role:i%2?'assistant':'user',content:String(i)}));
 assert.deepEqual(recentChat(turns,'More?'),[...turns.slice(4),{role:'user',content:'More?'}]);
 assert.equal(turns.length,16);
});
test('long chat messages drop whole pairs and retain the newest message',()=>{
 const turns=Array.from({length:6},(_,i)=>({role:i%2?'assistant':'user',content:'a'.repeat(4000)}));
 const messages=recentChat(turns,'b'.repeat(4000));
 assert.deepEqual(messages.map(m=>m.role),['user','assistant','user']);
 assert.equal(messages.at(-1).content,'b'.repeat(4000));
});

const now=new Date('2026-12-16T17:00:00').getTime();
const today='2026-12-16';
const data={
  modules:[{id:'m',name:'Analysis',examDate:'2026-12-23'}],
  tasks:[{id:'a',title:'Read',due:'2026-12-15',moduleId:'m'},{id:'b',title:'Done',due:today,status:'done'},{id:'c',title:'Later',due:''}],
  blocks:[{id:'l',title:'Read together',taskId:'a',date:today,start:'17:05',minutes:30},
          {id:'past',title:'Past',date:today,start:'15:00',minutes:25},
          {id:'finished',title:'Done',taskId:'b',date:today,start:'17:03',minutes:25}],
  deadlines:[{id:'d',title:'Quiz',date:'2026-12-17'}]
};
test('calendar windows respect local dates, linked completion and inclusive lead times',()=>{
 const rows=agenda(data,[],defaults,now);
 assert.deepEqual(rows.map(r=>r.id),['l','a','d','m']);
 assert.equal(rows[0].module.name,'Analysis');
 assert.equal(rows[0].task.id,'a');
 assert.equal(pending(rows,{},now).length,4);
 assert.deepEqual(pending(agenda(data,[],{lead:0,exams:3},now),{},now).map(r=>r.id),['a','d']);
 assert.ok(!agenda(data,[],defaults,now+35*60000).some(r=>r.id==='l'));
});
test('snooze and acknowledgement survive repeated checks and date-based items reset tomorrow',()=>{
 const item=agenda(data,[],defaults,now).find(r=>r.kind==='exam');
 const marks={[item.key]:now+600000};
 assert.equal(pending([item],marks,now).length,0);
 assert.equal(pending([item],marks,now+600000).length,1);
 marks[item.key]=Number.MAX_SAFE_INTEGER;
 const tomorrow=agenda(data,[],defaults,now+86400000);
 assert.ok(pending(tomorrow,marks,now+86400000).some(r=>r.kind==='exam'));
});
test('custom reminders fire at the requested time and do not enter the AI prompt',()=>{
 const custom=[{id:'z',title:'Private reminder',date:today,start:'17:01'}];
 const rows=agenda(data,custom,defaults,now+60000);
 assert.equal(rows[0].id,'z');
 assert.equal(agenda(data,custom,defaults,now).find(r=>r.id==='z').due,false);
 const plan=planText(studyList(rows,data),25);
 assert.equal(studyList(rows,data).filter(i=>i.task?.id==='a').length,1);
 assert.match(plan,/Later/);
 assert.doesNotMatch(plan,/Private reminder|Done/);
});
