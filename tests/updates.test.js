import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,updateConfig,validateRelease,fetchRelease,createUpdateChecker,MAX_FEED_BYTES} from '../js/updates-core.js';
const config=updateConfig({repository:'RDXFGXY1/stillroom',branch:'main',path:'update.json',checkIntervalMinutes:10});
const release=(version='2.2.0')=>({schema_version:1,version,title:'A calmer workspace',changes:['A new focus feature','Better notes'],release_url:'https://github.com/RDXFGXY1/stillroom/releases/tag/v'+version});
function harness(options={}){
  let saved={},clock=100000000,installed='2.1.0',feed=release(),fail=false,calls=0;const notices=[],broadcasts=[];
  const deps={loadConfig:async()=>({...config,enabled:options.enabled!==false}),readState:async()=>structuredClone(saved),saveState:async value=>{saved=structuredClone(value);},getVersion:()=>installed,now:()=>clock,notify:async value=>notices.push(value),broadcast:async value=>broadcasts.push(value),fetcher:async(url,request)=>{calls++;assert.equal(url,config.feedUrl);assert.equal(request.credentials,'omit');assert.equal(request.cache,'no-store');if(fail)throw new TypeError('Offline');return new Response(JSON.stringify(feed));}};
  return{checker:createUpdateChecker(deps),deps,notices,broadcasts,get calls(){return calls;},advance(ms){clock+=ms;},setFeed(value){feed=value;},offline(){fail=true;},upgrade(version){installed=version;}};
}
test('versions compare numerically, pad missing parts, and reject malformed values',()=>{
  assert.equal(compareVersions('2.10.0','2.9.9'),1);assert.equal(compareVersions('2.1','2.1.0.0'),0);assert.equal(compareVersions('v2.1.1','2.1.0'),1);assert.equal(compareVersions('2.0.9','2.1'),-1);
  for(const version of ['latest','2.2.0-beta','2..0','2.65536','Infinity',2])assert.throws(()=>compareVersions(version,'2.1.0'));
});
test('feed configuration only produces an HTTPS GitHub raw URL',()=>{
  assert.equal(config.feedUrl,'https://raw.githubusercontent.com/RDXFGXY1/stillroom/main/update.json');
  assert.throws(()=>updateConfig({repository:'https://evil.test'}));assert.throws(()=>updateConfig({repository:'owner/repo',path:'../private'}));assert.equal(updateConfig({repository:'a/b',checkIntervalMinutes:0}).checkIntervalMinutes,10);
  assert.equal(updateConfig({repository:'a/b',checkIntervalHours:6}).checkIntervalMinutes,360);
});
test('release notes stay plain text, and external or executable update links are rejected',()=>{
  const value=validateRelease({...release(),changes:['<img src=x onerror=alert(1)>']},config);assert.equal(value.changes[0],'<img src=x onerror=alert(1)>');
  for(const link of ['javascript:alert(1)','https://evil.test/update.zip','https://github.com/other/repo/releases','https://github.com/RDXFGXY1/stillroom-spoof/releases'])assert.throws(()=>validateRelease({...release(),download_url:link},config));
  assert.throws(()=>validateRelease({...release(),changes:[]},config));assert.throws(()=>validateRelease({...release(),schema_version:99},config));
});
test('a newer release notifies once, including across worker restarts',async()=>{
  const h=harness();let status=await h.checker.check();assert.equal(status.available,true);assert.equal(status.latest.changes.length,2);assert.equal(h.notices.length,1);
  await h.checker.check({force:true});const restarted=createUpdateChecker(h.deps);await restarted.check({force:true});assert.equal(h.notices.length,1);
  h.setFeed(release('2.3.0'));await restarted.check({force:true});assert.equal(h.notices.length,2);
  h.setFeed(release('2.2.0'));await restarted.check({force:true});assert.equal(h.notices.length,2);
});
test('equal and older releases do not produce false update notices',async()=>{
  const h=harness();h.setFeed(release('2.1.0'));assert.equal((await h.checker.check()).available,false);h.setFeed(release('2.0.9'));assert.equal((await h.checker.check({force:true})).available,false);assert.equal(h.notices.length,0);
});
test('startup checks are throttled, manual checks bypass the interval, and concurrent checks coalesce',async()=>{
  const h=harness();await Promise.all([h.checker.check(),h.checker.check({force:true})]);assert.equal(h.calls,1);await h.checker.check();assert.equal(h.calls,1);await h.checker.check({force:true});assert.equal(h.calls,2);h.advance(599999);await h.checker.check();assert.equal(h.calls,2);h.advance(1);await h.checker.check();assert.equal(h.calls,3);
});
test('offline checks preserve the last valid notes and dismissing silences only that version',async()=>{
  const h=harness();await h.checker.check();await h.checker.dismiss();h.offline();const status=await h.checker.check({force:true});assert.equal(status.latest.version,'2.2.0');assert.match(status.error,/Offline/);assert.equal(status.dismissedVersion,'2.2.0');assert.equal(h.notices.length,1);
  const next=harness();await next.checker.check();await next.checker.dismiss();next.setFeed(release('2.3.0'));await next.checker.check({force:true});assert.equal(next.notices.length,2);
});
test('automatic checks can be disabled without disabling Check now',async()=>{
  const h=harness({enabled:false});await h.checker.check({scheduled:true});await h.checker.check();assert.equal(h.calls,0);await h.checker.check({force:true});assert.equal(h.calls,1);
});
test('an installed upgrade clears the available state without notifying again',async()=>{
  const h=harness();await h.checker.check();h.upgrade('2.2.0');assert.equal((await h.checker.status()).available,false);await h.checker.check({force:true});assert.equal(h.notices.length,1);
});
test('bad JSON, private feeds, and oversized responses are rejected',async()=>{
  await assert.rejects(fetchRelease(config,async()=>new Response('{bad json')),/invalid JSON/);
  await assert.rejects(fetchRelease(config,async()=>new Response('',{status:404})),/private/);
  await assert.rejects(fetchRelease(config,async()=>new Response('x'.repeat(MAX_FEED_BYTES+1))),/too large/);
});
