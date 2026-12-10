import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {chatMessage} from '../together-server/src/core.js';
import {initChatTables,readRoomChat,saveRoomChat} from '../together-server/src/chat-store.js';
import {mergeChatMessages} from '../js/together-chat-core.js';
const actor={id:'host',name:'Ayoub'};
const draft=text=>({id:crypto.randomUUID(),text});
function database(){
 const db=new DatabaseSync(':memory:');
 const storage={sql:{exec(query,...params){const rows=db.prepare(query).all(...params);return{toArray:()=>rows,one:()=>{assert.equal(rows.length,1);return rows[0];}};}},transactionSync(action){db.exec('BEGIN');try{const result=action();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}};
 initChatTables(storage);return{storage,close:()=>db.close()};
}
test('chat treats HTML as text, supports emoji and new lines, and uses the authenticated sender',()=>{
 const message=chatMessage({...draft('  <img src=x onerror=alert(1)>\r\nWell done 🎉  '),authorId:'impostor',name:'Fake'},actor,1000);
 assert.equal(message.authorId,'host');assert.equal(message.name,'Ayoub');assert.equal(message.text,'<img src=x onerror=alert(1)>\nWell done 🎉');
 for(const value of ['', '   ', 'x'.repeat(501),'hello\u0000'])assert.throws(()=>chatMessage(draft(value),actor),e=>e.status===400);
});
test('SQLite chat keeps only the latest 100 messages in order and survives table reinitialization',()=>{
 const {storage,close}=database();try{
  for(let i=0;i<120;i++)saveRoomChat(storage,draft('Message '+i),actor,100000+i*2100);
  initChatTables(storage);const history=readRoomChat(storage);
  assert.equal(history.length,100);assert.equal(history[0].text,'Message 20');assert.equal(history.at(-1).text,'Message 119');assert.equal(history.at(-1).seq,120);
 }finally{close();}
});
test('a retry writes once, another sender cannot reuse its ID, and throttling rolls back cleanly',()=>{
 const {storage,close}=database();try{
  const input=draft('Hello'),first=saveRoomChat(storage,input,actor,100000),retry=saveRoomChat(storage,input,actor,100001);
  assert.equal(retry.created,false);assert.equal(retry.message.seq,first.message.seq);assert.equal(readRoomChat(storage).length,1);
  assert.throws(()=>saveRoomChat(storage,input,{id:'guest',name:'Lina'},100002),e=>e.status===409);
  for(let i=0;i<4;i++)saveRoomChat(storage,draft('More '+i),actor,100003+i);
  assert.throws(()=>saveRoomChat(storage,draft('Too fast'),actor,100009),e=>e.status===429);assert.equal(readRoomChat(storage).length,5);
  saveRoomChat(storage,draft('After the window'),actor,110000);assert.equal(readRoomChat(storage).length,6);
 }finally{close();}
});
test('the client merges delayed acknowledgements, snapshots and duplicates into one ordered history',()=>{
 const messages=Array.from({length:110},(_,i)=>({id:'m'+i,seq:i+1,authorId:'host',name:'Ayoub',text:'Hello '+i,createdAt:1000+i}));
 const live=mergeChatMessages([],messages.slice(90));const merged=mergeChatMessages(live,[...messages.slice(0,100),...messages.slice(90)]);
 assert.equal(merged.length,100);assert.equal(merged[0].seq,11);assert.equal(merged.at(-1).seq,110);assert.equal(new Set(merged.map(m=>m.id)).size,100);
 assert.deepEqual(mergeChatMessages(merged,[{id:'bad',text:'missing fields'}]),merged);
});
