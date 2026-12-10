import {h,button,panel,field,confirmAction} from '../dom.js?v=2.6.0-beta.5';
import {builtInScenes,scenes,activeScene,videoPaused,loadScene,saveVideo,deleteScene,toggleScene,setBlur,setDim} from '../video.js?v=2.6.0-beta.5';
export function scenesScreen(settings={}){
  const file=h('input',{type:'file',accept:'video/*',hidden:true,onchange:async e=>{if(e.target.files[0]){await saveVideo(e.target.files[0]);window.dispatchEvent(new Event('render-screen'));}}});
  const controls=panel('Your atmosphere',h('p',{class:'muted'},'A familiar corner, a rainy night, or somewhere new.'),file,button('Load video from PC',()=>file.click(),'primary full'),field('Background blur',h('input',{type:'range',min:0,max:24,value:settings.blur||0,'aria-label':'Background blur'})),h('output',{class:'muted'},`${settings.blur||0}px`),field('Dim the scene',h('input',{type:'range',min:0,max:85,value:settings.dim??15,'aria-label':'Scene dimming',oninput:e=>setDim(e.target.value)})),button(videoPaused?'Play scene':'Pause scene',async()=>{await toggleScene();window.dispatchEvent(new Event('render-screen'));},'full'),h('p',{class:'muted small-text'},'Videos are saved on this device. Motion pauses when this tab is hidden and respects your reduced-motion setting.'));
  // The blur readout is outside the field label so it remains legible on narrow screens.
  const slider=controls.querySelector('[aria-label="Background blur"]');
  slider.addEventListener('input',async e=>{await setBlur(e.target.value);controls.querySelector('output').textContent=e.target.value+'px';});
  const library=panel('Choose your view'),grid=h('div',{class:'scene-grid'});
  [...builtInScenes.map(([id,name])=>({id,name})),...scenes].forEach((scene,index)=>{
    const card=h('div',{class:`scene-option ${scene.id===activeScene?'selected':''}`},button([h('span',{class:'scene-swatch',style:`--scene-hue:${(index*31+240)%360}`},scene.id?'✦':'☾'),h('span',{},scene.name)],async()=>{await loadScene(scene.id);window.dispatchEvent(new Event('render-screen'));},'',{'aria-pressed':String(scene.id===activeScene)}));
    if(scene.id.startsWith('local:'))card.append(button('Remove',()=>confirmAction('Remove saved video?',`Remove “${scene.name}” from this device?`,async()=>{await deleteScene(scene.id);window.dispatchEvent(new Event('render-screen'));}),'small'));grid.append(card);
  });library.append(grid);return h('div',{class:'screen-grid scenes-grid'},controls,library);
}
