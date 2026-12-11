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
