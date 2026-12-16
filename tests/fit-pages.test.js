import test from 'node:test';
import assert from 'node:assert/strict';
import {pageRange} from '../js/fit-pages.js';

test('empty and single-page lists have no extra pages',()=>{
  assert.deepEqual(pageRange(0,0,0),{page:0,pages:1,start:0,end:0});
  assert.deepEqual(pageRange(8,8,0),{page:0,pages:1,start:0,end:8});
});

test('resizing keeps the anchored track in view and removing the last item backs up a page',()=>{
  assert.deepEqual(pageRange(39,6,13),{page:2,pages:7,start:12,end:18});
  assert.deepEqual(pageRange(39,10,12),{page:1,pages:4,start:10,end:20});
  assert.deepEqual(pageRange(12,6,12),{page:1,pages:2,start:6,end:12});
});

test('each track appears once across pages, even with a partial last page',()=>{
  for(const size of [1,3,4,6,10,20]){
    const items=Array.from({length:39},(_,i)=>i),seen=[];
    for(let anchor=0;anchor<items.length;anchor+=size){
      const {start,end}=pageRange(items.length,size,anchor);
      seen.push(...items.slice(start,end));
    }
    assert.deepEqual(seen,items);
  }
});
