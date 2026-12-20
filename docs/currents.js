// Soft folds of light behind the page below the wallpaper.
(() => {
  const canvas = document.querySelector('#currents');
  const hero = document.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Three tones per scene, balanced for equal brightness behind the text.
  const palettes = {
    moonlight: [0x5366df, 0x9272cd, 0xe386aa],
    lanterns: [0xd74e32, 0xffa24c, 0xb45150],
    ivy: [0x24aa79, 0x86cf45, 0x139d93],
    'pixel-lofi': [0x8147ea, 0xee5fc0, 0x608afb]
  };
  const panorama=document.querySelector('#panorama');
  function tones(){
    const colors=palettes[panorama.dataset.scene] || palettes.moonlight;
    return colors.flatMap(rgb=>[rgb>>16,(rgb>>8)&255,rgb&255]).map(v=>v/400);
  }
  const palette=new Float32Array(tones());
  let goal=tones();
  new MutationObserver(()=>{
    goal=tones();
    if(!frame)palette.set(goal);
  }).observe(panorama,{attributes:true,attributeFilter:['data-scene']});
  const vertex = `#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    uniform float time, scroll, aspect;
    uniform vec2 mouse;
    uniform vec3 tones[3];
    out vec4 color;
    void main(){
      vec2 p=vec2(uv.x,1.-uv.y);
      vec2 delta=(p-mouse)*vec2(aspect,1.);
      float glow=exp(-4.*dot(delta,delta));
      float x=p.x*3.6+scroll*.55;
      float y=p.y+scroll*.27-.08*glow;
      float t=time*.28;
      float drift=.22*sin(x+t)+.09*cos(1.6*x-t*.9);
      float phase=(y+drift)*5.;
      vec3 silk=mix(tones[0],tones[1],.5+.5*cos(x+scroll*.8+t*.42));
      silk=mix(silk,tones[2],smoothstep(.2,1.,sin(scroll*1.6-x*.36)));
      float light=.075+.13*glow;
      for(int i=0;i<8;i++){
        float k=float(i)/7.;
        float d=sin(phase+k*(.56+.48*sin(x*1.3+t))+.26*sin(2.*x-t+k));
        light+=.023*exp(-8.*abs(d))+.05*exp(-115.*abs(d));
      }
      light+=.21*pow(.5+.5*cos(phase*2.+1.25),4.);
      light*=.52+.48*abs(2.*p.x-1.);
      color=vec4(vec3(20.,17.,23.)/255.+silk*light,1.);
    }`;
  let gl, program, u, frame, last=0, time=0, scroll=0, height=1, target=0;
  let x=.7,y=.5,tx=x,ty=y, below=false;
  function init(){
    gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
    if(!gl)return false;
    program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      gl.deleteProgram(program);
      program=null;
      return false;
    }
    gl.useProgram(program);
    u=Object.fromEntries(['time','scroll','aspect','mouse','tones[0]'].map(key=>[key,gl.getUniformLocation(program,key)]));
    return true;
  }
  function resize(){
    const scale=Math.min(1,Math.sqrt(650000/(innerWidth*innerHeight)));
    canvas.width=Math.round(innerWidth*scale);
    canvas.height=Math.round(innerHeight*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(u.aspect,innerWidth/innerHeight);
  }
  function paint(now){
    frame=requestAnimationFrame(paint);
    if(now-last<39)return;
    const dt=Math.min(.08,(now-last)/1000);
    time+=dt;
    last=now;
    const follow=1-Math.exp(-dt*6);
    scroll+=(target-scroll)*follow;
    x+=(tx-x)*follow;
    y+=(ty-y)*follow;
    for(let i=0;i<palette.length;i++)palette[i]+=(goal[i]-palette[i])*follow;
    gl.uniform3fv(u['tones[0]'],palette);
    gl.uniform1f(u.time,time);
    gl.uniform1f(u.scroll,scroll);
    gl.uniform2f(u.mouse,x,y);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function sync(){
    cancelAnimationFrame(frame);
    frame=0;
    canvas.hidden=true;
    if(!below||document.hidden||motion.matches||document.body.classList.contains('effects-paused')||gl?.isContextLost())return;
    if(!program&&!init())return;
    resize();
    palette.set(goal);
    scroll=target;
    last=performance.now()-45;
    canvas.hidden=false;
    paint(performance.now());
  }
  function position(){
    target=(scrollY-height)/innerHeight;
    const visible=target> -1;
    if(visible!==below){below=visible;sync();}
    if(visible)canvas.style.opacity=String(Math.min(1,(target+1)*1.8));
  }
  function measure(){
    height=hero.offsetHeight;
    if(frame)resize();
    position();
  }
  window.addEventListener('scroll',position,{passive:true});
  window.addEventListener('resize',measure);
  window.addEventListener('pointermove',e=>{if(frame){tx=e.clientX/innerWidth;ty=e.clientY/innerHeight;}});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();program=null;sync();});
  canvas.addEventListener('webglcontextrestored',sync);
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  const watch=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('in-view',entry.isIntersecting);
  });
  document.querySelectorAll('.tools a,.friends,.download-options').forEach(el=>watch.observe(el));
  measure();
})();
