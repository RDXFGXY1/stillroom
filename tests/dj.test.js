import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {preferences,rankMusic,dj,saveDJ,initDJ} from '../js/dj.js';
import {initListening,clearHistory} from '../js/listening.js';
import {audioEvents} from '../js/audio.js';
import {setting} from '../js/db.js';

test('genre continuity, preferred artists and repeat avoidance are local and stable',()=>{
 const jazz={id:'a',title:'Cafe jazz'},piano={id:'b',title:'Soft piano',artist:'Two'},other={id:'c',title:'Other'};
 const list=[other,jazz,piano];
 const profile={genres:['Jazz'],artists:[],recent:[]};
 assert.equal(rankMusic(list,{},[],profile,12)[0],jazz);
 assert.equal(rankMusic(list,piano,[],profile,12)[0],piano);
 profile.artists=['Two'];
 assert.equal(rankMusic(list,{},[],profile,12)[0],piano);
 profile.recent=[{track:piano}];
 assert.equal(rankMusic(list,{},[],profile,12)[0],jazz);
 assert.deepEqual(list,[other,jazz,piano]);
});
test('Pip remembers valid preferences and limits, pauses and clears device history',async t=>{
 globalThis.document={getElementById:()=>null};
 t.after(()=>delete globalThis.document);
 await saveDJ({genres:['Jazz','Jazz','wrong'],artists:[' Bird ','Bird']});
 assert.deepEqual(preferences(await setting('pip-dj')),{artists:['Bird'],genres:['Jazz'],remember:true});
 await initListening();
 const select=i=>audioEvents.dispatchEvent(new CustomEvent('video-selected',{detail:{id:String(i).padStart(11,'0'),name:'Song '+i}}));
 for(let i=0;i<42;i++)select(i);
 select(40);
 assert.equal(dj.recent.length,40);
 assert.equal(dj.recent[0].track.title,'Song 40');
 await saveDJ({...dj,remember:false});
 await initDJ();
 select(42);
 assert.equal(dj.recent[0].track.title,'Song 40');
 await clearHistory();
 assert.deepEqual(await setting('listening-recent'),[]);
 assert.equal(dj.remember,false);
});
