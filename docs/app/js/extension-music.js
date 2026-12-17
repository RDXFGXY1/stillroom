import {rankMusic} from './dj.js?v=2.9.2';
import {h,button,dialog} from './dom.js?v=2.9.2';

export const extensionMusic=globalThis.location?.protocol==='chrome-extension:';
const cache=new Map();
const valid=id=>/^[\w-]{11}$/.test(id);

// Read public metadata only. Never execute page scripts or import remote markup.
export function videoRows(html,kind){
 const marker='var ytInitialData = ',start=html.indexOf(marker);
 if(start<0)return [];
 const json=html.slice(start+marker.length).split(';</script>',1)[0];
 const rows=[],seen=new Set();
 function visit(node){
  if(!node||typeof node!=='object'||rows.length>=24)return;
  const v=node[kind];
  if(v&&valid(v.videoId)&&!seen.has(v.videoId)){
   const name=v.title?.simpleText||v.title?.runs?.map(r=>r.text).join('');
   if(name){rows.push({id:v.videoId,name:name.slice(0,200)});seen.add(v.videoId);}
  }
  for(const value of Object.values(node))visit(value);
 }
 visit(JSON.parse(json).contents);
 return rows;
}

async function lookup(path,kind){
 const saved=cache.get(path);
 if(saved&&saved.until>Date.now())return saved.rows;
 const response=await fetch('https://www.youtube.com/'+path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(4500)});
 if(!response.ok)throw new Error('Search unavailable');
 const rows=videoRows(await response.text(),kind);
 if(rows.length){
  if(cache.size>=16)cache.delete(cache.keys().next().value);
  cache.set(path,{rows,until:Date.now()+300000});
 }
 return rows;
}
export async function relatedVideos(id,seed={}){
 if(!extensionMusic||!valid(id))return [];
 const tracks=await lookup('watch?v='+id+'&list=RD'+id,'playlistPanelVideoRenderer');
 return rankMusic(tracks.filter(track=>track.id!==id),seed).map(track=>track.id);
}

export function findVideos(play){
 dialog('Search YouTube',(box,close)=>{
  const field=h('input',{type:'search',placeholder:'Song, artist or genre',required:true,maxlength:160,'aria-label':'Search YouTube'});
  const results=h('div',{class:'extension-results','aria-live':'polite'});
  let generation=0;
  const form=h('form',{class:'extension-search'},field,h('button',{class:'primary',type:'submit'},'Search'));
  form.onsubmit=async event=>{
   event.preventDefault();
   const query=field.value.trim(),ticket=++generation;
   if(!query)return;
   results.textContent='Searching…';
   try{
    const rows=await lookup('results?search_query='+encodeURIComponent(query),'videoRenderer');
    if(ticket!==generation||!box.isConnected)return;
    if(!rows.length)throw new Error();
    results.replaceChildren(...rows.slice(0,8).map(track=>button(track.name,()=>{close();return play(track);})));
   }catch{if(ticket===generation)results.textContent='No results available. Try another search or add a YouTube link.';}
  };
  box.append(form,results);
 });
}
