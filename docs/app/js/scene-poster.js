const key='stillroom-scene-startup';
const posterPattern=/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export function readSceneStartup(storage=localStorage){
  try{
    const value=JSON.parse(storage.getItem(key)||'null');
    if(!value||typeof value.scene!=='string')return null;
    return{scene:value.scene,poster:typeof value.poster==='string'&&value.poster.length<300000&&posterPattern.test(value.poster)?value.poster:'',blur:Math.max(0,Math.min(24,Number(value.blur)||0)),dim:Math.max(0,Math.min(85,Number(value.dim)||0))};
  }catch{return null;}
}
export function writeSceneStartup(value,storage=localStorage){
  try{storage.setItem(key,JSON.stringify(value));}catch{/* A missing thumbnail must never prevent opening the workspace. */}
}
export function createScenePoster(video){
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
  const context=canvas.getContext('2d');let scene='',blur=0,dim=15;
  function select(id){
    scene=id;
    const saved=readSceneStartup();
    const poster=saved?.scene===id?saved.poster:'';
    document.documentElement.dataset.sceneKind=id?'video':'illustration';
    document.documentElement.dataset.sceneReady='false';
    if(!id)document.documentElement.style.removeProperty('--scene-poster');
    else if(poster)document.documentElement.style.setProperty('--scene-poster',`url("${poster}")`);
    writeSceneStartup({scene,poster,blur,dim});
  }
  function capture(){
    if(!scene||video.readyState<2||!context)return;
    try{
      const scale=Math.max(640/video.videoWidth,360/video.videoHeight),w=video.videoWidth*scale,h=video.videoHeight*scale;
      context.drawImage(video,(640-w)/2,(360-h)/2,w,h);
      const poster=canvas.toDataURL('image/jpeg',.65);
      document.documentElement.style.setProperty('--scene-poster',`url("${poster}")`);
      if(readSceneStartup()?.scene===scene)writeSceneStartup({scene,poster,blur,dim});
    }catch{/* The current video still works when a frame cannot be cached. */}
  }
  video.addEventListener('loadeddata',()=>{capture();document.documentElement.dataset.sceneReady='true';});
  video.addEventListener('pause',capture);
  window.addEventListener('pagehide',capture);
  return{select,capture,settings(values){blur=values.blur??blur;dim=values.dim??dim;const saved=readSceneStartup();if(saved)writeSceneStartup({...saved,blur,dim});}};
}
