import test from 'node:test';
import assert from 'node:assert/strict';
import {musicTrack,musicLibrary,moveMusicQueue,removeMusicQueue,musicTime,musicTitle} from '../js/music-core.js';
const a={id:'lTRiuFIWV54',title:'A',artist:'Artist',duration:60,qid:'a'},b={...a,id:'n61ULEU7CO0',title:'B',qid:'b'},c={...a,id:'amfWIRasxtI',title:'C',qid:'c'};
test('music recovery bounds and sanitizes the library without storing stream URLs',()=>{
 const saved=musicLibrary({queue:[{...a,url:'https://private.invalid',thumbnail:'javascript:evil'},b],favorites:[a,a,{id:'unsafe'},{...c,name:'legacy',duration:Infinity}],index:1,position:24});
 assert.equal(saved.queue.length,2);assert.equal(saved.favorites.length,2);assert.equal(saved.position,24);assert.equal(saved.queue[0].url,undefined);assert.match(saved.queue[0].thumbnail,/^https:\/\/i.ytimg.com/);assert.equal(saved.favorites[1].duration,0);
 assert.equal(musicLibrary({queue:[a],index:9,position:50}).index,-1);assert.equal(musicLibrary({queue:Array(250).fill(a)}).queue.length,200);assert.throws(()=>musicTrack({id:'../unsafe'}));
 assert.equal(new Set(musicLibrary({queue:Array(3).fill(a)}).queue.map(track=>track.qid)).size,3);
 assert.equal(musicTrack({id:a.id,name:'Saved YouTube favorite'}).title,'Saved YouTube favorite');
});
test('moving the queue retains the playing entry even when duplicate tracks exist',()=>{const queue=[a,b,{...a,qid:'again'},c];const moved=moveMusicQueue(queue,0,3,2);assert.deepEqual(moved.queue.map(t=>t.qid),['b','again','c','a']);assert.equal(moved.index,1);assert.deepEqual(queue.map(t=>t.qid),['a','b','again','c']);assert.equal(moveMusicQueue(queue,-1,0,2).index,2);});
test('removing tracks retains playback or chooses the next available entry',()=>{let result=removeMusicQueue([a,b,c],0,1);assert.equal(result.index,0);assert.equal(result.removedCurrent,false);result=removeMusicQueue([a,b,c],1,1);assert.equal(result.queue[result.index].qid,'c');assert.equal(result.removedCurrent,true);assert.equal(removeMusicQueue([a],0,0).index,-1);assert.equal(removeMusicQueue([a,b,c],2,2).index,1);});
test('music time is stable for live streams, hours and invalid durations',()=>{assert.equal(musicTime(Infinity),'0:00');assert.equal(musicTime(-5),'0:00');assert.equal(musicTime(65),'1:05');assert.equal(musicTime(3674),'1:01:14');});

test('live display titles omit extractor timestamps while regular song titles stay intact',()=>{
 assert.equal(musicTitle({title:'Quiet radio 2026-12-14 20:58',live:true}),'Quiet radio');
 assert.equal(musicTitle({title:'A song 2026-12-14 20:58',live:false}),'A song 2026-12-14 20:58');
});
