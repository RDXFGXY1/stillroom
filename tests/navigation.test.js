import test from 'node:test';
import assert from 'node:assert/strict';
import {viewPresentation,navigationKey,syncNavigation} from '../js/navigation.js';

test('workspace background treatment excludes both personal and shared timers',()=>{
 assert.equal(viewPresentation({name:'timer'}).timer,true);
 assert.equal(viewPresentation({name:'together',id:'room'}).timer,true);
 for(const name of ['planner','modules','module','tasks','notes','journal','stats','sounds','scenes','inventory','import','together'])assert.equal(viewPresentation({name}).timer,false,name);
 assert.equal(viewPresentation({name:'journal'}).title,'Journal');
 assert.equal(viewPresentation({name:'pip'}).title,'Pip');
 assert.equal(viewPresentation({name:'inventory'}).title,'Files & archive');
 assert.equal(navigationKey('solo-timer-dock','#together/room/123'),'timer');
 assert.equal(navigationKey('together-dock','#together'),'together');
});

test('icon links retain accessible names, stable tooltips, and late-created Rooms links',t=>{
 class Element{
  constructor(){this.children=[];this.dataset={};this.attrs=new Map();this.classList={add(){}};}
  setAttribute(key,value){this.attrs.set(key,value);}removeAttribute(key){this.attrs.delete(key);}
  append(child){this.children.push(child);}replaceChildren(...children){this.children=children;}
 }
 const timer=Object.assign(new Element(),{id:'solo-timer-dock',hash:'#timer'}),notes=Object.assign(new Element(),{id:'',hash:'#notes'}),journal=Object.assign(new Element(),{id:'',hash:'#journal'}),links=[timer,notes,journal];
 const dock=Object.assign(new Element(),{hidden:true,querySelectorAll:()=>links});
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{querySelector:()=>dock,createElementNS:()=>new Element(),createElement:()=>new Element()},configurable:true});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,'document',previous);else delete globalThis.document;});
 syncNavigation();assert.equal(dock.hidden,false);assert.equal(journal.attrs.get('aria-label'),'Journal');assert.equal(notes.attrs.get('aria-label'),'Notes');assert.equal(notes.children[1].textContent,'Show notes');assert.equal(notes.children[1].attrs.get('role'),'tooltip');
 const oldIcon=timer.children[0];timer.hash='#together/room/123';
 const rooms=Object.assign(new Element(),{id:'together-dock',hash:'#together'});links.unshift(rooms);syncNavigation();
 assert.equal(timer.children[0],oldIcon);assert.equal(timer.attrs.get('aria-label'),'Timer');assert.equal(rooms.attrs.get('aria-label'),'Rooms');assert.equal(rooms.children.length,2);
});

test('main pages fill the desk while personal organizers stay in windows',()=>{
 for(const name of ['planner','modules','module','import','journal','stats','sounds','scenes','pip']){
  assert.equal(viewPresentation({name}).full,true,name);
  assert.equal(viewPresentation({name}).floating,false,name);
 }
 for(const name of ['notes','tasks']){
  assert.equal(viewPresentation({name}).floating,true,name);
  assert.equal(viewPresentation({name}).full,false,name);
 }
 for(const name of ['timer','together','inventory'])assert.equal(viewPresentation({name}).full,false,name);
});
