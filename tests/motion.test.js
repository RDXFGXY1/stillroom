import test from 'node:test';
import assert from 'node:assert/strict';
import {clockSeconds,shouldRollClock,digitReel} from '../js/motion-core.js';
import {renderMotionClock,finishClockMotion} from '../js/motion-clock.js';
import {exitDialog,playScreenMotion,initMotion} from '../js/motion.js';

test('only a mode or duration jump rolls the timer; ordinary ticks stay calm',()=>{
 assert.equal(clockSeconds('01:00:00'),3600);assert.equal(clockSeconds('120:00'),7200);
 for(const invalid of ['',null,'hello','00:99','1:02','00:00:99'])assert.equal(clockSeconds(invalid),null);
 assert.equal(shouldRollClock('25:00','24:59'),false);assert.equal(shouldRollClock('00:59','01:00'),false);
 assert.equal(shouldRollClock('25:00','05:00',true),true);assert.equal(shouldRollClock('24:59','25:00',true),true);
 assert.equal(shouldRollClock('24:10','25:00'),true);assert.equal(shouldRollClock(undefined,'25:00'),false);
 assert.equal(shouldRollClock('25:00','25:00',true),false);
});

test('reels complete full turns in either direction and always land on the true digit',()=>{
 for(let from=0;from<10;from++)for(let to=0;to<10;to++)for(const direction of [-1,1]){
  const reel=digitReel(from,to,3,direction);assert.equal(reel[0],from);assert.equal(reel.at(-1),to);assert.ok(reel.length>=21&&reel.length<=30);
  for(let i=1;i<reel.length;i++)assert.equal(reel[i],(reel[i-1]+direction+10)%10);
 }
 assert.throws(()=>digitReel('',5),TypeError);assert.throws(()=>digitReel(10,5),TypeError);
});

function mockDOM(t){
 const animations=[];let reduce=false;
 class Element{
  constructor(){this.children=[];this.dataset={};this.attrs=new Map();this.isConnected=true;}
  set textContent(value){this.text=String(value);this.children=[];}
  get textContent(){return this.children.length?this.children.map(child=>child.textContent).join(''):this.text||'';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.text='';this.children=[...children];}
  setAttribute(name,value){this.attrs.set(name,String(value));}
  hasAttribute(name){return this.attrs.has(name);}
  animate(frames,options){let resolve,reject;const animation={frames,options,finished:new Promise((a,b)=>{resolve=a;reject=b;}),cancelled:false,cancel(){this.cancelled=true;reject(new Error('cancelled'));},finish(){resolve();}};animations.push(animation);return animation;}
 }
 for(const [key,value] of Object.entries({document:{createElement:()=>new Element()},matchMedia:()=>({matches:reduce,addEventListener(){}})})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true});t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 }
 return {node:new Element(),animations,reduce(value){reduce=value;}};
}

test('timer updates cancel stale reels, preserve the secret colon and keep accessible time accurate',async t=>{
 const {node,animations}=mockDOM(t);
 renderMotionClock(node,'50:00',{secret:true});const face=node.children[0],colon=face.children[2];
 assert.ok(colon.attrs.has('data-beta-colon'));
 renderMotionClock(node,'10:00',{secret:true,from:'50:00'});
 assert.equal(animations.length,4);assert.equal(node.dataset.clockValue,'10:00');assert.equal(node.attrs.get('aria-label'),'10:00 remaining');
 // A rapid second mode change may happen before the first animation's completion callback.
 animations[0].finish();renderMotionClock(node,'00:00',{secret:true,from:'10:00'});
 renderMotionClock(node,'00:01',{secret:true,elapsed:true});
 for(const animation of animations)animation.finish();await Promise.resolve();
 assert.equal(node.children[0],face);assert.equal(face.children[2],colon);
 assert.equal(face.textContent,'00:01');assert.equal(node.dataset.clockValue,'00:01');assert.equal(node.attrs.get('aria-label'),'00:01 elapsed');
 assert.ok(animations.every(animation=>animation.cancelled));
});

test('reduced motion uses final digits immediately and can settle a running reel',async t=>{
 const dom=mockDOM(t);dom.reduce(true);renderMotionClock(dom.node,'05:00',{from:'25:00'});
 assert.equal(dom.animations.length,0);assert.equal(dom.node.children[0].textContent,'05:00');
 dom.reduce(false);renderMotionClock(dom.node,'25:00',{from:'05:00'});
 finishClockMotion({querySelectorAll:()=>[dom.node]});await Promise.resolve();
 assert.equal(dom.node.children[0].textContent,'25:00');assert.ok(dom.animations.every(animation=>animation.cancelled));
});

test('closing a dialog is idempotent and reduced motion never delays dismissal',t=>{
 const dom=mockDOM(t);dom.reduce(true);let closed=0;
 exitDialog(dom.node,()=>closed++);exitDialog(dom.node,()=>closed++);
 assert.equal(closed,1);assert.equal(dom.animations.length,0);
});


test('a presence rerender keeps the live reel node rather than cutting its animation short',t=>{
 const dom=mockDOM(t),clock=dom.node;clock.setAttribute('data-clock','');document.querySelector=()=>null;
 renderMotionClock(clock,'25:00',{secret:true});renderMotionClock(clock,'05:00',{secret:true,from:'25:00'});
 const replacement=document.createElement('div');replacement.dataset.clockValue='05:00';let retained=null;replacement.replaceWith=node=>{retained=node;};
 const root={querySelector:selector=>selector==='.clock'?replacement:null};
 playScreenMotion(root,{key:'timer//',clockNode:clock,clock:'05:00',mode:undefined},'timer//');
 assert.equal(retained,clock);assert.ok(dom.animations.length>0);assert.ok(dom.animations.every(animation=>!animation.cancelled));
});

test('dock resize handling keeps the fixed dock separate from timer tab positioning',t=>{
 const dom=mockDOM(t),classes=new Set(),handlers={};dom.reduce(true);let selection=null;
 const active={offsetLeft:90,offsetTop:8,offsetWidth:80,offsetHeight:44,getBoundingClientRect:()=>({width:80})};
 const dock={classList:{add:name=>classes.add(name)},querySelector:selector=>selector.startsWith(':scope')?selection:active,prepend(node){selection=node;}};
 document.body={classList:{add(){}}};document.addEventListener=()=>{};document.querySelector=selector=>selector==='.dock'?dock:null;
 document.createElement=()=>({style:{},setAttribute(){},getAnimations:()=>[]});
 const previousWindow=Object.getOwnPropertyDescriptor(globalThis,'window'),previousObserver=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');
 Object.defineProperty(globalThis,'window',{value:{addEventListener:(name,handler)=>handlers[name]=handler},configurable:true});
 Object.defineProperty(globalThis,'ResizeObserver',{value:class{constructor(callback){this.callback=callback;}observe(){this.callback();}},configurable:true});
 t.after(()=>{if(previousWindow)Object.defineProperty(globalThis,'window',previousWindow);else delete globalThis.window;if(previousObserver)Object.defineProperty(globalThis,'ResizeObserver',previousObserver);else delete globalThis.ResizeObserver;});
 initMotion();assert.ok(classes.has('motion-dock'));assert.equal(classes.has('motion-tabs'),false);
 active.offsetLeft=180;handlers.resize();assert.equal(selection.style.transform,'translate(180px,8px)');
});
