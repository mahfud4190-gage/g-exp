/* G-Exp Airport Experience Network — network-wide consolidated control.
 * Read-through canonical data; write-through only via existing server-validated update endpoint.
 * Does not replace Station Network, Station 360 or any BO input page.
 */
(function(){
'use strict';
const hostId='geNetworkControl';
const domains={
 fra:{label:'FRA',collection:'documents',name:r=>r.title||r.name||r.documentNumber,ref:r=>r.documentNumber||r.fraReference,period:r=>r.utilizationEndDate||r.budgetYear||r.fiscalYear,fields:{title:'Title',remarks:'Notes',utilizationStartDate:'Utilization From',utilizationEndDate:'Utilization End'}},
 agreement:{label:'PKS / Agreements',sources:['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','documents'],name:r=>r.serviceName||r.title||r.name||r.loungeName,ref:r=>r.agreementReference||r.agreementNumber||r.documentNumber||r.contractNumber,period:r=>r.effectiveTo||r.endDate||r.contractEnd,fields:{}},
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
const state={category:'overview',expandedStation:null,createStation:null,station:'all',period:'all',from:new Date().getFullYear(),to:new Date().getFullYear(),q:'',editId:null,editStation:null,busy:false};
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
function stationCodes(){const names=networkStations().map(x=>sc(x.code));return [...new Set([...names,...Object.keys(domains).flatMap(category=>{const old=state.category;state.category=category;const result=getRows().map(x=>x.station);state.category=old;return result;})])].filter(code=>/^[A-Z]{3}$/.test(code)&&code!=='ALL').sort()}
function selectedRows(){const all=getRows().filter(x=>periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));
 const grouped=new Map();all.forEach(row=>{const g=grouped.get(row.station)||[];g.push(row);grouped.set(row.station,g)});
 return stationCodes().filter(code=>state.station==='all'||code===state.station).flatMap(code=>grouped.get(code)||[missingRow(code)]).filter(x=>!state.q||[x.station,x.record&&domains[state.category].name(x.record),x.record&&domains[state.category].ref(x.record),x.record?.status].join(' ').toLowerCase().includes(state.q.toLowerCase()));}
function networkSummary(){const old=state.category;const grouped={};for(const category of ['fra','agreement','personnel','equipment','sky','capability','monitoring','initiative']){state.category=category;grouped[category]=getRows().filter(x=>periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));}state.category=old;
 return stationCodes().filter(code=>(state.station==='all'||code===state.station)&&(!state.q||code.toLowerCase().includes(state.q.toLowerCase()))).map(code=>{const counts=Object.fromEntries(Object.entries(grouped).map(([k,rows])=>[k,rows.filter(x=>x.station===code).length]));return {code,counts};});}
function fieldInput(key,label,value){const isDate=/date$/i.test(key),numeric=/^(quantity|headcount|budgetYear)$/.test(key);return `<label>${esc(label)}<input class="ge-input" name="${esc(key)}" type="${isDate?'date':numeric?'number':'text'}" ${numeric?'min="0"':''} value="${esc(value??'')}" /></label>`}
function editorFields(x){const d=domains[state.category];return Object.entries(d.fields||{}).map(([key,label])=>fieldInput(key,label,x.record?.[key]||'')).join('')}
// Network Master Control: a vertical station matrix with contextual record tables.
// Every data category remains in the expanded BO row; there is no category switch.
const displayGroups=[
 ['fra','FRA'],['agreement','PKS / Agreements'],['personnel','Human Resources'],
 ['equipment','Equipment'],['sky','Sky Priority'],['capability','Capability'],
 ['monitoring','Monitoring & Assessment'],['initiative','Initiatives & Milestones']
];
function categoryRows(category,station){
 const previous=state.category;state.category=category;
 try{return getRows().filter(x=>x.station===station&&periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));}
 finally{state.category=previous;}
}
function readableStatus(record){return val(record?.status||record?.readiness||record?.availability||record?.condition)||'Not reported'}
function compactSummary(category,code){
 const rows=categoryRows(category,code);if(!rows.length)return 'Not reported';
 const values=[...new Set(rows.map(x=>readableStatus(x.record)).filter(x=>x!=='Not reported'))];
 if(values.length===1)return values[0];
 if(values.length>1)return 'Multiple statuses';
 return 'Reported';
}
function networkCodes(){
 // Same canonical airport/station master as the Airport Experience Network list and map.
 // Do not derive additional BO rows from free-text operational records.
 const airports=arr(window.GEStore?.get?.()?.airports);
 const master=airports.map(x=>sc(x.code||x.iata||x.stationCode||x.airportCode)).filter(x=>/^[A-Z]{3}$/.test(x)&&x!=='ALL');
 const network=networkStations().map(x=>sc(x.code)).filter(x=>/^[A-Z]{3}$/.test(x)&&x!=='ALL');
 return [...new Set(master.length?master:network)].sort();
}
function detailTable(category,code,editor){
 const d=domains[category],rows=categoryRows(category,code),canCreate=editor&&category==='fra';
 const add=canCreate?`<button type="button" class="ge-btn ge-nc-add" data-create-fra="${esc(code)}">Add FRA</button>`:'';
 const content=rows.map(x=>{
  const r=x.record,locked=category==='fra'&&['approved','superseded'].includes(val(r.status).toLowerCase());
  const editing=editor&&state.editId===x.collection+':'+x.id&&state.editStation===code;
  const canEdit=editor&&x.id&&!locked&&Object.keys(d.fields||{}).length;
  const reference=category==='fra'?r.documentNumber||r.fraReference:
    category==='agreement'?r.agreementReference||r.agreementNumber||r.documentNumber||r.contractNumber:
    category==='initiative'?r.initiativeCode||r.code:'';
  const ref=val(reference)||'Not assigned';
  const item=d.name(r)||'—';
  const editCells=editing?`<td colspan="4"><form class="ge-nc-edit-form" data-edit-form="1"><div class="ge-nc-edit-fields">${editorFields(x)}</div><div class="ge-nc-edit-actions"><button class="ge-btn primary" type="submit">Save</button><button class="ge-btn" type="button" data-cancel-edit="1">Cancel</button></div></form></td>`:
    `<td>${esc(ref)}</td><td>${esc(item)}</td><td>${esc(d.period(r)||'—')}</td><td>${esc(readableStatus(r))}</td>`;
  const actions=`${canEdit&&!editing?`<button class="ge-btn ge-nc-inline-btn" type="button" data-edit="${esc(x.collection+':'+x.id)}" data-category="${category}" data-station="${esc(code)}">Edit</button>`:''}<a class="ge-link" href="app.html?page=${sourcePage(category)}">Source</a>`;
  return `<tr>${editCells}<td class="ge-nc-actions">${actions}</td></tr>`;
 }).join('');
 return `<section class="ge-nc-group" aria-label="${esc(d.label)} for ${esc(code)}"><div class="ge-nc-group-head"><h4>${esc(d.label)}</h4>${add}</div><div class="ge-nc-inner-table"><table data-table-manual="true"><thead><tr><th scope="col">Business Reference</th><th scope="col">Item / Service</th><th scope="col">Period / Due</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>${content||'<tr><td colspan="5" class="ge-nc-empty">No records for this period. Data may be maintained on the source page.</td></tr>'}</tbody></table></div></section>`;
}
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 const editor=isEditor();
 const codes=networkCodes().filter(code=>(state.station==='all'||code===state.station)&&(!state.q||code.toLowerCase().includes(state.q.toLowerCase())));
 const stationOptions=[['all','All Stations'],...networkCodes().map(code=>[code,code])];
 const filters=`<div class="ge-nc-filter" role="group" aria-label="Network filters">
 <label>Station${select('geNcStation',stationOptions,state.station)}</label>
 <label>Period${select('geNcPeriod',[['all','All Periods'],['single','Single Year'],['range','Year Range']],state.period)}</label>
 ${state.period!=='all'?`<label>From Year<input id="geNcFrom" class="ge-input" type="number" min="2000" max="2100" value="${state.from}" /></label>`:''}
 ${state.period==='range'?`<label>To Year<input id="geNcTo" class="ge-input" type="number" min="2000" max="2100" value="${state.to}" /></label>`:''}
 <label>Search BO<input id="geNcSearch" class="ge-input" value="${esc(state.q)}" placeholder="Station code" /></label></div>`;
 const fraForm=code=>editor&&state.createStation===code?`<form class="ge-nc-create" id="geNcCreateFRA"><div class="ge-nc-create-head"><strong>New FRA — ${esc(code)}</strong><button type="button" class="ge-btn" data-cancel-create>Cancel</button></div><p>Creates Draft FRA metadata in Planning Documents. Approval remains in the source workflow.</p><div class="ge-nc-edit-fields">${fieldInput('documentNumber','FRA Reference','')}${fieldInput('title','Title','')}${fieldInput('budgetYear','Fiscal Year',new Date().getFullYear())}${fieldInput('utilizationStartDate','Utilization From','')}${fieldInput('utilizationEndDate','Utilization End','')}${fieldInput('remarks','Notes','')}</div><div class="ge-nc-edit-actions"><button class="ge-btn primary" type="submit">Save Draft FRA</button></div></form>`:'';
 const rows=codes.map(code=>{
  const expanded=state.expandedStation===code;
  const service=compactSummary('agreement',code),capability=compactSummary('capability',code),cx=compactSummary('monitoring',code);
  const expiring=categoryRows('agreement',code).some(x=>{const end=asDate(x.record.effectiveTo||x.record.endDate||x.record.contractEnd);return end&&end<new Date().toISOString().slice(0,10)});
  const agreementStatus=expiring?'Expired agreement':service;
  const attention=[...categoryRows('agreement',code),...categoryRows('monitoring',code),...categoryRows('equipment',code)].filter(x=>/expired|overdue|delayed|revision required|action required/i.test(readableStatus(x.record))).length;
  return `<tr class="ge-nc-station-row${expanded?' is-expanded':''}"><th scope="row">${esc(code)}</th><td>${esc(service)}</td><td>${esc(capability)}</td><td>${esc(cx)}</td><td>${esc(agreementStatus)}</td><td>${attention?`${attention} records require attention`:'—'}</td><td><button type="button" class="ge-btn ge-nc-expand" data-expand="${esc(code)}" aria-expanded="${expanded}" aria-controls="geNcDetails-${esc(code)}">${expanded?'Hide details':'Details'}</button></td></tr>${expanded?`<tr class="ge-nc-expanded-row"><td colspan="7"><div id="geNcDetails-${esc(code)}" class="ge-nc-expanded"><div class="ge-nc-expanded-header"><div><h3>${esc(code)} — Consolidated Details</h3><p>Source-linked records · ${state.period==='all'?'All Periods':'Filtered Period'}</p></div><a class="ge-link" href="app.html?page=station-360&amp;station=${encodeURIComponent(code)}">Station 360</a></div>${fraForm(code)}${displayGroups.map(([category])=>detailTable(category,code,editor)).join('')}</div></td></tr>`:''}`;
 }).join('');

 host.innerHTML=`<div class="ge-nc-content"><div class="ge-nc-title"><div><h2>Network Management Control</h2><p>All Branch Offices · One row per station · Expand for source-linked records.</p></div><span class="ge-nc-mode">${editor?'HO Admin / Superadmin · Permitted updates':'Read-only consolidated view'}</span></div>${filters}<div class="ge-nc-summary" id="geNcStatus" role="status" aria-live="polite">${codes.length} Branch Offices · ${state.period==='all'?'All Periods':'Selected Period'} · Select Details to inspect all domains</div><div class="ge-nc-table"><table data-table-manual="true"><thead><tr><th scope="col">Branch Office</th><th scope="col">Services</th><th scope="col">Capability</th><th scope="col">Monitoring / CX</th><th scope="col">Agreements</th><th scope="col">Attention</th><th scope="col">Details</th></tr></thead><tbody>${rows||'<tr><td colspan="7">No Branch Offices match the selected filters.</td></tr>'}</tbody></table></div></div>`;
 const bind=(id,key,convert=x=>x)=>host.querySelector('#'+id)?.addEventListener('change',e=>{state[key]=convert(e.target.value);state.editId=null;state.createStation=null;render()});
 bind('geNcStation','station');bind('geNcPeriod','period');bind('geNcFrom','from',Number);bind('geNcTo','to',Number);
 host.querySelector('#geNcSearch')?.addEventListener('input',e=>{state.q=e.target.value;const begin=e.target.selectionStart;render();const input=host.querySelector('#geNcSearch');input?.focus();input?.setSelectionRange(begin,begin)});
 host.querySelectorAll('[data-expand]').forEach(btn=>btn.addEventListener('click',()=>{const code=btn.dataset.expand;state.expandedStation=state.expandedStation===code?null:code;state.editId=null;state.createStation=null;render()}));
 host.querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>{state.category=btn.dataset.category;state.editId=btn.dataset.edit;state.editStation=btn.dataset.station;state.createStation=null;render()}));
 host.querySelector('[data-cancel-edit]')?.addEventListener('click',()=>{state.editId=null;state.editStation=null;render()});
 host.querySelectorAll('[data-create-fra]').forEach(btn=>btn.addEventListener('click',()=>{state.category='fra';state.editId=null;state.createStation=btn.dataset.createFra;render();host.querySelector('#geNcCreateFRA')?.scrollIntoView({block:'nearest'})}));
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
 try{await window.GEStore?.hydrate?.([...keys,'airports']);render()}catch(error){host.innerHTML='<p class="ge-nc-note" role="alert">Network data could not be loaded. '+esc(error.message)+'</p>'}
}
window.GENetworkControl={init,domains,stationCodes:stations,periodMatch};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
