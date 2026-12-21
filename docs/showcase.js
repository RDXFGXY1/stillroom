(() => {
  'use strict';
  const $=selector=>document.querySelector(selector);
  const hero=$('.hero'), title=$('#hero-title');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const letters=title.textContent;
  title.setAttribute('aria-label',letters);
  title.replaceChildren(...Array.from(letters,(letter,i)=>{
    const span=document.createElement('span');
    span.textContent=letter;
    span.setAttribute('aria-hidden','true');
    span.style.setProperty('--i',i);
    return span;
  }));

  hero.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||reduced.matches)return;
    hero.style.setProperty('--px',e.clientX/innerWidth-.5);
    hero.style.setProperty('--py',e.clientY/innerHeight-.5);
  });
  hero.addEventListener('pointerleave',()=>{
    hero.style.setProperty('--px',0);
    hero.style.setProperty('--py',0);
  });

  const pip=$('.hidden-pip'), face=pip.querySelector('img'), speech=pip.querySelector('span');
  const exit=$('.leave-scene'), view=$('.view-scene');
  const route=[6,7,8,7,6,5,4,3,2,1,0,2,4,6,7];
  let step=0, reset, visits=0, visible=false;
  const jokes=[
    ['pip-happy','You found me! Hold the title for a surprise.'],
    ['pip-cookie','One more click and I share my cookie.'],
    ['pip-friends','I brought a study buddy instead!'],
    ['pip-sleep','Five more minutes…']
  ];
  function perch(jump=false){
    const index=route[step], letter=title.children[index];
    const size=parseFloat(getComputedStyle(title).fontSize);
    const hole=letters[index]==='o';
    const center=title.offsetLeft+title.parentElement.offsetLeft+letter.offsetLeft+letter.offsetWidth/2+size*.026;
    const top=title.parentElement.offsetTop-title.parentElement.offsetHeight/2;
    const tall='til'.includes(letters[index]);
    const y=top+(hole ? size*.602 : size*(tall ? .145 : .37)-pip.clientHeight*.39);
    pip.style.left=center+'px';
    pip.style.top=y+'px';
    pip.style.setProperty('--face',Math.min(52,size*(hole?.23:.31))+'px');
    speech.classList.toggle('under',y<152);
    speech.style.left=Math.max(10-center,Math.min(-101,hero.clientWidth-212-center))+'px';
    if(!reduced.matches && jump){
      if(!hole && !pip.classList.contains('found')){
        face.animate([{rotate:'-12deg',translate:'0 0'},{rotate:'12deg',translate:'0 -16%'},{rotate:'-12deg',translate:'0 0'}],{duration:195,iterations:3});
        return;
      }
      pip.animate([{translate:'-50% -50%'},{translate:'-50% -170%',offset:.43},{translate:'-50% -50%'}],{duration:580,easing:'ease-in-out'});
    }
  }
  const place=()=>perch();
  new ResizeObserver(place).observe(title);
  window.addEventListener('resize',place);
  document.fonts.ready.then(place);
  perch();
  new IntersectionObserver(([entry])=>visible=entry.isIntersecting).observe(title);
  function hop(){
    step=(step+1)%route.length;
    perch(true);
  }
  setInterval(()=>{
    if(!visible||document.hidden||reduced.matches||pip.matches(':hover,:focus-visible,.found')||!exit.hidden)return;
    hop();
  },5400);
  pip.onclick=()=>{
    const [image,line]=jokes[visits++%jokes.length];
    face.src='app/assets/'+image+'.svg';
    speech.textContent=line;
    pip.classList.add('found');
    hop();
    clearTimeout(reset);
    reset=setTimeout(()=>{
      pip.classList.remove('found');
      face.src='app/assets/pip.svg';
      speech.textContent='';
    },3900);
  };

  let hold, sleep, startX, startY;
  const cancelHold=()=>{clearTimeout(hold);title.classList.remove('holding');};
  const muted=document.querySelectorAll('.site-header, main>section, .site-footer, .hero .intro,.hero-story,.edge,.hidden-pip,body>.download-footnote,.skip');
  function showExit(){
    if(exit.hidden)return;
    exit.classList.remove('quiet');
    clearTimeout(sleep);
    sleep=setTimeout(()=>exit.classList.add('quiet'),2400);
  }
  function cinema(on){
    cancelHold();
    document.body.classList.toggle('cinematic',on);
    muted.forEach(el=>el.inert=on);
    exit.hidden=!on;
    if(on){
      exit.focus({preventScroll:true});
      showExit();
    }else{
      clearTimeout(sleep);
      view.focus({preventScroll:true});
    }
  }
  title.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return;
    startX=e.clientX;startY=e.clientY;
    title.classList.add('holding');
    hold=setTimeout(()=>cinema(true),800);
  });
  title.addEventListener('contextmenu',e=>e.preventDefault());
  window.addEventListener('pointermove',e=>{
    if(title.classList.contains('holding')&&Math.hypot(e.clientX-startX,e.clientY-startY)>12)cancelHold();
  });
  for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,cancelHold);
  view.onclick=()=>cinema(true);
  exit.onclick=()=>cinema(false);
  hero.addEventListener('pointermove',showExit);
  hero.addEventListener('pointerdown',showExit);
  document.addEventListener('keydown',e=>{
    if(exit.hidden)return;
    if(e.key==='Escape')cinema(false);
    else showExit();
  });

  // Use local time for lighting without asking for a location.
  function lighting(){
    const hour=new Date().getHours();
    document.body.dataset.light=hour<6||hour>=21?'night':hour<11?'morning':hour<17?'day':'sunset';
  }
  lighting();
  setInterval(lighting,60000);
  const themes={moonlight:'#ffc6a2',lanterns:'#ffb37c',ivy:'#abedc4','pixel-lofi':'#e0b2ff'};
  const panorama=$('#panorama');
  function theme(){
    document.body.style.setProperty('--peach',themes[panorama.dataset.scene]||themes.moonlight);
  }
  new MutationObserver(theme).observe(panorama,{attributes:true,attributeFilter:['data-scene']});
  theme();

  const targets=[...document.querySelectorAll('.button, #hero-title span')];
  for(const target of targets){
    const letter=target.parentElement===title;
    target.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||reduced.matches)return;
      const box=target.getBoundingClientRect();
      const x=(e.clientX-box.left)/box.width-.5,y=(e.clientY-box.top)/box.height-.5;
      target.style.setProperty('--mx',(x*10)+'px');
      target.style.setProperty('--my',(letter?-12:y*8)+'px');
      target.style.setProperty('--lean',(letter?x*9:0)+'deg');
      target.style.setProperty('--shine',(50+x*100)+'%');
    });
    target.addEventListener('pointerleave',()=>{
      for(const key of ['--mx','--my','--lean','--shine'])target.style.removeProperty(key);
    });
  }
  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.add('arrived');
      reveal.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.feature, .essentials, .filmstrip, .friends, #world, .download-card, .setup-layout, #questions').forEach(el=>reveal.observe(el));
})();
// Short, locally generated loops. Nothing plays until a visitor presses play.
(() => {
  const $=selector=>document.querySelector(selector);
  const quick=$('.sound-shortcut');
  const stopPreview=document.querySelector('#stop-preview');
  let inFrame=true;
  function updateStop(){
    stopPreview.hidden=!playing||inFrame;
  }
  new IntersectionObserver(([entry])=>{
    inFrame=entry.intersectionRatio>=.9;
    updateStop();
  },{threshold:.9}).observe(quick);
  stopPreview.onclick=()=>play(playing);
  const panorama=$('#panorama');
  const names={moonlight:'Soft rain',lanterns:'Evening street',ivy:'Garden birds','pixel-lofi':'Midnight keys'};
  const selected=()=>panorama.dataset.scene||'moonlight';
  const buffers=new Map();
  let context, source, gain, playing='', request=0;
  function loop(scene){
    if(buffers.has(scene))return buffers.get(scene);
    const rate=24000, length=12*rate;
    const buffer=context.createBuffer(1,length,rate);
    const samples=buffer.getChannelData(0);
    let low=0, mid=0;
    for(let i=0;i<length;i++){
      const noise=Math.random()*2-1;
      low+=.032*(noise-low);
      mid+=.25*(noise-mid);
      const t=i/rate;
      if(scene==='lanterns'){
        const passing=.5+.45*Math.sin(t*Math.PI/3);
        samples[i]=(.32+passing)*low+.024*Math.sin(2*Math.PI*80*t+8*passing)*passing;
      }else if(scene==='ivy')samples[i]=.16*low+.04*mid;
      else samples[i]=scene==='moonlight'?.27*mid+.32*low:.06*low;
    }
    function note(start,hz,duration,level){
      for(let j=0;j<duration*rate;j++){
        const t=j/rate, phase=2*Math.PI*hz*t;
        const envelope=Math.min(1,t*80)*Math.exp(-5*t/duration)*Math.min(1,(duration-t)*60);
        samples[(Math.floor(start*rate)+j)%length]+=level*envelope*(Math.sin(phase)+.16*Math.sin(phase*2));
      }
    }
    if(scene==='moonlight'){
      for(let n=0;n<140;n++)note(Math.random()*12,450+Math.random()*1300,.06,.032);
    }else if(scene==='lanterns'){
      [0,4,8].forEach((t,i)=>note(t+.3,[392,494,587][i],2.4,.045));
    }else if(scene==='ivy'){
      for(const start of [.55,4.7,9.1]){
        for(let k=0;k<3;k++){
          const offset=Math.round((start+k*.24)*rate);
          for(let j=0;j<rate*.17;j++){
            const t=j/rate;
            samples[offset+j]+=.055*Math.sin(Math.PI*t/.17)**2*Math.sin(2*Math.PI*t*(1820+k*160+2300*t));
          }
        }
      }
    }else{
      [[146.83,220,261.63,349.23],[98,196,246.94,329.63],[130.81,196,246.94,293.66],[110,164.81,220,261.63]].forEach((chord,bar)=>{
        chord.forEach((hz,i)=>note(bar*3+i*.047,hz,3.6,.092));
        note(bar*3+1.54,chord[2]*2,1.8,.05);
      });
    }
    buffers.set(scene,buffer);
    return buffer;
  }
  function reflect(){
    const name=names[selected()];
    updateStop();
    stopPreview.textContent='Ⅱ  '+name+'  ·  Stop';
    quick.title=(playing?'Stop ':'Play ')+name;
    quick.setAttribute('aria-label',quick.title);
    quick.setAttribute('aria-pressed',String(!!playing));

  }
  function stop(){
    if(!source)return;
    gain.gain.setTargetAtTime(0,context.currentTime,.035);
    source.stop(context.currentTime+.18);
    source=null;
    playing='';
  }
  async function play(id){
    const ticket=++request;
    const same=playing===id;
    stop();
    reflect();
    if(same){
      const previous=context;
      setTimeout(()=>{if(!playing&&ticket===request)previous?.suspend().catch(()=>{});},240);
      return;
    }
    try{
      context??=new AudioContext();
      await context.resume();
      if(ticket!==request)return;
      if(id!==selected())return;
      source=context.createBufferSource();
      gain=context.createGain();
      source.buffer=loop(id);
      source.loop=true;
      gain.gain.value=0;
      gain.gain.setTargetAtTime(.36,context.currentTime,.06);
      source.connect(gain).connect(context.destination);
      source.start();
      playing=id;
      reflect();
    }catch{
      source=null;
      quick.title='Audio unavailable. Check sound permissions in your browser.';

    }
  }
  quick.onclick=()=>play(selected());
  new MutationObserver(()=>{
    if(playing && playing!==selected())play(selected());
    else reflect();
  }).observe(panorama,{attributes:true,attributeFilter:['data-scene']});
  reflect();
  window.addEventListener('pagehide',()=>{request++;stop();reflect();});
})();
