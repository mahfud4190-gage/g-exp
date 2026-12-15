/* G-Exp Airport Experience Network — network-wide consolidated control.
 * Read-through canonical data; write-through only via existing server-validated update endpoint.
 * Does not replace Station Network, Station 360 or any BO input page.
 */
(function(){
'use strict';
const hostId='geNetworkControl';
const domains={
 fra:{label:'FRA',collection:'documents',name:r=>r.title||r.name||r.documentNumber,ref:r=>r.documentNumber||r.fraReference||r.id,period:r=>r.utilizationEndDate||r.budgetYear||r.fiscalYear,fields:{title:'Title',remarks:'Notes',utilizationEndDate:'Utilization End'}},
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
const state={category:'fra',station:'all',period:'all',from:new Date().getFullYear(),to:new Date().getFullYear(),q:'',editId:null,editStation:null,busy:false};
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
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 const d=domains[state.category];const allStations=networkStations();const stationCodes=[...new Set([...allStations.map(x=>sc(x.code)),...getRows().map(x=>x.station)])].filter(Boolean).sort();
 const entries=getRows().filter(x=>(state.station==='all'||x.station===state.station)&&periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to))&&(!state.q||[x.station,d.name(x.record),d.ref(x.record),x.record.status].join(' ').toLowerCase().includes(state.q.toLowerCase())));
 const select=(id,options,current)=>`<select class="ge-input" id="${id}">${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
 const fields=d.fields||{};const editable=isEditor()&&Object.keys(fields).length>0;
 const rows=entries.map(x=>{
  const r=x.record,editing=state.editId===x.collection+':'+x.id&&state.editStation===x.station;
  const form=editing?`<form class="ge-nc-edit-form" data-edit-form="1"><div class="ge-nc-edit-fields">${Object.entries(fields).map(([k,label])=>`<label>${esc(label)}<input class="ge-input" name="${esc(k)}" ${/date$/i.test(k)?'type="date"':/^(quantity|headcount)$/.test(k)?'type="number" min="0"':'type="text"'} value="${esc(r[k]||'')}" /></label>`).join('')}</div><div class="ge-nc-edit-actions"><button class="ge-btn primary" type="submit">Save</button><button class="ge-btn" type="button" data-cancel-edit="1">Cancel</button></div></form>`:'';
  const source=state.category==='fra'?'planning-documents-hub':state.category==='agreement'?'service-provider':state.category==='initiative'?'inisiatif':state.category==='budget'?'budget-cost':'airport-experience';
  return `<tr><td><strong>${esc(x.station)}</strong></td><td>${esc(d.ref(r)||'—')}</td><td>${esc(d.name(r)||'—')}</td><td>${esc(d.period(r)||'—')}</td><td>${esc(r.status||r.availability||r.condition||'—')}</td><td><a class="ge-link" href="app.html?page=station-360&amp;station=${encodeURIComponent(x.station)}">Station 360</a> · <a class="ge-link" href="app.html?page=${source}">Source</a>${editable&&x.id&&!(state.category==='fra'&&['approved','superseded'].includes(val(r.status).toLowerCase()))?` <button type="button" class="ge-btn ge-nc-edit" data-edit="${esc(x.collection+':'+x.id)}" data-station="${esc(x.station)}">Edit</button>`:''}</td></tr>${editing?`<tr><td colspan="6">${form}</td></tr>`:''}`;
 }).join('');
 host.innerHTML=`<div class="ge-nc-title"><div><h2>Network Management Control</h2><p>Cross-station records. Operational pages remain the source of truth.</p></div><span class="ge-nc-mode">${editable?'HO Admin / Superadmin — permitted metadata editing':'Consolidated read-only view'}</span></div><div class="ge-nc-filter">
 <label>Category${select('geNcCategory',Object.entries(domains).map(([v,x])=>[v,x.label]),state.category)}</label>
 <label>Station${select('geNcStation',[['all','All Stations'],...stationCodes.map(x=>[x,x])],state.station)}</label>
 <label>Period${select('geNcPeriod',[['all','All Periods'],['single','Single Year'],['range','Year Range']],state.period)}</label>
 ${state.period!=='all'?`<label>From Year<input id="geNcFrom" class="ge-input" type="number" min="2000" max="2100" value="${state.from}"/></label>`:''}
 ${state.period==='range'?`<label>To Year<input id="geNcTo" class="ge-input" type="number" min="2000" max="2100" value="${state.to}"/></label>`:''}
 <label>Search<input id="geNcSearch" class="ge-input" value="${esc(state.q)}" placeholder="Station or record..."/></label>
 </div><p class="ge-nc-status" id="geNcStatus" role="status" aria-live="polite">${entries.length} records · ${new Set(entries.map(x=>x.station)).size} stations</p>
 ${state.category==='budget'?'<p class="ge-nc-note">Budget and Financial records remain accessible through their owning module. Network Control does not load an unsupported budget collection or permit approval changes. <a href="app.html?page=budget-cost">Open Budget & Financial</a>.</p>':''}
 <div class="ge-table-wrap ge-nc-table"><table><thead><tr><th>Station</th><th>Reference</th><th>Item / Service</th><th>Period / Due</th><th>Status</th><th>Details / Actions</th></tr></thead><tbody>${rows||'<tr><td colspan="6">No matching records. Missing source data is not replaced with sample records.</td></tr>'}</tbody></table></div>`;
 const bind=(id,event,key,convert=x=>x)=>host.querySelector('#'+id)?.addEventListener(event,e=>{state[key]=convert(e.target.value);if(key==='category'||key==='station')state.editId=null;render()});
 bind('geNcCategory','change','category');bind('geNcStation','change','station');bind('geNcPeriod','change','period');bind('geNcFrom','change','from',Number);bind('geNcTo','change','to',Number);
 host.querySelector('#geNcSearch')?.addEventListener('change',e=>{state.q=e.target.value;render()});
 host.querySelectorAll('[data-edit]').forEach(el=>el.addEventListener('click',()=>{state.editId=el.dataset.edit;state.editStation=el.dataset.station;render()}));
 host.querySelector('[data-cancel-edit]')?.addEventListener('click',()=>{state.editId=null;state.editStation=null;render()});
 host.querySelector('[data-edit-form]')?.addEventListener('submit',save);
}
async function save(ev){
 ev.preventDefault();if(!isEditor()||state.busy||!state.editId)return;
 const [collection,...parts]=state.editId.split(':'),id=parts.join(':'),row=getRows().find(x=>x.collection===collection&&x.id===id&&x.station===state.editStation);
 if(!row)return;
 const form=ev.currentTarget,changes={};const allowed=domains[state.category]?.fields||{};
 for(const input of form.querySelectorAll('[name]'))if(Object.hasOwn(allowed,input.name)){
  const v=input.value;
  changes[input.name]=['quantity','headcount'].includes(input.name)?Number(v):v;
 }
 const status=document.getElementById('geNcStatus');state.busy=true;const button=form.querySelector('[type="submit"]');button.disabled=true;button.textContent='Saving…';
 try{
  const user=await window.GXFirebase?.currentUser?.();if(!user)throw Error('Authentication required');
  const token=await user.getIdToken();const response=await fetch('/api/station-360-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action:'UPDATE',collection,id,station:state.editStation,changes,expectedUpdatedAt:typeof row.record.updatedAt==='string'?row.record.updatedAt:undefined})});
  const result=await response.json();if(!response.ok||!result.ok)throw Error(result.message||'Update rejected');
  await window.GEStore?.hydrate?.([collection]);state.editId=null;state.editStation=null;render();const n=document.getElementById('geNcStatus');if(n)n.textContent='Saved to the canonical record. '+n.textContent;
 }catch(err){if(status)status.textContent='Update not saved: '+(err.message||'Unknown error');button.disabled=false;button.textContent='Save'}
 finally{state.busy=false;}
}
async function init(){
 if(!document.getElementById(hostId))return;
 const host=document.getElementById(hostId);if(!permitted()){host.remove();return;}host.innerHTML='<p class="ge-nc-note">Loading network data…</p>';
 try{await window.GEStore?.hydrate?.(keys);render()}catch(error){host.innerHTML='<p class="ge-nc-note" role="alert">Network data could not be loaded. '+esc(error.message)+'</p>'}
}
window.GENetworkControl={init,domains,stationCodes:stations,periodMatch};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
