const paths={
 rain:['M6 15a4.5 4.5 0 1 1 .5-9A6 6 0 0 1 18 8a4 4 0 1 1 0 8','M10 13l-2 5m6-5-3 8m6-4-1 3'],
 open:['M14 4h6v6M20 4l-9 9','M10 5H4v15h15v-6'],
 flame:['M12 2c3 5 0 7-3 9-1-1-1-3-1-4-7 7-3 15 4 15s11-7 6-14c0 2-1 3-2 3 1-4-1-7-4-9Z','M9 20c-1-2 0-4 3-6 0 2 4 3 3 6'],
 search:['m21 21-5-5','M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
 play:['m9 5 11 7-11 7z'],pause:['M8 5v14','M16 5v14'],next:['m5 5 10 7-10 7z','M19 5v14'],previous:['m19 5-10 7 10 7z','M5 5v14'],
 heart:['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z'],
 plus:['M12 5v14','M5 12h14'],close:['m6 6 12 12','m18 6-12 12'],queue:['M4 6h16','M4 12h10','M4 18h10','m18 14 4 4-4 4'],note:['M9 18V5l12-2v13','M9 18a3 3 0 1 1-3-3h3','M21 16a3 3 0 1 1-3-3h3'],
 mute:['m11 5-6 4H2v6h3l6 4z','m16 9 6 6','m22 9-6 6'],
 upload:['M12 16V3m-5 5 5-5 5 5','M4 15v5h16v-5'],
 trash:['M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'],
 volume:['m11 5-6 4H2v6h3l6 4z','M15 8a6 6 0 0 1 0 8','M18 5a10 10 0 0 1 0 14'],up:['m6 15 6-6 6 6'],down:['m6 9 6 6 6-6'],radio:['M5 7h14a2 2 0 0 1 2 2v10H3V9a2 2 0 0 1 2-2z','m5 7 12-5','M7 13h.01','M12 12h6','M12 16h6'],file:['M14 2H6a2 2 0 0 0-2 2v16h16V8z','M14 2v6h6'],check:['m5 12 4 4L19 6']};
export function musicIcon(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const[key,value]of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round',class:'music-icon','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);for(const d of paths[name]||[]){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}return svg;}
