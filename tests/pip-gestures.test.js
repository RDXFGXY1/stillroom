import test from 'node:test';
import assert from 'node:assert/strict';
import {loopGesture,shakeGesture} from '../js/pip-gestures.js';

test('a fast shake triggers once per ride in either direction',()=>{
  for(const sign of [1,-1]){
    const move=shakeGesture(200);
    const hits=[];
    for(let i=0;i<9;i++){
      for(let dx=20;dx<=100;dx+=20){
        if(move(200+sign*(i%2?100-dx:dx),i*150+dx))hits.push(i);
      }
    }
    assert.deepEqual(hits,[4]);
  }
});

test('carrying Pip steadily, slowly or with small jitters is safe',()=>{
  const straight=shakeGesture(0),slow=shakeGesture(0),small=shakeGesture(0);
  for(let i=0;i<20;i++){
    assert.equal(straight(i*60,i*25),false);
    assert.equal(slow(i%2*100,i*500),false);
    assert.equal(small(i%2*20,i*50),false);
  }
});

function circle({direction=1,radius=80,step=25}={}){
  return Array.from({length:41},(_,i)=>{
    const angle=direction*i*Math.PI/20;
    return [250+radius*Math.cos(angle),240+radius*.86*Math.sin(angle),step*i];
  });
}

test('Pip follows a loop in either direction, including after a straight approach',()=>{
  for(const direction of [1,-1]){
    const gesture=loopGesture();
    gesture.move(30,170,-50);
    assert.equal(circle({direction}).filter(p=>gesture.move(...p)).length,1);
  }
});

test('small, incomplete, slow and interrupted loops do not summon the parade',()=>{
  for(const path of [circle({radius:20}),circle().slice(0,32),circle({step:90})]){
    const gesture=loopGesture();
    assert.equal(path.some(p=>gesture.move(...p)),false);
  }
  const gesture=loopGesture(),path=circle();
  for(const [i,p] of path.entries()){
    if(i===20)gesture.reset();
    assert.equal(gesture.move(...p),false);
  }
});

test('the side-to-side wiggle stays separate from circles',()=>{
  const gesture=loopGesture();
  for(let i=0;i<60;i++)assert.equal(gesture.move(200+100*Math.cos(i/3),200+i*2,i*15),false);
});
