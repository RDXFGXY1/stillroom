import {createInterface} from 'node:readline/promises';
import {stdin,stdout} from 'node:process';
const [operation,kind,uses='1',days='30']=process.argv.slice(2);
const base=process.env.TOGETHER_API_URL,token=process.env.TOGETHER_ADMIN_TOKEN;
if(!base||!token)throw new Error('Set TOGETHER_API_URL and TOGETHER_ADMIN_TOKEN in this terminal. Never commit them.');
const url=new URL(base);if(url.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(url.hostname))throw new Error('Use HTTPS for the server.');
let payload,path='/api/admin/keys';
if(operation==='key')payload={kind,uses:Number(uses),days:Number(days)};
else if(operation==='revoke')payload={revoke:kind};
else if(operation==='reset-password'){
 const rl=createInterface({input:stdin,output:stdout});console.log('Password input is visible in this terminal. Use an isolated terminal.');const password=await rl.question('New temporary password (12–72 UTF-8 bytes): ');rl.close();payload={username:kind,password};path='/api/admin/reset-password';
}else throw new Error('Usage: npm run admin -- key beta|activation [uses] [days], revoke <key-id>, or reset-password <username>');
const response=await fetch(url.origin+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.error);console.log(JSON.stringify(result,null,2));
