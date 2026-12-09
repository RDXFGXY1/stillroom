// Run synchronously in <head>, before styles/first paint. No network or IndexedDB wait.
(()=>{
  const root=document.documentElement;root.dataset.sceneKind='restoring';root.dataset.sceneReady='false';
  try{
    const saved=JSON.parse(localStorage.getItem('stillroom-scene-startup')||'null');
    if(!saved||typeof saved.scene!=='string')return;
    root.dataset.sceneKind=saved.scene?'video':'illustration';
    if(saved.scene&&typeof saved.poster==='string'&&saved.poster.length<300000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(saved.poster))root.style.setProperty('--scene-poster',`url("${saved.poster}")`);
    root.style.setProperty('--scene-blur',`${Math.max(0,Math.min(24,Number(saved.blur)||0))}px`);
    root.style.setProperty('--scene-dim',String(Math.max(0,Math.min(85,Number(saved.dim)||0))/100));
  }catch{/* Stay on a neutral surface until the saved scene is available. */}
})();
