import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_TIMER,advanceRound,roundDone,breakLength} from '../js/timer-core.js';

test('four focus periods use the chosen break and return to a clean set',()=>{
  for(const [minutes,preset,rest] of [[15,'15',10],[25,'25',5],[50,'50',10],[32,'custom',7]]){
    const t={...DEFAULT_TIMER,focusMinutes:minutes,preset,breakMinutes:7};
    for(let i=0;i<4;i++){
      assert.equal(t.round,i);
      advanceRound(t,true);
      assert.equal(t.mode,'short');
      assert.equal(t.remaining,rest*60);
      assert.ok(roundDone(t,i));
      advanceRound(t,true);
      if(i===3){
        assert.equal(t.mode,'long');
        assert.equal(t.remaining,1800);
        assert.equal(t.finishedRounds,15);
        advanceRound(t,true);
      }
      assert.equal(t.mode,'focus');
      assert.equal(t.remaining,minutes*60);
    }
    assert.equal(t.finishedRounds,0);
    assert.equal(t.round,0);
  }
});
test('skipping never earns a check, and a selected round can finish out of order',()=>{
  const t={...DEFAULT_TIMER,round:2};
  advanceRound(t,true);
  advanceRound(t,false);
  assert.equal(t.round,3);
  advanceRound(t,false);
  advanceRound(t,true);
  assert.equal(t.round,0);
  assert.ok(!roundDone(t,3));
  for(let i=0;i<2;i++){advanceRound(t,true);advanceRound(t,true);}
  assert.equal(t.round,3);
});
test('old saved plans keep their break length without slot metadata',()=>{
  const t={mode:'focus',preset:'custom',focusMinutes:35,completed:7};
  assert.equal(breakLength(t),7);
  advanceRound(t,true);
  assert.equal(t.remaining,420);
  assert.ok(roundDone(t,0));
  advanceRound(t,true);
  assert.equal(t.round,1);
});
