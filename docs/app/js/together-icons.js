// Small, consistent outline icons shared by the online controls.
const paths={
 down:['M6 9l6 6 6-6'],
 trophy:['M7 4h10v6a5 5 0 0 1-10 0z','M7 6H3v1a5 5 0 0 0 4 5M17 6h4v1a5 5 0 0 1-4 5M12 15v5M8 20h8'],
 exit:['M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5','M9 12h12m-5-5 5 5-5 5'],
 people:['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2','M16 3a4 4 0 0 1 0 8','M22 21v-2a4 4 0 0 0-3-3.87','M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
 link:['M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7l-1.7 1.7','M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l1.7-1.7'],
 chat:['M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z'],
 close:['M18 6 6 18','m6 6 12 12'],
};
export function togetherIcon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round',class:'together-icon','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 for(const d of paths[name]||[]){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}return svg;
}
