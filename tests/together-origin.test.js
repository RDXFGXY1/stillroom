import test from 'node:test';
import assert from 'node:assert/strict';
import {allowedOrigin} from '../together-server/src/origin.js';

test('desktop and extension clients retain authentication boundaries and cannot use extension owner routes',()=>{
 const env={ALLOWED_ORIGINS:'https://rdxfgxy1.github.io,http://127.0.0.1:4174',ALLOW_EXTENSION_ORIGINS:'true'};
 const extension='chrome-extension://abcdefghijklmnopabcdefghijklmnop';
 assert.equal(allowedOrigin(null,env),true);assert.equal(allowedOrigin('http://127.0.0.1:4174',env),true);
 assert.equal(allowedOrigin(extension,env),true);assert.equal(allowedOrigin(extension,env,{owner:true}),false);
 assert.equal(allowedOrigin(extension,{...env,ALLOW_EXTENSION_ORIGINS:'false'}),false);
 for(const origin of ['null','https://evil.example','chrome-extension://short','chrome-extension://abcdefghijklmnopabcdefghijklmnop.evil.example','chrome-extension://abcdefghijklmnopabcdefghijklmnop/','chrome-extension://zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz','http://localhost:9999'])assert.equal(allowedOrigin(origin,env),false,origin);
});

test('production Together accepts the custom domain, Pages, Windows and preview origins for clients only',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {vars}=JSON.parse(await readFile(new URL('../together-server/wrangler.jsonc',import.meta.url),'utf8'));
 for(const origin of ['https://stillroom.nullstudio.org','https://stillroom-bey.pages.dev','http://stillroom.localhost:4175','http://localhost:8000','http://127.0.0.1:8000']){
  assert.equal(allowedOrigin(origin,vars),true);
  assert.equal(allowedOrigin(origin,vars,{owner:true}),false);
 }
 for(const origin of ['https://nullstudio.org','https://stillroom.nullstudio.org.example','http://stillroom.localhost:4176','http://stillroom.localhost.example:4175','http://localhost:8001'])assert.equal(allowedOrigin(origin,vars),false);
});
