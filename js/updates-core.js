export const UPDATE_ALARM='stillroom-updates';
export const UPDATE_NOTIFICATION='stillroom-update';
export const MAX_FEED_BYTES=65536;

export function versionParts(value){
  if(typeof value!=='string'||!/^v?\d+(?:\.\d+){0,3}$/.test(value))throw new Error('Use a stable version such as 2.1.0.');
  const parts=value.replace(/^v/,'').split('.').map(Number);
  if(parts.some(n=>!Number.isSafeInteger(n)||n<0||n>65535))throw new Error('Version numbers must be between 0 and 65535.');
  return [...parts,...Array(4-parts.length).fill(0)];
}
export function compareVersions(a,b){
  const first=versionParts(a),second=versionParts(b);
  for(let i=0;i<4;i++)if(first[i]!==second[i])return first[i]>second[i]?1:-1;
  return 0;
}
export function updateConfig(raw){
  if(!raw||typeof raw.repository!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(raw.repository))throw new Error('The update repository is invalid.');
  const branch=raw.branch||'main',path=raw.path||'update.json';
  for(const value of [branch,path])if(typeof value!=='string'||value.split('/').some(part=>!part||part==='.'||part==='..'||!/^[A-Za-z0-9_.-]+$/.test(part)))throw new Error('The update feed path is invalid.');
  const minutes=Number(raw.checkIntervalMinutes ?? Number(raw.checkIntervalHours)*60);
  const checkIntervalMinutes=Number.isFinite(minutes)&&minutes>0?Math.max(1,Math.min(10080,Math.round(minutes))):10;
  return{repository:raw.repository,branch,path,enabled:raw.enabled!==false,checkIntervalMinutes,feedUrl:`https://raw.githubusercontent.com/${raw.repository}/${branch}/${path}`,repositoryUrl:`https://github.com/${raw.repository}`};
}
function repoLink(value,config,required=false){
  if(value==null||value===''){if(required)return`${config.repositoryUrl}/releases`;return null;}
  let url;try{url=new URL(value);}catch{throw new Error('The update link is invalid.');}
  const expected='/'+config.repository.toLowerCase(),path=url.pathname.toLowerCase();
  if(url.protocol!=='https:'||url.hostname!=='github.com'||url.port||url.username||url.password||(path!==expected&&!path.startsWith(expected+'/')))throw new Error('Update links must belong to the configured GitHub repository.');
  return url.href;
}
export function validateRelease(raw,config){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('The update feed must be a JSON object.');
  if(raw.schema_version!==undefined&&raw.schema_version!==1)throw new Error('This update feed format is not supported.');
  versionParts(raw.version);
  if(!Array.isArray(raw.changes)||!raw.changes.length||raw.changes.length>30||raw.changes.some(line=>typeof line!=='string'||!line.trim()||line.length>500))throw new Error('The update feed needs 1–30 short release notes in changes.');
  if(raw.title!=null&&(typeof raw.title!=='string'||raw.title.length>160))throw new Error('The update title is invalid.');
  if(raw.published_at!=null&&(typeof raw.published_at!=='string'||raw.published_at.length>40||Number.isNaN(Date.parse(raw.published_at))))throw new Error('The update date is invalid.');
  return{schema_version:1,version:raw.version.replace(/^v/,''),title:raw.title?.trim()||`Stillroom ${raw.version}`,published_at:raw.published_at||null,changes:raw.changes.map(line=>line.trim()),release_url:repoLink(raw.release_url,config,true),download_url:repoLink(raw.download_url,config)};
}
export async function fetchRelease(config,fetcher=fetch){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetcher(config.feedUrl,{cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{Accept:'application/json'},signal:controller.signal});
    if(!response.ok)throw new Error(response.status===404?'The update feed is not published or the repository is private.':`GitHub returned HTTP ${response.status}.`);
    if(Number(response.headers?.get('content-length'))>MAX_FEED_BYTES)throw new Error('The update feed is too large.');
    let text='';
    if(response.body?.getReader){
      const reader=response.body.getReader(),decoder=new TextDecoder();let size=0;
      try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_FEED_BYTES){await reader.cancel();throw new Error('The update feed is too large.');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
    }else{text=await response.text();if(new TextEncoder().encode(text).byteLength>MAX_FEED_BYTES)throw new Error('The update feed is too large.');}
    let data;try{data=JSON.parse(text);}catch{throw new Error('The update feed contains invalid JSON.');}
    return validateRelease(data,config);
  }finally{clearTimeout(timeout);}
}
export const hasUpdate=(latest,installed)=>!!latest&&compareVersions(latest.version,installed)>0;

export function createUpdateChecker({loadConfig,readState,saveState,getVersion,fetcher=fetch,notify=async()=>{},broadcast=async()=>{},now=Date.now}){
  let inFlight=null;
  async function status(){
    const config=updateConfig(await loadConfig()),installedVersion=await getVersion(),saved=await readState()||{};
    let latest=null;try{if(saved.latest)latest=validateRelease(saved.latest,config);}catch{/* Invalid restored metadata is never presented as a release. */}
    return{...saved,latest,config,installedVersion,available:hasUpdate(latest,installedVersion)};
  }
  async function perform(force,scheduled){
    let current=await status();
    if(!current.config.enabled&&!force)return current;
    const interval=current.config.checkIntervalMinutes*60000;
    if(!force&&!scheduled&&current.lastAttemptAt&&now()-current.lastAttemptAt<interval)return current;
    const state={...current,lastAttemptAt:now()};delete state.config;delete state.installedVersion;delete state.available;
    try{
      state.latest=await fetchRelease(current.config,fetcher);state.lastCheckedAt=now();state.error='';
      const notified=Array.isArray(state.notifiedVersions)?state.notifiedVersions.filter(v=>typeof v==='string'):state.notifiedVersion?[state.notifiedVersion]:[];
      if(hasUpdate(state.latest,current.installedVersion)&&!notified.includes(state.latest.version)&&state.dismissedVersion!==state.latest.version){
        try{await notify(state.latest,current.installedVersion);state.notifiedVersion=state.latest.version;state.notifiedVersions=[...notified,state.latest.version].slice(-50);}catch{/* A blocked desktop notification does not discard the in-app release notes. */}
      }
    }catch(error){state.error=error.name==='AbortError'?'GitHub took too long to respond. Try again later.':error.message||'Could not check GitHub. Try again later.';}
    await saveState(state);current=await status();await broadcast(current);return current;
  }
  return{
    status,
    check({force=false,scheduled=false}={}){if(!inFlight)inFlight=perform(force,scheduled).finally(()=>{inFlight=null;});return inFlight;},
    async dismiss(){const current=await status();if(current.latest){const saved=await readState()||{};await saveState({...saved,dismissedVersion:current.latest.version});await broadcast(await status());}return status();}
  };
}
