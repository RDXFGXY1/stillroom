import {h,button} from './dom.js?v=2.9.2';

// Keep the first visible item on screen when a resize changes page capacity.
export function pageRange(count,capacity,anchor){
  const size=Math.max(1,capacity),pages=Math.max(1,Math.ceil(count/size));
  const page=Math.min(pages-1,Math.max(0,Math.floor(anchor/size)));
  return {page,pages,start:page*size,end:Math.min(count,(page+1)*size)};
}

// The list fills the remaining space. Its controls live in an existing toolbar,
// so showing them cannot change the measured height and trigger a resize loop.
export function fitPages(list,label,layout,{keepMounted=false}={}){
  let anchor=0,size=1,rows=[],empty=null;
  const previous=button('‹',()=>move(-1),'',{'aria-label':'Previous '+label+' page'});
  const next=button('›',()=>move(1),'',{'aria-label':'Next '+label+' page'});
  const counter=h('span',{'aria-live':'polite'});
  const controls=h('div',{class:'page-controls',hidden:true,role:'group','aria-label':label+' pages'},previous,counter,next);
  function move(delta){anchor+=delta*size;paint();}
  function paint(){
    const {page,pages,start,end}=pageRange(rows.length,size,anchor);
    anchor=start;
    previous.disabled=page===0;
    next.disabled=page===pages-1;
    counter.textContent=(page+1)+' / '+pages;
    controls.hidden=pages===1;
    if(keepMounted)rows.forEach((row,i)=>{row.hidden=i<start||i>=end;});
    else list.replaceChildren(...(rows.length?rows.slice(start,end):empty?[empty]:[]));
  }
  list.fitSize=(width,height)=>{
    if(!width||!height)return;
    const capacity=typeof layout==='function'?layout(width,height):Math.floor(height/layout);
    if(size!==Math.max(1,capacity)){size=Math.max(1,capacity);paint();}
  };
  list.classList.add('fit-list');
  return {controls,update(items,placeholder=null,index=anchor){
    rows=items;empty=placeholder;anchor=index;
    if(keepMounted)list.replaceChildren(...rows);
    paint();
  }};
}

export function watchPages(screen){
  const observer=new ResizeObserver(entries=>{
    for(const {target,contentRect} of entries)target.fitSize(contentRect.width,contentRect.height);
  });
  screen.querySelectorAll('.fit-list').forEach(list=>observer.observe(list));
  return ()=>observer.disconnect();
}
