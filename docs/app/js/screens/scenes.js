import {h,button,confirmAction} from '../dom.js?v=2.8.2';
import {read} from '../db.js?v=2.8.2';
import {musicIcon as icon} from '../music-icons.js?v=2.8.2';
import {fitPages} from '../fit-pages.js?v=2.8.2';
import {cursorButton} from '../cursor.js?v=2.8.2';
import {builtInScenes,scenes,activeScene,loadScene,deleteScene,toggleScene,setBlur,setDim} from '../video.js?v=2.8.2';

const collection=builtInScenes.map(([id,name,image])=>({id,name,src:'assets/'+image}));
const upload=()=>document.getElementById('video-file').click();
const refresh=()=>window.dispatchEvent(new Event('render-screen'));

function settingSlider(name,value,max,unit,set){
  const output=h('output');
  const input=h('input',{type:'range',min:0,max,value,'aria-label':name,oninput:()=>{
    update();
    set(input.value);
  }});
  function update(){
    output.textContent=input.value+unit;
    input.style.setProperty('--fill',input.value/max*100+'%');
    input.setAttribute('aria-valuetext',output.textContent);
  }
  update();
  return h('div',{class:'scene-slider'},h('span',{},name,output),input);
}

function drawFrame(canvas,video){
  const scale=Math.max(canvas.width/video.videoWidth,canvas.height/video.videoHeight);
  const w=video.videoWidth*scale,h=video.videoHeight*scale;
  canvas.getContext('2d')?.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
}

// Draw from the background player. The preview never opens a second stream.
function preview(scene,settings){
  const video=document.getElementById('wallpaper');
  const canvas=h('canvas',{width:768,height:432,hidden:true});
  const motion=button('',()=>toggleScene(),'scene-motion');
  const picture=h('div',{class:'scene-picture'},scene.src&&h('img',{src:scene.src,alt:''}),canvas);
  const root=h('aside',{class:'scene-preview'},
    h('div',{class:'scene-stage'},picture,
      h('div',{class:'scene-caption'},h('div',{},h('span',{class:'studio-kicker'},'Current scene'),h('h2',{title:scene.name},scene.name)),scene.id&&motion)),
    h('div',{class:'scene-adjust'},
      settingSlider('Background blur',settings.blur??0,24,'px',setBlur),
      settingSlider('Dim the scene',settings.dim??15,85,'%',setDim)));
  if(!scene.id)return {root};
  let frame;
  function draw(){
    if(video.readyState<2||activeScene!==scene.id)return;
    drawFrame(canvas,video);
    canvas.hidden=false;
  }
  function animate(){
    draw();
    if(!video.paused)frame=video.requestVideoFrameCallback?.(animate);
  }
  function sync(){
    motion.replaceChildren(icon(video.paused?'play':'pause'));
    motion.title=video.paused?'Play scene':'Pause scene';
    motion.setAttribute('aria-label',motion.title);
    if(frame!=null)video.cancelVideoFrameCallback(frame);
    animate();
  }
  const events=['play','pause','loadeddata'];
  events.forEach(type=>video.addEventListener(type,sync));
  sync();
  return {root,dispose(){
    events.forEach(type=>video.removeEventListener(type,sync));
    if(frame!=null)video.cancelVideoFrameCallback(frame);
  }};
}

// Only decode a single still for visible personal videos, then release the blob.
function localPosters(){
  const pending=new Map();
  async function load(canvas){
    const record=await read('blobs',canvas.dataset.id);
    if(!record||!canvas.isConnected||pending.has(canvas))return;
    const video=h('video',{preload:'auto',playsinline:true});
    const url=URL.createObjectURL(record.blob);
    function release(){
      video.onloadeddata=video.onerror=null;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      pending.delete(canvas);
    }
    pending.set(canvas,release);
    video.onloadeddata=()=>{
      try{drawFrame(canvas,video);}
      finally{observer.unobserve(canvas);release();}
    };
    video.onerror=release;
    video.src=url;
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)load(target);
      else pending.get(target)?.();
    }
  });
  return {
    poster(id){
      const canvas=h('canvas',{width:480,height:270,'data-id':id});
      observer.observe(canvas);
      return canvas;
    },
    dispose(){observer.disconnect();pending.forEach(release=>release());}
  };
}

export function scenesScreen(settings={}){
  let current=collection.find(s=>s.id===activeScene)||scenes.find(s=>s.id===activeScene)||collection[0];
  let stage=preview(current,settings);
  const local=localPosters();
  const choices=new Map();
  async function select(scene){
    if(scene.id===activeScene)return;
    await loadScene(scene.id);
    if(!stage.root.isConnected||activeScene!==scene.id)return;
    const [blur,dim]=stage.root.querySelectorAll('input');
    const next=preview(scene,{blur:blur.value,dim:dim.value});
    stage.dispose?.();
    stage.root.replaceWith(next.root);
    stage=next;
    choices.get(current.id).setAttribute('aria-pressed','false');
    choices.get(scene.id).setAttribute('aria-pressed','true');
    current=scene;
  }
  const library=button('Collection',()=>show(false),'scene-tab');
  const saved=button(['My videos',h('span',{},scenes.length)],()=>show(true),'scene-tab');
  const grid=h('div',{class:'scene-tiles'});
  const pages=fitPages(grid,'scenes',(width,height)=>{
    const columns=Math.max(width>250?2:1,Math.min(4,Math.floor((width+12)/216)));
    const rows=Math.max(1,Math.min(4,Math.floor((height+12)/Math.max(110,width/columns*.54))));
    grid.style.gridTemplateColumns='repeat('+columns+',minmax(0,1fr))';
    grid.style.gridTemplateRows='repeat('+rows+',minmax(0,1fr))';
    return columns*rows;
  });
  function tile(scene){
    const selected=scene.id===activeScene;
    const choose=button([scene.src?h('img',{src:scene.src,alt:''}):local.poster(scene.id),
      h('span',{class:'tile-title'},scene.name),
      h('span',{class:'scene-check'},icon('check'))],
      ()=>select(scene),
      'scene-select',{'aria-pressed':String(selected),title:scene.name});
    choices.set(scene.id,choose);
    const card=h('div',{class:'scene-tile'},choose);
    if(!scene.src)card.append(button(icon('trash'),()=>confirmAction('Remove saved video?',
      'Remove “'+scene.name+'” from this device?',async()=>{await deleteScene(scene.id);refresh();}),
      'scene-remove',{'aria-label':'Remove '+scene.name}));
    return card;
  }
  const panels=[collection.map(tile),scenes.map(tile)];
  const empty=h('div',{class:'scene-blank'},icon('upload'),h('strong',{},'Your own scenery'),
    h('p',{},'Add a video from this device to use it as a wallpaper.'),button('Add video',upload,'scene-upload'));
  function show(personal){
    library.setAttribute('aria-pressed',String(!personal));
    saved.setAttribute('aria-pressed',String(personal));
    const index=(personal?scenes:collection).indexOf(current);
    pages.update(panels[Number(personal)],empty,Math.max(0,index));
  }
  show(!current.src);
  const root=h('div',{class:'scene-studio'},
    h('div',{class:'workspace-tools'},cursorButton(),button([icon('upload'),'Add video'],upload,'scene-upload')),
    stage.root,h('section',{class:'scene-gallery'},
      h('div',{class:'scene-toolbar'},library,saved,pages.controls),grid));
  root.dispose=()=>{stage.dispose?.();local.dispose();};
  return root;
}
