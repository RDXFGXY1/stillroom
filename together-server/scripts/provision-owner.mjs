import fs from 'node:fs';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const base=new URL(process.argv[2]||'');
if(base.protocol!=='https:'||!base.hostname.endsWith('.workers.dev'))throw new Error('Provide the deployed HTTPS workers.dev origin.');
const file=new URL('../.owner.json',import.meta.url);
const owner=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{apiBase:base.origin,adminToken:crypto.randomBytes(32).toString('hex')};
if(owner.apiBase!==base.origin)throw new Error('This local owner credential belongs to a different server.');
const result=spawnSync(process.execPath,['node_modules/wrangler/bin/wrangler.js','secret','put','ADMIN_TOKEN'],{cwd:fileURLToPath(new URL('..',import.meta.url)),input:owner.adminToken+'\n',encoding:'utf8',timeout:120000});
if(result.status!==0){console.error((result.stderr||result.stdout||'Secret upload failed.').replaceAll(owner.adminToken,'[hidden]'));process.exit(1);}
fs.writeFileSync(file,JSON.stringify(owner,null,2)+'\n',{mode:0o600});
console.log('Production owner secret installed. Credentials saved only in the ignored .owner.json file.');
