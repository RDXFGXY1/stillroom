import { DiscordSDK } from '@discord/embedded-app-sdk';

const appId='1584285450447622186';
const sdk=new DiscordSDK(appId);

export async function join(api){
 let timeout;
 try{
  await Promise.race([sdk.ready(),new Promise((_,reject)=>{
   timeout=setTimeout(()=>reject(new Error('Discord did not respond.')),12000);
  })]);
 }finally{clearTimeout(timeout);}
 return api('/session',{accessToken:await authorize(api,['identify']),instance:sdk.instanceId},false);
}

async function authorize(api,scope){
 const {code}=await sdk.commands.authorize({
  client_id:appId,response_type:'code',state:crypto.randomUUID(),prompt:'none',scope
 });
 const {access_token}=await api('/token',{code},false);
 const auth=await sdk.commands.authenticate({access_token});
 if(!auth)throw new Error('Please allow Discord sign-in to join your friends.');
 return access_token;
}

import {social} from './social.js';
async function requestFriends(api){
 await authorize(api,['identify','relationships.read']);
 const {relationships}=await sdk.commands.getRelationships();
 return relationships.filter(r=>r.type===1&&!r.user.bot).map(({user})=>({
  id:user.id,name:user.global_name||user.username,username:user.username
 })).sort((a,b)=>a.name.localeCompare(b.name));
}
export function openSocial(ui,api,initial,session){
 social(sdk,ui,api,requestFriends,initial,session);
}
