import test from 'node:test';
import assert from 'node:assert/strict';
import {initFullscreen} from '../js/fullscreen.js';

test('pending native fullscreen never freezes the layout or rapid exit',async t=>{
  const classes=new Set(),properties=new Map(),handlers={};let animations=0,nativeRequests=0,snapshots=0;
  const body={dataset:{},append(){},classList:{contains:name=>classes.has(name),toggle(name,on){if(on)classes.add(name);else classes.delete(name);}}};
  const toggle={textContent:'Full screen',setAttribute:(key,value)=>properties.set(key,value),removeAttribute:key=>properties.delete(key),addEventListener:(type,handler)=>handlers[type]=handler};
  const clock={getBoundingClientRect:()=>classes.has('immersive')?{left:100,top:80,width:500,height:220}:{left:150,top:130,width:400,height:160},animate(frames,options){assert.equal(typeof options.easing,'string');animations++;return{finished:new Promise(()=>{}),cancel(){}};}};
  const ghost={...clock,style:{setProperty(){}},classList:{add(){}},setAttribute(){},removeAttribute(){},querySelectorAll:()=>[],remove(){}};
  const caption={...clock,cloneNode:()=>ghost};
  const document={body,fullscreenElement:null,documentElement:{requestFullscreen(){nativeRequests++;return new Promise(()=>{});}},getElementById:()=>toggle,querySelector:()=>({}),querySelectorAll:selector=>selector.startsWith('.clock')?[clock]:selector==='.fullscreen-session'&&classes.has('immersive')?[caption]:[],addEventListener(){},startViewTransition(){snapshots++;throw new Error('Snapshot transitions must not be used.');}};
  const window={addEventListener(){}};
  for(const [key,value] of Object.entries({document,window,getComputedStyle:()=>({display:'block',opacity:'1'}),matchMedia:()=>({matches:false}),requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout:()=>1,clearTimeout(){}})){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
  }
  const change=initFullscreen(async()=>{});
  const entering=change(true);
  assert.equal(classes.has('immersive'),true);assert.equal(toggle.textContent,'Exit full screen (Esc)');
  assert.ok(animations>0);assert.equal(nativeRequests,1);assert.equal(snapshots,0);
  await change(false);
  assert.equal(classes.has('immersive'),false);assert.equal(toggle.textContent,'Full screen');
  await entering;
});
