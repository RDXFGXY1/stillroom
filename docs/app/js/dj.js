import {setting,setSetting} from './db.js?v=2.9.4';

export const genres={
 'Lo-fi':/lo[ -]?fi|chillhop/i, Jazz:/jazz|bossa nova|swing/i, Piano:/piano|keys/i,
 Ambient:/ambient|ambience|drone|rain|soundscape/i, 'Hip-hop':/hip[ -]?hop|rap\b|trap\b/i,
 Electronic:/electronic|synth|house|techno|edm|downtempo/i, Classical:/classical|orchestra|symphony/i,
 Pop:/\bpop\b/i, Rock:/rock|metal|indie/i, 'R&B':/r&b|soul|rnb/i
};
export const dj={genres:[],artists:[],remember:true,recent:[]};
export const djEvents=new EventTarget();
export function preferences(raw){
 const names=list=>Array.isArray(list)?list.filter(x=>typeof x==='string').map(x=>x.trim().slice(0,64)).filter(Boolean):[];
 return {genres:[...new Set(names(raw?.genres).filter(x=>Object.hasOwn(genres,x)))],
  artists:[...new Set(names(raw?.artists))].slice(0,12),remember:raw?.remember!==false};
}
export async function initDJ(){
 Object.assign(dj,preferences(await setting('pip-dj',{})));
}
export async function saveDJ(raw){
 const next=preferences(raw);
 await setSetting('pip-dj',next);
 Object.assign(dj,next);
 djEvents.dispatchEvent(new Event('change'));
}
const label=t=>[t.title,t.name,t.artist,t.description].filter(Boolean).join(' ').toLowerCase();
const artist=t=>(t.artist||'').toLowerCase().replace(/ - topic$/,'').trim();
export function rankMusic(items,seed={},favorites=[],profile=dj,hour=new Date().getHours()){
 const text=label(seed),recent=profile.recent.slice(0,12).map(r=>r.track);
 const liked=new Set(favorites.map(t=>t.id));
 const known=new Set([...favorites,...recent].map(artist).filter(a=>a&&a!=='youtube'));
 const weights=Object.entries(genres).map(([name,re])=>[re,
  (re.test(text)?8:0)+(profile.genres.includes(name)?5:0)+
  (recent.some(t=>re.test(label(t)))?2:0)+(favorites.some(t=>re.test(label(t)))?2:0)]);
 return items.map((item,i)=>{
  const name=label(item),a=artist(item);
  let score=liked.has(item.id)?3:0;
  if(a&&a!=='youtube'&&a===artist(seed))score+=4;
  if(known.has(a))score+=2;
  if(profile.artists.some(x=>name.includes(x.toLowerCase())))score+=6;
  for(const [re,weight] of weights)if(re.test(name))score+=weight;
  if((hour>=21||hour<6)&&/calm|soft|night|ambient|piano/.test(name))score++;
  if(recent.slice(0,5).some(t=>t.id===item.id))score-=12;
  return {item,score:score-i*.15};
 }).sort((a,b)=>b.score-a.score).map(r=>r.item);
}
