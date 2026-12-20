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
export function openSocial(ui,api,initial,session){
 social(sdk,ui,api,initial,session);
}

// Local, opt-in ambience. The host only shares a preset name.
let audio,filter,swell,volume;
export function sound(preset){
 if(!audio)return;
 const t=audio.currentTime;
 filter.frequency.setTargetAtTime(preset==='rain'?2800:560,t,.25);
 swell.gain.setTargetAtTime(preset==='waves'?.09:0,t,.3);
 volume.gain.setTargetAtTime(preset==='rain'?.055:preset==='waves'?.15:0,t,.18);
}
export function mute(){
 audio?.close().catch(()=>{});
 audio=null;
}
export function listening(){return !!audio;}
export async function listen(preset){
 if(audio){mute();return;}
 audio=new AudioContext();
 try{
  await audio.resume();
  const buffer=audio.createBuffer(1,audio.sampleRate*4,audio.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const source=audio.createBufferSource();
  source.buffer=buffer;source.loop=true;
  filter=audio.createBiquadFilter();
  const wave=audio.createOscillator();
  volume=audio.createGain();volume.gain.value=0;
  swell=audio.createGain();swell.gain.value=0;
  wave.frequency.value=.12;
  wave.connect(swell).connect(volume.gain);
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start();wave.start();sound(preset);
 }catch(error){mute();throw error;}
}
