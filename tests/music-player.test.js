import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {setting} from '../js/db.js';

class AudioStub extends EventTarget {
 constructor(){super();this.paused=true;this.attrs=new Map();this.volume=.45;this.currentTime=0;this.duration=300;}
 set src(value){this.attrs.set('src',value);} get src(){return this.attrs.get('src')||'';}
 getAttribute(key){return this.attrs.get(key);} replaceWith(node){elements.set(this.id,node);}
 hasAttribute(key){return this.attrs.has(key);} removeAttribute(key){this.attrs.delete(key);} load(){}
 async play(){this.paused=false;this.dispatchEvent(new Event('playing'));}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
}
const inert=()=>({textContent:'',hidden:false,style:{},classList:{add(){},toggle(){}},replaceChildren(){}});
const oldAudio=new AudioStub(),elements=new Map([['audio-player',oldAudio],['youtube-player',inert()],['now-playing',inert()],['now-playing-label',inert()],['now-playing-toggle',{...inert(),addEventListener(){}}]]);
globalThis.location={protocol:'http:',hostname:'127.0.0.1'};
globalThis.document={createElement:()=>new AudioStub(),getElementById:id=>elements.get(id),querySelector:()=>null,addEventListener(){},body:{append(node){elements.set(node.id,node);},classList:{add(){}}}};
globalThis.window=new EventTarget();
let pending;
const track=id=>({id,title:id,artist:'Test artist',duration:300});
const response=id=>new Response(JSON.stringify({track:track(id),url:'/_stillroom/music/stream/local-ticket',seekable:true}));
globalThis.fetch=async(url,options={})=>{if(!options.method)return new Response(JSON.stringify({available:true,ready:true,live:true,token:'local'}));const input=JSON.parse(options.body);if(pending)return pending(input);return response(input.id);};
const audio=await import('../js/audio.js');await audio.initAudio();
const player=await import('../js/windows-music.js');await player.initWindowsMusic();
const a=track('lTRiuFIWV54'),b=track('n61ULEU7CO0');
test('reordering while extraction is pending keeps metadata on the correct queue entry',async()=>{
 player.addMusic(a);player.addMusic(b);let resolve;pending=()=>new Promise(done=>{resolve=done;});
 const playing=player.playMusicIndex(0);player.moveMusic(0,1);resolve(response(a.id));await playing;pending=null;
 assert.equal(player.music.index,1);assert.equal(player.currentMusic().id,a.id);assert.deepEqual(player.music.queue.map(t=>t.id),[b.id,a.id]);assert.equal(player.music.status,'playing');
});
test('a canceled extraction cannot replace the newer playing track',async()=>{
 let resolve;pending=()=>new Promise(done=>{resolve=done;});const previous=player.playMusicIndex(1);pending=null;await player.playMusicIndex(0);resolve(response(a.id));await previous;
 assert.equal(player.currentMusic().id,b.id);assert.equal(player.music.status,'playing');
});
test('editing the YouTube queue does not interrupt radio playback',async()=>{
 await player.playMusicRadio({id:'radio',name:'Test radio',url:'https://example.com/radio'});await player.removeMusic(0);
 assert.equal(player.music.source,'radio');assert.equal(player.music.status,'playing');assert.equal(oldAudio.paused,false);
});
test('favorites and queue persist, and missing local audio leaves current playback alone',async()=>{
 player.favoriteMusic(a);await assert.rejects(()=>player.playMusicSaved(),/Choose a local audio file/);assert.equal(player.music.source,'radio');assert.equal(oldAudio.paused,false);
 let saved;for(let i=0;i<20;i++){saved=await setting('music-library-v1');if(saved?.favorites?.length)break;await new Promise(done=>setTimeout(done,10));}
 assert.equal(saved.favorites[0].id,a.id);assert.equal(saved.queue[0].id,a.id);player.clearMusicQueue();assert.equal(player.music.source,'radio');assert.equal(oldAudio.paused,false);player.stopMusic();
});
test('autoplay skips repeats, live streams and unavailable songs, then uses a playable mix result',async()=>{
 const c=track('09R8_2nJtjg'),live={...track('KRaWnd3LJfs'),live:true};
 await player.playMusic(a);
 const resolved=[];
 pending=input=>{
  if(input.action==='mix')return Response.json({tracks:[a,live,b,c]});
  resolved.push(input.id);
  return input.id===b.id?Response.json({error:'Unavailable'},{status:422}):response(input.id);
 };
 await player.nextMusic();
 assert.deepEqual(resolved,[b.id,c.id]);
 assert.equal(player.currentMusic().id,c.id);
 assert.equal(player.music.status,'playing');
 player.clearMusicQueue();pending=null;
});
test('a manual queue addition beats late recommendations and disabling autoplay stops at the end',async()=>{
 await player.playMusic(a);
 let finish;
 pending=input=>input.action==='mix'?new Promise(done=>{finish=done;}):response(input.id);
 const advance=player.nextMusic();
 player.addMusic(b);
 finish(Response.json({tracks:[track('09R8_2nJtjg')]}));
 await advance;
 assert.equal(player.currentMusic().id,b.id);
 await player.toggleAutoplay();
 await player.nextMusic();
 assert.equal(player.music.status,'ended');
 await player.toggleAutoplay();
 player.clearMusicQueue();pending=null;
});
test('search prepares two results immediately and shares the second extraction with play',async()=>{
 const ids=[];
 pending=input=>{
  if(input.action==='search')return Response.json({tracks:[a,b]});
  ids.push(input.id);return response(input.id);
 };
 await player.searchMusic('jazz');
 assert.deepEqual(ids,[a.id,b.id]);
 await player.playMusic(b);
 assert.deepEqual(ids,[a.id,b.id]);
 assert.equal(player.music.status,'playing');
 player.clearMusicQueue();pending=null;
});
test('third unique non-live result waits for capacity and reuses its buffer',async()=>{
 const c=track('09R8_2nJtjg'),ids=[];
 let release;
 pending=input=>{
  if(input.action==='search')return Response.json({tracks:[a,a,{...track('KRaWnd3LJfs'),live:true},b,c,track('abcdefghijk')]});
  ids.push(input.id);
  if(input.id===a.id)return new Promise(done=>{release=()=>done(response(a.id));});
  return response(input.id);
 };
 await player.searchMusic('night');
 assert.deepEqual(ids,[a.id,b.id]);
 await new Promise(done=>setImmediate(done));
 assert.deepEqual(ids,[a.id,b.id,c.id]);
 await player.playMusic(c);
 release();
 assert.deepEqual(ids,[a.id,b.id,c.id]);
 assert.equal(player.currentMusic().id,c.id);
 player.clearMusicQueue();pending=null;
});
test('a newer search prevents stale third-result work',async()=>{
 const ids=[],finish=[];
 pending=input=>{
  if(input.action==='search')return Response.json({tracks:input.query==='old'?[a,b,track('09R8_2nJtjg')]:[]});
  ids.push(input.id);
  return new Promise(done=>finish.push(()=>done(response(input.id))));
 };
 await player.searchMusic('old');
 await player.searchMusic('new');
 finish.forEach(done=>done());
 await new Promise(done=>setImmediate(done));
 assert.deepEqual(ids,[a.id,b.id]);
 pending=null;
});
test('clearing the queue cancels late autoplay results',async()=>{
 await player.playMusic(a);
 let finish;
 pending=()=>new Promise(done=>{finish=done;});
 const advance=player.nextMusic();
 player.clearMusicQueue();
 finish(Response.json({tracks:[b]}));
 await advance;
 assert.equal(player.music.queue.length,0);
 assert.equal(player.music.status,'idle');
 pending=null;
});

test('smart autoplay prefers the chosen genre and falls back to the local library',async()=>{
 const {dj}=await import('../js/dj.js');
 dj.genres=['Jazz'];
 const jazz={...track('abcdefghijk'),title:'Late jazz'};
 player.music.autoplay=true;
 pending=input=>input.action==='mix'?Response.json({tracks:[b,jazz]}):response(input.id);
 await player.playMusic(a);
 await player.nextMusic();
 assert.equal(player.currentMusic().id,jazz.id);
 player.clearMusicQueue();
 player.music.favorites=[b];
 pending=input=>input.action==='resolve'?response(input.id):Response.json({tracks:[]});
 await player.playMusic(a);
 await player.nextMusic();
 assert.equal(player.currentMusic().id,b.id);
 player.clearMusicQueue();pending=null;
});
test('queued audio survives search predictions and hands off without reloading',async()=>{
 player.clearMusicQueue();
 await player.playMusic(a);
 player.addMusic(b);
 const first=elements.get('windows-music-audio');
 const ids=[];
 pending=input=>{
  if(input.action==='search')return Response.json({tracks:[track('abcdefghijk')]});
  ids.push(input.id);return response(input.id);
 };
 first.currentTime=2;first.dispatchEvent(new Event('timeupdate'));
 await player.searchMusic('another search');
 await player.nextMusic();
 const second=elements.get('windows-music-audio');
 assert.notEqual(second,first);
 assert.equal(second.preload,'auto');
 assert.equal(player.currentMusic().id,b.id);
 assert.deepEqual(ids,[b.id,'abcdefghijk']);
 first.dispatchEvent(new Event('pause'));
 assert.equal(player.music.status,'playing');
 player.clearMusicQueue();pending=null;
});
test('timings distinguish search, play and automatic handoff with no stream tickets',async()=>{
 const {history,currentTiming,details}=await import('../js/music-timing.js');
 pending=input=>input.action==='search'?Response.json({tracks:[a]}):response(input.id);
 await player.searchMusic('a test');
 await player.playMusic(player.music.results[0]);
 assert.equal(history[0].kind,'Play');
 assert.equal(history[0].outcome,'Done');
 assert.equal(history[0].search,history[1]);
 assert.match(details(history[0]),/Search to playback/);
 assert.ok(history[0].resolved>=history[0].start);
 assert.ok(history[0].end>=history[0].resolved);
 player.addMusic(b);
 await player.nextMusic(true);
 assert.equal(history[0].kind,'Gap');
 assert.equal(currentTiming(),undefined);
 assert.ok(!JSON.stringify(history).includes('local-ticket'));
 player.clearMusicQueue();pending=null;
});
test('failed resolution leaves a failed measurement, not a running timer',async()=>{
 const {history,currentTiming}=await import('../js/music-timing.js');
 pending=()=>Response.json({error:'Unavailable'},{status:422});
 await player.playMusic(a);
 assert.equal(history[0].outcome,'Failed');
 assert.equal(currentTiming(),undefined);
 player.clearMusicQueue();pending=null;
});
test('readiness follows playable audio, failures and canceled search results',async()=>{
 const create=document.createElement,decks=[];
 document.createElement=()=>{const deck=new AudioStub();decks.push(deck);return deck;};
 pending=input=>input.action==='search'?Response.json({tracks:[a,b]}):response(input.id);
 try{
  await player.searchMusic('ready check');
  await new Promise(done=>setImmediate(done));
  const [first,second]=decks;
  first.readyState=2;
  assert.equal(player.trackReadiness(a.id),'loading');
  first.readyState=3;
  first.dispatchEvent(new Event('canplay'));
  assert.equal(player.trackReadiness(a.id),'ready');
  second.error=new Error('Failed');
  second.dispatchEvent(new Event('error'));
  assert.equal(player.trackReadiness(b.id),'idle');
  await player.playMusic(a);
  assert.equal(player.trackReadiness(a.id),'playing');
  player.clearMusicQueue();
  assert.equal(player.trackReadiness(a.id),'idle');
 }finally{document.createElement=create;pending=null;}
});
