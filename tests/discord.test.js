import test from 'node:test';
import assert from 'node:assert/strict';
import {discordTimer,discordPreview} from '../js/discord-core.js';

test('Discord timer payload excludes task, note, and module data',()=>{
  assert.deepEqual(discordTimer({mode:'focus',endAt:1800000000000,taskId:'secret',moduleId:'private',note:'private'}),{mode:'focus',running:true,end_at:1800000000000,started_at:0});
});
test('Discord stopwatch includes earlier elapsed segments when resumed',()=>{
  assert.deepEqual(discordTimer({mode:'stopwatch',stopwatchStartedAt:1800000000000,stopwatchElapsed:60000,endAt:123}),{mode:'stopwatch',running:true,end_at:0,started_at:1799999940000});
});
test('Paused presence has no running timestamp for any timer mode',()=>{
  for(const mode of ['focus','short','long','stopwatch']){
    assert.deepEqual(discordTimer({mode,stopwatchElapsed:60000}),{mode,running:false,end_at:0,started_at:0});
    assert.equal(discordPreview({mode}).state,'Paused');
  }
});
test('Presence preview covers focus, both breaks, and stopwatch',()=>{
  assert.deepEqual(discordPreview({mode:'focus',endAt:123}),{details:'Focus session',state:'Time to focus'});
  assert.equal(discordPreview({mode:'short',endAt:123}).details,'Short break');
  assert.equal(discordPreview({mode:'long',endAt:123}).state,'Taking a breather');
  assert.equal(discordPreview({mode:'stopwatch',stopwatchStartedAt:123}).state,'Finding my flow');
});
