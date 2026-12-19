import {viewPresentation} from './navigation.js?v=2.9.4';
export const routes=['planner','modules','timer','tasks','stats','notes','journal','sounds','scenes','pip','together'];
// The walkthrough visits screens without adding history entries or replacing an invite URL.
let tourRoute;
export function setTourRoute(route){tourRoute=route;}
export function currentRoute(){if(tourRoute)return tourRoute;const [name,id,detail]=location.hash.slice(1).split('/');return{name:[...routes,'import','module','inventory'].includes(name)?name:'timer',id:id||'',detail:detail||''};}
export function syncDock(){const route=currentRoute().name;document.querySelectorAll('.dock a').forEach(link=>{const target=link.hash.slice(1),active=target===route||(route==='module'&&target==='modules')||(route==='import'&&target===(currentRoute().id?'modules':'tasks'))||(route==='inventory'&&target==='notes');link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});document.body.dataset.route=route;document.body.classList.toggle('workspace-open',!viewPresentation(currentRoute()).timer);}
