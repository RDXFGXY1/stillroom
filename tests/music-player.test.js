import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {setting} from '../js/db.js';

class AudioStub extends EventTarget {
 constructor(){super();this.paused=true;this.attrs=new Map();this.volume=.45;this.currentTime=0;this.duration=300;}
 set src(value){this.attrs.set('src',value);} get src(){return this.attrs.get('src')||'';}
 hasAttribute(key){return this.attrs.has(key);} removeAttribute(key){this.attrs.delete(key);} load(){}
 async play(){this.paused=false;this.dispatchEvent(new Event('playing'));}
 pause(){this.paused=true;this.dispatchEvent(new Event('pause'));}
}
const inert=()=>({textContent:'',hidden:false,style:{},classList:{add(){},toggle(){}},replaceChildren(){}});
const oldAudio=new AudioStub(),elements=new Map([['audio-player',oldAudio],['youtube-player',inert()],['now-playing',inert()],['now-playing-label',inert()],['now-playing-toggle',{...inert(),addEventListener(){}}]]);
globalThis.location={protocol:'http:',hostname:'127.0.0.1'};
globalThis.document={createElement:()=>new AudioStub(),getElementById:id=>elements.get(id),querySelector:()=>null,addEventListener(){},body:{append(){},classList:{add(){}}}};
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
