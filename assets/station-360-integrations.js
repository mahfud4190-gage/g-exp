/* G-Exp Station 360 — contextual read views and FRA register.
 * Reuses the canonical documents collection for FRA and never duplicates budget/agreement records.
 */
(function () {
'use strict';
const hostId='geStation360Integrations';
const coreKeys=['documents','lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials','initiatives'];
const financeKeys=['financialBudgets','financialBudgetLinks','operationalUsage'];
const state={station:'',serial:0,ready:false,financeReady:false,editing:null,openSection:'fra',notice:''};
const arr=v=>Array.isArray(v)?v:[];
const str=v=>String(v??'').trim();
const esc=v=>str(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text=v=>str(v)||'—';
const code=v=>str(typeof v==='object'?(v.stationCode||v.code||v.iata||v.id):v).toUpperCase();
const isFRA=r=>/\bFRA\b|FINANCIAL REALIZATION APPROVAL|FUND REALIZATION/i.test([r.documentType,r.category,r.type,r.documentCategory,r.requestType,r.kind].map(str).join(' '));
const stationKeys=r=>{
  const values=[r.stationCode,r.station,r.airport,r.relatedAirport,r.bo,r.branchOffice,r.stationCodes,r.stations];
  return values.flatMap(v=>Array.isArray(v)?v:(v==null?[]:str(v).split(/[,;|]+/))).map(code).filter(Boolean);
};
const belongs=(r,station)=>stationKeys(r).includes(station);
const money=(v,currency='IDR')=>v===null||v===undefined||v===''?'—':(Number.isFinite(Number(v))?str(currency||'IDR')+' '+Number(v).toLocaleString('en-US',{maximumFractionDigits:2}):str(v));
const date=v=>{if(!v)return '—';const d=new Date(v);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',year:'numeric'}).format(d):str(v)};
const collection=()=>window.GEStore?.get?.()||{};
const selected=()=>{const id=document.getElementById('station')?.value||'';let st=null;try{st=window.GECore?.get('stations',id)}catch{}return {id,code:code(st?.code),name:st?.name||''}};
const canEditFRA=r=>canEdit()&&!['approved','superseded'].includes(str(r?.status).toLowerCase());
const canEdit=()=>{
 const s=window.gxGetSession?.()||{},level=str(s.accessLevel).toLowerCase(),role=str(s.role).toLowerCase();
 return !/external|viewer|partner|collaborator/.test(role)&& (role==='super admin'||role==='admin'||level==='admin'||level==='editor')&&window.gxHasPermission?.('planning')!==false;
};
const allAgreements=data=>{
 const sources=[['lounges','Lounge'],['groundHandlers','Ground Handling'],['serviceProcurement','Service & Provider'],['boSpaces','Space & Building'],['airportSystems','Airport Systems'],['documents','Agreement Document']];
 const rows=[];
 sources.forEach(([key,domain])=>arr(data[key]).forEach(r=>{
   if(!belongs(r,state.station))return;
   if(key==='documents'&&(isFRA(r)||!/AGREEMENT|CONTRACT|PKS|ADDENDUM|AMENDMENT/i.test([r.documentType,r.category,r.type,r.title,r.name].map(str).join(' '))))return;
   const reference=text(r.documentNumber||r.agreementNumber||r.agreementReference||r.agreement||r.contractNumber||r.reference);
   const name=text(r.serviceName||r.loungeName||r.title||r.name||r.systemName||r.building);
   const provider=text(r.provider||r.operator||r.vendor||r.providerName||r.company);
   rows.push({key:key+':'+r.id,id:str(r.id),domain,name,provider,reference,start:r.startDate||r.effectiveFrom||r.from||r.contractStart,end:r.endDate||r.effectiveTo||r.until||r.contractEnd,status:text(r.agreementStatus||r.status),record:r});
 }));
 return rows;
};
const fraRecords=data=>arr(data.documents).filter(r=>isFRA(r)&&belongs(r,state.station));
const initiatives=data=>arr(data.initiatives).filter(r=>belongs(r,state.station));
const budgets=data=>arr(data.financialBudgets).filter(r=>belongs(r,state.station));
const section=(id,title,body)=>`<section class="ge-card ge360-section" id="ge360-${id}"><div class="ge360-section-head"><h2>${esc(title)}</h2></div>${body}</section>`;
const empty=message=>`<p class="ge360-empty">${esc(message)}</p>`;
const table=(headers,rows)=>rows.length?`<div class="ge-table-wrap ge360-table"><table><thead><tr>${headers.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:empty('No records found for the selected station.');
const td=v=>`<td>${esc(text(v))}</td>`;
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 const data=collection(),agreements=allAgreements(data),fras=fraRecords(data),inits=initiatives(data),b=budgets(data);
 const cards=`<div class="ge360-summary-row"><div><small>Agreements / PKS</small><strong>${agreements.length}</strong></div><div><small>FRA Records</small><strong>${fras.length}</strong></div><div><small>Initiatives</small><strong>${inits.length}</strong></div><div><small>Budget Records</small><strong>${state.financeReady?b.length:'—'}</strong></div></div>`;
 const services=agreements.filter(x=>x.domain!=='Agreement Document');
 const servicesRows=services.map(x=>`<tr>${td(x.domain)}${td(x.name)}${td(x.provider)}${td(x.reference)}${td(date(x.end))}</tr>`);
 const agRows=agreements.map(x=>`<tr>${td(x.reference)}${td(x.domain)}${td(x.name)}${td(x.provider)}${td(date(x.start))}${td(date(x.end))}${td(x.status)}</tr>`);
 const fraRows=fras.map(x=>`<tr>${td(x.documentNumber||x.fraReference||x.id)}${td(x.title||x.name)}${td(x.budgetYear||x.fiscalYear)}${td(x.status)}${td(money(x.budgetAmount??x.requestedAmount,x.currency))}<td>${esc(arr(x.linkedAgreementIds).length||arr(x.agreementIds).length||'—')}</td><td>${canEditFRA(x)?`<button type="button" class="ge-btn ge360-action" data-fra-edit="${esc(x.id)}">Edit</button>`:'—'}</td></tr>`);
 const budRows=b.map(x=>`<tr>${td(x.budgetReference||x.code||x.pkCode||x.id)}${td(x.title||x.name||x.description)}${td(x.fiscalYear||x.year)}${td(money(x.proposedAmount,x.currency))}${td(money(x.revisedApprovedAmount??x.approvedAmount,x.currency))}${td(x.status)}</tr>`);
 const initRows=inits.map(x=>`<tr>${td(x.initiativeCode||x.code||x.id)}${td(x.name||x.title)}${td(x.pic||x.owner||x.ownerName)}${td(x.status)}<td><a class="ge-link" href="app.html?page=inisiatif&amp;initiative=${encodeURIComponent(x.id)}">Details</a></td></tr>`);
 host.innerHTML=`<div class="ge360-context-title"><div><h2>Station Information & Registers</h2><p>Consolidated information for ${esc(state.station)}. Source records remain managed by their respective modules.</p></div></div>${cards}`+
 section('services','Services & Facilities',table(['Domain','Service / Facility','Provider','Agreement','Expiry'],servicesRows))+
 section('agreements','PKS / Agreement Register',table(['Reference','Domain','Service','Provider','Effective From','Effective To','Status'],agRows))+
 section('fra','FRA Register',`${state.notice?`<p class="ge360-notice" role="status">${esc(state.notice)}</p>`:''}<div class="ge360-section-toolbar"><p>One station can have multiple FRA records. Each FRA may reference multiple agreements and budgets.</p>${canEdit()?'<button type="button" class="ge-btn primary" id="ge360AddFRA">Add FRA</button>':''}</div>${table(['FRA Reference','Title','Fiscal Year','Status','Requested Amount','Linked PKS','Actions'],fraRows)}<div id="ge360FraEditor"></div>`)+
 section('budget','Budget & Financial',state.financeReady?table(['Budget Reference','Description','Fiscal Year','Proposed','Approved / Revised','Status'],budRows)+`<p class="ge360-muted">Budget modifications and reallocations are managed in <a class="ge-link" href="app.html?page=budget-cost">Budget & Financial</a>.</p>`:empty('Loading budget records independently…'))+
 section('initiatives','Initiatives & Milestones',table(['Reference','Initiative','PIC','Status','Details'],initRows))+
 section('performance','Operational Performance',state.financeReady?performance(data):empty('Loading operational records independently…'));
 host.querySelector('#ge360AddFRA')?.addEventListener('click',()=>editor(null));
 host.querySelectorAll('[data-fra-edit]').forEach(el=>el.addEventListener('click',()=>editor(fras.find(x=>str(x.id)===el.dataset.fraEdit))));
}
function performance(data){const records=arr(data.operationalUsage).filter(x=>belongs(x,state.station));return table(['Date','System','Usage Count'],records.slice(0,100).map(r=>`<tr>${td(date(r.date||r.usageDate))}${td(r.systemType||r.system||r.type)}${td(r.usageCount??r.count??r.transactions)}</tr>`));}
function editor(record){
 const root=document.getElementById('ge360FraEditor');if(!root||!canEditFRA(record))return;
 const data=collection(),isNew=!record,agreements=allAgreements(data),currentIds=new Set(arr(record?.linkedAgreementIds||record?.agreementIds).map(str)),linkedBudgetIds=new Set(arr(record?.linkedBudgetIds).map(str)),budgetOptions=budgets(data);
 const linked=agreements.map(x=>`<label class="ge360-check"><input type="checkbox" name="agreement" value="${esc(x.key)}" ${currentIds.has(x.key)?'checked':''}/><span>${esc(x.reference)} · ${esc(x.name)} (${esc(x.domain)})</span></label>`).join('');
 const linkedBudgets=budgetOptions.map(x=>`<label class="ge360-check"><input type="checkbox" name="budget" value="${esc(x.id)}" ${linkedBudgetIds.has(str(x.id))?'checked':''}/><span>${esc(x.budgetReference||x.code||x.id)} · ${esc(x.title||x.name||x.description||'Budget')}</span></label>`).join('');
 root.innerHTML=`<form id="ge360FraForm" class="ge360-editor"><div class="ge360-editor-head"><h3>${isNew?'Add FRA':'Update FRA'}</h3><button type="button" class="ge-btn" id="ge360CancelFRA">Cancel</button></div><div class="ge360-form-grid"><label>FRA Reference<input class="ge-input" name="documentNumber" required maxlength="120" value="${esc(record?.documentNumber||record?.fraReference||'')}" placeholder="Enter FRA reference"/></label><label>Fiscal Year<input class="ge-input" type="number" min="2000" max="2100" name="budgetYear" value="${esc(record?.budgetYear||record?.fiscalYear||new Date().getFullYear())}"/></label><label class="ge360-span">FRA Title<input class="ge-input" name="title" required maxlength="240" value="${esc(record?.title||record?.name||'')}" placeholder="Enter FRA title"/></label><label>Status<select class="ge-input" name="status">${[...new Set(['Draft','Submitted','Under Review',...(record?.status?[str(record.status)]:[])])].map(x=>`<option ${str(record?.status)===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Requested Amount (IDR)<input class="ge-input" name="budgetAmount" type="number" min="0" step="0.01" value="${esc(record?.budgetAmount??record?.requestedAmount??'')}" placeholder="Enter amount"/></label><label class="ge360-span">Purpose / Notes<textarea class="ge-input" name="remarks" rows="3" placeholder="Enter purpose and supporting information">${esc(record?.remarks||'')}</textarea></label></div><div class="ge360-relations"><strong>Linked Agreements / PKS</strong><div class="ge360-checklist">${linked||'<span class="ge360-muted">No agreements are available for this station.</span>'}</div></div><div class="ge360-relations"><strong>Linked Budget References</strong><div class="ge360-checklist">${linkedBudgets||'<span class="ge360-muted">No budget records are currently available for this station.</span>'}</div><p class="ge360-muted">References only. Manage budget amounts and approvals in Budget & Financial.</p></div><div class="ge360-editor-actions"><span id="ge360FraStatus" role="status" aria-live="polite"></span><button class="ge-btn primary" type="submit">Save FRA</button></div></form>`;
 root.querySelector('#ge360CancelFRA').addEventListener('click',()=>root.replaceChildren());
 root.querySelector('#ge360FraForm').addEventListener('submit',e=>saveFRA(e,record));
 root.scrollIntoView({block:'nearest',behavior:'smooth'});
}
async function saveFRA(event,previous){
 event.preventDefault();const form=event.currentTarget,button=form.querySelector('[type="submit"]'),msg=form.querySelector('#ge360FraStatus'),s=selected();
 if(!canEditFRA(previous)||s.code!==state.station){msg.textContent='Station or permission changed. Reopen the form.';return;}
 const f=new FormData(form),ref=str(f.get('documentNumber')),title=str(f.get('title'));
 if(!ref||!title){msg.textContent='FRA Reference and Title are required.';return;}
 const duplicate=fraRecords(collection()).some(x=>str(x.id)!==str(previous?.id)&&str(x.documentNumber).toUpperCase()===ref.toUpperCase());
 if(duplicate){msg.textContent='An FRA with this reference already exists at this station.';return;}
 const amount=str(f.get('budgetAmount'));
 if(!['Draft','Submitted','Under Review',str(previous?.status)].includes(str(f.get('status')))){msg.textContent='This status requires the established approval workflow.';return;}
 const next={...(previous||{}),documentType:'FRA',category:'FRA',title,documentNumber:ref,stationCode:s.code,currency:str(previous?.currency||'IDR'),budgetYear:Number(f.get('budgetYear'))||null,status:str(f.get('status')),remarks:str(f.get('remarks')),linkedAgreementIds:[...form.querySelectorAll('input[name="agreement"]:checked')].map(x=>x.value),linkedBudgetIds:[...form.querySelectorAll('input[name="budget"]:checked')].map(x=>x.value)};
 if(amount)next.budgetAmount=Number(amount);else delete next.budgetAmount;
 const id=previous?str(previous.id):'fra-'+(window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
 button.disabled=true;button.textContent='Saving…';msg.textContent='';
 try{await window.GEStore.saveRecord('documents',previous?'UPDATE':'CREATE',id,next);state.notice='FRA saved successfully.';state.editing=null;render();}catch(e){msg.textContent=e.message||'Unable to save FRA.';button.disabled=false;button.textContent='Save FRA';}
}
async function init(){
 const host=document.getElementById(hostId);if(!host||!window.GEStore)return;
 const select=document.getElementById('station');if(!select)return;
 select.addEventListener('change',()=>start());
 document.getElementById('refresh')?.addEventListener('click',()=>start());
 await new Promise(r=>setTimeout(r,100));start();
}
async function start(){
 const host=document.getElementById(hostId);if(!host)return;
 const s=selected();if(!s.code){host.textContent='Select a station to view its records.';return;}
 state.station=s.code;state.financeReady=false;state.notice='';const serial=++state.serial;
 host.innerHTML='<section class="ge-card ge360-section" aria-live="polite">Loading station records…</section>';
 try{
   await window.GEStore.waitAuth();if(serial!==state.serial||!host.isConnected)return;
   await window.GEStore.hydrate(coreKeys);if(serial!==state.serial||!host.isConnected)return;
   render();
   try{await window.GEStore.hydrate(financeKeys);if(serial!==state.serial||!host.isConnected)return;state.financeReady=true;render();}
   catch(e){if(serial===state.serial){host.querySelector('#ge360-budget')?.querySelector('.ge360-empty')?.replaceChildren(document.createTextNode('Budget information is unavailable.'));host.querySelector('#ge360-performance')?.querySelector('.ge360-empty')?.replaceChildren(document.createTextNode('Operational information is unavailable.'));}}
 }catch(e){if(serial===state.serial)host.innerHTML=`<section class="ge-card ge360-section" role="alert">Unable to load Station 360 records: ${esc(e.message)}</section>`;}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
