export function mergeChatMessages(current,incoming){
 const messages=new Map(current.map(message=>[message.id,message]));
 for(const message of incoming||[]){
  if(!message||typeof message.id!=='string'||!Number.isSafeInteger(message.seq)||message.seq<1||typeof message.text!=='string'||message.text.length>500||typeof message.authorId!=='string'||typeof message.name!=='string'||!Number.isFinite(message.createdAt))continue;
  messages.set(message.id,message);
 }
 return [...messages.values()].sort((a,b)=>a.seq-b.seq).slice(-100);
}
