const videoID=/^[A-Za-z0-9_-]{11}$/;
export function musicTrack(raw){
 if(!raw||!videoID.test(raw.id||''))throw new Error('Invalid YouTube track.');
 return{id:raw.id,title:String(raw.title||raw.name||'Untitled track').slice(0,240),artist:String(raw.artist||'YouTube').slice(0,120),thumbnail:`https://i.ytimg.com/vi/${raw.id}/hqdefault.jpg`,duration:Number.isFinite(raw.duration)&&raw.duration>=0&&raw.duration<=604800?raw.duration:0,live:raw.live===true};
}
export function musicLibrary(raw={}){
 const tracks=(items,limit,queue=false)=>{const seen=new Set(),keys=new Set();return(Array.isArray(items)?items:[]).slice(0,limit).flatMap((item,index)=>{try{const track=musicTrack(item);if(!queue&&seen.has(track.id))return[];seen.add(track.id);let qid=typeof item.qid==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(item.qid)&&!keys.has(item.qid)?item.qid:`restored-${index}-${track.id}`;while(keys.has(qid))qid+='-r';keys.add(qid);return[{...track,...(queue?{qid}:{})}];}catch{return[];}});};
 const queue=tracks(raw?.queue,200,true),favorites=tracks(raw?.favorites,500);const index=Number.isInteger(raw?.index)&&raw.index>=0&&raw.index<queue.length?raw.index:-1;
 return{queue,favorites,index,position:index>=0&&Number.isFinite(raw.position)&&raw.position>=0?Math.min(raw.position,604800):0};
}
export function moveMusicQueue(queue,from,to,index){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=queue.length||to>=queue.length)return{queue:[...queue],index};
 const selected=queue[index]?.qid,next=[...queue];next.splice(to,0,...next.splice(from,1));return{queue:next,index:selected?next.findIndex(track=>track.qid===selected):-1};
}
export function removeMusicQueue(queue,at,index){
 if(at<0||at>=queue.length)return{queue:[...queue],index,removedCurrent:false};
 const selected=queue[index]?.qid,next=queue.filter((_,i)=>i!==at),removedCurrent=at===index;
 return{queue:next,index:removedCurrent?(next.length?Math.min(at,next.length-1):-1):selected?next.findIndex(track=>track.qid===selected):-1,removedCurrent};
}
export function musicTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return'0:00';const value=Math.floor(seconds);return`${Math.floor(value/3600)?Math.floor(value/3600)+':':''}${Math.floor(value/3600)?String(Math.floor(value%3600/60)).padStart(2,'0'):Math.floor(value/60)}:${String(value%60).padStart(2,'0')}`;}

export function musicTitle(track){return track?.live?String(track.title||'Untitled track').replace(/\s+\d{4}-\d{2}-\d{2} \d{2}:\d{2}(?::\d{2})?$/,''):track?.title||'Untitled track';}
