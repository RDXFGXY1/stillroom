(() => {
  'use strict';
  const clock = document.getElementById('demo-clock');
  const start = document.getElementById('demo-start');
  const caption = document.getElementById('demo-caption');
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const durations = {focus:1500,short:300,long:900,stopwatch:0};
  let mode='focus',remaining=1500,running=false,anchor=0;
  function elapsed(){return running?(Date.now()-anchor)/1000:0;}
  function seconds(){return mode==='stopwatch'?remaining+elapsed():Math.max(0,remaining-elapsed());}
  function paint(){
    const time=mode==='stopwatch'?Math.floor(seconds()):Math.ceil(seconds()),minutes=Math.floor(time/60),secs=String(time%60).padStart(2,'0');
    clock.textContent=`${String(minutes).padStart(2,'0')}:${secs}`;
    clock.setAttribute('aria-label',`${minutes} minutes ${secs} seconds ${mode==='stopwatch'?'elapsed':'remaining'} in preview`);
    start.textContent=running?'Pause':mode==='focus'?'Start focus':mode==='stopwatch'?'Start stopwatch':'Start break';
  }
  start.addEventListener('click',()=>{
    if(running){remaining=seconds();running=false;}else{if(mode!=='stopwatch'&&remaining<=0)remaining=durations[mode];anchor=Date.now();running=true;}
    paint();
  });
  document.getElementById('reset-demo').addEventListener('click',()=>{running=false;remaining=durations[mode];paint();});
  modeButtons.forEach(button=>button.addEventListener('click',()=>{
    mode=button.dataset.mode;running=false;remaining=durations[mode];
    modeButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    caption.textContent=mode==='focus'?'One thing at a time.':mode==='stopwatch'?'Find your own rhythm.':'A little rest is part of the work.';
    paint();
  }));
  setInterval(()=>{if(running&&mode!=='stopwatch'&&seconds()<=0){remaining=0;running=false;caption.textContent='A little progress. Time for a breather.';}if(running||remaining===0)paint();},250);
  document.addEventListener('visibilitychange',paint);
  const menu=document.querySelector('#menu');
  function toggle(open){menu.setAttribute('aria-expanded',open);document.querySelector('#nav').classList.toggle('open',open);}
  menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggle(false);menu.focus();}});
  const choices=[...document.querySelectorAll('[data-scene]')];
  const panorama=document.querySelector('#panorama');
  let selection=0;
  choices.forEach((button,index)=>button.onclick=async()=>{
    const id=++selection;
    const scene=button.querySelector('img').cloneNode();
    try{await scene.decode();}catch{return;}
    if(id!==selection)return;
    choices.forEach(b=>b.setAttribute('aria-pressed',b===button));
    document.querySelector('#scene-name').textContent=button.getAttribute('aria-label');
    document.querySelector('#number').textContent='0'+(index+1)+' / 04';
    const old=[...panorama.children];
    panorama.append(scene);
    panorama.dataset.scene=button.dataset.scene;
    setTimeout(()=>old.forEach(el=>el.remove()),650);
    document.querySelector('.preview-center').style.backgroundImage='linear-gradient(#100e2088,#100e2077),url("'+scene.src+'")';
  });
  if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add('appear');observer.unobserve(entry.target);}
    }));
    document.querySelectorAll('main > .section-wrap').forEach(section=>observer.observe(section));
  }
  const setups={
    windows:[['Download the Windows setup.','Open Stillroom-Setup-x64.exe and choose a home for the app.'],['Let setup make a little room.','It downloads and verifies the complete Windows app, including all 15 scenes. Keep an internet connection for this step.'],['Open Stillroom. Settle in.','Find it in your Start menu. Your workspace opens in your browser, and its launcher stays close by in the tray.']],
    portable:[['Download the portable ZIP.','Extract the complete Windows ZIP to a permanent folder on your computer.'],['Open Stillroom.exe.','Keep the site folder beside it. No installation is needed.'],['Make it your own.','Choose a scene and begin. Use Check for updates in the launcher for future versions.']],
    extension:[['Download and extract the extension.','Get the extension ZIP and extract it to a permanent folder. Keep manifest.json at the top of that folder.'],['Add it to Chrome or Brave.','Open your browser’s extensions page, enable Developer mode, choose Load unpacked, and select the extracted folder.'],['Open your new focus desk.','Pin Stillroom from your browser’s Extensions menu, then click its clock icon to open the workspace.']]
  };
  const setupButtons=[...document.querySelectorAll('[data-setup]')],steps=document.getElementById('setup-steps'),guide=document.getElementById('install-guide');
  setupButtons.forEach(button=>button.addEventListener('click',()=>{
    const type=button.dataset.setup;setupButtons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    steps.replaceChildren(...setups[type].map(([title,text],index)=>{const li=document.createElement('li'),number=document.createElement('span'),body=document.createElement('div'),heading=document.createElement('h3'),description=document.createElement('p');number.textContent=index+1;heading.textContent=title;description.textContent=text;body.append(heading,description);li.append(number,body);return li;}));
    guide.href=`https://github.com/RDXFGXY1/stillroom/blob/main/${type==='extension'?'INSTALL.md':'WINDOWS-APP.md'}`;
    guide.textContent=type==='extension'?'Read the browser installation guide':'Read the Windows installation guide';
  }));
  paint();
})();
