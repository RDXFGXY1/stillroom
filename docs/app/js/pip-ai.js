import {recentChat} from './assistant-core.js?v=2.8.2';
import {h,button} from './dom.js?v=2.8.2';
import {glyph} from './screens/study.js?v=2.8.2';

// Each key has its own conversation. These objects live only in this tab.
const models={Groq:['openai/gpt-oss-20b','openai/gpt-oss-120b'],Gemini:['gemini-3.5-flash-lite','gemini-3.6-flash','gemini-3.1-flash-lite']};
const profile=()=>({provider:'Gemini',model:'',key:'',turns:[],draft:''});
const planner=profile(),separate=profile();
let linked=true;
const btn=(label,fn,style='',attrs={})=>button(label,fn,'pip-button '+style,attrs);
const row=(...nodes)=>h('div',{class:'pip-tools'},...nodes);
const spacer=()=>h('span',{class:'pip-space'});

function bubble(turn){
  const mine=turn.role==='user';
  return h('div',{class:'pip-msg '+(mine?'mine':'theirs')},
    !mine&&h('img',{src:'assets/pip-happy.svg',alt:'Pip'}),
    h('span',{dir:'auto'},turn.content));
}

export function pipAI(out,plan,{quick=false,react=()=>{}}={}){
  const chat=plan===undefined;
  if(!['127.0.0.1','localhost','stillroom.localhost'].includes(location.hostname)){
    out.append(h('small',{},'Open Stillroom’s Windows app or local Python preview to use AI chat and planning.'));
    return;
  }
  let active=chat&&!linked?separate:planner,request;
  const mode=h('div',{class:'pip-tools pip-key-mode'});
  const setup=h('div',{class:'pip-key'});
  const input=h('textarea',{'aria-label':chat?'Message Pip':'Text to send',placeholder:'Message Pip…',
    rows:chat?2:5,maxlength:4000,dir:'auto',value:chat?active.draft:plan,spellcheck:'false'});
  const key=h('input',{type:'password',autocomplete:'off',spellcheck:'false',maxlength:512,'aria-label':'API key'});
  const log=h('div',{class:'pip-conversation',role:'log','aria-label':'Conversation with Pip'});
  const answer=h('div',{class:'pip-answer',role:'status',hidden:true});
  const error=h('small',{class:'pip-error',role:'alert',hidden:true});
  const send=btn('',submit,'strong');
  const composer=h('div',{class:chat?'pip-compose':'pip-plan-compose'},input,send);
  const privacy=h('small',{class:'pip-privacy'});
  const status=h('small',{class:'pip-model'});
  const fresh=btn('New chat',()=>{
    active.turns=[];
    active.draft=input.value='';
    error.hidden=true;
    renderChat();
    input.focus();
  },'pip-link');
  function renderChat(){
    if(!chat)return;
    fresh.hidden=!active.turns.length;
    if(quick){
      const reply=active.turns.at(-1)?.content;
      log.replaceChildren(h('div',{dir:'auto'},reply||'I’m listening. What’s up?'));
      log.scrollTop=0;
      return;
    }
    log.replaceChildren(...active.turns.map(bubble));
    if(!active.turns.length){
      const prompts=[
        ['Quiz me','Quiz me on a subject I choose. Ask one question at a time.'],
        ['Help me start','I’m procrastinating. Help me take one tiny step.'],
        ['Make me laugh','Tell me a joke about studying.']
      ];
      log.append(h('div',{class:'pip-intro'},
        h('img',{src:'assets/pip-happy.svg',alt:''}),
        h('strong',{},'What’s on your mind?'),
        h('small',{},'I’ve got tiny feet and plenty of time.'),
        row(...prompts.map(([label,text],i)=>btn([glyph(['book','play','flag'][i]),label],()=>{
          input.value=active.draft=text;input.focus();
        })))));
    }
    log.scrollTop=log.scrollHeight;
  }
  function showError(message){
    error.hidden=false;
    error.textContent=message;
  }
  function setLinked(value){
    if(linked===value)return;
    linked=value;
    active=linked?planner:separate;
    input.value=active.draft;
    configure();
    renderChat();
  }
  function configure(){
    error.hidden=answer.hidden=true;
    key.value='';
    if(chat)mode.replaceChildren(
      btn('Use AI plan key',()=>setLinked(true),'',{'aria-pressed':String(linked)}),
      btn('Separate key',()=>setLinked(false),'',{'aria-pressed':String(!linked)}),
      spacer(),fresh);
    const scope=active===separate?'Chat only':linked?'AI plan + Chat':'AI plan only';
    active.model ||= models[active.provider][0];
    const model=h('select',{'aria-label':'AI model'},...models[active.provider].map(name=>h('option',{value:name},name)));
    model.value=active.model;
    model.addEventListener('change',()=>{status.textContent=active.model=model.value;});
    status.textContent=active.model;
    if(quick){
      mode.hidden=setup.hidden=privacy.hidden=!!active.key;
      status.hidden=!active.key;
    }
    if(active.key){
      setup.replaceChildren(row(h('b',{},active.provider),h('small',{},scope),spacer(),
        btn('Forget key',()=>{
          Object.assign(active,profile(),{provider:active.provider});
          if(chat)active.draft=input.value;
          configure();renderChat();key.focus();
        },'pip-link')));
    }else{
      const providers=['Gemini','Groq'].map(name=>btn(name==='Gemini'?'Gemini':'Groq Cloud',()=>{
        if(name!==active.provider){active.provider=name;active.model='';configure();}
      },'',{'aria-pressed':String(name===active.provider)}));
      key.placeholder=active.provider==='Gemini'?'Google AI Studio API key':'Groq Cloud API key';
      setup.replaceChildren(row(...providers,spacer(),h('small',{},scope)),row(key,btn('Use key',useKey)),
        h('small',{},'Keys stay in this tab until you refresh, close it or forget the key.'));
    }
    setup.append(row(h('small',{},'Model'),model));
    privacy.textContent=(chat?'Only your message and up to six recent exchanges go to ':'Review the study text above before sending it to ')+active.provider+'. API usage may cost money.';
    setSend(false);
  }
  function useKey(){
    const value=key.value.trim().replace(/^Bearer\s+/i,'').replace(/^(['"])(.+)\1$/,'$2').trim();
    const expected=/^(AIza|AQ\.)/.test(value)?'Gemini':/^gsk_/.test(value)?'Groq':null;
    if(/^sk-/.test(value)){showError('Use a Google AI Studio or Groq Cloud key.');return false;}
    if(expected&&expected!==active.provider){
      active.provider=expected;
      active.model='';
      configure();
      key.value=value;
      showError('This looks like a '+expected+' key. Confirm the provider and press Use key again.');
      return false;
    }
    if(!/^[!-~]{1,512}$/.test(value)){
      showError('Enter a valid '+active.provider+' API key.');
      key.focus();
      return false;
    }
    active.key=value;
    configure();
    input.focus();
    return true;
  }
  function setSend(on){
    if(quick){
      send.replaceChildren(on?'Stop':glyph('arrow'));
      send.setAttribute('aria-label',on?'Stop':'Send');
    }else send.textContent=on?'Stop':chat?'Send':'Send to '+active.provider;
  }
  function busy(on){
    for(const control of out.querySelectorAll('button,input,select'))control.disabled=on;
    input.readOnly=on;
    send.disabled=false;
    setSend(on);
    log.setAttribute('aria-busy',String(on));
  }
  async function submit(){
    if(request){request.abort();return;}
    const text=input.value.trim();
    if(!text){showError('Write a message first.');input.focus();return;}
    if(!active.key&&!useKey())return;
    if([planner.key,separate.key].some(k=>k&&k.length>=12&&text.includes(k))){
      showError('Remove the API key from your message first.');return;
    }
    const payload=chat?{messages:recentChat(active.turns,text)}:{text};
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort('timeout'),50000);
    error.hidden=true;
    busy(true);
    react('thinking');
    if(chat){
      if(quick||!active.turns.length)log.replaceChildren();
      if(!quick)log.append(bubble(payload.messages.at(-1)));
      log.append(h('div',{class:'pip-thinking',role:'status'},'Pip is thinking',h('i'),h('i'),h('i')));
      log.scrollTop=log.scrollHeight;
      input.value='';
    }else{
      answer.hidden=false;
      answer.textContent='Pip is planning…';
    }
    let replied=false;
    try{
      const response=await fetch('/_stillroom/'+(chat?'chat':'plan'),{
        method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',credentials:'omit',
        body:JSON.stringify({provider:active.provider,key:active.key,model:active.model,...payload}),signal:controller.signal
      });
      const data=await response.json().catch(()=>({error:'Pip needs the updated Windows app or Python server. Restart it and retry.'}));
      if(controller.signal.aborted)return;
      if(!response.ok||!(chat?data.reply:data.plan)){
        if(quick)setup.hidden=false;
        showError(data.error||'No reply received. Try again.');
        answer.hidden=true;
      }else if(chat){
        active.turns.push({role:'user',content:text},{role:'assistant',content:data.reply});
        active.draft='';
      }else answer.textContent=data.plan;
      replied=!!response.ok&&!!(chat?data.reply:data.plan);
    }catch{
      answer.hidden=true;
      if(controller.signal.reason==='timeout')showError('Pip waited too long. Try sending again.');
      else if(!controller.signal.aborted)showError('Could not reach Pip. Check the local server.');
    }finally{
      clearTimeout(timeout);
      if(request===controller){
        request=null;
        if(chat){input.value=active.draft;renderChat();}
        busy(false);
        react(replied?'talking':'ready');
        if(out.contains(document.activeElement)||document.activeElement===document.body)input.focus({preventScroll:true});
      }
    }
  }
  key.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();useKey();}});
  if(chat){
    input.addEventListener('input',()=>{active.draft=input.value;});
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!request)submit();}
    });
  }
  if(quick){
    input.rows=1;
    input.placeholder='Talk to Pip…';
    const expand=btn(glyph('open'),()=>{location.hash='#pip';},'pip-expand',{'aria-label':'Open Pip workspace'});
    out.append(row(h('strong',{},'Pip'),status,spacer(),expand),mode,setup,log,composer,error,privacy);
  }else out.append(...(chat?[mode,setup,log,composer]:[setup,composer,answer]),error,privacy);
  configure();
  renderChat();
  if(quick)(active.key?input:key).focus({preventScroll:true});
  else if(chat)requestAnimationFrame(()=>{if(log.isConnected)log.scrollTop=log.scrollHeight;});
  return ()=>{request?.abort();request=null;key.value='';};
}
