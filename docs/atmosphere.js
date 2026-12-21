// One transparent WebGL layer. The scene and every control also work without it.
(() => {
  const canvas = document.querySelector('#atmosphere');
  const hero = canvas.parentElement;
  const panorama = document.querySelector('#panorama');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = ['moonlight', 'lanterns', 'ivy', 'pixel-lofi'];
  const vertex = `#version 300 es
    precision highp float;
    uniform vec2 size;
    uniform vec3 pointer, burst;
    uniform float time;
    uniform int scene;
    out vec2 uv;
    out vec4 tint;
    flat out int shape;

    float random(float seed) {
      vec3 p = fract(vec3(seed)*vec3(.1031,.1030,.0973));
      p += dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      uv = vec2(gl_VertexID & 1,gl_VertexID >> 1)*2.-1.;
      float id = float(gl_InstanceID);
      float a=random(id+3.), b=random(id+85.), depth=random(id+414.);
      float phase = a*6.283+time*(.7+depth);
      float pulse = .5+.5*sin(phase);
      vec2 center = vec2(a,b)*size;
      vec2 radius = vec2(6.+13.*depth*depth);
      float opacity = (.28+.64*pulse)*(.6+.4*depth);
      vec3 color = mix(vec3(.57,.69,1.),vec3(1.,.84,.58),b);
      shape=0;
      if(scene==1) color=mix(vec3(1.,.29,.06),vec3(1.,.8,.28),depth);
      if(scene==2) color=mix(vec3(.25,1.,.56),vec3(1.,.94,.27),depth);
      if(scene==3) color=mix(vec3(.34,.74,1.),vec3(1.,.48,.85),depth);
      if(gl_InstanceID==0){
        // The soft light tracks pointer movement, fading when the pointer rests.
        center=pointer.xy;
        radius=vec2(215.);
        opacity=.16*pointer.z;
        shape=1;
      }else if(gl_InstanceID==1 && scene==0){
        // Match the moon in the 16:9 artwork, including CSS object-fit cropping.
        vec2 cover=vec2(16.,9.)*max(size.x/16.,size.y/9.);
        center=cover*vec2(.76,.343)+(size-cover)*vec2(size.x<=820.?.72:.5,.5);
        radius=vec2(cover.y*.34);
        color=vec3(1.,.58,.29);
        opacity=.21+.08*sin(time*.74);
        shape=1;
      }else{
        if(scene==3){
          // Rain runs along the same diagonal as its streak.
          float fall=time*(185.+230.*depth);
          center+=vec2(-.17,1.)*fall;
          radius=vec2(.55+depth,6.+depth*13.);
          opacity*=.67;
          shape=2;
        }else{
          float speed=scene==1?40.:scene==2?11.:7.;
          center.y-=time*speed*(.4+depth);
          center.x+=sin(phase*.6)*(scene==2?33.:15.)+time*(depth-.45)*15.;
          if(scene==2){
            center.y+=21.*sin(phase);
            opacity*=pulse;
          }
          if(scene==0 && gl_InstanceID%6==0)shape=3;
          if(gl_InstanceID%9==0){
            radius*=3.;
            opacity*=.26;
            shape=1;
          }
        }
        center=mod(center+radius,size+2.*radius)-radius;
        vec2 delta=center-pointer.xy;
        float nearPointer=pointer.z*exp(-dot(delta,delta)/22000.);
        center+=nearPointer*(-delta*.46+vec2(-delta.y,delta.x)*.36);
        // A small group trails the cursor, then fans out on press.
        if(gl_InstanceID>=2 && gl_InstanceID<16){
          float orbit=phase+id*1.6;
          vec2 drift=vec2(cos(orbit),sin(orbit))*(12.+depth*55.);
          center=pointer.xy+drift;
          radius=vec2(7.+depth*7.);
          shape=0;
          opacity=pointer.z*(.55+.4*pulse);
        }
        vec2 away=center-burst.xy;
        float age=time-burst.z;
        float shock=age*8.*exp(-age*3.6)*exp(-dot(away,away)/44000.);
        center+=away/max(1.,length(away))*shock*(55.+110.*depth);
        opacity+=.35*shock;
        opacity*=1.+1.6*nearPointer;
        // Leave the copy and navigation quiet.
        opacity*=mix(.20,1.,smoothstep(.32,.64,center.x/size.x));
        opacity*=smoothstep(.04,.22,center.y/size.y)*(1.-smoothstep(.8,1.,center.y/size.y));
      }
      vec2 offset=uv*radius;
      if(shape==2)offset.x-=.17*offset.y;
      gl_Position=vec4((center+offset)/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      tint=vec4(color,opacity);
    }`;
  const fragment = `#version 300 es
    precision mediump float;
    in vec2 uv;
    in vec4 tint;
    flat in int shape;
    uniform float fade;
    out vec4 pixel;
    void main(){
      float d=dot(uv,uv);
      float light=.29*exp(-5.*d)+.98*exp(-135.*d);
      if(shape==1) light=max(0.,exp(-4.*d)-.019);
      if(shape==2) light=(1.-abs(uv.x))*(1.-abs(uv.y));
      if(shape==3) light+=.84*exp(-28.*min(abs(uv.x),abs(uv.y)))*(1.-smoothstep(.0,.82,d));
      float alpha=clamp(light*tint.a*fade,0.,1.);
      pixel=vec4(tint.rgb*alpha,alpha);
    }`;

  let gl, program, uniforms, frame, last=0, time=0, visible=false;
  let x=0, y=0, targetX=0, targetY=0, energy=0, current=0, fade=1;
  function init(){
    gl=canvas.getContext('webgl2',{antialias:false,depth:false,powerPreference:'low-power'});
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
      console.warn('Scene effects unavailable',gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      program=null;
      return false;
    }
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    uniforms=Object.fromEntries(['size','time','pointer','scene','fade','burst'].map(k=>[k,gl.getUniformLocation(program,k)]));
    return true;
  }
  let width,height,burstX=0,burstY=0,burstTime=-10;
  function resize(){
    width=hero.clientWidth;
    height=hero.clientHeight;
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(1800000/(width*height)));
    canvas.width=Math.round(width*scale);
    canvas.height=Math.round(height*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uniforms.size,width,height);
  }
  function draw(now){
    frame=requestAnimationFrame(draw);
    if(now-last<32)return;
    const dt=Math.min(.08,(now-last)/1000);
    last=now;
    time+=dt;
    const next=Math.max(0,scenes.indexOf(panorama.dataset.scene));
    fade=Math.min(1,Math.max(0,fade+dt*(current===next?2.8:-5)));
    if(!fade)current=next;
    x+=(targetX-x)*(1-Math.exp(-dt*9));
    y+=(targetY-y)*(1-Math.exp(-dt*9));
    energy*=Math.exp(-dt*1.15);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.time,time);
    gl.uniform3f(uniforms.burst,burstX,burstY,burstTime);
    gl.uniform1f(uniforms.fade,fade);
    gl.uniform1i(uniforms.scene,current);
    gl.uniform3f(uniforms.pointer,x,y,energy);
    const count=Math.min(210,Math.max(68,width*height/6200));
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,Math.round(current===3?count*2:count));
  }
  function sync(){
    cancelAnimationFrame(frame);
    frame=0;
    canvas.hidden=true;
    if(reduced.matches||!visible||document.hidden||gl?.isContextLost())return;
    if(!program&&!init())return;
    canvas.hidden=false;
    resize();
    last=performance.now();
    frame=requestAnimationFrame(draw);
  }
  hero.addEventListener('pointerdown',event=>{
    if(!frame)return;
    burstTime=time;
    burstX=x=targetX=event.clientX;
    burstY=y=targetY=event.clientY-hero.getBoundingClientRect().top;
    energy=1;
  });
  hero.addEventListener('pointermove',event=>{
    if(!frame||event.pointerType==='touch')return;
    targetX=event.clientX;
    targetY=event.clientY-hero.getBoundingClientRect().top;
    if(energy<.04){x=targetX;y=targetY;}
    energy=1;
  });
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();program=null;sync();});
  canvas.addEventListener('webglcontextrestored',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  new ResizeObserver(()=>{if(frame)resize();}).observe(hero);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(hero);
})();
