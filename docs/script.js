(() => {
  'use strict';
  const menu=document.querySelector('#menu');
  function toggle(open){menu.setAttribute('aria-expanded',open);document.querySelector('#nav').classList.toggle('open',open);}
  menu.onclick=()=>toggle(menu.getAttribute('aria-expanded')!=='true');
  document.addEventListener('click',e=>{if(!menu.contains(e.target))toggle(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggle(false);menu.focus();}});
  const choices=[...document.querySelectorAll('[data-scene]')];
  const panorama=document.querySelector('#panorama');
  let selection=0;
  document.querySelector('.picker').addEventListener('keydown',event=>{
    const index=choices.indexOf(event.target);
    if(index<0||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const next=choices[(index+(event.key==='ArrowLeft'?-1:1)+choices.length)%choices.length];
    next.focus({preventScroll:true});
    next.click();
  });
  choices.forEach(button=>button.onclick=async()=>{

    const id=++selection;
    if(button.getAttribute('aria-pressed')==='true')return;
    const scene=button.querySelector('img').cloneNode();
    try{await scene.decode();}catch{return;}
    if(id!==selection)return;
    choices.forEach(b=>b.setAttribute('aria-pressed',b===button));
    const old=[...panorama.children];
    panorama.append(scene);
    panorama.dataset.scene=button.dataset.scene;
    try{localStorage.setItem('stillroom.home.scene',button.dataset.scene);}catch{}
    document.body.style.setProperty('--scene','url("'+scene.src+'")');
    setTimeout(()=>old.forEach(el=>el.remove()),650);

  });
  try{
    const saved=localStorage.getItem('stillroom.home.scene');
    choices.find(button=>button.dataset.scene===saved)?.click();
  }catch{}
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
})();
