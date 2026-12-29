/* G-Exp Airport Experience Network — network-wide consolidated control.
 * Read-through canonical data; write-through only via existing server-validated update endpoint.
 * Does not replace Station Network, Station 360 or any BO input page.
 */
(function(){
'use strict';
const hostId='geNetworkControl';
const domains={
 fra:{label:'FRA',collection:'documents',name:r=>r.title||r.name||r.documentNumber,ref:r=>r.documentNumber||r.fraReference,period:r=>r.utilizationEndDate||r.budgetYear||r.fiscalYear,fields:{title:'Title',remarks:'Notes',utilizationStartDate:'Utilization From',utilizationEndDate:'Utilization End'}},
 agreement:{label:'PKS / Agreements',sources:['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','documents'],name:r=>r.serviceName||r.title||r.name||r.loungeName,ref:r=>r.agreementReference||r.agreementNumber||r.documentNumber||r.contractNumber||r.agreement,period:r=>r.effectiveTo||r.endDate||r.until||r.contractEnd||r.end,fields:{}},
 personnel:{label:'Human Resources',collection:'personnel',name:r=>r.role||r.position||r.jobTitle||r.name,ref:r=>r.jobTitle||r.id,period:r=>r.reportingPeriod,fields:{headcount:'Headcount',availability:'Availability',remarks:'Remarks'}},
 equipment:{label:'Equipment',collection:'stationMaterials',name:r=>r.itemName||r.equipmentName||r.name||r.title,ref:r=>r.id,period:r=>r.inspectionDueDate||r.maintenanceDueDate,fields:{quantity:'Quantity',condition:'Condition',inspectionDueDate:'Inspection Due'}},
 sky:{label:'Sky Priority',collection:'skyPriority',name:r=>r.serviceName||r.name||r.title,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{availability:'Availability',readiness:'Readiness',remarks:'Remarks'}},
 capability:{label:'Capability',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{availability:'Availability',condition:'Condition',remarks:'Remarks'}},
 monitoring:{label:'Monitoring & Assessment',sources:['monitoringAssessments','monitoringWorks'],name:r=>r.title||r.name||r.assessmentName,ref:r=>r.id,period:r=>r.dueDate||r.scheduledDate,fields:{remarks:'Remarks',dueDate:'Due Date'}},
 initiative:{label:'Initiatives & Milestones',collection:'initiatives',name:r=>r.name||r.title,ref:r=>r.initiativeCode||r.code,period:r=>r.dueDate||r.endDate,fields:{}},
 tor:{label:'TOR',collection:'documents',name:r=>r.title||r.name,ref:r=>r.documentNumber,period:r=>r.endDate||r.dueDate,fields:{}},
 documents:{label:'Other Documents',collection:'documents',name:r=>r.title||r.name,ref:r=>r.documentNumber,period:r=>r.endDate||r.dueDate,fields:{}},
 premises:{label:'Premises',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{}},
 process:{label:'Process',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{}},
 skyteam:{label:'SkyTeam',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{}},
 skytrax:{label:'Skytrax',collection:'stationCapabilities',name:r=>r.name||r.title||r.capabilityId,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{}},
 measurement:{label:'Measurement',collection:'customerExperience',name:r=>r.name||r.title||r.metric,ref:r=>r.id,period:r=>r.reportingPeriod,fields:{}},
 activities:{label:'Activities',collection:'events',name:r=>r.title,ref:r=>r.id,period:r=>r.endDate||r.date,fields:{}},
 budget:{label:'Budget & Financial',collection:null,name:r=>r.name,ref:r=>r.id,period:r=>'',fields:{}}
};
const keys=[...new Set(Object.values(domains).flatMap(d=>d.collection?[d.collection]:d.sources||[]).filter(Boolean)), 'requirementMatrix'];
const arr=x=>Array.isArray(x)?x:[];
const val=x=>String(x??'').trim();
const esc=x=>val(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sc=x=>val(x&&typeof x==='object'?(x.stationCode||x.code||x.iata||x.id):x).toUpperCase();
const stations=r=>[r.stationCode,r.station,r.airport,r.airportCode,r.relatedAirport,r.bo,r.branchOffice,r.stationCodes,r.stations].flatMap(v=>Array.isArray(v)?v:(v===undefined||v===null?[]:val(v).split(/[,;|]+/))).map(sc).filter(Boolean);
const fra=r=>/\bFRA\b|FINANCIAL REALIZATION APPROVAL|FUND REALIZATION/i.test([r.documentType,r.category,r.type,r.documentCategory,r.requestType,r.kind].join(' '));
const agreement=r=>/AGREEMENT|CONTRACT|PKS|ADDENDUM|AMENDMENT/i.test([r.documentType,r.category,r.type,r.title,r.name].join(' '));
const asDate=x=>/^\d{4}-\d{2}-\d{2}/.test(val(x))?val(x).slice(0,10):'';
const years=r=>[r.budgetYear,r.fiscalYear,r.year,r.utilizationStartDate,r.utilizationEndDate,r.effectiveFrom,r.effectiveTo,r.startDate,r.endDate,r.contractStart,r.contractEnd,r.until,r.end,r.dueDate,r.scheduledDate,r.inspectionDueDate,r.maintenanceDueDate,r.reportingPeriod,r.date].map(x=>{const m=val(x).match(/\b(20\d\d)\b/);return m?Number(m[1]):null}).filter(Boolean);
const periodMatch=(r,mode,from,to)=>{if(mode==='all')return true;const ys=years(r);if(!ys.length)return false;const a=Math.min(...ys),b=Math.max(...ys);return a<=to&&b>=from};
const state={category:'overview',expandedStation:null,expandedCategory:null,expandedHeaders:new Set(),region:'all',station:'all',period:'all',from:new Date().getFullYear(),to:new Date().getFullYear(),q:'',busy:false,editMode:false};
const permitted=()=>['super admin','superadmin','super administrator','management','head office','ge team','ground experience team'].includes(val((window.gxGetSession?.()||{}).role).toLowerCase());
const isEditor=()=>{const s=window.gxGetSession?.()||{},role=val(s.role).toLowerCase(),level=val(s.accessLevel).toLowerCase();return ['super admin','superadmin','super administrator'].includes(role)||(['head office','ge team','ground experience team'].includes(role)&&level==='admin')};
function networkStations(){try{return window.GEStation360?.network360?.()||[]}catch{return []}}
const sourcePage=category=>({tor:'planning-documents-hub',documents:'planning-documents-hub',premises:'capability-classification',process:'capability-classification',skyteam:'capability-classification',skytrax:'capability-classification',measurement:'customer-experience',activities:'calendar',fra:'planning-documents-hub',agreement:'service-provider',personnel:'capability-classification',equipment:'station-resources',sky:'service-experience',capability:'capability-classification',monitoring:'monitoring-assessment',initiative:'inisiatif',budget:'budget-cost'})[category]||'airport-experience';
const select=(id,options,current)=>`<select class="ge-input" id="${id}">${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
function fieldInput(key,label,value){const isDate=/date$/i.test(key),numeric=/^(quantity|headcount|budgetYear)$/.test(key);return `<label>${esc(label)}<input class="ge-input" name="${esc(key)}" type="${isDate?'date':numeric?'number':'text'}" ${numeric?'min="0"':''} value="${esc(value??'')}" /></label>`}
const displayGroups=[
 ['fra','FRA'],['tor','TOR'],['agreement','PKS'],['documents','Documents'],['premises','Premises'],['process','Process'],['personnel','People'],['equipment','Equipment'],['sky','Sky Priority'],['skyteam','SkyTeam'],['skytrax','Skytrax'],['capability','Capability'],['monitoring','Monitoring'],['measurement','Measurement'],['initiative','Initiatives'],['activities','Activities']
];
const tor=r=>/\bTOR\b|TERMS OF REFERENCE/i.test([r.documentType,r.type,r.documentCategory].join(' '));
const documentType=r=>val(r.documentType||r.documentCategory||r.type)||'Unclassified';
function subgroups(category){
 const rows=[...byStation.keys()].flatMap(code=>categoryRows(category,code));
 if(category==='documents')return [...new Set(rows.map(x=>documentType(x.record)))].sort();
 if(category==='activities')return [...new Set(rows.map(x=>val(x.record.activityCategory||x.record.category)||'Unclassified'))].sort();
 if(['premises','process','personnel','sky','skyteam','skytrax'].includes(category))return [...new Set(rows.map(x=>val(x.record.touchpoint||x.record.journeyStage)).filter(Boolean))].sort();
 return [];
}
function subgroupOf(category,r){return category==='documents'?documentType(r):category==='activities'?(val(r.activityCategory||r.category)||'Unclassified'):val(r.touchpoint||r.journeyStage)}
function networkCodes(){
 // Same canonical airport/station master as the Airport Experience Network list and map.
 // Do not derive additional BO rows from free-text operational records.
 const airports=arr(window.GEStore?.get?.()?.airports);
 const master=airports.map(x=>sc(x.code||x.iata||x.stationCode||x.airportCode)).filter(x=>/^[A-Z]{3}$/.test(x)&&x!=='ALL');
 const network=networkStations().map(x=>sc(x.code)).filter(x=>/^[A-Z]{3}$/.test(x)&&x!=='ALL');
 return [...new Set(master.length?master:network)].sort();
}
async function postUpdate(payload){
 const user=await window.GXFirebase?.currentUser?.();if(!user)throw Error('Authentication required');
 const token=await user.getIdToken();const response=await fetch('/api/station-360-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload)});
 const result=await response.json();if(!response.ok||!result.ok)throw Error(result.message||'Update rejected');return result;
}
const pending=new Map();
let roster=new Map(),stationProfiles=new Map(),records=new Map(),byStation=new Map(),notice='',activeHost;
const $=id=>document.getElementById(id);
function buildIndex(){
 const data=window.GEStore.get();
 stationProfiles=new Map(networkStations().map(x=>[sc(x.code),x]));
 roster=new Map(arr(data.airports).map(a=>[sc(a.code||a.iata||a.stationCode||a.airportCode),a]));
 byStation=new Map(networkCodes().map(code=>[code,{}]));records=new Map();
 for(const [category] of displayGroups){
   const d=domains[category];
   for(const collection of d.sources||[d.collection])for(const record of arr(data[collection])){
     if(category==='fra'&&!fra(record))continue;
     if(category==='tor'&&(!tor(record)||fra(record)))continue;
     if(category==='documents'&&(fra(record)||tor(record)||agreement(record)))continue;
     if(['premises','process','skyteam','skytrax'].includes(category)&&val(record.controlCategoryId).toLowerCase()!==category)continue;
     if(category==='capability'&&['premises','process','skyteam','skytrax'].includes(val(record.controlCategoryId).toLowerCase()))continue;
     if(category==='agreement'&&collection==='documents'&&(!agreement(record)||fra(record)))continue;
     const codes=[...new Set(stations(record))];
     for(const code of codes){
       const groups=byStation.get(code);if(!groups)continue;
       const key=JSON.stringify([code,collection,String(record.id),category]);
       const row={code,record,collection,category,key,shared:codes.length>1};
       records.set(key,row);(groups[category]??=[]).push(row);
     }
   }
 }
}
function categoryRows(category,code){
 return (byStation.get(code)?.[category]||[]).filter(x=>periodMatch(x.record,state.period,Number(state.from),state.period==='single'?Number(state.from):Number(state.to)));
}
function regionOf(code){const a=roster.get(code);return val(a?.region||a?.networkRegion)}
function selectedRows(){
 return [...byStation.keys()].filter(code=>{
   if(state.station!=='all'&&state.station!==code||state.region!=='all'&&state.region!==regionOf(code))return false;
   const q=state.q.trim().toLowerCase(),a=roster.get(code);
   return !q||[code,regionOf(code),a?.name,a?.city,...displayGroups.flatMap(([cat])=>categoryRows(cat,code).map(summaryText))].join(' ').toLowerCase().includes(q);
 });
}
function reference(x){
 const d=domains[x.category],r=x.record;
 const text=val(['fra','agreement','initiative','tor','documents'].includes(x.category)?d.ref(r):'');
 return text===val(r.id)||/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(text)?'':text;
}
function statusOf(x){
 const r=x.record;
 return val(r.approvalStatus||r.recordStatus||r.status||r.readiness||r.availability||r.condition||r.complianceStatus);
}
function due(x){return val(domains[x.category].period(x.record))}
function periodText(x){
 const r=x.record,from=val(r.utilizationStartDate||r.effectiveFrom||r.startDate||r.contractStart);
 return [from,due(x)].filter(Boolean).join(' – ');
}
function detailValue(x){
 const r=x.record;
 if(x.category==='personnel'&&r.headcount!=null)return 'Staff '+r.headcount;
 if(x.category==='equipment'&&r.quantity!=null)return 'Qty '+r.quantity;
 return reference(x);
}
function summaryText(x){return [detailValue(x),domains[x.category].name(x.record),periodText(x),statusOf(x)].filter(Boolean).join(' · ')}
function risk(x){
 const s=statusOf(x),end=asDate(due(x));
 if(/^(superseded|closed|archived|cancelled|completed|inactive)$/i.test(s))return '';
 if(/expired|overdue|delayed|revision required|action required/i.test(s))return s;
 if(!end||!['agreement','fra','equipment','monitoring','initiative'].includes(x.category))return '';
 const today=new Date().toISOString().slice(0,10);
 if(end<today)return ['agreement','fra'].includes(x.category)?'Expired':'Overdue';
 if(Date.parse(end)-Date.parse(today)<=30*86400000)return 'Due soon';
 return '';
}
function compactCell(category,code,sub=''){
 const group=categoryRows(category,code).filter(x=>!sub||subgroupOf(category,x.record)===sub);
 const master=window.GEStore.get().requirementMatrix;
 const result=window.GERequirementEngine?.evaluateControl(master,roster.get(code),code,sub?category+':'+sub:category,group)||{state:group.length?'Need Validation':'No Data'};
 const periodValid=state.period==='all';
 const label=result.state==='Verified'&&periodValid?result.completed+'/'+result.required:result.state==='Verified'?'Need Validation':result.state;
 const title=group.map(summaryText).join('\n');
 const alerts=group.some(x=>risk(x));
 return '<td><button class="gx-link '+(alerts?'gx-alert':'')+'" data-inspect="'+code+'" data-category="'+esc(category)+'" data-sub="'+esc(sub)+'" title="'+esc(title)+'">'+esc(label)+'</button></td>';
}
function editableFields(x){
 const status=val(x.record.status||statusOf(x)).toLowerCase();
 if(x.shared||!isEditor()||!x.record.id||x.category==='fra'&&['approved','superseded'].includes(status))return {};
 const fields={...domains[x.category].fields};
 if(x.category==='fra'&&status!=='draft'){delete fields.utilizationStartDate;delete fields.utilizationEndDate}
 return fields;
}
function detailTable(category,code,editor,sub=''){
 const d=domains[category];
 return categoryRows(category,code).filter(x=>!sub||subgroupOf(category,x.record)===sub).map(x=>{
   const r=x.record,k=esc(x.key),fields=editableFields(x),draft=pending.get(x.key);
   const edit=editor&&Object.keys(fields).length?`<button class="gx-link" data-edit="${k}">${draft?'Undo':'Edit'}</button>`:'';
   const form=draft&&editor&&Object.keys(fields).length?`<tr><td colspan="7"><div class="ge-nc-edit-fields">${Object.entries(fields).map(([key,label])=>fieldInput(key,label,draft.changes[key]??r[key]??'')).join('')}</div></td></tr>`:'';
   const issue=draft?.error?`<strong class="gx-alert">${esc(draft.error)}</strong>`:'';
   return `<tr data-record="${k}"><th scope="row">${code}</th><td>${d.label}</td><td>${esc(detailValue(x)||'—')}</td><td>${esc(d.name(r)||'—')}</td><td>${esc(periodText(x)||'—')}</td><td>${esc(statusOf(x)||'—')}${risk(x)&&risk(x)!==statusOf(x)?' · '+esc(risk(x)):''}${issue}</td><td><div class="gx-inline">${edit}<a href="app.html?page=${sourcePage(category)}">Source</a></div></td></tr>${form}`;
 }).join('');
}
function detailRows(code,editor){
 const drafts=[...pending.values()].filter(d=>d.create&&d.x.code===code).map(d=>`<tr><th>${code}</th><td>FRA</td><td>${esc(reference(d.x))}</td><td>${esc(d.x.record.title)}</td><td>${esc(periodText(d.x))}</td><td>${esc(d.error||'Pending review')}</td><td><button class="gx-link" data-undo="${esc(d.x.key)}">Undo</button></td></tr>`).join('');
 const profile=stationProfiles.get(code)||{},airport=roster.get(code)||{};
 const identity=[profile.name||airport.name,profile.airport||airport.airportName,airport.city,regionOf(code),profile.organization,profile.status,profile.locations!=null?profile.locations+' locations':'',profile.services!=null?profile.services+' services':''].filter(Boolean);
 const content=drafts+displayGroups.map(([category])=>detailTable(category,code,editor)).join('');
 return `<tr class="gx-group"><th colspan="7"><div class="gx-tools"><a href="app.html?page=station-360&amp;stationId=${encodeURIComponent(profile.stationId||code)}">${code} · Station 360</a>${identity.length?`<span class="gx-station-identity">${esc([...new Set(identity)].join(' · '))}</span>`: ''}${editor?`<button type="button" class="gx-link" data-create-fra="${code}">+ Add FRA</button>`:''}${content?'':'<span>No records in this period</span>'}</div></th></tr>${content}`;
}
const detailHead='<colgroup><col style="width:7%"><col style="width:15%"><col style="width:15%"><col style="width:23%"><col style="width:15%"><col style="width:13%"><col style="width:12%"></colgroup><thead><tr><th>BO</th><th>Category</th><th>Reference / Qty</th><th>Item / Service</th><th>Period / Due</th><th>Status</th><th>Options</th></tr></thead>';
function render(){
 const host=$(hostId);if(!host||host!==activeHost||!permitted())return;
 const editor=isEditor(),overview=state.category==='overview',codes=selectedRows();
 const old=host.querySelector('.gx-sheet')?.scrollTop||0,left=host.querySelector('.gx-sheet')?.scrollLeft||0;
 const all=[...byStation.keys()],regions=[...new Set(all.map(regionOf).filter(Boolean))].sort();
 const filters=`<div class="gx-tools gx-filter">
 <input id="geNcSearch" type="search" placeholder="Search BO, service or reference" aria-label="Search network" value="${esc(state.q)}">
 <label>${select('geNcStation',[['all','All Branch Offices'],...all.map(v=>[v,v])],state.station)}</label>
 <label>${select('geNcRegion',[['all','All Regions'],...regions.map(v=>[v,v])],state.region)}</label>
 <label>${select('geNcPeriod',[['all','All Periods'],['single','Single Year'],['range','Year Range']],state.period)}</label>
 ${state.period==='all'?'':`<input aria-label="From year" type="number" min="2000" max="2100" id="geNcFrom" value="${state.from}">`}
 ${state.period==='range'?`<input aria-label="To year" type="number" min="2000" max="2100" id="geNcTo" value="${state.to}">`:''}
 <button type="button" class="ge-btn" id="geNcReset">Reset</button></div>`;
 if(editor&&state.editMode&&!overview){
   for(const code of codes)for(const [category] of displayGroups)for(const x of categoryRows(category,code)){
     if(Object.keys(editableFields(x)).length&&!pending.has(x.key))pending.set(x.key,{x,changes:{}});
   }
 }
 const columns=displayGroups.flatMap(([cat,label])=>[[cat,label,''],...(state.expandedHeaders.has(cat)?subgroups(cat).map(sub=>[cat,sub,sub]):[])]);
 const rows=codes.map(code=>{
   if(!overview)return detailRows(code,editor);
   const expanded=state.expandedStation===code;
   const issues=[...new Set(displayGroups.flatMap(([cat])=>categoryRows(cat,code).map(x=>risk(x)).filter(Boolean)))];
   return `<tr class="ge-nc-station-row"><th scope="row"><button type="button" class="gx-link" data-expand="${code}" aria-expanded="${expanded}">${expanded?'−':'+'} ${code}</button></th>${columns.map(([cat,,sub])=>compactCell(cat,code,sub)).join('')}<td>${esc(issues.join(' · ')||'—')}</td></tr>`;
 }).join('');
 const headings=overview?`<thead><tr><th>BO</th>${columns.map(([cat,label,sub])=>`<th>${sub?esc(label):`<button class="gx-link" data-header="${cat}" aria-expanded="${state.expandedHeaders.has(cat)}">${esc(label)}${subgroups(cat).length?(state.expandedHeaders.has(cat)?' −':' +'):''}</button>`}</th>`).join('')}<th>Remarks</th></tr></thead>`:detailHead;
 const selected=state.expandedStation,cat=state.expandedCategory,sub=state.expandedSub||'';
 const panel=overview&&selected&&codes.includes(selected)?`<section class="gx-matrix-panel"><div class="gx-tools"><h2>${selected} · ${esc(cat?domains[cat].label+(sub?' / '+sub:''):'All Records')}</h2>${editor&&cat==='fra'?'<button class="ge-btn compact" data-create-fra="'+selected+'">Add FRA</button>':''}<button class="ge-btn compact" data-close-panel>Close</button></div><div class="gx-sheet"><table data-table-manual="true">${detailHead}<tbody>${cat?detailTable(cat,selected,editor,sub)||'<tr><td colspan="7">No matching source records.</td></tr>':detailRows(selected,editor)}</tbody></table></div></section>`:'';
 host.innerHTML=`<div class="ge-nc-content"><div class="gx-tools"><h2>All Branch Offices</h2><button id="gxView" class="ge-btn">${overview?'All Records':'BO Matrix'}</button>
 <button id="gxMap" class="ge-btn">Map</button><button id="gxFocus" class="ge-btn" aria-pressed="${host.classList.contains('gx-focus')}">${host.classList.contains('gx-focus')?'Exit Focus':'Focus View'}</button>
 ${editor?`<button class="ge-btn" id="gxEditMode" aria-pressed="${state.editMode}">${state.editMode?'Close Edit Mode':'Edit Rows'}</button><button class="ge-btn primary" id="gxSave" disabled>Review Changes</button>`:'<span>Read only</span>'}</div>
 ${filters}<div class="gx-tools gx-note"><span>${codes.length} of ${all.length} BOs · ${overview?'Select a cell for source records · ratios require validated applicability':'All categories · One row per source record'}</span><span role="status" id="geNcStatus">${esc(notice)}</span></div>
 <div class="gx-matrix-layout ${panel?'gx-has-panel':''}"><div class="gx-sheet ${overview?'gx-matrix-sheet':'gx-records-sheet'}"><table data-table-manual="true">${headings}<tbody>${rows||`<tr><td colspan="${overview?columns.length+2:7}">No matching Branch Offices.</td></tr>`}</tbody></table></div>${panel}</div></div>`;
 const sheet=host.querySelector('.gx-sheet');sheet.scrollTop=old;sheet.scrollLeft=left;
 const bind=(id,key)=>{$(id).onchange=e=>{state[key]=e.target.value;notice='';render()}};
 bind('geNcStation','station');bind('geNcRegion','region');bind('geNcPeriod','period');
 for(const [id,k] of [['geNcStation','Branch Office'],['geNcRegion','Region'],['geNcPeriod','Period']])$(id).setAttribute('aria-label',k);
 for(const [id,key] of [['geNcFrom','from'],['geNcTo','to']])if($(id))$(id).onchange=e=>{
   if(!e.target.value||!e.target.checkValidity()){e.target.reportValidity();e.target.value=state[key];return}
   state[key]=Number(e.target.value);
   if(state.from>state.to)state[key==='from'?'to':'from']=state[key];render()
 };
 $('geNcSearch').oninput=e=>{state.q=e.target.value;const i=e.target.selectionStart;render();$('geNcSearch').focus();$('geNcSearch').setSelectionRange(i,i)};
 $('geNcReset').onclick=()=>{Object.assign(state,{station:'all',region:'all',period:'all',q:'',expandedStation:null});render()};
 $('gxView').onclick=()=>{state.category=overview?'records':'overview';sheet.scrollTop=0;render()};
 $('gxFocus').onclick=()=>{host.classList.toggle('gx-focus');render()};
 $('gxMap').onclick=()=>{host.classList.remove('gx-focus');render();$('interactiveMap')?.scrollIntoView({block:'center'})};
 host.querySelector('.ge-nc-content').onclick=e=>{
   const btn=e.target.closest('button');if(!btn||state.busy)return;
   if(btn.hasAttribute('data-close-panel')){state.expandedStation=null;render();return}
   if(btn.dataset.header){const cat=btn.dataset.header;if(state.expandedHeaders.has(cat))state.expandedHeaders.delete(cat);else state.expandedHeaders.add(cat);render();return}
   const code=btn.dataset.expand||btn.dataset.inspect;
   if(code){const cat=btn.dataset.category||null,sub=btn.dataset.sub||'';state.expandedStation=state.expandedStation===code&&state.expandedCategory===cat&&state.expandedSub===sub?null:code;state.expandedCategory=cat;state.expandedSub=sub;render();return}
   if(!editor)return;
   if(btn.dataset.undo){pending.delete(btn.dataset.undo);notice='';render();return}
   if(btn.dataset.createFra){openFRA(btn.dataset.createFra);return}
   const key=btn.dataset.edit,x=records.get(key);
   if(x){
     if(pending.has(key)){pending.delete(key);if(state.editMode){state.editMode=false;for(const [k,d] of pending)if(!Object.keys(d.changes).length)pending.delete(k);}}else pending.set(key,{x,changes:{}});
     render();
   }
 };
 host.querySelector('.ge-nc-content').oninput=e=>{
   const input=e.target,prev=input.closest('tr')?.previousElementSibling,draft=pending.get(prev?.dataset.record);
   if(!draft||!Object.hasOwn(editableFields(draft.x),input.name))return;
   const old=draft.x.record[input.name]??'';
   if(input.value===String(old))delete draft.changes[input.name];else draft.changes[input.name]=input.value;
   updateCount();
 };
 if(editor){
   $('gxEditMode').onclick=()=>{
     state.editMode=!state.editMode;
     if(state.editMode)state.category='records';
     else for(const [key,d] of pending)if(!Object.keys(d.changes).length)pending.delete(key);
     render()
   };
   $('gxSave').onclick=save;updateCount()
 }
}
function changed(){return [...pending.values()].filter(d=>Object.keys(d.changes).length)}
function updateCount(){
 const n=changed().length;
 $('gxSave').disabled=!n||state.busy;$('gxSave').textContent='Review Changes ('+n+')';
}
function payloadFor(d){
 const {x,changes}=d,r=x.record;
 if(d.create)return {action:'CREATE',recordType:'FRA',collection:'documents',station:x.code,id:x.record.id,changes};
 const fields=editableFields(x),patch={};
 for(const [k,v] of Object.entries(changes)){
   if(!Object.hasOwn(fields,k))throw Error('This field is locked.');
   if(['quantity','headcount'].includes(k)){
     if(v===''||!Number.isSafeInteger(Number(v))||Number(v)<0)throw Error('Enter a nonnegative whole number.');
     patch[k]=Number(v);
   }else patch[k]=v;
 }
 const merged={...r,...patch};
 if(merged.utilizationStartDate&&merged.utilizationEndDate&&merged.utilizationStartDate>merged.utilizationEndDate)throw Error('Check the utilization period.');
 return {action:'UPDATE',station:x.code,collection:x.collection,id:r.id,changes:patch,expectedUpdatedAt:typeof r.updatedAt==='string'?r.updatedAt:undefined};
}
async function save(){
 if(!isEditor()||state.busy)return;
 const batch=changed();if(!batch.length)return;
 const preview=[];
 for(const d of batch){
   try{
     const p=payloadFor(d);
     preview.push(d.x.code+' · '+domains[d.x.category].label+' · '+(domains[d.x.category].name(d.x.record)||'')+'\n'+Object.entries(p.changes).map(([k,v])=>(domains[d.x.category].fields[k]||k)+' → '+v).join(' · '));
   }catch(e){notice=d.x.code+' · '+e.message;render();return}
 }
 const dialog=document.createElement('dialog');dialog.className='ge-native-dialog gx-dialog';
 dialog.innerHTML='<div class="gx-dialog-head"><h2 id="gxNetworkReviewTitle">Review Network Changes</h2><button type="button" class="ge-btn compact gx-dialog-close" aria-label="Close dialog" title="Close" data-close>×</button></div><div class="gx-body"><p>Includes edits outside the current filters.</p>'+preview.map(x=>'<p>'+esc(x)+'</p>').join('')+'<div class="gx-tools"><button class="ge-btn" data-back>Back</button><button class="ge-btn primary" data-confirm>Save Changes ('+batch.length+')</button></div></div>';
 const host=activeHost;host.append(dialog);dialog.onclose=()=>dialog.remove();
 dialog.setAttribute('aria-labelledby','gxNetworkReviewTitle');
 dialog.querySelector('[data-close]').onclick=dialog.querySelector('[data-back]').onclick=()=>dialog.close();
 dialog.querySelector('[data-confirm]').onclick=async()=>{
   if(state.busy||!isEditor()||host!==activeHost)return;
   state.busy=true;dialog.close();host.inert=true;updateCount();
   const touched=new Set(),failures=[];let saved=0;
   try{
     for(const d of batch){
       if(host!==activeHost)break;
       try{
         const payload=payloadFor(d);await postUpdate(payload);touched.add(payload.collection);
         if(host===activeHost)pending.delete(d.x.key);saved++;
       }catch(e){d.error=e.message;failures.push(d.x.code+' · '+e.message)}
     }
     if(touched.size)try{await window.GEStore.refresh([...touched])}catch{failures.push('Saved records may be out of date. Reload the page.')}
   }finally{
     state.busy=false;host.inert=false;
     if(host===activeHost){notice=[saved+' saved',...failures].join(' · ');buildIndex();render()}
   }
 };
 dialog.showModal();
}
function openFRA(code){
 const dialog=document.createElement('dialog');
 dialog.className='ge-native-dialog gx-dialog';
 dialog.innerHTML=`<div class="gx-dialog-head"><h2 id="gxNetworkFRATitle">Draft FRA · ${code}</h2><button type="button" class="ge-btn compact gx-dialog-close" aria-label="Close dialog" title="Close">×</button></div><form class="gx-body" id="geNcCreateFRA"><div class="ge-nc-edit-fields">
 ${fieldInput('documentNumber','FRA Reference','')}${fieldInput('title','Title','')}${fieldInput('budgetYear','Fiscal Year',state.from)}${fieldInput('utilizationStartDate','Utilization From','')}${fieldInput('utilizationEndDate','Utilization End','')}${fieldInput('remarks','Notes','')}</div>
 <div class="gx-tools"><button class="ge-btn primary" type="submit">Add to Review</button><span role="status"></span></div></form>`;
 dialog.setAttribute('aria-labelledby','gxNetworkFRATitle');
 activeHost.append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault();if(!isEditor()||state.busy)return;
   const fields=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]));
   const fail=m=>dialog.querySelector('[role=status]').textContent=m;
   if(!fields.documentNumber||!fields.title||!/^20\d\d$|^2100$/.test(fields.budgetYear))return fail('Enter the reference, title and fiscal year.');
   if(fields.utilizationStartDate&&fields.utilizationEndDate&&fields.utilizationStartDate>fields.utilizationEndDate)return fail('Check the utilization period.');
   if([...(byStation.get(code)?.fra||[]),...[...pending.values()].filter(d=>d.create&&d.x.code===code).map(d=>d.x)].some(x=>reference(x).toLowerCase()===fields.documentNumber.toLowerCase()&&String(x.record.budgetYear||x.record.fiscalYear)===fields.budgetYear))return fail('This reference and year already exist for this BO.');
   fields.budgetYear=Number(fields.budgetYear);
   const id='fra-'+crypto.randomUUID(),x={code,record:{...fields,id,status:'Draft'},key:id,category:'fra',collection:'documents'};
   pending.set(id,{create:true,x,changes:fields});dialog.close();notice=code+' · Draft added to review.';render();
 };
 dialog.showModal();
}
async function init(){
 const host=$(hostId);if(!host||host.dataset.mounted)return;
 if(!permitted()){host.remove();return}
 activeHost=host;pending.clear();notice='';host.dataset.mounted='1';
 Object.assign(state,{category:'overview',expandedStation:null,expandedCategory:null,expandedHeaders:new Set(),station:'all',region:'all',period:'all',q:'',editMode:false});
 const legacy=$('gxLegacyNetwork');
 host.innerHTML='<p>Loading network data…</p>';
 try{
   await window.GEStore.hydrate([...keys,'airports']);
   if(!host.isConnected||host!==activeHost)return;
   buildIndex();render();
   if(legacy)legacy.hidden=true;
   window.geNetworkListeners?.abort();
   const listeners=window.geNetworkListeners=new AbortController();
   const onRefresh=e=>{
     if(!host.isConnected||host!==activeHost){listeners.abort();return}
     if(state.busy||host.querySelector('dialog.gx-dialog[open]'))return;
     if((e.detail?.collections||[]).some(k=>k==='airports'||keys.includes(k))){buildIndex();render()}
   };
   for(const name of ['gx-data-hydrated','gx-data-background-refresh'])window.addEventListener(name,onRefresh,{signal:listeners.signal});
 }catch(error){if(legacy)legacy.hidden=false;host.innerHTML='<p role="alert">Network data could not be loaded. '+esc(error.message)+'</p>'}
}
window.GENetworkControl={init,domains,stationCodes:stations,periodMatch};
})();
