import {enterDialog,exitDialog,enterToast,exitToast} from './motion.js?v=2.7.2';
import {pickerControl} from './pickers.js?v=2.7.2';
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
export const field = (label,input)=>{
  const control=pickerControl(input,label);
  return h(control===input?'label':'div',{class:'field'},h('span',{},label),control);
};
export const empty = (title,description,action)=>h('div',{class:'empty-state'},h('span',{class:'empty-star','aria-hidden':'true'},'✦'),h('h3',{},title),h('p',{},description),action);
export const panel = (title,...content)=>h('section',{class:'glass'},h('div',{class:'panel-heading'},h('h2',{},title)),...content);
export function toast(text,error=false) {
  const node=h('div',{class:`toast${error?' error':''}`,role:error?'alert':'status'},text);
  document.getElementById('toasts').append(node);enterToast(node);setTimeout(()=>exitToast(node),5000);
}
export function dialog(title, build) {
  const node=h('dialog',{class:'modal org-modal','aria-label':title});
  const close=()=>exitDialog(node,()=>{node.close();node.remove();});
  node.append(h('div',{class:'panel-heading'},h('h2',{},title),button('×',close,'icon-button',{'aria-label':'Close dialog'})));
  build(node,close);
  const first=node.querySelector('input:not([hidden],[type=color],[type=file],[type=checkbox],[disabled]),textarea');
  if(first)first.autofocus=true;
  document.body.append(node);
  node.addEventListener('cancel',event=>{event.preventDefault();close();});
  node.showModal();
  enterDialog(node);
  return node;
}
export function confirmAction(title,description,action) {
 return dialog(title,(box,close)=>{
  const themed=box.classList.contains('org-modal'),destructive=/^delete\b/i.test(title);
  if(themed)box.classList.add('org-confirm');
  const confirm=button(destructive?title.replace(/\?$/,''):'Confirm',async()=>{
   confirm.disabled=true;
   try{await action();close();}catch(error){confirm.disabled=false;throw error;}
  },themed?'org-action'+(destructive?' org-confirm-danger':''):'primary');
  box.append(h('p',{class:themed?'org-confirm-description':'muted'},description),h('div',{class:themed?'org-confirm-actions':'actions'},button('Cancel',close,themed?'org-action org-confirm-cancel':''),confirm));
 });
}
export function inputDialog(title,fields,onSave) {
  return dialog(title,(box,close)=>{
    const form=h('form',{class:'form-stack'}), inputs={};
    fields.forEach((f,index)=>{
      const input=f.options?h('select',{name:f.name},f.options.map(o=>h('option',{value:o.value,selected:String(o.value)===String(f.value)},o.label))):h(f.type==='textarea'?'textarea':'input',{name:f.name,type:f.type||'text',value:f.value??'',required:!!f.required,min:f.min,max:f.max,maxlength:f.maxlength||500});
      inputs[f.name]=input;
      const previous=inputs[fields[index-1]?.name];
      if(f.type==='color'&&previous?.tagName==='INPUT'&&previous.type==='text'){
        input.setAttribute('aria-label',f.label);const row=h('div',{class:'org-folder-fields'});previous.replaceWith(row);row.append(previous,input);
      }else{
        const group=field(f.label,input);
        group.dataset.field=f.name;
        form.append(group);
      }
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
