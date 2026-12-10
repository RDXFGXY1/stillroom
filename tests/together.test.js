import test from 'node:test';
import assert from 'node:assert/strict';
import {BetaUnlock,sharedSeconds,inviteFromHash} from '../js/together-core.js';
import {controlRoom,roomSnapshot,password,body} from '../together-server/src/core.js';
const room=()=>({mode:'focus',focusMinutes:50,breakMinutes:10,remainingMs:3000000,endsAt:null,elapsedMs:0,startedAt:null,version:1});
test('secret entrance requires seven timely taps, exact modes and a continuous hold',()=>{
 const gate=new BetaUnlock();for(let i=0;i<6;i++)assert.equal(gate.click(i*100),false);assert.equal(gate.click(600),true);
 for(const mode of ['long','focus','short'])assert.equal(gate.mode(mode,1000),false);assert.equal(gate.mode('focus',1100),true);assert.equal(gate.hold(1200),true);assert.equal(gate.release(4200),true);assert.equal(gate.stage,'idle');
});
test('a slow sequence, wrong mode, short hold or expired hold does not unlock',()=>{
 const gate=new BetaUnlock();for(let i=0;i<7;i++)gate.click(i*1000);assert.equal(gate.stage,'idle');
 for(let i=0;i<7;i++)gate.click(10000+i*50);gate.mode('short',10500);assert.equal(gate.stage,'idle');
 for(let i=0;i<7;i++)gate.click(20000+i*50);for(const m of ['long','focus','short','focus'])gate.mode(m,20500);gate.hold(21000);assert.equal(gate.release(23999),false);
 for(let i=0;i<7;i++)gate.click(30000+i*50);gate.mode('long',50000);assert.equal(gate.stage,'idle');
});
test('shared countdown uses the server clock and remains correct after backgrounding',()=>{
 const r={...room(),endsAt:100000};assert.equal(sharedSeconds(r,2000,68000),30);assert.equal(sharedSeconds(r,2000,200000),0);
 const paused={...r,endsAt:null,remainingMs:28000};assert.equal(sharedSeconds(paused,2000,200000),28);
 assert.equal(sharedSeconds({...r,mode:'stopwatch',elapsedMs:5000,startedAt:10000},2000,13000),10);
});
test('room controls serialize by version and preserve elapsed time on pause',()=>{
 const started=controlRoom(room(),{action:'start',version:1},1000);assert.equal(started.endsAt,3001000);
 assert.throws(()=>controlRoom(started,{action:'pause',version:1},4000),e=>e.status===409);
 const paused=controlRoom(started,{action:'pause',version:2},4000);assert.equal(paused.remainingMs,2997000);assert.equal(paused.endsAt,null);
 const short=controlRoom(paused,{action:'mode',mode:'short',version:3},5000);assert.equal(short.remainingMs,600000);
 assert.equal(roomSnapshot({...short,endsAt:10},11).running,false);
});
test('invite parsing keeps room credentials out of unrelated routes and passwords never truncate',()=>{
 const token='bff3dd56-8f67-46ab-9078-ae9443667a90.'+'a'.repeat(64);assert.equal(inviteFromHash('#together/join/'+token),token);assert.equal(inviteFromHash('#timer/'+token),'');assert.equal(inviteFromHash('#together/join/<script>'),'');assert.throws(()=>password('é'.repeat(40)));assert.equal(password('a'.repeat(12)),'a'.repeat(12));
});
test('API bodies reject non-objects and enforce a byte limit on streamed requests',async()=>{
 const req=value=>new Request('https://test',{method:'POST',body:value});
 await assert.rejects(()=>body(req('null')),e=>e.status===400);
 await assert.rejects(()=>body(req('[]')),e=>e.status===400);
 await assert.rejects(()=>body(req(JSON.stringify({name:'é'.repeat(5000)}))),e=>e.status===413);
 assert.deepEqual(await body(req('{"name":"Lina"}')),{name:'Lina'});
});
