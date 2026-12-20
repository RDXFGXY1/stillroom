import {requireValue} from './core.js';

const week=604800000;
export function monday(now){
 return Math.floor((now+259200000)/week)*week-259200000;
}

export function credit(previous,room,now){
 if(!previous || previous.room!==room.id || now-previous.seen>75000)return 0;
 // Count only a verified interval on the same timer, or its last seconds before pause/reset.
 if(room.version!==previous.version && room.version!==previous.version+1)return 0;
 const end=room.version===previous.version?now:Math.min(room.updatedAt,now);
 return Math.max(0,Math.min(end,previous.until)-previous.seen);
}

export function initRanks(sql){
 sql.exec(`CREATE TABLE IF NOT EXISTS focus_week (
  guild TEXT, week INTEGER, uid TEXT, name TEXT, total INTEGER DEFAULT 0,
  room TEXT, version INTEGER, seen INTEGER, until INTEGER,
  PRIMARY KEY (guild,week,uid))`);
}

export function ranks(sql,{guild,user,action,room},now=Date.now()){
 requireValue(guild,403,'Open Stillroom in a Discord server to see rankings.');
 const start=monday(now),key=[guild,start,user.id];
 const mine=()=>sql.exec('SELECT * FROM focus_week WHERE guild=? AND week=? AND uid=?',...key).toArray()[0];
 if(action==='join')sql.exec('INSERT OR IGNORE INTO focus_week (guild,week,uid,name) VALUES (?,?,?,?)',...key,user.name);
 else if(action==='remove')sql.exec('DELETE FROM focus_week WHERE guild=? AND week=? AND uid=?',...key);
 else requireValue(action==='read'||action==='pulse',400,'Unknown leaderboard action.');
 const existing=mine();
 if(existing && room){
  const until=room.mode==='focus'?room.endsAt:room.mode==='stopwatch'&&room.startedAt?now+75000:0;
  sql.exec('UPDATE focus_week SET name=?,total=total+?,room=?,version=?,seen=?,until=? WHERE guild=? AND week=? AND uid=?',
   user.name,credit(existing,room,now),room.id,room.version,now,until||0,...key);
 }
 if(action==='pulse')return {joined:!!existing};
 const rows=sql.exec(`SELECT name,total,uid=? AS me,RANK() OVER (ORDER BY total DESC) AS place
  FROM focus_week WHERE guild=? AND week=? ORDER BY total DESC, name,uid LIMIT 50`,user.id,guild,start).toArray();
 const stats=sql.exec('SELECT COUNT(*) AS count,COALESCE(SUM(total),0) AS total FROM focus_week WHERE guild=? AND week=?',guild,start).one();
 return {rows,...stats,joined:!!existing,personal:mine()?.total||0,reset:start+week};
}
