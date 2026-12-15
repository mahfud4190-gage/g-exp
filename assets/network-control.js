/* G-Exp Airport Experience Network — network-wide consolidated control.
 * Read-through canonical data; write-through only via existing server-validated update endpoint.
 * Does not replace Station Network, Station 360 or any BO input page.
 */
(function(){
'use strict';
const hostId='geNetworkControl';
const domains={
 fra:{label:'FRA',collection:'documents',name:r=>r.title||r.name||r.documentNumber,ref:r=>r.documentNumber||r.fraReference||r.id,period:r=>r.utilizationEndDate||r.budgetYear||r.fiscalYear,fields:{title:'Title',remarks:'Notes',utilizationStartDate:'Utilization From',utilizationEndDate:'Utilization End'}},
 agreement:{label:'PKS / Agreements',sources:['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','documents'],name:r=>r.serviceName||r.title||r.name||r.loungeName,ref:r=>r.agreementReference||r.agreementNumber||r.documentNumber||r.contractNumber||r.id,period:r=>r.effectiveTo||r.endDate||r.contractEnd,fields:{}},
 personnel:{label:'Human Resources',collection:'personnel',name:r=>r.role||r.position||r.name,ref:r=>r.jobTitle||r.id,period:r=>r.reportingPeriod,fields:{headcount:'Headcount',availability:'Availability',remarks:'Remarks'}},
 equipment:{label:'Equipment',collection:'stationMaterials',name:r=>r.itemName||r.equipmentName||r.name||r.title,ref:r=>r.id,period:r=>r.inspectionDueDate||r.maintenanceDueDate,fields:{quantity:'Quantity',condition:'Condition',inspectionDueDate:'Inspection Due'}},
 sky:{label:'Sky Priority',collection:'skyPriority',name:r=>r.serviceName||r.name||r.title,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{availability:'Availability',readiness:'Readiness',remarks:'Remarks'}},
 capability:{label:'Capability',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{availability:'Availability',condition:'Condition',remarks:'Remarks'}},
 monitoring:{label:'Monitoring & Assessment',sources:['monitoringAssessments','monitoringWorks'],name:r=>r.title||r.name||r.assessmentName,ref:r=>r.id,period:r=>r.dueDate||r.scheduledDate,fields:{remarks:'Remarks',dueDate:'Due Date'}},
 initiative:{label:'Initiatives & Milestones',collection:'initiatives',name:r=>r.name||r.title,ref:r=>r.initiativeCode||r.code||r.id,period:r=>r.dueDate||r.endDate,fields:{}},
 budget:{label:'Budget & Financial',collection:null,name:r=>r.name,ref:r=>r.id,period:r=>'',fields:{}}
};
const keys=[...new Set(Object.values(domains).flatMap(d=>d.collection?[d.collection]:d.sources||[]).filter(Boolean))];
const arr=x=>Array.isArray(x)?x:[];
const val=x=>String(x??'').trim();
const esc=x=>val(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sc=x=>val(typeof x==='object'?(x.stationCode||x.code||x.iata||x.id):x).toUpperCase();
const stations=r=>[r.stationCode,r.station,r.airport,r.relatedAirport,r.bo,r.branchOffice,r.stationCodes,r.stations].flatMap(v=>Array.isArray(v)?v:(v===undefined||v===null?[]:val(v).split(/[,;|]+/))).map(sc).filter(Boolean);
const fra=r=>/\bFRA\b|FINANCIAL REALIZATION APPROVAL|FUND REALIZATION/i.test([r.documentType,r.category,r.type,r.documentCategory,r.requestType,r.kind].join(' '));
const agreement=r=>/AGREEMENT|CONTRACT|PKS|ADDENDUM|AMENDMENT/i.test([r.documentType,r.category,r.type,r.title,r.name].join(' '));
const asDate=x=>/^\d{4}-\d{2}-\d{2}/.test(val(x))?val(x).slice(0,10):'';
const years=r=>[r.budgetYear,r.fiscalYear,r.year,r.utilizationStartDate,r.utilizationEndDate,r.effectiveFrom,r.effectiveTo,r.startDate,r.endDate,r.contractStart,r.contractEnd,r.dueDate,r.inspectionDueDate,r.maintenanceDueDate,r.reportingPeriod].map(x=>{const m=val(x).match(/\b(20\d\d)\b/);return m?Number(m[1]):null}).filter(Boolean);
const periodMatch=(r,mode,from,to)=>{if(mode==='all')return true;const ys=years(r);if(!ys.length)return false;const a=Math.min(...ys),b=Math.max(...ys);return a<=to&&b>=from};
const state={category:'overview',createStation:null,station:'all',period:'all',from:new Date().getFullYear(),to:new Date().getFullYear(),q:'',editId:null,editStation:null,busy:false};
const permitted=()=>['super admin','superadmin','super administrator','management','head office','ge team','ground experience team'].includes(val((window.gxGetSession?.()||{}).role).toLowerCase());
const isEditor=()=>{const s=window.gxGetSession?.()||{},role=val(s.role).toLowerCase(),level=val(s.accessLevel).toLowerCase();return ['super admin','superadmin','super administrator'].includes(role)||(['head office','ge team','ground experience team'].includes(role)&&level==='admin')};
function getRows(){
 const data=window.GEStore?.get?.()||{},d=domains[state.category];if(!d||!d.collection&&!d.sources)return [];
 const sources=d.sources||[d.collection],out=[];
 sources.forEach(c=>arr(data[c]).forEach(r=>{
  if(state.category==='fra'&&!fra(r))return;
  if(state.category==='agreement'&&c==='documents'&&(!agreement(r)||fra(r)))return;
  const codes=[...new Set(stations(r))];
  codes.forEach(station=>out.push({station,collection:c,record:r,id:val(r.id),category:state.category}));
 }));
 return out;
}
function networkStations(){try{return window.GEStation360?.network360?.()||[]}catch{return []}}
const sourcePage=category=>({fra:'planning-documents-hub',agreement:'service-provider',personnel:'capability-classification',equipment:'station-resources',sky:'service-experience',capability:'capability-classification',monitoring:'monitoring-assessment',initiative:'inisiatif',budget:'budget-cost'})[category]||'airport-experience';
const select=(id,options,current)=>`<select class="ge-input" id="${id}">${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
const missingRow=station=>({station,collection:'',record:null,id:'',category:state.category,missing:true});
function stationCodes(){const names=networkStations().map(x=>sc(x.code));return [...new Set([...names,...Object.keys(domains).flatMap(category=>{const old=state.category;state.category=category;const result=getRows().map(x=>x.station);state.category=old;return result;})])].filter(Boolean).sort()}
function selectedRows(){const all=getRows().filter(x=>periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));
 const grouped=new Map();all.forEach(row=>{const g=grouped.get(row.station)||[];g.push(row);grouped.set(row.station,g)});
 return stationCodes().filter(code=>state.station==='all'||code===state.station).flatMap(code=>grouped.get(code)||[missingRow(code)]).filter(x=>!state.q||[x.station,x.record&&domains[state.category].name(x.record),x.record&&domains[state.category].ref(x.record),x.record?.status].join(' ').toLowerCase().includes(state.q.toLowerCase()));}
function networkSummary(){const old=state.category;const grouped={};for(const category of ['fra','agreement','personnel','equipment','sky','capability','monitoring','initiative']){state.category=category;grouped[category]=getRows().filter(x=>periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));}state.category=old;
 return stationCodes().filter(code=>(state.station==='all'||code===state.station)&&(!state.q||code.toLowerCase().includes(state.q.toLowerCase()))).map(code=>{const counts=Object.fromEntries(Object.entries(grouped).map(([k,rows])=>[k,rows.filter(x=>x.station===code).length]));return {code,counts};});}
function fieldInput(key,label,value){const isDate=/date$/i.test(key),numeric=/^(quantity|headcount|budgetYear)$/.test(key);return `<label>${esc(label)}<input class="ge-input" name="${esc(key)}" type="${isDate?'date':numeric?'number':'text'}" ${numeric?'min="0"':''} value="${esc(value??'')}" /></label>`}
function editorFields(x){const d=domains[state.category];return Object.entries(d.fields||{}).map(([key,label])=>fieldInput(key,label,x.record?.[key]||'')).join('')}
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 const editor=isEditor(),overview=state.category==='overview';
 const options=[['overview','Station Overview'],...Object.entries(domains).map(([v,d])=>[v,d.label])];
 const stationOptions=[['all','All Stations'],...stationCodes().map(x=>[x,x])];
 const filters=`<div class="ge-nc-filter" role="group" aria-label="Network filters">
 <label>Category${select('geNcCategory',options,state.category)}</label><label>Station${select('geNcStation',stationOptions,state.station)}</label>
 <label>Period${select('geNcPeriod',[['all','All Periods'],['single','Single Year'],['range','Year Range']],state.period)}</label>
 ${state.period!=='all'?`<label>From Year<input id="geNcFrom" class="ge-input" type="number" min="2000" max="2100" value="${state.from}" /></label>`:''}
 ${state.period==='range'?`<label>To Year<input id="geNcTo" class="ge-input" type="number" min="2000" max="2100" value="${state.to}" /></label>`:''}
 <label>Search<input id="geNcSearch" class="ge-input" value="${esc(state.q)}" placeholder="Station or record..." /></label></div>`;
 const th=t=>`<th scope="col">${t}</th>`;
 let table='',total=0,covered=0;
 if(overview){const data=networkSummary();total=data.length;covered=data.length;
  const cols=[['fra','FRA'],['agreement','PKS'],['personnel','HR'],['equipment','Equipment'],['sky','Sky Priority'],['capability','Capability'],['monitoring','Monitoring'],['initiative','Initiative']];
  table=`<thead><tr>${th('Branch Office')}${cols.map(c=>th(c[1])).join('')}${th('Details')}</tr></thead><tbody>${data.map(({code,counts})=>`<tr><th scope="row">${esc(code)}</th>${cols.map(([category])=>`<td><button class="ge-nc-count" type="button" data-category="${category}" data-station="${esc(code)}" aria-label="${esc(code)} ${esc(category)}: ${counts[category]} records">${counts[category]?counts[category]:'—'}</button></td>`).join('')}<td><a class="ge-link" href="app.html?page=station-360&amp;station=${encodeURIComponent(code)}">Station 360</a></td></tr>`).join('')||'<tr><td colspan="10">No stations found.</td></tr>'}</tbody>`;
 }else{
  const rows=selectedRows();total=rows.filter(x=>!x.missing).length;covered=new Set(rows.filter(x=>!x.missing).map(x=>x.station)).size;
  const d=domains[state.category],fields=d.fields||{};
  table=`<thead><tr>${['Station','Reference','Item / Service','Period / Due','Status',editor?'Update / Details':'Details'].map(th).join('')}</tr></thead><tbody>${rows.map(x=>{
   if(x.missing){const create=editor&&state.category==='fra'?`<button class="ge-btn primary ge-nc-inline-btn" type="button" data-create-fra="${esc(x.station)}">Add FRA</button>`:'';
    return `<tr class="ge-nc-missing"><th scope="row">${esc(x.station)}</th><td>—</td><td>Not reported</td><td>—</td><td>Not reported</td><td>${create}${editor&&state.category!=='fra'?`<a class="ge-link" href="app.html?page=${sourcePage(state.category)}">Open source</a>`:''}<a class="ge-link" href="app.html?page=station-360&amp;station=${encodeURIComponent(x.station)}">Station 360</a></td></tr>`;
   }
   const r=x.record,editing=editor&&state.editId===x.collection+':'+x.id&&state.editStation===x.station,createExtra=editor&&state.category==='fra';
   const locked=state.category==='fra'&&['approved','superseded'].includes(val(r.status).toLowerCase());
   const cells=editing?`<td colspan="4"><form class="ge-nc-edit-form" data-edit-form="1"><div class="ge-nc-edit-fields">${editorFields(x)}</div><div class="ge-nc-edit-actions"><button class="ge-btn primary" type="submit">Save</button><button class="ge-btn" type="button" data-cancel-edit="1">Cancel</button></div></form></td>`:`<td>${esc(d.ref(r)||'—')}</td><td>${esc(d.name(r)||'—')}</td><td>${esc(d.period(r)||'—')}</td><td>${esc(r.status||r.availability||r.condition||'—')}</td>`;
   return `<tr><th scope="row">${esc(x.station)}</th>${cells}<td class="ge-nc-actions">${editor&&x.id&&Object.keys(fields).length&&!locked&&!editing?`<button type="button" class="ge-btn ge-nc-inline-btn" data-edit="${esc(x.collection+':'+x.id)}" data-station="${esc(x.station)}">Edit</button>`:''}${createExtra?`<button class="ge-btn ge-nc-inline-btn" type="button" data-create-fra="${esc(x.station)}">Add FRA</button>`:''}<a class="ge-link" href="app.html?page=station-360&amp;station=${encodeURIComponent(x.station)}">Details</a><a class="ge-link" href="app.html?page=${sourcePage(state.category)}">Source</a></td></tr>`;
  }).join('')||'<tr><td colspan="6">No stations match the selected filters.</td></tr>'}</tbody>`;
 }
 const newFra=editor&&state.createStation?`<form class="ge-nc-create" id="geNcCreateFRA"><div class="ge-nc-create-head"><strong>New FRA — ${esc(state.createStation)}</strong><button type="button" class="ge-btn" data-cancel-create>Cancel</button></div><p>Creates a Draft FRA in the existing Planning Documents collection. Approval remains in the source workflow.</p><div class="ge-nc-edit-fields">${fieldInput('documentNumber','FRA Reference','')}${fieldInput('title','Title','')}${fieldInput('budgetYear','Fiscal Year',new Date().getFullYear())}${fieldInput('utilizationStartDate','Utilization From','')}${fieldInput('utilizationEndDate','Utilization End','')}${fieldInput('remarks','Notes','')}</div><div class="ge-nc-edit-actions"><button class="ge-btn primary" type="submit">Save Draft FRA</button></div></form>`:'';
 host.innerHTML=`<div class="ge-nc-content"><div class="ge-nc-title"><div><h2>Network Management Control</h2><p>All Branch Offices · Operational pages remain the source of truth.</p></div><span class="ge-nc-mode">${editor?'HO Admin / Superadmin — editable fields':'Consolidated read-only view'}</span></div>${filters}<div class="ge-nc-summary" id="geNcStatus" role="status" aria-live="polite">${overview?`${total} stations · Cross-domain overview`:`${total} records · ${covered} stations with records · ${stationCodes().length} stations in network`}</div>${state.category==='budget'?'<p class="ge-nc-note">Budget amounts and approvals remain in Budget & Financial. <a href="app.html?page=budget-cost">Open Budget & Financial</a>.</p>':''}${newFra}<div class="ge-table-wrap ge-nc-table"><table data-table-manual="true">${table}</table></div></div>`;
 const bind=(id,event,key,convert=x=>x)=>host.querySelector('#'+id)?.addEventListener(event,e=>{state[key]=convert(e.target.value);if(key==='category'||key==='station'){state.editId=null;state.createStation=null;}render()});
 bind('geNcCategory','change','category');bind('geNcStation','change','station');bind('geNcPeriod','change','period');bind('geNcFrom','change','from',Number);bind('geNcTo','change','to',Number);
 host.querySelector('#geNcSearch')?.addEventListener('change',e=>{state.q=e.target.value;render()});
 host.querySelectorAll('[data-category]').forEach(btn=>btn.addEventListener('click',()=>{state.category=btn.dataset.category;state.station='all';state.editId=null;state.createStation=null;render()}));
 host.querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>{state.editId=btn.dataset.edit;state.editStation=btn.dataset.station;state.createStation=null;render()}));
 host.querySelector('[data-cancel-edit]')?.addEventListener('click',()=>{state.editId=null;state.editStation=null;render()});
 host.querySelectorAll('[data-create-fra]').forEach(btn=>btn.addEventListener('click',()=>{state.editId=null;state.createStation=btn.dataset.createFra;render();host.querySelector('#geNcCreateFRA')?.scrollIntoView({block:'nearest'})}));
 host.querySelector('[data-cancel-create]')?.addEventListener('click',()=>{state.createStation=null;render()});
 host.querySelector('[data-edit-form]')?.addEventListener('submit',save);
 host.querySelector('#geNcCreateFRA')?.addEventListener('submit',createFra);
}
async function postUpdate(payload){
 const user=await window.GXFirebase?.currentUser?.();if(!user)throw Error('Authentication required');
 const token=await user.getIdToken();const response=await fetch('/api/station-360-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload)});
 const result=await response.json();if(!response.ok||!result.ok)throw Error(result.message||'Update rejected');return result;
}
function toggleBusy(form,busy){const button=form.querySelector('[type="submit"]');if(button){button.disabled=busy;if(busy)button.dataset.originalLabel=button.textContent,button.textContent='Saving…';else button.textContent=button.dataset.originalLabel||'Save';}}
function reportError(message){const el=document.getElementById('geNcStatus');if(el){el.textContent='Not saved: '+message;el.setAttribute('role','alert')}}
async function save(ev){ev.preventDefault();if(!isEditor()||state.busy||!state.editId)return;
 const [collection,...parts]=state.editId.split(':'),id=parts.join(':'),row=getRows().find(x=>x.collection===collection&&x.id===id&&x.station===state.editStation);if(!row)return;
 const form=ev.currentTarget,changes={};const fields=domains[state.category]?.fields||{};
 for(const input of form.querySelectorAll('[name]'))if(Object.hasOwn(fields,input.name))changes[input.name]=['quantity','headcount','budgetYear'].includes(input.name)?Number(input.value):input.value;
 state.busy=true;toggleBusy(form,true);
 try{await postUpdate({action:'UPDATE',collection,id,station:state.editStation,changes,expectedUpdatedAt:typeof row.record.updatedAt==='string'?row.record.updatedAt:undefined});await window.GEStore?.hydrate?.([collection]);state.editId=null;state.editStation=null;render();document.getElementById('geNcStatus').textContent='Saved to the canonical record.';}
 catch(err){reportError(err.message||'Unknown error');toggleBusy(form,false)}finally{state.busy=false}
}
async function createFra(ev){ev.preventDefault();if(!isEditor()||state.busy||!state.createStation)return;
 const form=ev.currentTarget,raw=Object.fromEntries([...form.querySelectorAll('[name]')].map(el=>[el.name,el.value.trim()]));
 if(!raw.title||!raw.documentNumber||!/^20\d\d$/.test(raw.budgetYear)){reportError('FRA reference, title and valid fiscal year are required.');return}
 if(raw.utilizationStartDate&&raw.utilizationEndDate&&raw.utilizationStartDate>raw.utilizationEndDate){reportError('Utilization From must not be after Utilization End.');return}
 const changes={...raw,budgetYear:Number(raw.budgetYear)},station=state.createStation;
 // IDs are technical keys; FRA references are preserved separately and may contain /.
 const id='fra-'+crypto.randomUUID();state.busy=true;toggleBusy(form,true);
 try{await postUpdate({action:'CREATE',recordType:'FRA',collection:'documents',station,id,changes});await window.GEStore?.hydrate?.(['documents']);state.createStation=null;render();document.getElementById('geNcStatus').textContent='Draft FRA created in Planning Documents.';}
 catch(err){reportError(err.message||'Unknown error');toggleBusy(form,false)}finally{state.busy=false}
}
async function init(){
 if(!document.getElementById(hostId))return;
 const host=document.getElementById(hostId);if(!permitted()){host.remove();return;}host.innerHTML='<p class="ge-nc-note">Loading network data…</p>';
 try{await window.GEStore?.hydrate?.(keys);render()}catch(error){host.innerHTML='<p class="ge-nc-note" role="alert">Network data could not be loaded. '+esc(error.message)+'</p>'}
}
window.GENetworkControl={init,domains,stationCodes:stations,periodMatch};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
