// Rounded silhouettes with cutouts keep the three quick actions legible at 20px.
const solid={
 timer:'M9.5 1h5a1 1 0 010 2h-5a1 1 0 010-2ZM12 5a8.8 8.8 0 11-7.2 13.8H8a.85.85 0 000-1.7H2a.85.85 0 010-1.7h5a.85.85 0 000-1.7H1a.85.85 0 010-1.7h6a.85.85 0 000-1.7H4A8.8 8.8 0 0112 5ZM16.6 9a1 1 0 00-1.4 0l-3.9 4a1 1 0 001.4 1.4l3.9-4a1 1 0 000-1.4ZM18 5l1.6-1.6 1.8 1.8-1.5 1.6Z',
 notes:'M3 5a2 2 0 012-2h1v3a2.5 2.5 0 005 0V3h6a2 2 0 012 2v8h-4a3 3 0 00-3 3v3H5a2 2 0 01-2-2ZM7.5 2a1 1 0 012 0v4a1 1 0 01-2 0ZM14 19v-3a1 1 0 011-1h4ZM5 21h10l6-6v3l-4 4H6Z',
 tasks:'M6 4h1V3a1 1 0 012 0v1h6V3a1 1 0 012 0v1h1a3 3 0 013 3v11a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3Zm.2 6 2 2 3.4-3.6-1.1-1.1-2.3 2.4-1-1Zm0 5.5 2 2 3.4-3.6-1.1-1.1-2.3 2.4-1-1ZM13 9v1.7h5V9Zm0 5.5v1.7h5v-1.7Z'
};
const items={
 planner:['Planner','M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16 M8 14h2 M14 14h2 M8 17h2'],
 modules:['Modules','M3 5h7l2 2h9v13H3z M8 11h8 M8 15h6'],
 timer:['Timer',solid.timer],
 tasks:['To-dos',solid.tasks],
 stats:['Stats','M4 20V11h4v9 M10 20V5h4v15 M16 20V8h4v12 M3 21h18'],
 notes:['Notes',solid.notes],
 journal:['Journal','M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14 M17 5v7l-2-1.5L13 12V6'],
 sounds:['Sounds','M9 18V5l11-2v13 M9 8l11-2 M5 16a4 3 0 1 0 0 6a4 3 0 0 0 0-6 M16 14a4 3 0 1 0 0 6a4 3 0 0 0 0-6'],
 scenes:['Scenes','M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M16 7h.01'],
 together:['Rooms','M8 4a3 3 0 1 0 0 6a3 3 0 0 0 0-6 M16 5a3 3 0 1 0 0 6a3 3 0 0 0 0-6 M2 20v-3a6 6 0 0 1 12 0v3 M16 13a6 6 0 0 1 6 6v1']
};
export function viewPresentation(route){
 const timer=route.name==='timer'||(route.name==='together'&&route.id==='room');
 const full=['planner','modules','module','import','journal','stats','sounds','scenes','pip'].includes(route.name);
 const floating=['notes','tasks'].includes(route.name);
 return {timer,full,floating,title:({pip:'Pip',module:'Module',inventory:'Files & archive',import:'Import YAML'})[route.name]||items[route.name]?.[0]||'Stillroom'};
}
export function navigationKey(id,hash){return id==='solo-timer-dock'?'timer':hash.replace(/^#/,'').split('/')[0];}
export function syncNavigation(){
 const dock=document.querySelector('.dock');if(!dock)return;dock.classList.add('icon-dock');
 for(const link of dock.querySelectorAll('a')){
  const key=navigationKey(link.id,link.hash),item=items[key];if(!item||link.dataset.navIcon===key)continue;
  const [label,path]=item,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','dock-icon');svg.setAttribute('aria-hidden','true');
  const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',path);if(solid[key])shape.setAttribute('fill-rule','evenodd');svg.append(shape);
  const tooltip=document.createElement('span');tooltip.className='dock-tooltip';tooltip.id='nav-tip-'+key;tooltip.textContent='Show '+label.toLowerCase();tooltip.setAttribute('role','tooltip');
  link.replaceChildren(svg,tooltip);link.dataset.navIcon=key;link.setAttribute('aria-label',label);link.setAttribute('aria-describedby',tooltip.id);link.removeAttribute('title');
 }
 dock.hidden=false;
}
