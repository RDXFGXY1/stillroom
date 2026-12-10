import {enterDialog,exitDialog,enterToast,exitToast} from './motion.js?v=2.6.0-beta.5';
export function h(tag, attrs={}, ...children) {
  const node=document.createElement(tag);
  for (const [name,value] of Object.entries(attrs || {})) {
    if (name.startsWith('on') && typeof value==='function') node.addEventListener(name.slice(2).toLowerCase(),value);
    else if (name==='class') node.className=value;
    else if (name==='text') node.textContent=value;
    else if (value===false || value==null) continue;
    else if (['value','checked','disabled','selected','hidden','draggable'].includes(name)) node[name]=value;
    else node.setAttribute(name,value===true?'':value);
  }
  for (const child of children.flat(Infinity)) if(child!=null && child!==false) node.append(child instanceof Node?child:document.createTextNode(String(child)));
  return node;
}
export const button = (text, action, className='',attrs={})=>h('button',{type:'button',class:className,onclick:async event=>{try{await action?.(event);}catch(error){toast(error.message || 'Something went wrong.',true);}},...attrs},text);
export const link = (text,href,className='')=>h('a',{href,class:className},text);
export const field = (label,input)=>h('label',{class:'field'},h('span',{},label),input);
export const empty = (title,description,action)=>h('div',{class:'empty-state'},h('span',{class:'empty-star','aria-hidden':'true'},'✦'),h('h3',{},title),h('p',{},description),action);
export const panel = (title,...content)=>h('section',{class:'glass'},h('div',{class:'panel-heading'},h('h2',{},title)),...content);
export function toast(text,error=false) {
  const node=h('div',{class:`toast${error?' error':''}`,role:error?'alert':'status'},text);
  document.getElementById('toasts').append(node);enterToast(node);setTimeout(()=>exitToast(node),5000);
}
export function dialog(title, build) {
  const node=h('dialog',{class:'modal'});
  const close=()=>exitDialog(node,()=>{node.close();node.remove();});
  node.append(h('div',{class:'panel-heading'},h('h2',{},title),button('×',close,'icon-button',{'aria-label':'Close dialog'})));
  build(node,close); document.body.append(node); node.addEventListener('cancel',event=>{event.preventDefault();close();});node.showModal();enterDialog(node);return node;
}
export function confirmAction(title,description,action) {dialog(title,(box,close)=>{box.append(h('p',{class:'muted'},description),h('div',{class:'actions'},button('Cancel',close),button('Confirm',async()=>{await action();close();},'primary')));});}
export function inputDialog(title,fields,onSave) {
  return dialog(title,(box,close)=>{
    const form=h('form',{class:'form-stack'}), inputs={};
    fields.forEach(f=>{
      const input=f.options?h('select',{name:f.name},f.options.map(o=>h('option',{value:o.value,selected:String(o.value)===String(f.value)},o.label))):h(f.type==='textarea'?'textarea':'input',{name:f.name,type:f.type||'text',value:f.value??'',required:!!f.required,min:f.min,max:f.max,maxlength:f.maxlength||500});
      inputs[f.name]=input;form.append(field(f.label,input));
    });
    form.append(h('div',{class:'actions'},button('Cancel',close),h('button',{type:'submit',class:'primary'},'Save')));
    form.addEventListener('submit',async e=>{e.preventDefault();try{await onSave(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])));close();}catch(error){toast(error.message,true);}});box.append(form);
  });
}
export const timeLabel = seconds => seconds<60?`${Math.floor(seconds)}s`:`${Math.floor(seconds/3600)?Math.floor(seconds/3600)+'h ':''}${Math.floor(seconds%3600/60)}m`;
export function ring(progress,label,caption='') {
  const node=h('div',{class:'session-ring'});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 200 200');svg.setAttribute('aria-hidden','true');
  [false,true].forEach(active=>{const c=document.createElementNS(svg.namespaceURI,'circle');for(const[k,v]of Object.entries({cx:100,cy:100,r:89,fill:'none','stroke-width':active?6:5,stroke:active?'var(--peach)':'rgba(255,255,255,.12)'}))c.setAttribute(k,v);if(active){c.setAttribute('stroke-dasharray','559.2');c.setAttribute('stroke-dashoffset',String(559.2*(1-Math.min(1,Math.max(0,progress)))));c.setAttribute('stroke-linecap','round');c.classList.add('ring-value');}svg.append(c);});
  node.append(svg,h('div',{class:'ring-center'},h('strong',{},label),h('span',{class:'muted'},caption)));return node;
}
