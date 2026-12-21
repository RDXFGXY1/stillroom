// A local world clock. Markers are cities, never visitor locations.
(() => {
  const world=document.querySelector('#world');
  const canvas=world.querySelector('canvas');
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const cities=[
    ['Casablanca','Africa/Casablanca',-7.6,33.6],
    ['London','Europe/London',-.1,51.5],
    ['New York','America/New_York',-74,40.7],
    ['São Paulo','America/Sao_Paulo',-46.6,-23.6],
    ['Tokyo','Asia/Tokyo',139.7,35.7],
    ['Sydney','Australia/Sydney',151.2,-33.9]
  ];
  const clock=zone=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'});
  const local=clock();
  const buttons=cities.map(([name,zone,lon],i)=>{
    const b=document.createElement('button');
    const t=document.createElement('time');
    b.append(name,t);
    b.type='button';
    b.setAttribute('aria-pressed',String(i===0));
    world.querySelector('.cities').append(b);
    b.onclick=()=>select(i,lon);
    return {b,t,format:clock(zone)};
  });
  function update(){
    const now=new Date();
    for(const {t,format} of buttons)t.textContent=format.format(now);
    world.querySelector('.local-time').textContent='Your local time · '+local.format(now);
  }
  update();
  setInterval(update,15000);

  // Simplified land silhouettes, sampled once in longitude and latitude.
  const land=[
    '-168,65 -148,71 -120,69 -101,73 -79,72 -90,60 -78,54 -64,61 -53,48 -71,44 -81,31 -80,24 -87,30 -97,27 -94,19 -85,20 -83,11 -76,8 -84,7 -105,19 -116,30 -124,44 -126,52 -141,60 -154,57',
    '-81,9 -72,12 -61,10 -48,0 -35,-6 -41,-21 -52,-33 -64,-41 -66,-55 -74,-52 -73,-35 -70,-19 -81,-4',
    '-73,78 -48,84 -15,80 -25,70 -44,59 -53,69',
    '-18,15 -16,27 -6,36 9,37 19,32 32,31 43,12 52,12 42,-1 40,-15 33,-27 19,-35 12,-19 8,2 -4,5 -12,4',
    '44,-16 50,-12 47,-25 44,-25',
    '-10,36 -10,44 -2,44 -5,49 7,54 19,55 27,61 16,65 11,57 5,60 15,69 28,71 42,66 65,70 99,77 118,71 141,72 164,68 180,66 174,60 153,60 158,51 145,58 136,49 129,39 122,41 120,29 108,21 109,10 101,15 102,2 97,11 91,22 86,21 78,7 71,20 56,26 51,30 56,21 45,13 34,31 29,36 41,41 31,44 23,39 25,35 14,44 17,38 9,44 2,42 -3,36',
    '-8,50 -5,59 1,52 -3,50','-24,63 -17,67 -13,64',
    '129,31 137,35 141,44 145,44 141,35 134,32',
    '96,5 108,-6 115,-9 104,-7','109,5 119,7 117,-4 110,-3','120,18 125,10 124,6 121,12',
    '132,-2 143,-3 152,-10 138,-8',
    '113,-22 123,-14 131,-12 138,-17 142,-10 154,-26 149,-37 137,-34 130,-31 114,-35',
    '167,-47 175,-42 178,-36 172,-40'
  ].map(shape=>shape.split(' ').map(pair=>pair.split(',').map(Number)));
  function inside(poly,x,y){
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  }
  const rad=Math.PI/180, dots=[];
  function point(lon,lat){
    return [Math.cos(lat*rad)*Math.sin(lon*rad),Math.sin(lat*rad),Math.cos(lat*rad)*Math.cos(lon*rad)];
  }
  for(let lat=-56;lat<84;lat+=2.3){
    for(let lon=-180;lon<180;lon+=2.3/Math.cos(lat*rad)){
      if(land.some(poly=>inside(poly,lon,lat)))dots.push(point(lon,lat));
    }
  }
  const markers=cities.map(([, ,x,y])=>point(x,y));
  let angle=-7.6,active=0,frame;
  const radius=385;
  const shade=ctx.createRadialGradient(-150,-185,15,0,0,radius);
  shade.addColorStop(0,'#503f61');shade.addColorStop(.88,'#201b34');shade.addColorStop(1,'#453855');
  ctx.translate(450,450);
  function draw(){
    ctx.clearRect(-450,-450,900,900);
    ctx.fillStyle=shade;
    ctx.beginPath();ctx.arc(0,0,radius,0,2*Math.PI);ctx.fill();
    const c=Math.cos(angle*rad),s=Math.sin(angle*rad);
    function project([x,y,z]){
      const front=x*s+z*c;
      return [(x*c-z*s)*radius,(front*.208-y*.978)*radius,front*.978+y*.208];
    }
    ctx.fillStyle='#c4b6ed';
    for(const dot of dots){
      const [x,y,z]=project(dot);
      if(z<=0)continue;
      ctx.globalAlpha=.15+.68*z;
      ctx.beginPath();ctx.arc(x,y,3.7,0,2*Math.PI);ctx.fill();
    }
    ctx.globalAlpha=1;
    const accent=getComputedStyle(world).getPropertyValue('--peach').trim();
    markers.forEach((dot,i)=>{
      const [x,y,z]=project(dot);
      if(z<0)return;
      ctx.fillStyle=i===active?accent:'#fff3e8';
      if(i===active){
        ctx.globalAlpha=.3;
        ctx.beginPath();ctx.arc(x,y,34,0,2*Math.PI);ctx.fill();
        ctx.globalAlpha=1;
      }
      ctx.beginPath();ctx.arc(x,y,i===active?13:7,0,2*Math.PI);ctx.fill();
    });
  }
  function select(i,lon){
    active=i;
    buttons.forEach(({b},j)=>b.setAttribute('aria-pressed',String(i===j)));
    cancelAnimationFrame(frame);
    const start=angle,delta=lon-start-360*Math.round((lon-start)/360),time=performance.now();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function turn(now){
      const f=reduce?1:Math.min(1,(now-time)/650);
      angle=start+delta*(1-(1-f)**3);
      draw();
      if(f<1)frame=requestAnimationFrame(turn);
    }
    turn(time);
  }
  let origin;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    cancelAnimationFrame(frame);
    canvas.setPointerCapture(e.pointerId);
    origin={x:e.clientX,angle};
  };
  canvas.onpointermove=e=>{
    if(!origin||!e.isPrimary)return;
    angle=origin.angle-(e.clientX-origin.x)*200/canvas.clientWidth;
    draw();
  };
  canvas.onlostpointercapture=()=>origin=null;
  new MutationObserver(draw).observe(document.body,{attributeFilter:['style']});
  draw();
})();
