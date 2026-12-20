import {digest, requireValue, text} from './core.js';

export const applicationId='1584285450447622186';
export const activityOrigin='https://'+applicationId+'.discordsays.com';
const api='https://discord.com/api/v10';

async function discord(path, options, message) {
 const response=await fetch(api+path,{...options,redirect:'manual',signal:AbortSignal.timeout(7000)});
 requireValue(response.status<500,503,'Discord is reconnecting.');
 requireValue(response.status!==429,429,'Discord is busy. Try again in a minute.');
 requireValue(response.ok,403,message);
 return response.json();
}

export async function exchange(env, code) {
 requireValue(env.DISCORD_CLIENT_SECRET && env.DISCORD_BOT_TOKEN,503,'Discord sign-in is not configured yet.');
 requireValue(typeof code==='string' && code.length>0 && code.length<=512,400,'Missing Discord code.');
 const result=await discord('/oauth2/token',{method:'POST',body:new URLSearchParams({
  client_id:applicationId,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code
 })},'Please launch Stillroom again in Discord.');
 requireValue(result.access_token && result.scope?.split(' ').includes('identify') && result.scope.split(' ').every(s=>s==='identify'),403,'Unexpected Discord permissions.');
 return {access_token:result.access_token};
}

export async function participants(env, instance) {
 requireValue(typeof instance==='string' && /^[a-zA-Z0-9_-]{1,160}$/.test(instance),400,'Invalid Activity.');
 requireValue(env.DISCORD_BOT_TOKEN,503,'Discord rooms are not configured yet.');
 const result=await discord('/applications/'+applicationId+'/activity-instances/'+instance,
  {headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN}},'Reopen this Activity in Discord.');
 requireValue(result.application_id===applicationId && result.instance_id===instance && Array.isArray(result.users),403,'Unknown Discord Activity.');
 const guild=result.location?.guild_id;
 return {ids:result.users,guild:/^\d{15,21}$/.test(guild)?guild:null};
}

export async function identity(env, token, instance) {
 requireValue(typeof token==='string' && /^[a-zA-Z0-9._-]{1,512}$/.test(token),401,'Sign in with Discord.');
 const auth=await discord('/oauth2/@me',{headers:{Authorization:'Bearer '+token}},'Sign in again with Discord.');
 const user=auth.user;
 requireValue(auth.application?.id===applicationId && auth.scopes?.includes('identify') && /^\d{15,21}$/.test(user?.id),403,'Invalid Discord identity.');
 const {ids:users,guild}=await participants(env,instance);
 requireValue(users.includes(user.id),403,'Join this Activity in Discord first.');
 const hash=await digest('discord:'+instance);
 const roomId=[hash.slice(0,8),hash.slice(8,12),'4'+hash.slice(13,16),'8'+hash.slice(17,20),hash.slice(20,32)].join('-');
 return {discordId:user.id,name:text(user.global_name||user.username,40)||'Study buddy',roomId,instance,guild};
}

export function authorizeRoom(session, activity, pathname) {
 requireValue(!!session.activityRoom===activity,403,'This session belongs to a different workspace.');
 if(activity) {
  const match=/^\/api\/rooms\/([^/]+)(?:\/(control|socket-ticket|leave|rank|account|social))?$/.exec(pathname);
  requireValue(match && match[1]===session.activityRoom,403,'Stay in your Discord room.');
 }
}
