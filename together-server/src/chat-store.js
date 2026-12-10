import {chatMessage,chatRate,requireValue} from './core.js';
export function initChatTables(storage){
 storage.sql.exec('CREATE TABLE IF NOT EXISTS room_chat (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, author_id TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL)');
 storage.sql.exec('CREATE TABLE IF NOT EXISTS room_chat_rate (author_id TEXT PRIMARY KEY, window_start INTEGER NOT NULL, message_count INTEGER NOT NULL)');
}
export function readRoomChat(storage){return storage.sql.exec('SELECT seq,id,author_id AS authorId,name,text,created_at AS createdAt FROM room_chat ORDER BY seq DESC LIMIT 100').toArray().reverse();}
export function saveRoomChat(storage,input,actor,now=Date.now()){
 const message=chatMessage(input,actor,now),sql=storage.sql;
 const existing=sql.exec('SELECT seq,id,author_id AS authorId,name,text,created_at AS createdAt FROM room_chat WHERE id = ?',message.id).toArray()[0];
 if(existing){requireValue(existing.authorId===actor.id&&existing.text===message.text,409,'This message ID was already used.');return{message:existing,created:false};}
 storage.transactionSync(()=>{
  const previous=sql.exec('SELECT window_start AS start,message_count AS count FROM room_chat_rate WHERE author_id = ?',actor.id).toArray()[0];
  const rate=chatRate(previous,now);
  sql.exec('INSERT INTO room_chat_rate (author_id,window_start,message_count) VALUES (?,?,?) ON CONFLICT(author_id) DO UPDATE SET window_start=excluded.window_start,message_count=excluded.message_count',actor.id,rate.start,rate.count);
  sql.exec('INSERT INTO room_chat (id,author_id,name,text,created_at) VALUES (?,?,?,?,?)',message.id,message.authorId,message.name,message.text,message.createdAt);
  message.seq=sql.exec('SELECT last_insert_rowid() AS seq').one().seq;
  sql.exec('DELETE FROM room_chat WHERE seq <= (SELECT COALESCE(MAX(seq),0) - 100 FROM room_chat)');
  sql.exec('DELETE FROM room_chat_rate WHERE window_start < ?',now-60000);
 });
 return{message,created:true};
}
