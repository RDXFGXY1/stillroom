import test from 'node:test';
import assert from 'node:assert/strict';
import {milestones,winsSince,walkingLane,chatSpot} from '../js/pip-wins.js';

test('quick chat fits next to session controls and stays on screen on small devices',()=>{
  const lane={start:388,length:710};
  const controls=[{left:555,right:885}];
  for(const origin of [399,587,750,1000]){
    const {x,left}=chatSpot(1440,332,64,origin,lane,controls);
    assert.ok(left+332<555||left>885);
    assert.ok(x>=388&&x<=1098&&x+32>left&&x+32<left+332);
  }
  assert.deepEqual(chatSpot(320,302,44,42,{start:8,length:90},[{left:60,right:260}]),{x:42,left:9});
});

const start={mode:'focus',endAt:5000,completed:3};
const todo={id:'a',title:'Practice',status:'todo'};
const done={...todo,status:'done'};
const end={mode:'short',endAt:null,completed:4};

test('only a new transition to done counts, including the final step of a task',()=>{
  const before=milestones([todo],start);
  assert.deepEqual(winsSince(before,[done],start,4000),{count:1,title:'Practice',focused:false});
  assert.equal(winsSince(before,[{...done,id:'imported'}],start,4000),null);
  assert.equal(winsSince(milestones([done],end),[done],end,6000),null);
  assert.equal(winsSince(milestones([done],end),[todo],end,6000),null);
});

test('a completed focus session and its linked task produce one combined reaction',()=>{
  const before=milestones([todo],start);
  assert.deepEqual(winsSince(before,[done],end,5100),{count:1,title:'Practice',focused:true});
  assert.deepEqual(winsSince(before,[todo],end,5100),{count:0,title:'',focused:true});
  assert.equal(winsSince(before,[todo],{...end,completed:3},5100),null);
  assert.equal(winsSince(before,[todo],{...start,endAt:null},5100),null);
  assert.equal(winsSince(milestones([],{...start,mode:'long'}),[],end,6000),null);
});

test('Pip walks in free space and stays away when there is no room',()=>{
  const rect=(left,right,bottom=590)=>({left,right,top:bottom-60,bottom,width:right-left,height:60});
  assert.deepEqual(walkingLane(980,600,64,[rect(750,980),rect(0,250),rect(350,690,440)]),
    {start:260,length:416,y:526});
  assert.equal(walkingLane(320,600,44,[rect(0,130),rect(152,320)]),undefined);
});
