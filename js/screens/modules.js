import {h,button,panel,ring,confirmAction} from '../dom.js';
import {state} from '../store.js';
import {transact} from '../db.js';
import {editModule,afterChange} from './shared.js';
export function modulesScreen(){
  const grid=h('div',{class:'module-grid'});
  state.modules.forEach(module=>{
    const chapters=state.nodes.filter(n=>n.moduleId===module.id&&n.type==='folder'&&!n.archived),done=chapters.filter(n=>n.status==='done').length,progress=chapters.length?done/chapters.length:0;
    const today=new Date(),exam=module.examDate?new Date(module.examDate+'T12:00:00'):null;
    const days=exam?Math.round((Date.UTC(exam.getFullYear(),exam.getMonth(),exam.getDate())-Date.UTC(today.getFullYear(),today.getMonth(),today.getDate()))/86400000):null;
    const card=h('article',{class:'module-card',style:`--module-color:${/^#[0-9a-f]{6}$/i.test(module.color)?module.color:'#b9a7f0'}`},button([ring(progress,`${Math.round(progress*100)}%`),h('h3',{},module.name),h('span',{class:'muted'},`${done} of ${chapters.length} chapters`),h('span',{class:'muted small-text'},days===null?'No exam date':days<0?'Exam date passed':days===0?'Exam today':`Exam in ${days} days`)],()=>{location.hash='#module/'+module.id;},'module-open'),h('div',{class:'module-tools'},button('Edit',()=>editModule(module),'small'),button('Delete',()=>confirmAction('Delete module?',`Remove “${module.name}”? Its files and tasks will be kept without a module.`,async()=>{await transact(['modules','nodes','tasks','deadlines'],'readwrite',tx=>{tx.objectStore('modules').delete(module.id);state.nodes.filter(n=>n.moduleId===module.id).forEach(n=>tx.objectStore('nodes').put({...n,moduleId:''}));state.tasks.filter(n=>n.moduleId===module.id).forEach(n=>tx.objectStore('tasks').put({...n,moduleId:''}));state.deadlines.filter(n=>n.moduleId===module.id).forEach(n=>tx.objectStore('deadlines').put({...n,moduleId:''}));});await afterChange();}),'small')));
    grid.append(card);
  });
  grid.append(button('+ Add module',()=>editModule(),'add-module'));
  const box=panel('My modules',grid);box.querySelector('.panel-heading').append(h('span',{class:'muted'},'A home for every subject'));return h('div',{class:'modules-screen'},box);
}
