import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {readSceneStartup,writeSceneStartup} from '../js/scene-poster.js';

const boot=fs.readFileSync(new URL('../js/scene-boot.js',import.meta.url),'utf8');
const poster='data:image/jpeg;base64,YWJj';
function startup(saved){
  const properties=new Map(),root={dataset:{},style:{setProperty:(key,value)=>properties.set(key,value)}};
  vm.runInNewContext(boot,{document:{documentElement:root},localStorage:{getItem:()=>saved}});
  return{root,properties};
}
test('a selected video poster is installed in head before asynchronous startup',()=>{
  const {root,properties}=startup(JSON.stringify({scene:'local:my-video',poster,blur:5,dim:35}));
  assert.equal(root.dataset.sceneKind,'video');assert.equal(root.dataset.sceneReady,'false');
  assert.equal(properties.get('--scene-poster'),`url("${poster}")`);
  assert.equal(properties.get('--scene-blur'),'5px');assert.equal(properties.get('--scene-dim'),'0.35');
});
test('unknown or corrupted startup does not paint the default illustration',()=>{
  assert.equal(startup(null).root.dataset.sceneKind,'restoring');
  assert.equal(startup('{bad json').root.dataset.sceneKind,'restoring');
  assert.equal(startup(JSON.stringify({scene:'video',poster:'url(https://example.com)'})).properties.has('--scene-poster'),false);
});
test('the illustration appears immediately only when it is the selected scene',()=>{
  const {root,properties}=startup(JSON.stringify({scene:'',poster:''}));
  assert.equal(root.dataset.sceneKind,'illustration');assert.equal(properties.has('--scene-poster'),false);
});
test('cache failure is harmless and corrupt poster data is ignored',()=>{
  assert.doesNotThrow(()=>writeSceneStartup({scene:'video'},{setItem(){throw new Error('quota');}}));
  const saved=readSceneStartup({getItem:()=>JSON.stringify({scene:'video',poster:'not an image',blur:999,dim:-5})});
  assert.equal(saved.poster,'');assert.equal(saved.blur,24);assert.equal(saved.dim,0);
});
