/* G-Exp Unified Operational Calendar — additive read-only event projections.
 * Canonical collection records remain owned by their original modules.
 * No local persistence, synthetic expiry dates, or new approval pathways.
 */
(function(){
'use strict';
if(window.__geUnifiedCalendarInstalled)return;
window.__geUnifiedCalendarInstalled=true;
const store=()=>window.GEStore?.get?.()||{};
const asArray=x=>Array.isArray(x)?x:[];
const str=x=>String(x??'').trim();
const esc=x=>str(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const keyStation=v=>str(typeof v==='object'?(v?.stationCode||v?.code||v?.iata||v?.id):v).trim().toUpperCase();
const stations=r=>[r.stationCode,r.station,r.airport,r.relatedAirport,r.bo,r.branchOffice,r.stationCodes,r.stations]
  .flatMap(x=>Array.isArray(x)?x:(x==null?[]:str(x).split(/[,;|]+/))).map(keyStation).filter(Boolean);
const isoDate=v=>{
 if(!v)return '';
 if(typeof v==='object'){if(typeof v.toDate==='function')return isoDate(v.toDate());if(typeof v.seconds==='number')return isoDate(new Date(v.seconds*1000));}
 if(v instanceof Date)return Number.isFinite(v.getTime())?`${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-${String(v.getDate()).padStart(2,'0')}`:'';
 const s=str(v),m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s),d=/^(\d\d)[/.-](\d\d)[/.-](\d{4})$/.exec(s);
 const iso=m?`${m[1]}-${m[2]}-${m[3]}`:d?`${d[3]}-${d[2]}-${d[1]}`:'';
 if(!iso)return '';
 const y=Number(iso.slice(0,4)),mo=Number(iso.slice(5,7)),day=Number(iso.slice(8));
 const check=new Date(Date.UTC(y,mo-1,day));return check.getUTCFullYear()===y&&check.getUTCMonth()+1===mo&&check.getUTCDate()===day?iso:'';
};
const firstDate=(r,fields)=>{for(const k of fields){const d=isoDate(r[k]);if(d)return d;}return ''};
const firstText=(r,fields)=>{for(const k of fields){if(str(r[k]))return str(r[k]);}return ''};
const isFRA=r=>/\bFRA\b|FINANCIAL REALIZATION APPROVAL|FUND REALIZATION/i.test(['documentType','category','type','documentCategory','requestType','kind'].map(k=>str(r[k])).join(' '));
const isAgreement=r=>/AGREEMENT|CONTRACT|PKS|ADDENDUM|AMENDMENT/i.test(['documentType','category','type','documentCategory','kind'].map(k=>str(r[k])).join(' '));
const routes={fra:'planning-documents',agreement:'service-provider',budget:'budget-cost',monitoring:'monitoring-assessment',equipment:'station-resources',people:'capability-classification',priority:'service-experience'};
const catalogue=[
 {collection:'documents',type:'fra',label:'FRA Utilization Expiry',eligible:isFRA,date:['utilizationEndDate','budgetUtilizationEndDate','fraPeriodEnd','budgetPeriodEnd','usagePeriodEnd','utilizationPeriodEnd'],ref:['documentNumber','fraReference','reference','title','name']},
 {collection:'documents',type:'agreement',label:'PKS / Agreement Expiry',eligible:r=>!isFRA(r)&&isAgreement(r),date:['effectiveTo','agreementExpiry','expiryDate','endDate','contractEnd'],ref:['documentNumber','agreementNumber','agreementReference','reference','title']},
 ...['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems'].map(collection=>({collection,type:'agreement',label:'PKS / Agreement Expiry',date:['agreementExpiry','effectiveTo','agreementEnd','contractEnd','endDate'],ref:['agreementNumber','agreementReference','contractNumber','agreement','documentNumber','serviceName','name']})),
 {collection:'financialBudgets',type:'budget',label:'Budget Review',date:['reviewDueDate','budgetReviewDate','submissionDeadline'],ref:['budgetReference','code','pkCode','name','title']},
 {collection:'monitoringAssessments',type:'monitoring',label:'Monitoring / Assessment',date:['dueDate','scheduledDate','assessmentDate','targetDate'],ref:['title','name','assessmentName','id']},
 {collection:'monitoringWorks',type:'monitoring',label:'Monitoring / Assessment',date:['dueDate','scheduledDate','targetDate'],ref:['title','name','id']},
 {collection:'stationMaterials',type:'equipment',label:'Equipment Inspection',date:['inspectionDueDate','maintenanceDueDate','certificationExpiryDate'],ref:['itemName','equipmentName','name','title','id']},
 {collection:'personnel',type:'people',label:'People Qualification Expiry',date:['qualificationExpiryDate','certificationExpiryDate'],ref:['name','position','role','id']},
 {collection:'skyPriority',type:'priority',label:'Sky Priority Review',date:['reviewDueDate','assessmentDueDate'],ref:['name','serviceName','id']}
];
const scopedStations=()=>{
 const user=window.gxGetSession?.()||{},role=str(user.role).toLowerCase();
 if(role!=='branch office')return null;
 const permitted=asArray(user.assignedStations).length?user.assignedStations:asArray(user.airports);
 return new Set(permitted.map(keyStation).filter(Boolean));
};
function projectEvents(){
 const source=store(),scope=scopedStations(),events=[],seen=new Set();
 for(const spec of catalogue){
  for(const r of asArray(source[spec.collection])){
   if(spec.eligible&&!spec.eligible(r))continue;
   const date=firstDate(r,spec.date);if(!date)continue; // no fabricated end-of-fiscal-year expiry
   const recordId=str(r.id||r.documentId||r.referenceId);if(!recordId)continue;
   const stationList=stations(r);if(!stationList.length)continue;
   const ref=firstText(r,spec.ref)||recordId;
   for(const station of new Set(stationList)){
    if(scope&&!scope.has(station))continue;
    const unique=spec.type==='agreement'?['agreement',station,date,firstText(r,['agreementNumber','agreementReference','contractNumber','documentNumber'])||`${spec.collection}:${recordId}`].join('|'):[spec.collection,recordId,station,date].join('|');
    if(seen.has(unique))continue;seen.add(unique);
    events.push({id:`unified:${spec.collection}:${encodeURIComponent(recordId).replace(/'/g,'%27')}:${station}`,date,airport:station,title:`${ref} — ${spec.label}`,source:spec.label,sourceLabel:spec.label,eventType:spec.type,category:spec.label,readOnly:true,recordId,recordCollection:spec.collection,sourcePage:routes[spec.type]||'',status:str(r.approvalStatus||r.status),pic:firstText(r,['pic','owner','ownerName']),remark:firstText(r,['remarks','remark','description']),reference:ref});
   }
  }
 }
 return events;
}
window.GEUnifiedCalendar={projectEvents,isoDate,stations,isFRA,catalogue:catalogue.map(x=>({collection:x.collection,type:x.type,dateFields:x.date.slice()}))};
if(typeof window.geCalAllEventsV2533!=='function')return;
// Unified projections are consumed directly by the canonical event reader.
const baseBuild=window.geCalBuildFiltersV2533;
let stationFromLinkApplied=false;
window.geCalBuildFiltersV2533=function(){
 const priorType=document.getElementById('geCalSourceV252')?.value||'';
 baseBuild();
 const control=document.getElementById('geCalSourceV252');if(control){
  const saved=priorType;
  [['fra','FRA Utilization Expiry'],['agreement','PKS / Agreement Expiry'],['budget','Budget Review'],['monitoring','Monitoring / Assessment'],['equipment','Equipment Inspection'],['people','People Qualification Expiry'],['priority','Sky Priority Review']].forEach(([id,label])=>{
   if(!Array.from(control.options).some(o=>o.value===id)){const opt=document.createElement('option');opt.value=id;opt.textContent=label;control.append(opt);}
  });
  if(Array.from(control.options).some(o=>o.value===saved))control.value=saved;
  if(typeof window.geRefreshSearchableFilterV245==='function')window.geRefreshSearchableFilterV245(control);
 }
 const station=document.getElementById('geCalStationV252');
 if(station&&!stationFromLinkApplied){const query=new URLSearchParams(location.search),value=keyStation(query.get('station'));if(value&&Array.from(station.options).some(o=>o.value===value)){station.value=value;if(window.geActivityQuery)window.geActivityQuery.station=value;stationFromLinkApplied=true;}}
};
// Quarter, Year and Timeline use the canonical planner renderer in the business runtime.
const baseDetail=window.geCalOpenDetailV2533;
window.geCalOpenDetailV2533=function(id){
 baseDetail(id);
 const e=projectEvents().find(r=>r.id===id);if(!e)return;
 const body=document.getElementById('geCalDetailBodyV2533');if(!body)return;
 const extra=document.createElement('div');extra.className='ge-unified-detail';
 const p=document.createElement('p');p.textContent=`Reference: ${e.reference} · Status: ${e.status||'Not specified'} · Source: ${e.recordCollection}`;extra.append(p);
 if(e.sourcePage){const a=document.createElement('a');a.className='ge-btn secondary';a.href=`app.html?page=${encodeURIComponent(e.sourcePage)}`;a.textContent='Open source module';extra.append(a)}
 body.append(extra);
};
async function hydrateExtra(){
 if(!window.GEStore?.hydrate||!document.getElementById('geCalendarV251'))return;
 // Each collection is independent. A failed/unavailable domain must never block initiative calendar.
 const groups=[['documents'],['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems'],['financialBudgets'],['monitoringAssessments','monitoringWorks'],['stationMaterials'],['personnel','skyPriority']];
 await Promise.all(groups.map(async keys=>{try{await window.GEStore.hydrate(keys)}catch(err){console.warn('[Unified calendar] Source unavailable:',keys.join(','),err.message)}}));
 window.geCalBuildFiltersV2533?.();window.geCalRenderV2533?.();
}
let started=false;
function start(){if(started||!document.getElementById('geCalendarV251'))return;started=true;
 if(window.GEStore?.waitAuth)window.GEStore.waitAuth().then(hydrateExtra).catch(()=>{});
 else hydrateExtra();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
