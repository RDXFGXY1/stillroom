export const DEFAULT_HUE = 265;

// Prefer a scene's colorful midtones over white lights, black shadows, or gray sky.
export function sceneHue(pixels) {
  const bins = Array.from({length:18},()=>({weight:0,x:0,y:0}));
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3] < 128)continue;
    const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255;
    const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,light=(max+min)/2;
    if(delta<.08 || light<.1 || light>.9)continue;
    const saturation=delta/(1-Math.abs(2*light-1));
    if(saturation<.18)continue;
    let hue=max===r?((g-b)/delta)%6:max===g?(b-r)/delta+2:(r-g)/delta+4;
    hue=(hue*60+360)%360;
    const weight=saturation*saturation*(1-Math.abs(light-.5));
    const bin=bins[Math.floor(hue/20)%18],angle=hue*Math.PI/180;
    bin.weight+=weight;bin.x+=Math.cos(angle)*weight;bin.y+=Math.sin(angle)*weight;
  }
  let best=-1,score=0;
  for(let i=0;i<bins.length;i++){
    const weight=bins[i].weight+.4*(bins[(i+17)%18].weight+bins[(i+1)%18].weight);
    if(weight>score){best=i;score=weight;}
  }
  if(best<0)return DEFAULT_HUE;
  let x=0,y=0;
  for(const offset of [-1,0,1]){const bin=bins[(best+offset+18)%18];x+=bin.x;y+=bin.y;}
  return Math.round((Math.atan2(y,x)*180/Math.PI+360)%360);
}

export function palette(hue=DEFAULT_HUE,illustration=false) {
  const h=Number.isFinite(hue)?((hue%360)+360)%360:DEFAULT_HUE;
  return {
    '--scene-hue':String(h),
    '--peach':illustration?'#ffd9c7':`hsl(${h} 78% 85%)`,
    '--lavender':`hsl(${(h+38)%360} 64% 80%)`,
    '--accent-ink':`hsl(${h} 36% 16%)`,
    '--glass':`hsl(${h} 25% 13% / .68)`,
    '--dock-glass':`hsl(${h} 25% 12% / .84)`,
    '--header-glass':`hsl(${h} 24% 14% / .7)`,
    '--soft-glass':`hsl(${h} 22% 14% / .52)`,
    '--label-glass':`hsl(${h} 25% 8% / .72)`,
    '--stroke':`hsl(${h} 35% 91% / .2)`,
    '--muted':`hsl(${h} 25% 94%)`
  };
}

export function createSceneTheme(video) {
  const canvas=document.createElement('canvas');canvas.width=48;canvas.height=27;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  let currentScene='',lastHue=null;
  const apply=(hue,illustration=false)=>{
    for(const [key,value] of Object.entries(palette(hue,illustration)))document.documentElement.style.setProperty(key,value);
    lastHue=hue;
  };
  function sample(){
    if(!context || video.readyState<2 || !currentScene)return;
    try{
      context.drawImage(video,0,0,48,27);
      const hue=sceneHue(context.getImageData(0,0,48,27).data);
      // Ignore very small frame-to-frame shifts, so the interface stays calm.
      const distance=lastHue===null?360:Math.abs((hue-lastHue+540)%360-180);
      if(distance>7){apply(hue);try{localStorage.setItem('stillroom-scene-theme',JSON.stringify({scene:currentScene,hue}));}catch{/* The live theme also works without the cache. */}}
    }catch{/* Keep the last readable palette if a frame cannot be sampled. */}
  }
  video.addEventListener('loadeddata',sample);video.addEventListener('seeked',sample);
  setInterval(()=>{if(!document.hidden&&!video.paused)sample();},6000);
  return {
    scene(id){
      currentScene=id;lastHue=null;
      if(!id){apply(DEFAULT_HUE,true);return;}
      try{const saved=JSON.parse(localStorage.getItem('stillroom-scene-theme')||'null');if(saved?.scene===id&&Number.isFinite(saved.hue))apply(saved.hue);}catch{/* Sample the selected video instead. */}
    }
  };
}
