/* G-Exp Station 360 — contextual read views and FRA register.
 * Reuses the canonical documents collection for FRA and never duplicates budget/agreement records.
 */
(function () {
'use strict';
const hostId='geStation360Integrations';
const coreKeys=['documents','lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials','initiatives','personnel','skyPriority','stationCapabilities','monitoringAssessments','monitoringWorks'];
const financeKeys=[]; // Financial data is owned by Budget & Financial; no unsupported GEStore hydration.
const state={station:'',serial:0,ready:false,financeReady:false,editing:null,openSection:'fra',notice:'',periodMode:'all',periodStart:new Date().getFullYear(),periodEnd:new Date().getFullYear()};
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
 return ['super admin','superadmin','super administrator'].includes(role)||(['head office','ge team','ground experience team'].includes(role)&&level==='admin');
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
const inPeriod=(row,kind='fra')=>{if(state.periodMode==='all')return true;const a=Number(state.periodStart),b=state.periodMode==='single'?a:Number(state.periodEnd);if(!Number.isInteger(a)||!Number.isInteger(b)||a>b)return true;const y=Number(row.budgetYear||row.fiscalYear||row.year);if(kind==='fra')return Number.isInteger(y)&&y>=a&&y<=b;const from=Number(String(row.start||row.startDate||row.effectiveFrom||row.from||'').slice(0,4)),to=Number(String(row.end||row.endDate||row.effectiveTo||row.until||'').slice(0,4));return (Number.isInteger(from)&&Number.isInteger(to))?from<=b&&to>=a:(Number.isInteger(from)?from<=b:Number.isInteger(to)?to>=a:true);};
const section=(id,title,body)=>`<section class="ge-card ge360-section" id="ge360-${id}"><div class="ge360-section-head"><h2>${esc(title)}</h2></div>${body}</section>`;
const empty=message=>`<p class="ge360-empty">${esc(message)}</p>`;
const table=(headers,rows)=>rows.length?`<div class="ge-table-wrap ge360-table"><table><thead><tr>${headers.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`:empty('No records found for the selected station.');
const td=v=>`<td>${esc(text(v))}</td>`;
const attachmentControls=(collectionName,record)=>{
 const a=arr(record?.station360Attachments);
 const preview=a.map(item=>`<button type="button" class="ge-btn ge360-action" data-ge360-attachment-preview="${esc(item.id)}" data-attachment-collection="${esc(collectionName)}" data-record-id="${esc(record.id)}" title="${esc(item.name)}">${esc(item.name||'Preview')} · Preview</button>`).join(' ');
 const upload=canEdit()?` <button type="button" class="ge-btn ge360-action" data-ge360-attachment-upload="${esc(collectionName)}" data-record-id="${esc(record.id)}">Upload</button>`:'';
 return `<div class="ge360-attachment-actions">${preview}${upload||(!a.length?'—':'')}</div>`;
};
function render(){
 const host=document.getElementById(hostId);if(!host)return;
 const data=collection(),agreements=allAgreements(data),fras=fraRecords(data).filter(x=>inPeriod(x,'fra')),inits=initiatives(data),b=budgets(data);
 const periodControls=`<div class="ge360-period-controls" role="group" aria-label="FRA and Agreement period filter"><label>Period <select id="ge360PeriodMode" class="ge-input"><option value="all" ${state.periodMode==='all'?'selected':''}>All Periods</option><option value="single" ${state.periodMode==='single'?'selected':''}>Single Year</option><option value="range" ${state.periodMode==='range'?'selected':''}>Year Range</option></select></label>${state.periodMode!=='all'?`<label>From Year<input id="ge360PeriodStart" class="ge-input" type="number" min="2000" max="2100" value="${state.periodStart}" /></label>`:''}${state.periodMode==='range'?`<label>To Year<input id="ge360PeriodEnd" class="ge-input" type="number" min="2000" max="2100" value="${state.periodEnd}" /></label>`:''}</div>`;
 const cards=`<div class="ge360-summary-row"><div><small>Agreements / PKS</small><strong>${agreements.length}</strong></div><div><small>FRA Records</small><strong>${fras.length}</strong></div><div><small>Initiatives</small><strong>${inits.length}</strong></div><div><small>Budget Records</small><strong>${'—'}</strong></div></div>`;
 const services=agreements.filter(x=>x.domain!=='Agreement Document');
 const servicesRows=services.map(x=>`<tr>${td(x.domain)}${td(x.name)}${td(x.provider)}${td(x.reference)}${td(date(x.end))}</tr>`);
 const agRows=agreements.filter(x=>inPeriod(x,'agreement')).map(x=>`<tr>${td(x.reference)}${td(x.domain)}${td(x.name)}${td(x.provider)}${td(date(x.start))}${td(date(x.end))}${td(x.status)}<td>${attachmentControls(x.key.split(':')[0],x.record)}</td><td><a class="ge-link" href="app.html?page=${x.domain==='Agreement Document'?'planning-documents-hub':'service-provider'}">Source</a></td></tr>`);
 const fraRows=fras.map(x=>`<tr>${td(x.documentNumber||x.fraReference||x.id)}${td(x.title||x.name)}${td(x.budgetYear||x.fiscalYear)}${td(date(x.utilizationStartDate))}${td(date(x.utilizationEndDate))}${td(x.status)}${td(money(x.budgetAmount??x.requestedAmount,x.currency))}<td>${esc(arr(x.linkedAgreementIds).length||arr(x.agreementIds).length||'—')}</td><td>${attachmentControls('documents',x)}</td><td><button type="button" class="ge-btn ge360-action" data-fra-detail="${esc(x.id)}">Details</button>${canEditFRA(x)?` <button type="button" class="ge-btn ge360-action" data-fra-edit="${esc(x.id)}">Edit</button>`:''}</td></tr>`);
 const budRows=b.map(x=>`<tr>${td(x.budgetReference||x.code||x.pkCode||x.id)}${td(x.title||x.name||x.description)}${td(x.fiscalYear||x.year)}${td(money(x.proposedAmount,x.currency))}${td(money(x.revisedApprovedAmount??x.approvedAmount,x.currency))}${td(x.status)}</tr>`);
 const initRows=inits.map(x=>`<tr>${td(x.initiativeCode||x.code||x.id)}${td(x.name||x.title)}${td(x.pic||x.owner||x.ownerName)}${td(x.status)}<td><a class="ge-link" href="app.html?page=inisiatif&amp;initiative=${encodeURIComponent(x.id)}">Details</a></td></tr>`);
 host.innerHTML=`<div class="ge360-context-title"><div><h2>Station Information & Registers</h2><p>Consolidated information for ${esc(state.station)}. Source records remain managed by their respective modules.</p></div><a class="ge-btn secondary" href="app.html?page=calendar&amp;station=${encodeURIComponent(state.station)}">View Station Calendar</a></div>${periodControls}${cards}<div class="ge360-attachment-preview" id="ge360AttachmentPreview" aria-live="polite"></div><p id="ge360AttachmentStatus" role="status" aria-live="polite"></p>`+
 section('services','Services & Facilities',table(['Domain','Service / Facility','Provider','Agreement','Expiry'],servicesRows))+
 section('agreements','PKS / Agreement Register',table(['Reference','Domain','Service','Provider','Effective From','Effective To','Status','Attachments','Source'],agRows))+
 section('fra','FRA Register',`${state.notice?`<p class="ge360-notice" role="status">${esc(state.notice)}</p>`:''}<div class="ge360-section-toolbar"><p>One station can have multiple FRA records. Each FRA may reference multiple agreements and budgets.</p>${canEdit()?'<button type="button" class="ge-btn primary" id="ge360AddFRA">Add FRA</button>':''}</div>${table(['FRA Reference','Title','Fiscal Year','From','Utilization End','Status','Requested Amount','Linked PKS','Attachments','Actions'],fraRows)}<div id="ge360FraEditor"></div>`)+
 section('budget','Budget & Financial',`<p class="ge360-muted">Financial details and approvals remain in <a class="ge-link" href="app.html?page=budget-cost">Budget & Financial</a>. No unsupported budget collection is queried from this view.</p>`)+
 section('initiatives','Initiatives & Milestones',table(['Reference','Initiative','PIC','Status','Details'],initRows))+
 section('people','Human Resources / SDM',domainRows('personnel',data,['name','role','position','jobTitle'],[['Headcount','headcount'],['Availability','availability'],['Reporting Period','reportingPeriod']]))+
 section('equipment','Equipment & Station Resources',domainRows('stationMaterials',data,['itemName','equipmentName','name','title'],[['Quantity','quantity'],['Condition','condition'],['Inspection','inspectionDueDate']]))+
 section('sky-priority','Sky Priority',domainRows('skyPriority',data,['serviceName','name','title','serviceType'],[['Availability','availability'],['Readiness','readiness'],['Reporting Period','reportingPeriod']]))+
 section('capability','Station Capability',domainRows('stationCapabilities',data,['capabilityId','name','title'],[['Condition','condition'],['Availability','availability'],['Evidence','evidenceReference']]))+
 section('monitoring','Monitoring & Assessment',domainRows('monitoringAssessments',data,['title','name','assessmentName'],[['Status','status'],['Due Date','dueDate'],['Remarks','remarks']]))+
 section('performance','Operational Performance',performance(data));
 const onPeriod=(id,key)=>host.querySelector('#'+id)?.addEventListener('change',e=>{state[key]=key==='periodMode'?e.target.value:Number(e.target.value);render()});onPeriod('ge360PeriodMode','periodMode');onPeriod('ge360PeriodStart','periodStart');onPeriod('ge360PeriodEnd','periodEnd');
 host.querySelector('#ge360AddFRA')?.addEventListener('click',()=>editor(null));
 host.querySelectorAll('[data-fra-detail]').forEach(el=>el.addEventListener('click',()=>fraDetail(fras.find(x=>str(x.id)===el.dataset.fraDetail))));
 host.querySelectorAll('[data-fra-edit]').forEach(el=>el.addEventListener('click',()=>editor(fras.find(x=>str(x.id)===el.dataset.fraEdit))));
 host.querySelectorAll('[data-ge360-attachment-preview]').forEach(el=>el.addEventListener('click',()=>previewAttachment(el.dataset.attachmentCollection,el.dataset.recordId,el.dataset.ge360AttachmentPreview)));
 host.querySelectorAll('[data-ge360-attachment-upload]').forEach(el=>el.addEventListener('click',()=>uploadAttachment(el.dataset.ge360AttachmentUpload,el.dataset.recordId)));
 host.querySelectorAll('[data-ge360-domain-edit]').forEach(el=>el.addEventListener('click',()=>inlineEditor(el.dataset.ge360DomainEdit,el.dataset.recordId)));
}
const editableDomainFields={
 personnel:['headcount','availability','qualification','remarks','reportingPeriod'],
 stationMaterials:['quantity','condition','availability','inspectionDueDate','maintenanceDueDate','remarks'],
 skyPriority:['availability','readiness','complianceStatus','remarks','reportingPeriod'],
 stationCapabilities:['condition','availability','remarks','evidenceReference'],
 monitoringAssessments:['remarks','dueDate','scheduledDate']
};
const attachmentRecord=(coll,id)=>arr(collection()[coll]).find(x=>str(x.id)===str(id)&&belongs(x,state.station));
async function attachmentToken(){const user=await window.GXFirebase?.currentUser?.();if(!user)throw new Error('Authentication required.');return user.getIdToken();}
async function previewAttachment(coll,id,attachmentId){
 const root=document.getElementById('ge360AttachmentPreview'),msg=document.getElementById('ge360AttachmentStatus');if(!root||!msg)return;
 const record=attachmentRecord(coll,id),file=arr(record?.station360Attachments).find(x=>str(x.id)===str(attachmentId));if(!file){msg.textContent='Attachment is not available.';return;}
 msg.textContent='Loading attachment…';root.replaceChildren();
 try{
  const token=await attachmentToken(),params=new URLSearchParams({collection:coll,id,station:state.station,attachmentId});
  const response=await fetch('/api/station-360-attachment?'+params,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
  if(!response.ok){const err=await response.json().catch(()=>({}));throw new Error(err.message||'Unable to preview attachment.');}
  const blob=await response.blob(),url=URL.createObjectURL(blob),wrap=document.createElement('section');wrap.className='ge360-file-viewer';
  const header=document.createElement('div');header.className='ge360-editor-head';const title=document.createElement('strong');title.textContent=file.name||'Attachment';
  const close=document.createElement('button');close.className='ge-btn';close.textContent='Close';close.onclick=()=>{URL.revokeObjectURL(url);root.replaceChildren()};
  const download=document.createElement('button');download.type='button';download.className='ge-btn secondary';download.textContent='Download';download.onclick=async()=>{try{if(!window.GEFiles?.download)throw Error('Document download is unavailable.');await window.GEFiles.download(file.key,file.name||'attachment')}catch(e){msg.textContent=e.message||'Unable to download attachment.'}};header.append(title,download,close);wrap.append(header);
  if(blob.type.startsWith('image/')){const image=document.createElement('img');image.src=url;image.alt=file.name||'Attachment';image.className='ge360-preview-image';wrap.append(image)}
  else if(blob.type==='application/pdf'){const frame=document.createElement('iframe');frame.src=url;frame.title=file.name||'PDF Preview';frame.className='ge360-preview-pdf';wrap.append(frame)}
  else{const info=document.createElement('p');info.textContent='This file format is available for download; inline preview is not supported.';wrap.append(info)}
  root.append(wrap);msg.textContent='Attachment ready.';root.scrollIntoView({block:'nearest'});
 }catch(e){msg.textContent=e.message||'Attachment unavailable.';}
}
async function uploadAttachment(coll,id){
 if(!canEdit()||!attachmentRecord(coll,id))return;
 const input=document.createElement('input');input.type='file';input.accept='.pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx';input.setAttribute('aria-label','Select document attachment');
 input.onchange=async()=>{
  const file=input.files?.[0],status=document.getElementById('ge360AttachmentStatus');if(!file||!status)return;
  if(file.size>5*1024*1024){status.textContent='Maximum 5 MB per file.';return;}
  status.textContent='Uploading attachment…';
  try{
   const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||'').split(',')[1]||'');reader.onerror=()=>reject(new Error('File read failed.'));reader.readAsDataURL(file)});
   const token=await attachmentToken();const res=await fetch('/api/station-360-attachment',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({collection:coll,id,station:state.station,fileName:file.name,contentType:file.type||'application/octet-stream',base64})});
   const result=await res.json().catch(()=>({}));if(!res.ok||!result.ok)throw new Error(result.message||'Upload failed.');
   await window.GEStore.refresh([coll]);state.notice='Attachment uploaded and linked to the original record.';render();
  }catch(e){status.textContent=e.message||'Upload failed.';}
 };
 input.click();
}
function domainRows(key,data,names,columns){
 const records=arr(data[key]).filter(r=>belongs(r,state.station));
 const rows=records.map(r=>`<tr>${td(names.map(x=>r[x]).find(Boolean)||r.id)}${columns.map(([label,field])=>td(r[field])).join('')}<td>${canEdit()&&editableDomainFields[key]?`<button type="button" class="ge-btn ge360-action" data-ge360-domain-edit="${esc(key)}" data-record-id="${esc(r.id)}">Edit</button>`:'—'}</td></tr>`);
 return `${table(['Item / Record',...columns.map(x=>x[0]),'Action'],rows)}<p class="ge360-muted">These records are owned by their source module. Edits use restricted write-through; other workflows remain on the original page.</p><div data-ge360-editor-for="${esc(key)}"></div>`;
}
async function writeThrough(collection,id,changes,{create=false}={}){
 const user=await window.GXFirebase?.currentUser?.();if(!user)throw new Error('Authentication required.');
 const token=await user.getIdToken();
 const res=await fetch('/api/station-360-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({collection,id,station:state.station,action:create?'CREATE':'UPDATE',recordType:create?'FRA':undefined,changes})});
 const json=await res.json();if(!res.ok||!json.ok)throw new Error(json.message||'Update failed.');
 await window.GEStore.refresh([collection]);
 return json;
}
function inlineEditor(collection,id){
 if(!canEdit()||!editableDomainFields[collection])return;
 const record=arr(collection==='stationCapabilities'?collectionData().stationCapabilities:collectionData()[collection]).find(r=>str(r.id)===str(id));
 if(!record||!belongs(record,state.station))return;
 const root=document.querySelector(`[data-ge360-editor-for="${collection}"]`);if(!root)return;
 const fields=editableDomainFields[collection];
 root.innerHTML=`<form class="ge360-editor"><div class="ge360-editor-head"><h3>Update ${esc(collection)} · ${esc(record.name||record.title||record.id)}</h3><button type="button" class="ge-btn" data-cancel>Cancel</button></div><div class="ge360-form-grid">${fields.map(field=>`<label>${esc(field.replace(/([A-Z])/g,' $1'))}<input class="ge-input" name="${esc(field)}" ${/Date$/.test(field)?'type="date"':/^(quantity|headcount)$/.test(field)?'type="number" min="0" step="1"':''} value="${esc(record[field]??'')}"></label>`).join('')}</div><div class="ge360-editor-actions"><span role="status"></span><button class="ge-btn primary" type="submit">Save Changes</button></div></form>`;
 const form=root.querySelector('form');form.querySelector('[data-cancel]').onclick=()=>root.replaceChildren();
 form.onsubmit=async ev=>{ev.preventDefault();const status=form.querySelector('[role=status]'),button=form.querySelector('[type=submit]');const changes={};for(const field of fields){const value=str(form.elements[field].value);if(/^(quantity|headcount)$/.test(field)&&value===''){status.textContent='Enter a numeric quantity.';button.disabled=false;return;}changes[field]=/^(quantity|headcount)$/.test(field)?Number(value):value;}button.disabled=true;try{await writeThrough(collection,id,changes);state.notice='Record updated in its canonical collection.';render();}catch(e){status.textContent=e.message;button.disabled=false;}};
 root.scrollIntoView({block:'nearest'});
}
const collectionData=collection;
function performance(data){const records=arr(data.operationalUsage).filter(x=>belongs(x,state.station));return table(['Date','System','Usage Count'],records.slice(0,100).map(r=>`<tr>${td(date(r.date||r.usageDate))}${td(r.systemType||r.system||r.type)}${td(r.usageCount??r.count??r.transactions)}</tr>`));}
function fraDetail(r){
 const root=document.getElementById('ge360FraEditor');if(!root||!r)return;
 const f=[['Reference',r.documentNumber||r.fraReference],['Title',r.title||r.name],['Fiscal Year',r.budgetYear||r.fiscalYear],['Utilization From',date(r.utilizationStartDate)],['Utilization End',date(r.utilizationEndDate)],['Status',r.status],['Requested Amount',money(r.budgetAmount??r.requestedAmount,r.currency)],['Agreement Links',arr(r.linkedAgreementIds).join(', ')],['Budget References',arr(r.linkedBudgetIds).join(', ')],['Notes',r.remarks]];
 root.innerHTML=`<section class="ge360-editor" aria-label="FRA detail preview"><div class="ge360-editor-head"><h3>FRA Details</h3><button type="button" class="ge-btn" id="ge360CloseFRA">Close</button></div><dl class="ge360-detail-list">${f.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(text(value))}</dd></div>`).join('')}</dl><p class="ge360-muted">Document attachments follow the original Planning Documents permissions. This preview does not generate a public file link.</p><a class="ge-btn secondary" href="app.html?page=planning-documents-hub">Open Planning Documents</a></section>`;
 root.querySelector('#ge360CloseFRA').onclick=()=>root.replaceChildren();root.scrollIntoView({block:'nearest'});
}
function editor(record){
 const root=document.getElementById('ge360FraEditor');if(!root||!canEditFRA(record))return;
 const data=collection(),isNew=!record,agreements=allAgreements(data),currentIds=new Set(arr(record?.linkedAgreementIds||record?.agreementIds).map(str)),linkedBudgetIds=new Set(arr(record?.linkedBudgetIds).map(str)),budgetOptions=budgets(data);
 const lockedFields=!!record&&str(record.status||'Draft').toLowerCase()!=='draft';
 const linked=agreements.map(x=>`<label class="ge360-check"><input type="checkbox" name="agreement" value="${esc(x.key)}" ${currentIds.has(x.key)?'checked':''}/><span>${esc(x.reference)} · ${esc(x.name)} (${esc(x.domain)})</span></label>`).join('');
 const linkedBudgets=budgetOptions.map(x=>`<label class="ge360-check"><input type="checkbox" name="budget" value="${esc(x.id)}" ${linkedBudgetIds.has(str(x.id))?'checked':''}/><span>${esc(x.budgetReference||x.code||x.id)} · ${esc(x.title||x.name||x.description||'Budget')}</span></label>`).join('');
 root.innerHTML=`<form id="ge360FraForm" class="ge360-editor"><div class="ge360-editor-head"><h3>${isNew?'Add FRA':'Update FRA'}</h3><button type="button" class="ge-btn" id="ge360CancelFRA">Cancel</button></div>${lockedFields?'<p class="ge360-muted ge360-span">Submitted FRA: financial amount, reference and utilization dates are locked. Notes and links may be updated subject to workflow rules.</p>':''}<div class="ge360-form-grid"><label>FRA Reference<input class="ge-input" name="documentNumber" ${lockedFields?'readonly aria-readonly="true"':''} required maxlength="120" value="${esc(record?.documentNumber||record?.fraReference||'')}" placeholder="Enter FRA reference"/></label><label>Fiscal Year<input class="ge-input" type="number" min="2000" max="2100" name="budgetYear" ${lockedFields?'readonly aria-readonly="true"':''} value="${esc(record?.budgetYear||record?.fiscalYear||new Date().getFullYear())}"/></label><label>Utilization From<input class="ge-input" type="date" name="utilizationStartDate" ${lockedFields?'readonly aria-readonly="true"':''} value="${esc(record?.utilizationStartDate||'')}"/></label><label>Utilization End<input class="ge-input" type="date" name="utilizationEndDate" ${lockedFields?'readonly aria-readonly="true"':''} value="${esc(record?.utilizationEndDate||'')}"/></label><label class="ge360-span">FRA Title<input class="ge-input" name="title" required maxlength="240" value="${esc(record?.title||record?.name||'')}" placeholder="Enter FRA title"/></label><label>Approval / Workflow Status<input class="ge-input" value="${esc(record?.status||'Draft')}" readonly aria-readonly="true"/><input type="hidden" name="status" value="${esc(record?.status||'Draft')}"/></label><label>Requested Amount (IDR)<input class="ge-input" name="budgetAmount" ${lockedFields?'readonly aria-readonly="true"':''} type="number" min="0" step="0.01" value="${esc(record?.budgetAmount??record?.requestedAmount??'')}" placeholder="Enter amount"/></label><label class="ge360-span">Purpose / Notes<textarea class="ge-input" name="remarks" rows="3" placeholder="Enter purpose and supporting information">${esc(record?.remarks||'')}</textarea></label></div><div class="ge360-relations"><strong>Linked Agreements / PKS</strong><div class="ge360-checklist">${linked||'<span class="ge360-muted">No agreements are available for this station.</span>'}</div></div><div class="ge360-relations"><strong>Linked Budget References</strong><div class="ge360-checklist">${linkedBudgets||'<span class="ge360-muted">No budget records are currently available for this station.</span>'}</div><p class="ge360-muted">References only. Manage budget amounts and approvals in Budget & Financial.</p></div><div class="ge360-editor-actions"><span id="ge360FraStatus" role="status" aria-live="polite"></span><button class="ge-btn primary" type="submit">Save FRA</button></div></form>`;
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
 const amount=str(f.get('budgetAmount'));const fy=Number(f.get('budgetYear'));const start=str(f.get('utilizationStartDate')),end=str(f.get('utilizationEndDate'));
 if(!Number.isInteger(fy)||fy<2000||fy>2100){msg.textContent='Enter a valid fiscal year.';return;}
 if(start&&end&&end<start){msg.textContent='Utilization end cannot precede start.';return;}
 if(!['Draft','Submitted','Under Review',str(previous?.status)].includes(str(f.get('status')))){msg.textContent='This status requires the established approval workflow.';return;}
 const next={...(previous||{}),documentType:'FRA',category:'FRA',title,documentNumber:ref,stationCode:s.code,currency:str(previous?.currency||'IDR'),budgetYear:fy,status:str(f.get('status')),remarks:str(f.get('remarks')),linkedAgreementIds:[...form.querySelectorAll('input[name="agreement"]:checked')].map(x=>x.value),linkedBudgetIds:form.querySelectorAll('input[name="budget"]').length?[...form.querySelectorAll('input[name="budget"]:checked')].map(x=>x.value):arr(previous?.linkedBudgetIds)};
 if(amount)next.budgetAmount=Number(amount);else delete next.budgetAmount;
 const id=previous?str(previous.id):'fra-'+(window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2));
 button.disabled=true;button.textContent='Saving…';msg.textContent='';
 try{const draft=!previous||str(previous.status||'Draft').toLowerCase()==='draft';const changes=draft?{title,documentNumber:ref,budgetYear:fy,utilizationStartDate:start,utilizationEndDate:end,budgetAmount:amount?Number(amount):0,remarks:str(f.get('remarks')),linkedAgreementIds:next.linkedAgreementIds,linkedBudgetIds:next.linkedBudgetIds}:{remarks:str(f.get('remarks')),linkedAgreementIds:next.linkedAgreementIds,linkedBudgetIds:next.linkedBudgetIds};await writeThrough('documents',id,changes,{create:!previous});state.notice='FRA metadata saved successfully.';state.editing=null;render();}catch(e){msg.textContent=e.message||'Unable to save FRA.';button.disabled=false;button.textContent='Save FRA';}
}
async function init(){
 const host=document.getElementById(hostId);if(!host||!window.GEStore)return;
 const user=window.gxGetSession?.()||{};if(!['super admin','superadmin','super administrator','management','head office','ge team','ground experience team'].includes(str(user.role).toLowerCase())){host.replaceChildren();return;}
 const select=document.getElementById('station');if(!select)return;
 select.addEventListener('change',()=>start());
 window.addEventListener('gx-data-background-refresh',e=>{if((e.detail?.collections||[]).some(k=>coreKeys.includes(k)))render()});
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

 }catch(e){if(serial===state.serial)host.innerHTML=`<section class="ge-card ge360-section" role="alert">Unable to load Station 360 records: ${esc(e.message)}</section>`;}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
