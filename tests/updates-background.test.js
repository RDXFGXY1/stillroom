import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {setting} from '../js/db.js';

test('the extension schedules checks, creates a release notification, and routes clicks to release notes',async t=>{
  const listeners={},alarms=new Map([['stillroom-updates',{periodInMinutes:360}]]),notices=[],createdTabs=[];
  const on=name=>({addListener:handler=>{listeners[name]=handler;}});
  let tabOpened;const opened=new Promise(resolve=>tabOpened=resolve);
  const chrome={
    runtime:{id:'stillroom-test',getURL:path=>'https://extension.test/'+path,getManifest:()=>({version:'2.1.0'}),sendMessage:async()=>{},onMessage:on('message')},
    alarms:{get:async id=>alarms.get(id),create:async(id,value)=>alarms.set(id,value),clear:async id=>alarms.delete(id),onAlarm:on('alarm')},
    notifications:{create:async(id,value)=>{notices.push({id,...value});return id;},onClicked:on('click'),onButtonClicked:on('button')},
    tabs:{query:async()=>[],create:async value=>{createdTabs.push(value);tabOpened();},update:async()=>{}},windows:{update:async()=>{}}
  };
  const fetcher=async url=>new Response(JSON.stringify(url.endsWith('update-config.json')?{repository:'RDXFGXY1/stillroom',enabled:true,checkIntervalMinutes:10}:{schema_version:1,version:'2.2.0',title:'New focus features',changes:['A new feature','A small fix'],release_url:'https://github.com/RDXFGXY1/stillroom/releases/tag/v2.2.0'}));
  const previousChrome=Object.getOwnPropertyDescriptor(globalThis,'chrome'),previousFetch=globalThis.fetch;
  Object.defineProperty(globalThis,'chrome',{value:chrome,writable:true,configurable:true});globalThis.fetch=fetcher;
  t.after(()=>{if(previousChrome)Object.defineProperty(globalThis,'chrome',previousChrome);else delete globalThis.chrome;globalThis.fetch=previousFetch;});
  const {configureUpdates}=await import('../js/updates-background.js');
  await configureUpdates();assert.equal(alarms.get('stillroom-updates').periodInMinutes,10);
  assert.equal(notices.length,1);assert.match(notices[0].title,/2\.2\.0/);assert.match(notices[0].message,/A new feature/);
  assert.equal(notices[0].buttons[0].title,'What’s new');
  assert.equal(listeners.message({type:'updates:get'},{id:'another-extension'},()=>assert.fail('Unexpected response')),undefined);
  const response=await new Promise(resolve=>listeners.message({type:'updates:configure',enabled:false},{id:'stillroom-test'},resolve));
  assert.equal(response.ok,true);assert.equal(response.status.config.enabled,false);assert.equal(alarms.has('stillroom-updates'),false);assert.equal(await setting('updates-enabled'),false);
  listeners.click('stillroom-update');await opened;assert.equal(createdTabs.length,1);assert.match(createdTabs[0].url,/index\.html\?updates=1#timer$/);
});
