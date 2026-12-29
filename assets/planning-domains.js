/* Planning navigation and source-backed domain pages. Existing document IDs stay unchanged. */
(function(){
'use strict';
try{window.gePlanningDomainDispose?.()}catch(e){}
let gePlanningRerender=null;
window.gePlanningDomainDispose=()=>{planningDisposed=true;if(gePlanningRerender){window.removeEventListener('gx-data-background-refresh',gePlanningRerender);window.removeEventListener('gx-data-hydrated',gePlanningRerender);gePlanningRerender=null}document.getElementById('planningDialog')?.remove();};
const page=new URLSearchParams(location.search).get('page')||location.pathname.split('/').pop()?.replace(/\.html$/,'');
const definitions={
 'service-provider':{title:'Service & Provider',kind:'providerCategory',collections:['lounges','groundHandlers','serviceProcurement'],builtins:[['LOUNGE','Lounge / Tenant / Snack Box','lounge-list'],['GHA','Ground Handling Agent'],['AIRPORT_OPERATOR','Airport Operator'],['CATERING','Catering Provider']]},
 'lounge-list':{title:'Lounge/Tenant Planning',parentTitle:'Service & Provider',parentPage:'service-provider',kind:'providerCategory',collections:['lounges'],forcedCategory:'LOUNGE',builtins:[['LOUNGE','Lounge / Tenant / Snack Box','lounge-list']]},
 'space-building':{title:'Space & Building',kind:'spaceType',collections:['boSpaces'],builtins:[['OFFICE','Office'],['SERVICE','Service Area']]},
 'station-resources':{title:'Station Material, Tools & Equipment',kind:'materialType',collections:['stationMaterials'],builtins:[['DOCUMENT','Documents'],['LABEL','Label'],['TOOLS','Tools'],['EQUIPMENT','Equipment']]},
 'airport-systems-planning':{title:'Airport Systems',kind:'systemType',collections:['airportSystems'],builtins:[['HARDWARE','Hardware'],['SOFTWARE','Software']]},
 'planning-documents-hub':{title:'Planning Documents',kind:'planningDocumentType',collections:['documents'],builtins:[['FRA','FRA · Budget Document'],['TOR','TOR · Technical Requirements']]},
 'planning-standards':{title:'Standards / Reference',kind:'requirementSource',collections:['touchpointStandards','serviceAlignments'],builtins:[['GARUDA','Garuda Standard'],['SKYTEAM','SkyTeam'],['INTERLINE','Interline']]},
 'airport-cost-structure':{title:'Airport Cost Structure',kind:'costType',collections:['airportCosts'],builtins:[]}
};
if(page!=='planning-workspace'&&!definitions[page])return;
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths=Object.keys(definitions).filter(x=>!['airport-cost-structure','lounge-list'].includes(x)),d=definitions[page],hub=page==='planning-workspace';
const planningImages=Object.assign({LOUNGE:'assets/lounge-garuda.webp',GHA:'assets/checkin-garuda.jpg',AIRPORT_OPERATOR:'assets/boarding-garuda.jpg',CATERING:'assets/boarding-garuda.jpg'},window.GE_PLANNING_CATEGORY_IMAGES||{});
const categoryImage=id=>planningImages[String(id||'').toUpperCase()]||'assets/boarding-garuda.jpg';let state,selected=(d?.forcedCategory||new URLSearchParams(location.search).get('category')||''),query='',sortKey='',sortDir=1,viewMode='grid',regionFilter='',stationFilter='',statusFilter='',providerFilter='',pageNumber=1,pageSize=10,showHistory=false;
const host=document.getElementById('planningDomainContent');if(!host)return;
let planningDisposed=false;
const arr=x=>Array.isArray(x)?x:[];
const currentRows=list=>Array.isArray(list)?list:[];
const airportOptions=(current='')=>currentRows.apply(null,[state?.airports]).filter(a=>a&&a.status!=='Inactive').map(a=>String(a.code||a.airportCode||a.iata||a.stationCode||'').trim().toUpperCase()).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).sort();
const revisionMeta=r=>({agreementAction:String(r?.agreementAction||'new'),supersedesId:String(r?.supersedesId||'').trim()});

// Agreement lineage is calculated from existing records; legacy rows remain intact.
const AGREEMENT_ACTIONS={new:'New Agreement',renewal:'Renewal',replacement:'Replacement',amendment:'Amendment',extension:'Extension'};
// Shared agreement lifecycle applies only to agreement-bearing Planning Workspace domains.
// Materials without a contract remain procurement records, not forced agreement records.
const AGREEMENT_COLLECTIONS=new Set(['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials']);
const agreementCapable=(collection,row)=>AGREEMENT_COLLECTIONS.has(collection)&&(collection!=='stationMaterials'||Boolean(row?.agreement||row?.contractNumber||row?.supersedesId||row?.agreementAction&&row.agreementAction!=='new'));
const agreementReference=row=>String(row?.documentNumber||row?.agreement||row?.contractNumber||'').trim();
const agreementPeriod=row=>`${dateLabel(row.startDate||row.from)} – ${dateLabel(row.endDate||row.until)}`;
const currentRateSummary=row=>{const active=arr(row.priceSchedules).filter(v=>(!v.effectiveFrom||v.effectiveFrom<=new Date().toISOString().slice(0,10))&&(!v.effectiveTo||v.effectiveTo>=new Date().toISOString().slice(0,10))&&v.price!==''&&v.price!=null);return active.length>1?`${active.length} active rate components`:currentPriceLabel(row)};
const agreementRows=collection=>arr(state?.[collection]);
function agreementRoot(row,collection){
 let current=row;const seen=new Set();
 while(current?.supersedesId&&!seen.has(String(current.id))){
  seen.add(String(current.id));const previous=agreementRows(collection).find(x=>String(x.id)===String(current.supersedesId));if(!previous)break;current=previous;
 }
 return String(current?.serviceRecordId||current?.agreementGroupId||current?.id||row?.id||'');
}
function agreementFamily(row,collection){
 const root=agreementRoot(row,collection);
 return agreementRows(collection).filter(item=>agreementRoot(item,collection)===root && String(station(item))===String(station(row))).sort((a,b)=>String(a.startDate||a.from||'').localeCompare(String(b.startDate||b.from||'')));
}
const supersededIds=collection=>{const today=new Date().toISOString().slice(0,10);return new Set(agreementRows(collection).filter(r=>r.supersedesId&&r.startDate&&r.startDate<=today&&['Published','Active','Superseded'].includes(String(r.recordStatus||''))).map(r=>String(r.supersedesId)));};
function agreementStatus(row,collection){
 if(String(row?.agreementStatus||'')==='Terminated')return 'Terminated';
 if(supersededIds(collection).has(String(row?.id))||row?.supersededBy||row?.recordStatus==='Superseded')return 'Superseded';
 if(row?.recordStatus==='Draft')return 'Pending Publication';
 if(row?.startDate&&row.startDate>new Date().toISOString().slice(0,10))return 'Planned';
 return lifecycleStatus(row)||((row?.startDate||row?.endDate||row?.documentNumber)?'Active':'Not Set');
}
function currentSchedule(row,kind){
 const list=arr(kind==='price'?row.priceSchedules:row.capacitySchedules),now=new Date().toISOString().slice(0,10);
 return list.find(x=>(!x.effectiveFrom||x.effectiveFrom<=now)&&(!x.effectiveTo||x.effectiveTo>=now))||null;
}
function currentPriceLabel(row){
 const entry=currentSchedule(row,'price');const val=entry?.price??row.pricePerPax;
 if(val===undefined||val===null||val==='')return 'Not Set';
 const fmt=Number(val);return `${E(entry?.currency||row.currency||'')} ${E(Number.isFinite(fmt)?fmt.toLocaleString('en-US',{maximumFractionDigits:2}):val)} / ${E(entry?.priceBasis||'pax')}`.trim();
}
const DOCUMENT_STATUSES=['Not Submitted','Submitted','Under Review','Verified','Rejected'];
function agreementDocStatus(row){const v=String(row.documentStatus||'').trim();return ({Valid:'Verified',Pending:'Under Review',Invalid:'Rejected'}[v]|| (DOCUMENT_STATUSES.includes(v)?v:v?'Legacy Status — Review Required':'Not Submitted'));}
function documentStatusOptions(raw){const legacy=String(raw||'').trim();const known=({Valid:'Verified',Pending:'Under Review',Invalid:'Rejected'}[legacy]||legacy);const items=DOCUMENT_STATUSES.map(v=>({value:v,label:v}));if(legacy&&!DOCUMENT_STATUSES.includes(known))items.push({value:legacy,label:'Legacy Status — Review Required'});return items.map(item=>`<option value="${E(item.value)}" ${item.value===(items.some(x=>x.value===known)?known:legacy)?'selected':''}>${E(item.label)}</option>`).join('');}

function dateLabel(value){return value?E(value):'Not Set';}

const persistPlanningDomains=arr=>{state.planningDomains=arr;GEStore.save(state);return GEStore.flush()};
function auditPlanning(){/* Audit is written server-side after a successful canonical data mutation. */}
const planningDomainId=()=>`PD-${Date.now().toString(36)}`;
const referenceKey=x=>String(x?.code||x?.referenceCode||x?.id||'').trim().toUpperCase();
const categories=def=>{
 const records=[...arr(state?.referenceCatalog),...arr(state?.planningDomains)].filter(x=>x&&x.kind===def.kind);
 const builtins=def.builtins.map(([id,name,route])=>{const x=records.find(v=>referenceKey(v)===id);return {id,name:x?.name||name,route,builtin:true,status:x?.status||'Active'}}).filter(x=>x.status!=='Inactive');
 const seen=new Set(builtins.map(x=>x.id));
 const custom=[];
 for(const x of records){if(x.status==='Inactive')continue;const id=String(x.code||x.referenceCode||x.id||'').trim();if(!id||id.toUpperCase()==='UNASSIGNED'||seen.has(id.toUpperCase()))continue;seen.add(id.toUpperCase());custom.push({id,name:x.name||id,status:x.status||'Active',sourceId:x.id});}
 return [...builtins,...custom].filter(x=>x.id!=='UNASSIGNED');
};
const categoryMatches=(rowCategory,category)=>String(rowCategory||'').toUpperCase()===String(category?.id||'').toUpperCase()||String(rowCategory||'')===String(category?.sourceId||'');
const categoryOf=(row,collection)=>{if(row.planningCategoryId){const raw=String(row.planningCategoryId);const owner=d||Object.values(definitions).find(def=>def.collections.includes(collection));return owner?categories(owner).find(c=>categoryMatches(raw,c))?.id||raw:raw;}if(collection==='lounges')return 'LOUNGE';if(collection==='documents'){const type=String(row.documentType||row.type||row.category||'').toUpperCase();if(type.includes('FRA'))return 'FRA';if(type.includes('TOR'))return 'TOR'}if(collection==='groundHandlers')return 'GHA';if(collection==='serviceProcurement'){const raw=[row.categoryService,row.serviceType,row.scope,row.type,row.name].map(v=>String(v||'')).join(' ').toLowerCase();if(/ground\s*handling|\bgha\b|sgha/.test(raw))return 'GHA';if(/airport\s*operator|airport\s*authority|angkasa\s*pura|injourney|upbu/.test(raw))return 'AIRPORT_OPERATOR';if(/catering|inflight\s*meal|service\s*on\s*ground|\bsog\b/.test(raw))return 'CATERING';if(/lounge|tenant|snack\s*box/.test(raw))return 'LOUNGE';const owner=d||definitions['service-provider'];const match=categories(owner).find(c=>[c.id,c.name].some(v=>String(v||'').toLowerCase()===String(row.categoryService||row.serviceType||row.scope||'').toLowerCase()));if(match)return match.id;}if(collection==='boSpaces'){const raw=String(row.spaceType||row.category||row.type||row.areaType||'').toUpperCase();if(/OFFICE|PERKANTOR/.test(raw))return 'OFFICE';if(/SERVICE|LAYANAN/.test(raw))return 'SERVICE'}if(collection==='stationMaterials'){const raw=String(row.materialType||row.category||row.type||row.itemType||'').toUpperCase();if(/DOCUMENT|DOKUMEN/.test(raw))return 'DOCUMENT';if(/LABEL|STICKER/.test(raw))return 'LABEL';if(/TOOL/.test(raw))return 'TOOLS';if(/EQUIPMENT|PERALATAN/.test(raw))return 'EQUIPMENT'}if(collection==='airportSystems'){const raw=String(row.systemType||row.category||row.type||'').toUpperCase();if(/HARDWARE|DEVICE|PERANGKAT/.test(raw))return 'HARDWARE';if(/SOFTWARE|APPLICATION|APLIKASI/.test(raw))return 'SOFTWARE'}if(collection==='serviceAlignments'&&['SkyTeam','Interline'].includes(row.relationship))return row.relationship.toUpperCase();if(collection==='airportCosts')return row.costType||'';return 'UNASSIGNED'};
// The parent category remains LOUNGE for compatibility; the displayed service type is specific.
const LOUNGE_TYPES=['Lounge','Tenant','Snack Box'];
function loungeType(row){
 const explicit=String(row?.loungeServiceType||row?.serviceSubtype||row?.loungeType||'').trim();
 const match=LOUNGE_TYPES.find(type=>type.toLowerCase()===explicit.toLowerCase());
 if(match)return match;
 // Old records have no subtype. Recognize only an explicit legacy descriptor.
 const descriptor=String(row?.serviceCategory||row?.categoryService||row?.type||row?.name||'');
 if(/snack[\s-]*box/i.test(descriptor))return 'Snack Box';
 if(/\btenant\b/i.test(descriptor))return 'Tenant';
 return 'Lounge';
}
const station=x=>x.station||x.stationCode||x.airport||x.gasoCode||arr(x.stations)[0]||'—';
const stationRecords=list=>list.flatMap(x=>{const codes=[...new Set([...arr(x.row.stations),x.row.station||x.row.stationCode||x.row.airport||x.row.gasoCode].map(v=>String(v||'').trim().toUpperCase()).filter(Boolean))];return (codes.length?codes:['—']).map(code=>({...x,row:{...x.row,station:code,stations:[code]},sourceRow:x.row,stationCode:code}))});
const masterRegionForStation=code=>{const key=String(code||'').trim().toUpperCase();if(!key)return '';const airport=arr(state?.airports).find(a=>String(a.code||a.iata||a.airportCode||a.stationCode||'').trim().toUpperCase()===key);return String(airport?.region||airport?.networkRegion||airport?.wilayah||'').trim()};
const rowRegion=x=>{return masterRegionForStation(station(x).split(',')[0])||String(x.region||x.networkRegion||x.wilayah||'').trim()};
const regionOptions=()=>[...new Set([...arr(state?.referenceCatalog).filter(x=>x.kind==='id:regions'&&x.status!=='Inactive').map(x=>x.name||x.id),...arr(state?.airports).map(x=>x.region||x.networkRegion||x.wilayah),...rows(d).map(x=>rowRegion(x.row))].map(x=>String(x||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
const rowProvider=x=>String(x.provider||x.vendor||x.operator||x.name||'').trim();
const rowStatus=x=>String(x.recordStatus||x.status||x.documentStatus||'Active').trim();
const lifecycleStatus=x=>{const raw=String(x?.until||x?.endDate||x?.contractEnd||x?.end||'').trim();if(!raw)return '';const d=new Date(raw.length===10?raw+'T23:59:59':raw);if(Number.isNaN(d.getTime()))return '';const now=new Date(),days=Math.ceil((d-now)/86400000);if(days<0)return 'Expired';if(days<=90)return 'Expiring Soon';return ''};
const matchesStatus=(row,value,collection)=>!value||(value==='Expired'||value==='Expiring Soon'?lifecycleStatus(row)===value:agreementCapable(collection,row)?agreementStatus(row,collection)===value||rowStatus(row)===value:rowStatus(row)===value);
const optionList=(list,value)=>list.map(x=>`<option value="${E(x)}" ${x===value?'selected':''}>${E(x)}</option>`).join('');
const label=x=>x.name||x.product||x.code||x.systemName||x.title||x.provider||x.officeName||x.id;
/* Space & Building uses the existing boSpaces collection identity. */
const DEFAULT_COMPONENTS={
 GHA:[['BASIC_HANDLING','Basic Handling','PER_TURNAROUND','TURNAROUND'],['PASSENGER','Passenger Handling','PER_FLIGHT','FLIGHT'],['RAMP','Ramp Handling','PER_TURNAROUND','TURNAROUND'],['BAGGAGE','Baggage Handling','PER_FLIGHT','FLIGHT'],['LOAD_CONTROL','Load Control','PER_FLIGHT','FLIGHT'],['CLEANING','Aircraft Cleaning','PER_USE','USE'],['GSE','Ground Support Equipment','PER_HOUR','HOUR'],['LAYOVER','Layover','PER_USE','USE'],['ADDITIONAL','Additional Handling','PER_USE','USE']],
 AIRPORT_OPERATOR:[['LANDING','Landing','MTOW_BAND','LANDING'],['PARKING','Parking','DURATION_BAND','HOUR'],['PARKING_SURCHARGE','Parking Surcharge','PERCENTAGE','USE'],['AVIOBRIDGE','Aviobridge / PBB','DURATION_BAND','HOUR'],['CHECKIN_COUNTER','Check-in Counter','PER_HOUR','HOUR'],['PJP2U','PJP2U','PER_PAX','PAX']],
 CATERING:[['INFLIGHT_MEAL','Inflight Meal','PER_MEAL','MEAL'],['SOG_MEAL','Service on Ground (SOG)','PER_MEAL','MEAL']]
};
const providerCategory=category=>['GHA','AIRPORT_OPERATOR','CATERING'].includes(String(category));
const FINANCIAL_DOMAINS={
 boSpaces:{category:'SPACE_BUILDING',services:[['RENT','Space Rental'],['SERVICE_CHARGE','Service Charge'],['SURCHARGE','Surcharge']],components:[['SPACE_RENT','Rent per m² per Month','PER_SQM_MONTH','M2_MONTH'],['SPACE_FIXED','Fixed Monthly Rent','PER_MONTH','MONTH'],['SERVICE_CHARGE','Service Charge','PER_MONTH','MONTH'],['SURCHARGE','Surcharge','PER_USE','USE']]},
 stationMaterials:{category:'STATION_MATERIAL',services:[['ROUTINE','Routine Requirement'],['PROCUREMENT','Special Procurement']],components:[['MATERIAL_PURCHASE','Unit Material Cost','PER_UNIT','UNIT'],['MATERIAL_DELIVERY','Delivery','PER_DELIVERY','DELIVERY']]},
 airportSystems:{category:'AIRPORT_SYSTEM',services:[['RENTAL','Facility Rental'],['LICENSE','License'],['MAINTENANCE','Maintenance'],['USAGE','Usage Charge']],components:[['SYSTEM_RENTAL','System Rental','PER_UNIT_MONTH','UNIT_MONTH'],['LICENSE','Lisensi','PER_YEAR','YEAR'],['MAINTENANCE','Pemeliharaan','PER_YEAR','YEAR'],['SYSTEM_USAGE','System Usage','PER_USE','USE']]}
};
const FINANCE_IMPORT_HEADERS=['Provider','Station','Agreement Number','Service Group','Cost Component','Service Type','Aircraft Group','Currency','Rate','UOM','Effective From','Effective To','Forecast Quantity','Note'];
const SERVICE_GROUPS={GHA:[['BASIC','Basic Handling'],['AHAN','Additional Handling (AHAN)'],['SPECIAL','Special / Ad-hoc Handling']],AIRPORT_OPERATOR:[['LANDING','Landing'],['PARKING','Parking'],['PARKING_SURCHARGE','Parking Surcharge'],['AVIOBRIDGE','Aviobridge / PBB'],['CHECKIN_COUNTER','Check-in Counter'],['PJP2U','PJP2U']],CATERING:[['INFLIGHT','Inflight Catering'],['SOG','Service on Ground (SOG)']]};
const SERVICE_COMPONENTS={GHA:{BASIC:['BASIC_HANDLING','PASSENGER','RAMP','BAGGAGE','LOAD_CONTROL','CLEANING','LAYOVER'],AHAN:['ADDITIONAL','GSE','PASSENGER','RAMP','BAGGAGE','CLEANING'],SPECIAL:['ADDITIONAL','GSE','CLEANING','LAYOVER']},AIRPORT_OPERATOR:{LANDING:['LANDING'],PARKING:['PARKING'],PARKING_SURCHARGE:['PARKING_SURCHARGE'],AVIOBRIDGE:['AVIOBRIDGE'],CHECKIN_COUNTER:['CHECKIN_COUNTER'],PJP2U:['PJP2U']},CATERING:{INFLIGHT:['INFLIGHT_MEAL'],SOG:['SOG_MEAL']}};
const serviceGroups=(category,collection)=>SERVICE_GROUPS[category]||FINANCIAL_DOMAINS[collection]?.services||[];
const financeDomain=(collection,category)=>providerCategory(category)||Boolean(FINANCIAL_DOMAINS[collection]);
function serviceCostComponents(category,collection,service,stationCode=''){
 const all=costComponents(category,stationCode,collection),allowed=SERVICE_COMPONENTS[category]?.[service];return allowed?all.filter(x=>allowed.includes(x.id)):all;
}

function costComponents(category,stationCode='',collection=''){
 const domainCategory=FINANCIAL_DOMAINS[collection]?.category||category;const applicable=arr(state?.referenceCatalog).filter(x=>x.kind==='costComponent'&&x.status!=='Inactive'&&String(x.providerCategory||'')===domainCategory&&(!arr(x.applicableStations).length||arr(x.applicableStations).includes(stationCode)));
 const baseline=DEFAULT_COMPONENTS[category]||FINANCIAL_DOMAINS[collection]?.components||[];
 const ids=new Set(applicable.map(x=>String(x.code||x.id).toUpperCase()));
 return [...applicable.map(x=>({id:String(x.code||x.id).toUpperCase(),name:x.name,basis:x.calculationBasis||'',uom:x.uom||''})),...baseline.filter(x=>!ids.has(x[0])).map(x=>({id:x[0],name:x[1],basis:x[2],uom:x[3]}))];
}
function matchingRule(category,component,stationCode,date){
 const rules=arr(state?.referenceCatalog).filter(x=>x.kind==='calculationRule'&&x.status!=='Inactive'&&x.providerCategory===category&&String(x.componentCode||x.id||'').toUpperCase()===String(component||'').toUpperCase()&&(!x.effectiveFrom||!date||x.effectiveFrom<=date)&&(!x.effectiveTo||!date||x.effectiveTo>=date));
 const exact=rules.filter(x=>arr(x.applicableStations).includes(stationCode));
 const global=rules.filter(x=>!arr(x.applicableStations).length);
 return exact.length===1?exact[0]:exact.length>1?null:global.length===1?global[0]:null;
}
function costEstimate(row,year){
 const items=arr(row.priceSchedules).filter(x=>x.costComponent&&x.price!==''&&x.price!=null);
 const start=String(year)+'-01-01',end=String(year)+'-12-31';
 const applicable=items.filter(x=>(!x.effectiveFrom||x.effectiveFrom<=end)&&(!x.effectiveTo||x.effectiveTo>=start));if(items.some(x=>!x.priceBasis))return {ready:false,reason:'Basis perhitungan belum ditentukan'};
 if(!applicable.length)return {ready:false,reason:'No applicable rate available'};if(applicable.some(x=>!x.effectiveFrom||!x.effectiveTo))return {ready:false,reason:'Rate effective period is incomplete'};const seenPeriodKeys=new Set();for(const item of applicable){const key=[item.costComponent,item.serviceType,item.aircraftGroup,item.mealType,item.cabinClass,item.routeSector].join('|');if(seenPeriodKeys.has(key))return {ready:false,reason:'Overlapping effective price periods require separate volume allocation to avoid double counting'};seenPeriodKeys.add(key);}
 if(applicable.some(x=>/PERCENT|MTOW|DURATION|BAND/.test(String(x.priceBasis||'').toUpperCase())||['LANDING','PARKING','AVIOBRIDGE','PARKING_SURCHARGE'].includes(x.costComponent)))return {ready:false,reason:'Tarif bersyarat membutuhkan data aktivitas dan formula yang terverifikasi'};
 if(applicable.some(x=>!Number.isFinite(Number(x.forecastQuantity))||x.forecastQuantity===''||x.forecastQuantity==null))return {ready:false,reason:'Volume forecast belum lengkap'};
 const totals={};for(const item of applicable){const currency=item.currency||row.currency||'';if(!currency)return {ready:false,reason:'Currency is missing'};const quantity=Number(item.forecastQuantity),rate=Number(item.price);if(!Number.isFinite(rate)||rate<0||quantity<0)return {ready:false,reason:'Invalid rate or forecast volume'};totals[currency]=(totals[currency]||0)+(rate*quantity);}
 return {ready:true,totals};
}
const schemas={lounges:['id','region','airport','name','serviceCategory','loungeServiceType','pic','currency','pricePerPax','startDate','endDate','documentNumber','documentType','documentStatus','capacity','remarks'],groundHandlers:['id','name','stations','scope','agreement','sla','ahan','basePrice','currency','from','until','pic','status','remarks'],boSpaces:['id','name','stationCode','gasoCode','building','terminal','floor','room','areaSize','areaUnit','quantity','unit','provider','agreement','pricePeriods','remarks'],stationMaterials:['id','product','code','area','vendor','contractPeriod','startDate','endDate','status','documentName'],airportSystems:['id','airport','area','provider','checkin','kiosk','sbd','boardingGate','transferDesk','remarks'],serviceAlignments:['id','airline','relationship','capability','gaStandard','partnerRule','stations','applicability','from','until','source'],airportCosts:['id','station','costType','basis','currency','charge','unit','referenceSource','reference','from','until','budgetAccount','remarks'],documents:['id','title','documentNumber','stationCode','owner','version','from','until','status','documentReference','remarks'],serviceProcurement:['id','name','stationCode','planningCategoryId','provider','scope','agreement','from','until','status','billingBasis','rate','currency','pricePeriods','documentReference','remarks']};
const fieldsFor=(x,category=selected)=>x==='documents'&&category==='FRA'?['id','title','documentNumber','stationCode','budgetYear','currency','costCenter','owner','version','from','until','status','documentReference','remarks']:x==='documents'&&category==='TOR'?['id','title','documentNumber','stationCode','itemName','scope','technicalSpecification','quantity','unit','deliverables','owner','version','from','until','status','documentReference','remarks']:schemas[x]||schemas.serviceProcurement;
const collectionFor=()=>page==='lounge-list'?'lounges':page==='planning-standards'&&['SKYTEAM','INTERLINE'].includes(selected)?'serviceAlignments':page==='service-provider'&&selected==='GHA'?'groundHandlers':page==='service-provider'&&selected==='LOUNGE'?'lounges':page==='service-provider'?'serviceProcurement':d.collections[0];
const rows=def=>def.collections.flatMap(collection=>currentRows.apply(null,[state?.[collection]]).map(row=>({collection,row,category:categoryOf(row,collection)})));
function tableColumns(collection,category=selected){const fields=fieldsFor(collection,category);return fields.map(k=>({key:k,label:fieldLabels[k]||k}));}
function stationField(current=''){const choices=[...new Set([...airportOptions(current),String(current||'').toUpperCase()].filter(Boolean))].sort();return `<label>Station<select id="plan_stationCode" class="ge-input"><option value="">Select station</option>${choices.map(code=>`<option value="${E(code)}" ${code===String(current||'').toUpperCase()?'selected':''}>${E(code)}</option>`).join('')}</select></label>`;}
// Canonical read-only Planning display identity: legacy combined Lounge names are never rewritten to Firestore.
function planningDisplayIdentity(x){
 const row=x.row||{},raw=String(row.serviceName||row.loungeName||row.facilityName||row.systemName||row.materialName||label(row)||'').trim();
 let provider=String(row.provider||row.vendor||row.operator||'').trim();
 if(x.collection!=='lounges')return {name:raw,provider:provider===raw?'':provider};
 const explicit=String(row.serviceName||row.loungeName||'').trim();
 if(explicit&&provider&&explicit.toLocaleLowerCase()!==provider.toLocaleLowerCase())return {name:explicit,provider};
 const delimiter=' - ',pos=raw.lastIndexOf(delimiter);
 if(pos>0){
  const organization=raw.slice(0,pos).trim(),service=raw.slice(pos+delimiter.length).trim();
  const organizationLike=/^(?:PT\.?|CV\.?|UD\.?|PD\.?|PERSERO|PERUM|[A-Z][A-Z0-9&., ]+\s(?:LTD\.?|PTE\.?|PTY\.?|INC\.?))\b/i.test(organization);
  const serviceLike=/\b(lounge|tenant|snack\s*box)\b/i.test(service);
  if(organizationLike&&serviceLike&&(!provider||provider===raw||provider===organization))return {name:service,provider:organization};
 }
 if(provider&&raw.toLocaleLowerCase().startsWith((provider+delimiter).toLocaleLowerCase()))return {name:raw.slice(provider.length+delimiter.length).trim()||raw,provider};
 return {name:raw,provider:provider===raw?'':provider};
}
const planningStart=row=>row.startDate||row.from||row.contractStart||'';
const planningExpiry=row=>row.endDate||row.until||row.contractEnd||row.end||'';
// Compare calendar values chronologically even when a legacy record uses dd/mm/yyyy.
const planningDateKey=value=>{
 const text=String(value||'').trim();if(!text)return '';
 const iso=text.match(/^(\d{4})-(\d{2})-(\d{2})/);
 if(iso)return `${iso[1]}-${iso[2]}-${iso[3]}`;
 const local=text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 return local?`${local[3]}-${local[2]}-${local[1]}`:text;
};
const planningRateEntry=row=>currentSchedule(row,'price');
const planningRateNumber=row=>{
 const entry=planningRateEntry(row),value=entry?.price??row.pricePerPax??row.rate??row.basePrice??row.charge;
 return value==null||value===''||!Number.isFinite(Number(value))?null:Number(value);
};
const planningRateDisplay=row=>{
 const active=arr(row.priceSchedules).filter(v=>(!v.effectiveFrom||v.effectiveFrom<=new Date().toISOString().slice(0,10))&&(!v.effectiveTo||v.effectiveTo>=new Date().toISOString().slice(0,10))&&v.price!==''&&v.price!=null);
 if(active.length>1)return `${active.length} active rate components`;
 const rate=planningRateNumber(row);if(rate===null)return '—';
 const entry=planningRateEntry(row),currency=entry?.currency||row.currency||'',basis=entry?.priceBasis||row.billingBasis||row.uom||(row.pricePerPax!=null?'pax':'');
 return [currency,rate.toLocaleString('en-US',{maximumFractionDigits:2})].filter(Boolean).join(' ')+(basis?' / '+basis:'');
};
const planningStatusFor=x=>agreementCapable(x.collection,x.row)?agreementStatus(x.row,x.collection):rowStatus(x.row);
const sortValue=(x,key)=>{
 const row=x.row||{},identity=planningDisplayIdentity(x);
 switch(key){
 case 'name':return identity.name;
 case 'station':return station(row);
 case 'region':return rowRegion(row);
 case 'provider':return identity.provider;
 case 'agreement':return agreementReference(row);
 case 'start':return planningDateKey(planningStart(row));
 case 'expiry':return planningDateKey(planningExpiry(row));
 case 'rate':return planningRateNumber(row);
 case 'status':return planningStatusFor(x);
 default:return '';
 }
};
const comparePlanningValues=(a,b,dir)=>{
 // Missing values always trail populated values in either direction.
 const empty=v=>v===null||v===undefined||String(v).trim()==='';
 if(empty(a)||empty(b))return empty(a)===empty(b)?0:(empty(a)?1:-1);
 if(typeof a==='number'&&typeof b==='number')return (a-b)*dir;
 return String(a).localeCompare(String(b),'en',{numeric:true,sensitivity:'base'})*dir;
};
const url=(p,category='')=>`app.html?page=${p}${category?'&category='+encodeURIComponent(category):''}`;
const editable=()=>{const s=window.gxGetSession?.()||{};return s.role==='Super Admin'||s.accessLevel==='Admin'||s.accessLevel==='Editor'};
function status(message){const node=host.querySelector('#planningStatus');if(node)node.textContent=message}
function header(){const category=categories(d||{builtins:[],kind:''}).find(x=>x.id===selected)?.name;const backPage=d?.parentPage||(selected?page:(page==='airport-cost-structure'?'cost-intelligence':'planning-workspace'));const backLabel=d?.parentTitle||(selected?d.title:(page==='airport-cost-structure'?'Cost Intelligence':'Planning Workspace'));return `<div class="ge-page-head planning-page-head"><div><h1>${E(d?.forcedCategory?d.title:(category||d?.title||'Planning Workspace'))}</h1><p>${hub?'Choose a workspace to manage services, facilities, materials, systems, and documents by station.':d?.forcedCategory?`Manage ${E(d.title)} agreements, providers, pricing periods, and documents by station.`:selected?`Manage ${E(category||'category')} in ${E(d.title)}. Existing records and IDs are preserved.`:'Choose a category to open its management page.'}</p></div>${hub?'':`<div class="ge-page-actions">${page==='planning-documents-hub'?`<a class="ge-btn" href="${url('planning-documents')}">Manage Documents</a>`:''}<a class="ge-btn" href="${url(backPage)}">← ${E(backLabel)}</a></div>`}</div>`}
function renderHub(){
 const media={'service-provider':'lounge-garuda.webp','space-building':'checkin-garuda.jpg','station-resources':'boarding-garuda.jpg','airport-systems-planning':'checkin-garuda.jpg','planning-documents-hub':'boarding-garuda.jpg','planning-standards':'lounge-garuda.webp'};
 const descriptions={'service-provider':'Lounge, handling providers, catering, refueling, and station services.','space-building':'Buildings, service areas, agreements, capacity, and rental costs.','station-resources':'Station documents, materials, tools, and equipment.','airport-systems-planning':'Airport service systems, devices, and operational technology.','planning-documents-hub':'Planning documents, budgets, and technical specifications.','planning-standards':'Service standards, reference sources, and partner requirements.'};
 host.innerHTML=header()+`<div class="planning-domain-grid planning-workspace-hub">${paths.map(p=>{const def=definitions[p],list=rows(def).filter(x=>x.category);return `<a class="planning-domain-card planning-workspace-card" href="${url(p)}"><img class="planning-workspace-photo" src="assets/${E(media[p])}" alt="" loading="lazy"><div class="planning-workspace-card-content"><h2>${E(def.title)}</h2><p>${E(descriptions[p]||'Manage station planning records.')}</p><div class="planning-workspace-counts"><span>${list.length} records</span></div><b>Open ${E(def.title)} →</b></div></a>`}).join('')}</div><p id="planningStatus" role="status"></p>`
}
function renderDomain(){
 if(selected==='UNASSIGNED'){selected='';history.replaceState(null,'',url(page));}
 const sourceList=rows(d).filter(x=>x.category).filter(x=>showHistory||!(x.row.recordStatus==='Superseded'||x.row.supersededBy||(agreementCapable(x.collection,x.row)&&supersededIds(x.collection).has(String(x.row.id))))),list=stationRecords(sourceList),cats=categories(d),allStations=[...new Set([...airportOptions(),...list.map(x=>station(x.row)).filter(x=>x!=='—')])].sort();
 const statuses=[...new Set(['Valid','Pending','Invalid','Active','Draft','Inactive','Superseded',...list.map(x=>agreementCapable(x.collection,x.row)?agreementStatus(x.row,x.collection):rowStatus(x.row)).filter(Boolean),'Expired','Expiring Soon'])];
 const providers=[...new Set(list.map(x=>rowProvider(x.row)).filter(Boolean))].sort();
 let visible=list.filter(x=>(!selected||x.category===selected)
   &&(!query||[label(x.row),station(x.row),rowProvider(x.row),x.row.agreement,x.row.documentNumber].join(' ').toLocaleLowerCase().includes(query))
   &&(!regionFilter||rowRegion(x.row)===regionFilter)
   &&(!stationFilter||station(x.row).split(',').map(v=>v.trim()).includes(stationFilter))
   &&matchesStatus(x.row,statusFilter,x.collection)
   &&(!providerFilter||rowProvider(x.row)===providerFilter));
 if(sortKey)visible=visible.map((item,index)=>({item,index})).sort((a,b)=>comparePlanningValues(sortValue(a.item,sortKey),sortValue(b.item,sortKey),sortDir)||a.index-b.index).map(x=>x.item);
 const hasAgreementColumn=list.some(x=>agreementCapable(x.collection,x.row));
 const totalRows=visible.length,pages=Math.max(1,Math.ceil(totalRows/pageSize));pageNumber=Math.max(1,Math.min(pageNumber,pages));visible=visible.slice((pageNumber-1)*pageSize,pageNumber*pageSize);
 const th=(name,key)=>`<th scope="col" aria-sort="${sortKey===key?(sortDir>0?'ascending':'descending'):'none'}"><button class="planning-sort" type="button" data-sort="${E(key)}" aria-label="Sort by ${E(name)}${sortKey===key?(sortDir>0?', ascending':', descending'):''}"><span>${E(name)}</span><span class="planning-sort-indicator" aria-hidden="true">${sortKey===key?(sortDir>0?'↑':'↓'):'↕'}</span></button></th>`;
 const action=(x,i)=>`<div class="planning-row-actions"><button class="ge-btn compact" type="button" data-detail="${i}">Details</button>${editable()?`<button class="ge-btn compact" type="button" data-edit="${i}">Edit</button><button class="ge-btn danger compact" type="button" data-delete="${i}">Delete</button>`:''}</div>`;
 // Preserve the established Planning card composition and separate legacy Lounge service/provider identity for display only.
 const monitoringIdentity=planningDisplayIdentity;
 const cardFields=x=>agreementCapable(x.collection,x.row)?`<div><dt>Station / Region</dt><dd>${E(station(x.row))} / ${E(rowRegion(x.row)||'—')}</dd></div><div><dt>Provider</dt><dd>${E(x.collection==='lounges'?(monitoringIdentity(x).provider||'—'):(rowProvider(x.row)||'—'))}</dd></div><div><dt>Agreement</dt><dd>${E(x.row.documentNumber||x.row.agreement||'Not Set')} · ${E(AGREEMENT_ACTIONS[x.row.agreementAction]||'Legacy')}</dd></div><div><dt>Agreement Period</dt><dd>${dateLabel(x.row.startDate||x.row.from)} – ${dateLabel(x.row.endDate||x.row.until)}</dd></div><div><dt>Current Rate</dt><dd>${currentRateSummary(x.row)}</dd></div><div><dt>Agreement Status</dt><dd>${E(agreementStatus(x.row,x.collection))}</dd></div><div><dt>Document Status</dt><dd>${E(agreementDocStatus(x.row))}</dd></div>`:`<div><dt>Region / Station</dt><dd>${E([rowRegion(x.row),station(x.row)].filter(Boolean).join(' · '))}</dd></div><div><dt>Provider / Operator</dt><dd>${E(rowProvider(x.row)||'—')}</dd></div><div><dt>Agreement / Reference</dt><dd>${E(x.row.agreement||x.row.documentNumber||x.row.contractNumber||'—')}</dd></div><div><dt>Status</dt><dd>${E(rowStatus(x.row))}</dd></div>`;
 const cards=visible.map((x,i)=>`<article class="lounge-master-card-v237 planning-record-card"><div class="lounge-master-code-v237 planning-record-station">${E(station(x.row))}</div><div class="lounge-master-card-body-v237 planning-record-body"><div class="lounge-master-card-top-v237 planning-domain-card-head"><span class="lounge-type-pill-v237">${E(x.collection==='lounges'?loungeType(x.row):(cats.find(c=>c.id===x.category)?.name||'Service'))}</span>${lifecycleStatus(x.row)?`<span class="lounge-days-pill-v237 ${lifecycleStatus(x.row)==='Expired'?'danger':'warning'}">${E(lifecycleStatus(x.row))}</span>`:''}</div><h3>${E(x.collection==='lounges'?monitoringIdentity(x).name:label(x.row))}</h3><dl class="ge-p29-card-fields">${cardFields(x)}</dl>${action(x,i)}</div></article>`).join('')||'<div class="planning-empty">No records match the current selection.</div>';
 const table=visible.map((x,i)=>`<tr><td><b>${E(planningDisplayIdentity(x).name||'—')}</b></td><td>${E(station(x.row))}</td><td>${E(rowRegion(x.row)||'—')}</td><td>${E(planningDisplayIdentity(x).provider||'—')}</td><td>${E(agreementReference(x.row)||'—')}</td><td class="planning-date-cell">${E(planningStart(x.row)||'—')}</td><td class="planning-date-cell">${E(planningExpiry(x.row)||'—')}</td><td class="planning-rate-cell">${E(planningRateDisplay(x.row))}</td><td>${E(planningStatusFor(x))}</td><td>${action(x,i)}</td></tr>`).join('')||'<tr><td colspan="10">No records match the current selection.</td></tr>';
 const operatorNames=new Set(rows(d).filter(x=>x.category==='AIRPORT_OPERATOR').flatMap(x=>[x.row.name,x.row.provider,x.row.operator].map(v=>String(v||'').trim().toUpperCase()).filter(Boolean)));
 const operatorSpaces=selected==='AIRPORT_OPERATOR'?arr(state?.boSpaces).filter(x=>{
  const lessor=String(x.provider||x.operator||x.landlord||'').trim().toUpperCase();
  const flag=String(x.providerType||x.landlordType||'').trim().toUpperCase();
  return lessor&&(operatorNames.has(lessor)||flag==='AIRPORT_OPERATOR') && (x.stationCode||x.station||x.airport);
 }):[];
 const operatorSpaceSection=selected==='AIRPORT_OPERATOR'?`<section class="card planning-domain-list"><h3>Space Rent — Space & Building Reference</h3><p>Read-only records linked to an Airport Operator. Manage the source agreement in Space & Building.</p>${operatorSpaces.length?`<div class="ge-table-wrap"><table><thead><tr><th>Station</th><th>Space / Area</th><th>Provider</th><th>Area</th><th>Reference</th></tr></thead><tbody>${operatorSpaces.map(r=>`<tr><td>${E(r.stationCode||r.station||r.airport)}</td><td>${E(r.name||r.room||r.building||'—')}</td><td>${E(r.provider||r.operator||r.landlord||'—')}</td><td>${E(r.areaSize??'—')}</td><td>${E(r.agreement||'—')}</td></tr>`).join('')}</tbody></table></div>`:'No linked Space Rent records.'}<a href="${url('space-building')}" class="ge-btn secondary">Open Space & Building</a></section>`:'';
 const selectedName=cats.find(c=>c.id===selected)?.name||'All Records';
 const sourceVisible=sourceList.filter(x=>!selected||x.category===selected),expiredCount=sourceVisible.filter(x=>lifecycleStatus(x.row)==='Expired').length,expiringCount=sourceVisible.filter(x=>lifecycleStatus(x.row)==='Expiring Soon').length;
 const warning=(expiredCount||expiringCount)?`<div class="planning-warning"><strong>Agreement Attention</strong><span>${expiredCount?`${expiredCount} expired`:''}${expiredCount&&expiringCount?' · ':''}${expiringCount?`${expiringCount} expiring soon`:''}</span></div>`:'';
 host.innerHTML=header()+`<div class="planning-domain-intro"><strong>${sourceVisible.length} records</strong></div>${warning}
 ${selected?'':`<div class="planning-domain-grid planning-workspace-hub planning-service-provider-hub">${cats.map(c=>{const count=sourceList.filter(x=>x.category===c.id).length;return `<a class="planning-domain-card planning-workspace-card" href="${url(c.route||page,c.route?'':c.id)}"><img class="planning-workspace-photo" src="${E(categoryImage(c.id))}" alt="" loading="lazy"><div class="planning-workspace-card-content"><h2>${E(c.name)}</h2><p>Manage ${E(c.name)} data, agreements, providers, and station coverage.</p><div class="planning-workspace-counts"><span>${count} records</span></div><b>Open ${E(c.name)} →</b></div></a>`}).join('')}</div>`}
 <section class="planning-provider-workspace planning-provider-standard" aria-label="${E(selectedName)} management">
 <div class="lounge-directory-actions planning-directory-actions" data-planning-actions>
 ${(editable()&&(page!=='service-provider'||selected))?`<button class="ge-btn primary" type="button" id="planningAdd">+ Add</button><button class="ge-btn secondary" type="button" id="planningTemplate">Download Template</button><button class="ge-btn secondary" type="button" id="planningUpload">Upload Data</button>`:''}
 <button class="ge-btn secondary" type="button" id="planningExport">Download Data</button>
 <div class="ge-view-toggle lounge-segmented-switch" role="group" aria-label="Display mode"><button type="button" data-planning-view="grid" class="${viewMode==='grid'?'active':''}" aria-pressed="${viewMode==='grid'}">Grid</button><button type="button" data-planning-view="detail" class="${viewMode==='detail'?'active':''}" aria-pressed="${viewMode==='detail'}">Details</button></div>
 </div>
 <div class="card planning-domain-list">
 <div class="filter-grid lounge-filter-grid-ref planning-filter-grid">
 <input class="ge-input" id="planningSearch" aria-label="Search" placeholder="Search name, station, provider, or agreement" value="${E(query)}">
 <select id="planningRegion" aria-label="Region"><option value="">All Regions</option>${optionList(regionOptions(),regionFilter)}</select>
 <select id="planningStation" aria-label="Station"><option value="">All Stations</option>${optionList(allStations,stationFilter)}</select>
 <select id="planningProvider" aria-label="Provider / Operator"><option value="">All Providers</option>${optionList(providers,providerFilter)}</select>
 <select id="planningStatusFilter" aria-label="Status"><option value="">All Status</option>${optionList(statuses,statusFilter)}</select>
 </div>
 <div class="lounge-master-toolbar planning-list-head"><h2>${E(selectedName)}</h2><label class="ge-p29-history-toggle"><input id="planningShowHistory" type="checkbox" ${showHistory?'checked':''}> Show agreement history</label></div>
 <nav class="table-controls planning-canonical-pager" aria-label="Record pagination"><div class="table-size-control"><span>Show</span><select id="planningPageSize" aria-label="Rows per page">${[10,20,50].map(size=>`<option value="${size}" ${pageSize===size?'selected':''}>${size}</option>`).join('')}</select><span>records</span></div><div class="table-page-control"><span class="table-info" aria-live="polite">${totalRows?`Showing ${(pageNumber-1)*pageSize+1}–${Math.min(pageNumber*pageSize,totalRows)} of ${totalRows} records`:'No records'}</span><button type="button" class="table-page-btn prev" id="planningPrev" aria-label="Previous page" ${pageNumber===1?'disabled':''}>‹</button><span class="table-page-info">Page ${pageNumber} / ${pages}</span><button type="button" class="table-page-btn next" id="planningNext" aria-label="Next page" ${pageNumber===pages?'disabled':''}>›</button></div></nav>
 <div class="planning-domain-grid-view" ${viewMode==='detail'?'hidden':''}>${cards}</div>
 <div class="ge-table-wrap planning-domain-detail-view" ${viewMode==='grid'?'hidden':''}><table data-table-manual><thead><tr>${th('Service / Record','name')}${th('Station','station')}${th('Region','region')}${th('Provider / Operator','provider')}${th(hasAgreementColumn?'Agreement Reference':'Reference','agreement')}${th(hasAgreementColumn?'Agreement Start':'Start Date','start')}${th(hasAgreementColumn?'Agreement Expiry':'End Date','expiry')}${th('Current Rate','rate')}${th('Status','status')}<th scope="col">Actions</th></tr></thead><tbody>${table}</tbody></table></div>
 
 </div></section>${operatorSpaceSection}<input type="file" id="planningFile" accept=".csv,text/csv" hidden><p id="planningStatus" role="status"></p>`;
 const search=host.querySelector('#planningSearch');search.oninput=e=>{const caret=e.target.selectionStart;query=e.target.value.toLocaleLowerCase().trim();pageNumber=1;renderDomain();const input=host.querySelector('#planningSearch');input.focus();input.setSelectionRange(caret,caret)};
 [['planningRegion','regionFilter'],['planningStation','stationFilter'],['planningProvider','providerFilter'],['planningStatusFilter','statusFilter']].forEach(([id,key])=>host.querySelector('#'+id)?.addEventListener('change',e=>{if(key==='regionFilter')regionFilter=e.target.value;else if(key==='stationFilter')stationFilter=e.target.value;else if(key==='providerFilter')providerFilter=e.target.value;else statusFilter=e.target.value;pageNumber=1;renderDomain()}));
 host.querySelectorAll('[data-planning-view]').forEach(b=>b.onclick=()=>{viewMode=b.dataset.planningView;pageNumber=1;renderDomain()});
 host.querySelector('#planningShowHistory')?.addEventListener('change',e=>{showHistory=e.target.checked;pageNumber=1;renderDomain()});
 host.querySelector('#planningPageSize').onchange=e=>{pageSize=Number(e.target.value)||10;pageNumber=1;renderDomain()};host.querySelector('#planningPrev').onclick=()=>{pageNumber=Math.max(1,pageNumber-1);renderDomain()};host.querySelector('#planningNext').onclick=()=>{pageNumber=Math.min(pages,pageNumber+1);renderDomain()};
 host.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{sortDir=sortKey===b.dataset.sort?-sortDir:1;sortKey=b.dataset.sort;renderDomain()});
 host.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>detail(visible[Number(b.dataset.detail)]));host.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>form(visible[Number(b.dataset.edit)]));host.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>remove(visible[Number(b.dataset.delete)]));
 host.querySelector('#planningAdd')?.addEventListener('click',()=>form());host.querySelector('#planningTemplate')?.addEventListener('click',()=>{if(providerCategory(selected)){const name={GHA:'Template_GExp_GHA_Tarif.xlsx',AIRPORT_OPERATOR:'Template_GExp_Airport_Operator_Tarif.xlsx',CATERING:'Template_GExp_Catering_Tarif.xlsx'}[selected];const a=document.createElement('a');a.href='templates/'+name;a.download=name;a.click();return;}if(FINANCIAL_DOMAINS[collectionFor()]){csvDownload(FINANCE_IMPORT_HEADERS.join(',')+'\r\n','Template_'+page+'_'+selected+'_Tarif.csv');return;}csvDownload(fieldsFor(collectionFor()).filter(k=>!['id','planningCategoryId','region'].includes(k)).join(',')+'\r\n','Template_'+page+(selected?'_'+selected:'')+'.csv')});host.querySelector('#planningExport')?.addEventListener('click',()=>exportRows());host.querySelector('#planningUpload')?.addEventListener('click',()=>openBulkUpload());host.querySelector('#planningFile').onchange=e=>{const f=e.target.files?.[0];if(f)previewBulkFile(f);e.target.value=''};
}
async function remove(x){
 if(!editable())return;
 const name=label(x.row);
 const ok=window.gePortalConfirm?await window.gePortalConfirm({title:'Delete Record',message:`Delete ${name} from ${d.title}? This action cannot be undone.`,confirmLabel:'Delete',cancelLabel:'Cancel',danger:true}):false;
 if(!ok)return;
 try{
  const records=arr(state[x.collection]);
  const index=records.findIndex(v=>String(v.id)===String(x.row.id));
  if(index<0)throw Error('Record not found. Reload the page.');
  if(agreementCapable(x.collection,x.row)){const children=arr(state[x.collection]).some(v=>String(v.supersedesId||'')===String(x.row.id));if(children||(['Published','Active','Superseded','Archived'].includes(String(x.row.recordStatus||''))&&Boolean(agreementReference(x.row))))throw Error('Preserve agreement history. Archive the agreement instead of deleting it.');}
  const linked=Object.entries(state||{}).some(([collection,items])=>collection!==x.collection&&Array.isArray(items)&&items.some(v=>v&&typeof v==='object'&&['providerId','sourceRecordId','referenceId','systemId','spaceId','materialId','documentId'].some(key=>String(v[key]||'')===String(x.row.id))));
  if(linked)throw Error('This record is referenced by another record. Deactivate it instead of deleting.');
  if(x.collection==='groundHandlers'&&arr(records[index].stations).length>1){const remaining=arr(records[index].stations).filter(code=>String(code).toUpperCase()!==String(x.stationCode).toUpperCase());records[index]={...records[index],stations:remaining,station:remaining[0]||''};}else records.splice(index,1);
  auditPlanning('Delete',`${x.collection}: ${label(x.row)} · ${station(x.row)}`);GEStore.save(state);await GEStore.flush();renderDomain();status('Record deleted successfully.');window.geStorageNoticeV223?.('Record Deleted',`${name} was deleted successfully.`,'success');
 }catch(err){status(err?.message||'Unable to delete record.');}
}

function csvCell(x){return '"'+String(x??'').replace(/"/g,'""')+'"'}
function csvDownload(value,name){const u=URL.createObjectURL(new Blob(['\ufeff'+value],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportRows(){const list=stationRecords(rows(d)).filter(x=>!selected||selected==='UNASSIGNED'?!selected||!x.category:x.category===selected),keys=[...new Set(list.flatMap(x=>fieldsFor(x.collection)))];if(!keys.length)keys.push(...fieldsFor(collectionFor()));csvDownload(keys.join(',')+'\r\n'+list.map(x=>keys.map(k=>csvCell(Array.isArray(x.row[k])?x.row[k].some(v=>typeof v==='object')?JSON.stringify(x.row[k]):x.row[k].join('; '):x.row[k]??'')).join(',')).join('\r\n'),page+(selected?'_'+selected:'')+'_data.csv')}
function parseCSV(value){const lines=[];let row=[],cell='',quoted=false;for(let i=0;i<value.length;i++){const c=value[i];if(c==='"'){if(quoted&&value[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&value[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))lines.push(row);row=[];cell=''}else cell+=c}row.push(cell);if(row.some(v=>v.trim()))lines.push(row);return lines}

function openBulkUpload(){
 modal('Bulk Data Import',`<div class="planning-bulk-upload"><span class="bulk-import-eyebrow">BULK DATA IMPORT</span><h3>Upload Data · ${E(categories(d).find(c=>c.id===selected)?.name||d.title)}</h3><p>Use the template. Review validation results before confirming the import.</p><label class="planning-upload-drop"><span>Select an Excel (.xlsx) or CSV file</span><small>No records are saved until the preview is confirmed.</small><input id="planningBulkFile" type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label><div id="planningBulkPreview" class="planning-bulk-preview"><span>No file selected.</span></div></div>`);
 document.querySelector('#planningDialog #planningBulkFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)previewBulkFile(f)});
}
async function previewBulkFile(file){
 try{
  const rawRows=/\.xlsx$/i.test(file.name)?(typeof window.geReadTabularFileV223==='function'?await window.geReadTabularFileV223(file):(()=>{throw Error('Pembaca XLSX belum tersedia. Muat ulang halaman.');})()):parseCSV((await file.text()).replace(/^﻿/,''));const csv=Array.isArray(rawRows)?rawRows.slice():[],head=csv.shift()?.map(x=>String(x||'').trim())||[],source=collectionFor();
  if(source==='lounges'){document.querySelector('#planningDialog [data-close]')?.click();return window.openBulkImportV223?.('lounge')}
  if(financeDomain(source,selected)&&head.includes('Cost Component'))return previewProviderTariffs(head,csv,source);
  if(!head.some(k=>fieldsFor(source).includes(k)&&k!=='id'))throw Error('CSV headers do not match this page template.');
  const incoming=csv.map((line,i)=>({line:i+2,row:Object.fromEntries(head.map((key,j)=>[key,line[j]||'']))})),allowed=new Set(categories(d).map(x=>x.id));
  const reviewed=incoming.map(x=>{const reasons=[];if(!String(x.row.name||x.row.product||x.row.title||x.row.provider||'').trim())reasons.push('name');const st=String(x.row.stationCode||x.row.station||x.row.airport||x.row.stations||'').trim();if(!st)reasons.push('station');if(x.row.planningCategoryId&&!allowed.has(x.row.planningCategoryId))reasons.push('category');return {...x,reasons}});
  const valid=reviewed.filter(x=>!x.reasons.length),failed=reviewed.filter(x=>x.reasons.length);
  modal('Confirm Bulk Upload',`<div class="planning-upload-summary"><div><b>${incoming.length}</b><span>Total rows</span></div><div class="success"><b>${valid.length}</b><span>Ready</span></div><div class="danger"><b>${failed.length}</b><span>Failed validation</span></div></div><div class="ge-table-wrap"><table><thead><tr><th>Row</th><th>Name</th><th>Station</th><th>Result</th></tr></thead><tbody>${reviewed.slice(0,40).map(x=>`<tr><td>${x.line}</td><td>${E(x.row.name||x.row.product||x.row.title||x.row.provider||'—')}</td><td>${E(x.row.stationCode||x.row.station||x.row.airport||x.row.stations||'—')}</td><td>${x.reasons.length?`<span class="planning-import-bad">Check ${E(x.reasons.join(', '))}</span>`:'<span class="planning-import-ok">Ready</span>'}</td></tr>`).join('')}</tbody></table></div>`,valid.length?async()=>commitBulkRows(valid,source):undefined);
 }catch(e){modal('Bulk Upload',`<div class="planning-import-error">${E(e.message||String(e))}</div>`)}
}
function previewProviderTariffs(head,csv,source){
 const required=['Provider','Station','Agreement Number','Cost Component','Rate','UOM','Effective From','Effective To'];
 const missing=required.filter(x=>!head.includes(x));if(missing.length)throw Error('Kolom template belum lengkap: '+missing.join(', '));
 const groups=new Map(),errors=[],existing=new Set(arr(state[source]).filter(x=>categoryOf(x,source)===selected).flatMap(x=>[...new Set([...arr(x.stations),x.stationCode||x.station||x.airport].filter(Boolean))].map(code=>[code,x.name||x.provider,x.documentNumber||x.agreement].map(v=>String(v||'').toUpperCase()).join('|'))));
 csv.forEach((line,i)=>{const base=Object.fromEntries(head.map((h,j)=>[h,String(line[j]??'').trim()]));if(!Object.values(base).some(Boolean))return;const no=i+2;const stationCodes=base.Station.split(/[;,]/).map(x=>x.trim().toUpperCase()).filter(Boolean);if(!stationCodes.length)stationCodes.push('');for(const requestedStation of stationCodes){const row={...base,Station:requestedStation};
 const stationCode=row.Station.toUpperCase(),component=row['Cost Component'].toUpperCase(),provider=row.Provider,agreement=row['Agreement Number'],code=stationCode+'|'+provider.toUpperCase()+'|'+(agreement?agreement.toUpperCase():'NEW_ROW_'+no);
 if(!stationCode||!provider||!component){errors.push('Baris '+no+': Station, Provider dan Cost Component diperlukan untuk import. Draft dapat dibuat melalui Add Data.');return;}
 if(!airportOptions().includes(stationCode)){errors.push('Baris '+no+': Station belum ada di Airport Master.');return;}
 if(existing.has(code)){errors.push('Baris '+no+': Agreement sudah ada; import Create tidak menimpa data existing.');return;}
 if(row.Rate&&(!Number.isFinite(Number(row.Rate))||Number(row.Rate)<0)){errors.push('Baris '+no+': Rate tidak valid.');return;}
 if(row['Effective From']&&row['Effective To']&&row['Effective To']<row['Effective From']){errors.push('Baris '+no+': Price period tidak valid.');return;}
 const available=costComponents(selected,stationCode,source);if(!available.some(x=>x.id===component)){errors.push('Baris '+no+': Cost Component tidak ada di Master/katalog '+selected+'.');return;}
 if(!groups.has(code))groups.set(code,{id:globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+no,name:provider,provider,stationCode,station:stationCode,stations:[stationCode],agreement,documentNumber:agreement,planningCategoryId:selected,serviceCategory:selected,serviceType:selected,costServiceType:row['Service Group']||'',status:'Draft',recordStatus:'Draft',region:masterRegionForStation(stationCode),priceSchedules:[]});
 const g=groups.get(code);g.priceSchedules.push({costComponent:component,serviceGroup:row['Service Group']||'',serviceType:row['Service Type'],aircraftGroup:row['Aircraft Group'],currency:row.Currency,price:row.Rate===''?'':Number(row.Rate),priceBasis:row.UOM,effectiveFrom:row['Effective From'],effectiveTo:row['Effective To'],forecastQuantity:row['Forecast Quantity']===''?'':Number(row['Forecast Quantity']),priceNote:row.Note,mtowMin:row['MTOW Min']||'',mtowMax:row['MTOW Max']||'',freeMinutes:row['Free Minutes']||'',includedMinutes:row['Included Minutes']||'',billingInterval:row['Billing Interval']||'',minimumCharge:row['Minimum Charge']||'',mealType:row['Meal Type']||'',cabinClass:row['Cabin Class']||'',routeSector:row.Route||'',serviceScenario:row.Scenario||'',eligibility:row.Eligibility||''});
 }});
 const items=[...groups.values()];const multiStationGroups=new Set();for(const item of items){const peers=items.filter(x=>x.agreement===item.agreement&&x.name===item.name);if(peers.length>1){multiStationGroups.add(item.agreement);item.priceSchedules=item.priceSchedules.map(p=>({...p,forecastQuantity:''}));item.calculationReadiness='Missing Station Forecast';}}const dup=new Set();for(const item of items){for(const p of item.priceSchedules){const key=[item.id,p.costComponent,p.serviceType,p.aircraftGroup,p.effectiveFrom,p.effectiveTo].join('|');if(dup.has(key))errors.push('Duplikasi komponen dan periode untuk '+item.name);dup.add(key);}}
 const content=`<p>${items.length} agreement • ${csv.length} baris tarif • ${errors.length} temuan. Import bersifat Create-only, data existing tidak dihapus atau ditimpa.</p>${errors.length?`<div class="planning-import-error">${errors.map(E).join(' · ')}</div>`:''}<div class="ge-table-wrap"><table><thead><tr><th>Station</th><th>Provider</th><th>Agreement</th><th>Komponen Tarif</th></tr></thead><tbody>${items.map(x=>`<tr><td>${E(x.stationCode)}</td><td>${E(x.name)}</td><td>${E(x.agreement)}</td><td>${x.priceSchedules.length}</td></tr>`).join('')}</tbody></table></div>`;
 modal('Review Import Tarif',content,errors.length||!items.length?undefined:async()=>{
  const records=arr(state[source]);const current=new Set(records.map(x=>String(x.id)));if(items.some(x=>current.has(String(x.id))))throw Error('Record collision; import cancelled.');
  for(const item of items){item.calculationReadiness=costEstimate(item,new Date().getFullYear()).ready?'Ready':'Missing Inputs';records.push(item)}state[source]=records;GEStore.save(state);await GEStore.flush();window.geStorageNoticeV223?.('Import selesai',items.length+' agreement berhasil disimpan.','success');
 });
}
async function commitBulkRows(incoming,source){
 const staged=arr(state[source]).map(row=>({...row})),stagedIds=new Set(staged.map(row=>String(row.id)));
 for(const x of incoming){const id=x.row.id||globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+x.line,item={...x.row,id,planningCategoryId:x.row.planningCategoryId||selected||''};if(source==='groundHandlers'&&x.row.stations!==undefined)item.stations=String(x.row.stations||'').split(/[;,|]/).map(v=>v.trim().toUpperCase()).filter(Boolean);if(stagedIds.has(String(id)))throw Error('Existing record detected. Bulk Create does not overwrite existing data. Edit the existing record instead.');else{staged.push(item);stagedIds.add(String(id))}}
 state[source]=staged;auditPlanning('Import',`${source}: ${incoming.length} rows`);GEStore.save(state);await GEStore.flush();document.querySelector('#planningDialog [data-close]')?.click();renderDomain();window.geStorageNoticeV223?.('Import Complete',`${incoming.length} records imported successfully.`,'success');
}
async function importCSV(file){try{const csv=parseCSV((await file.text()).replace(/^\ufeff/,'')),head=csv.shift()?.map(x=>x.trim())||[];const source=collectionFor();if(source==='lounges')throw Error('Use the upload feature on the Lounge/Tenant page.');if(!head.some(k=>fieldsFor(source).includes(k)&&k!=='id'))throw Error('CSV headers do not match this page template.'),incoming=csv.map((line,i)=>({line:i+2,row:Object.fromEntries(head.map((key,j)=>[key,line[j]||'']))}));const existing=new Set(arr(state[source]).map(x=>String(x.id))),categoriesAllowed=new Set(categories(d).map(x=>x.id));const invalid=incoming.filter(x=>x.row.planningCategoryId&&!categoriesAllowed.has(x.row.planningCategoryId));if(invalid.length)throw Error('Unknown category on row '+invalid.map(x=>x.line).join(', '));modal('Confirm Upload',`<p>${incoming.length} rows found. Records must use a valid service category. Existing IDs update only the columns supplied in the file; other fields are preserved.</p><div class="ge-table-wrap"><table><thead><tr><th>Row</th><th>Name</th><th>Station</th><th>Category</th></tr></thead><tbody>${incoming.slice(0,30).map(x=>`<tr><td>${x.line}</td><td>${E(x.row.name)}</td><td>${E(x.row.stationCode)}</td><td>${E(x.row.planningCategoryId||'—')}</td></tr>`).join('')}</tbody></table></div>`,async()=>{const staged=arr(state[source]).map(row=>({...row}));const stagedIds=new Set(staged.map(row=>String(row.id)));for(const x of incoming){const id=x.row.id||globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+x.line;const item={...x.row,id,planningCategoryId:x.row.planningCategoryId||(selected==='UNASSIGNED'?'':selected)||''};if(x.row.pricePeriods){try{item.pricePeriods=JSON.parse(x.row.pricePeriods);if(!Array.isArray(item.pricePeriods))throw Error()}catch{throw Error('Price periods on row '+x.line+' must be a JSON array exported from Download Data.') }}if(source==='groundHandlers'&&x.row.stations!==undefined)item.stations=String(x.row.stations||'').split(/[;,|]/).map(v=>v.trim()).filter(Boolean);if(stagedIds.has(String(id))){const old=staged.find(v=>String(v.id)===String(id));Object.assign(old,item);continue}staged.push(item);stagedIds.add(String(id))}state[source]=staged;auditPlanning('Import',`${source}: ${incoming.length} rows`);GEStore.save(state);await GEStore.flush()})}catch(e){status('Unable to process upload: '+e.message)}}
function modal(title,content,save){
 document.getElementById('planningDialog')?.remove();
 const layer=document.createElement('div');layer.id='planningDialog';layer.className='planning-dialog-layer';
 layer.innerHTML=`<section class="planning-dialog planning-dialog-card" aria-modal="true" aria-labelledby="planningDialogTitle"><div class="planning-modal-header"><div><h2 id="planningDialogTitle">${E(title)}</h2><p>Manage record details, effective periods, and applicable agreements.</p></div><button type="button" class="ge-btn planning-modal-close" data-close aria-label="Close dialog">×</button></div><div class="planning-modal-content">${content}</div><p id="planningError" class="planning-error" role="alert" aria-live="polite"></p><div class="ge-id-actions"><button type="button" class="ge-btn" data-close>Cancel</button>${save?'<button type="button" class="ge-btn primary" data-save>Save</button>':''}</div></section>`;
 document.body.appendChild(layer);const close=()=>layer.remove();layer.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',close));layer.addEventListener('click',e=>{if(e.target===layer)close()});const onKey=e=>{if(e.key==='Escape'){document.removeEventListener('keydown',onKey,true);close()}};document.addEventListener('keydown',onKey,true);
 layer.querySelector('[data-save]')?.addEventListener('click',async e=>{const btn=e.currentTarget;if(btn.disabled)return;const error=layer.querySelector('#planningError');error.textContent='';const required=layer.querySelector('.planning-canonical-agreement-form [required]:invalid');if(required){required.focus();error.textContent='Complete the required fields.';return}btn.disabled=true;try{await save(layer);close();renderDomain();status('Data saved successfully.')}catch(err){error.textContent=err?.message||'Unable to save record.';btn.disabled=false}});
 return layer;
}
function planningAttachmentHtml(record){
 const files=arr(record?.station360Attachments);if(!files.length)return '';
 return `<section class="planning-linked-attachments"><h3>Document Attachments (${files.length})</h3><p>Files linked from Station 360 are stored against this original record.</p><div>${files.map(f=>`<div class="planning-attachment-row"><span>${E(f.name||'Document')}</span><button type="button" class="ge-btn secondary compact" data-planning-attachment="${E(f.key||'')}">Preview / Download</button></div>`).join('')}</div><div id="planningAttachmentPreview" aria-live="polite"></div></section>`;
}
function bindPlanningAttachments(){
 document.querySelectorAll('#planningDialog [data-planning-attachment]').forEach(btn=>btn.addEventListener('click',async()=>{
  const panel=document.getElementById('planningAttachmentPreview');if(!panel)return;
  if(!window.GEFiles?.get){panel.textContent='Authenticated document preview is unavailable.';return;}
  const key=btn.dataset.planningAttachment;panel.textContent='Loading attachment…';
  try{
   const blob=await window.GEFiles.get(key);if(!blob)throw Error('Attachment not found or access denied.');
   const link=URL.createObjectURL(blob);panel.replaceChildren();
   const bar=document.createElement('div');bar.className='planning-attachment-actions';
   const download=document.createElement('button');download.type='button';download.className='ge-btn secondary';download.textContent='Download';download.onclick=async()=>{try{if(!window.GEFiles?.download)throw Error('Authenticated document download is unavailable.');await window.GEFiles.download(key,btn.closest('.planning-attachment-row')?.querySelector('span')?.textContent||'attachment')}catch(e){panel.textContent=e.message||'Unable to download attachment.'}};
   const close=document.createElement('button');close.type='button';close.className='ge-btn';close.textContent='Close Preview';close.onclick=()=>{URL.revokeObjectURL(link);panel.replaceChildren()};bar.append(download,close);panel.append(bar);
   if(blob.type.startsWith('image/')){const img=document.createElement('img');img.src=link;img.alt='Document image preview';img.className='planning-attachment-image';panel.append(img)}
   else if(blob.type==='application/pdf'){const frame=document.createElement('iframe');frame.src=link;frame.title='PDF Document Preview';frame.className='planning-attachment-pdf';panel.append(frame)}
   else{const info=document.createElement('p');info.textContent='Inline preview is not supported for this format. Use Download.';panel.append(info)}
  }catch(e){panel.textContent=e.message||'Unable to load attachment.';}
 }));
}
function detail(x){
 const r=x.row,fields=Object.entries(r).filter(([k,v])=>!['id','_order','createdBy','updatedBy'].includes(k)&&v!==null&&v!==''&&typeof v!=='object').slice(0,32);
 if(agreementCapable(x.collection,r)){
  const family=agreementFamily(r,x.collection),rates=arr(r.priceSchedules),capacities=arr(r.capacitySchedules);
  const schedule=(items,columns,keys)=>`<div class="ge-table-wrap"><table><thead><tr>${columns.map(v=>`<th>${E(v)}</th>`).join('')}</tr></thead><tbody>${items.map(item=>`<tr>${keys.map(k=>`<td>${E(item[k]??'—')}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${columns.length}">No schedule recorded.</td></tr>`}</tbody></table></div>`;
  const relatedIds=new Set(family.map(item=>String(item.id)));relatedIds.add(agreementRoot(r,x.collection));
  const linked=arr(state?.budgets).filter(b=>relatedIds.has(String(b.planningRecordId||b.sourceRecordId||b.serviceRecordId||'')));
  const content=`<div class="planning-agreement-detail"><div class="planning-agreement-summary"><div><small>Service Type</small><b>${E(x.collection==='lounges'?loungeType(r):(categories(d).find(c=>String(c.id)===String(x.category))?.name||d.title))}</b></div><div><small>Service / Provider</small><b>${E(label(r))}</b></div><div><small>Station</small><b>${E(station(r))}</b></div><div><small>Agreement Reference</small><b>${E(r.documentNumber||r.agreement||'Not Set')}</b></div><div><small>Agreement Status</small><b>${E(agreementStatus(r,x.collection))}</b></div><div><small>Record Status</small><b>${E(r.recordStatus||'Legacy Record')}</b></div><div><small>Document Status</small><b>${E(agreementDocStatus(r))}</b></div><div><small>Service Status</small><b>${E(r.serviceStatus||'Not Set')}</b></div><div><small>Current Rate</small><b>${currentRateSummary(r)}</b></div></div>
  <h3>Agreement History</h3><div class="ge-table-wrap"><table><thead><tr><th>Reference</th><th>Action</th><th>Period</th><th>Status</th><th>View</th></tr></thead><tbody>${family.map(item=>`<tr><td>${E(item.documentNumber||'Not Set')}</td><td>${E(AGREEMENT_ACTIONS[item.agreementAction]||'Legacy')}</td><td>${dateLabel(item.startDate)} – ${dateLabel(item.endDate)}</td><td>${E(agreementStatus(item,x.collection))}</td><td><button type="button" class="ge-btn compact" data-open-agreement="${E(item.id)}">View</button></td></tr>`).join('')}</tbody></table></div>
  <h3>Price Schedule</h3>${schedule(rates,['Effective From','Effective To','Rate','Currency','Basis'],['effectiveFrom','effectiveTo','price','currency','priceBasis'])}
  <details class="planning-agreement-price-history"><summary>Previous Price Schedule Revisions (${arr(r.priceScheduleHistory).length})</summary>${arr(r.priceScheduleHistory).length?arr(r.priceScheduleHistory).map(h=>`<h4>${E(h.changedAt||'Previous Version')}</h4>${schedule(arr(h.previousSchedules),['Effective From','Effective To','Rate','Currency','Basis'],['effectiveFrom','effectiveTo','price','currency','priceBasis'])}`).join(''):'<p>No previous schedule revisions recorded.</p>'}</details>
  <h3>Capacity Schedule</h3>${schedule(capacities,['Effective From','Effective To','Capacity','Note'],['effectiveFrom','effectiveTo','capacity','note'])}
  ${x.collection!=='lounges'?`<h3>Domain Details</h3><div class="planning-detail-grid">${fields.map(([k,v])=>`<div><small>${E(fieldLabels[k]||k)}</small><b>${E(v)}</b></div>`).join('')}</div>`:''}
  <h3>Cost & Linked Budget</h3><p>Budget records are managed in Budget & Financial.</p>${linked.length?`<p>${linked.length} linked budget record(s)</p>`:'<p>No linked budgets recorded.</p>'}<p><a class="ge-btn secondary" href="budget-cost.html">Open Budget & Financial</a></p>
  ${editable()?`<div class="planning-agreement-actions"><button type="button" class="ge-btn" id="planningEdit">Edit Record</button>${['renewal','replacement','amendment','extension'].map(act=>`<button type="button" class="ge-btn secondary" data-create-agreement="${act}">Create ${AGREEMENT_ACTIONS[act]}</button>`).join('')}</div>`:''}</div>`;
  modal('Service & Agreement Details · '+label(r),content+planningAttachmentHtml(r));
  bindPlanningAttachments();
  document.querySelector('#planningDialog #planningEdit')?.addEventListener('click',()=>form(x));
  document.querySelectorAll('#planningDialog [data-open-agreement]').forEach(btn=>btn.addEventListener('click',()=>{const related=agreementRows(x.collection).find(item=>String(item.id)===String(btn.dataset.openAgreement));if(related)detail({...x,row:related,sourceRow:related});}));
  document.querySelectorAll('#planningDialog [data-create-agreement]').forEach(btn=>btn.addEventListener('click',()=>form(x,{createRevision:true,agreementAction:btn.dataset.createAgreement})));
  return;
 }
 modal('Detail · '+label(r),`<p><b>Reference:</b> ${E(r.businessCode||r.documentNumber||'Assigned after save')}</p>${financeDomain(x.collection,x.category)?`<p><b>Annual cost estimate:</b> ${E((()=>{const v=costEstimate(r,new Date().getFullYear());return v.ready?Object.entries(v.totals).map(([k,n])=>k+' '+n.toLocaleString('en-US')).join(' · '):v.reason})())}</p>`:''}<div class="planning-detail-grid">${fields.map(([k,v])=>`<div><small>${E(fieldLabels[k]||k)}</small><b>${E(v)}</b></div>`).join('')}</div>${editable()?'<p><button type="button" class="ge-btn" id="planningEdit">Edit</button></p>':''}`+planningAttachmentHtml(r));
 bindPlanningAttachments();
 document.querySelector('#planningDialog #planningEdit')?.addEventListener('click',()=>form(x));
}

const fieldLabels={loungeServiceType:'Service Type',name:'Name',product:'Material Name',title:'Title',region:'Region',airport:'Station',serviceCategory:'Service Type',pricePerPax:'Price per Pax',startDate:'Agreement Start Date',endDate:'Agreement End Date',documentNumber:'Document Number / Agreement Identity',documentType:'Document Type',documentStatus:'Document Status',capacity:'Capacity',stationCode:'Station',gasoCode:'GASO',stations:'Applicable Stations',scope:'Service Scope',agreement:'Agreement Number',sla:'SLA / KPI',ahan:'AHAN',basePrice:'Base Rate',currency:'Currency',from:'Effective From',until:'Effective Until',pic:'PIC',building:'Building',terminal:'Terminal',floor:'Floor',room:'Room',areaSize:'Area Size',areaUnit:'Area Unit',quantity:'Quantity',unit:'Unit',provider:'Provider / Operator',remarks:'Remarks',code:'Code',area:'Area',vendor:'Vendor',contractPeriod:'Contract Period',startDate:'Start Date',endDate:'End Date',status:'Status',documentName:'Document Name',airport:'Airport',checkin:'Check-in',kiosk:'Kiosk',sbd:'Self Bag Drop',boardingGate:'Boarding Gate',transferDesk:'Transfer Desk',documentNumber:'Document Number',owner:'Owner',version:'Version',documentReference:'Document / Link',airline:'Airline',relationship:'Partnership Type',capability:'Capability',gaStandard:'Garuda Standard',partnerRule:'Partner Rule',applicability:'Applicability',source:'Source',station:'Station',costType:'Cost Type',basis:'Cost Basis',charge:'Charge Amount',unit:'Unit',referenceSource:'Reference Source',reference:'Reference',budgetAccount:'Budget Account',billingBasis:'Billing Basis',rate:'Rate',currency:'Currency',budgetYear:'Budget Year',budgetAmount:'Budget Amount',costCenter:'Cost Center',itemName:'Item',technicalSpecification:'Technical Specification',deliverables:'Deliverables'};
function canonicalPlanningModel(r,collection,category){
 const row=r||{};
 return {
  region:row.region||row.networkRegion||row.wilayah||'',
  station:String(row.airport||row.stationCode||row.station||arr(row.stations)[0]||'').toUpperCase(),
  name:row.name||row.product||row.title||row.systemName||row.officeName||'',
  serviceType:row.serviceType||row.serviceCategory||row.categoryService||category||'',
  pic:row.pic||row.owner||'',agreementAction:row.agreementAction||'new',supersedesId:row.supersedesId||'',
  startDate:row.startDate||row.from||'',endDate:row.endDate||row.until||'',currency:row.currency||'',
  pricePerPax:row.pricePerPax??row.rate??row.basePrice??'',documentNumber:row.documentNumber||row.agreement||row.documentReference||'',
  documentType:row.documentType||'',documentStatus:row.documentStatus||row.status||row.recordStatus||'Draft',remarks:row.remarks||'',
  priceSchedules:arr(row.priceSchedules).length?row.priceSchedules:arr(row.pricePeriods).map(v=>({effectiveFrom:v.effectiveFrom||v.from||'',effectiveTo:v.effectiveTo||v.until||'',price:v.price??v.monthlyRate??v.rate??'',currency:v.currency||row.currency||'',priceBasis:v.priceBasis||'pax',priceNote:v.priceNote||v.note||''})),
  capacitySchedules:arr(row.capacitySchedules)
 };
}
function planningPriceRow(r={}){return `<div class="ge-p29-price-row planning-canonical-price-row">
 <div><label>Effective From<input data-price-field="effectiveFrom" type="date" value="${E(r.effectiveFrom||'')}"></label></div>
 <div><label>Effective To<input data-price-field="effectiveTo" type="date" value="${E(r.effectiveTo||'')}"></label></div>
 <div><label>Price<input data-price-field="price" type="number" min="0" step="0.01" value="${E(r.price??'')}"></label></div>
 <div><label>Currency<input data-price-field="currency" maxlength="3" value="${E(r.currency||'IDR')}"></label></div>
 <div><label>Price Basis<input data-price-field="priceBasis" value="${E(r.priceBasis||'pax')}"></label></div>
 <div><label>Note<input data-price-field="priceNote" value="${E(r.priceNote||'')}"></label></div>
 <button type="button" class="ge-btn secondary compact-btn" data-remove-price>Remove</button></div>`}
function providerPriceRow(r={},category=selected,stationCode='',collection='',service=''){
 const rowService=r.serviceGroup||service;const opts=serviceCostComponents(category,collection,rowService,stationCode),value=String(r.costComponent||'');const selectedComp=opts.find(x=>x.id===value);const rule=matchingRule(FINANCIAL_DOMAINS[collection]?.category||category,value,stationCode,r.effectiveFrom||'');
 return `<div class="ge-p29-price-row planning-canonical-price-row" data-provider-price="1">
 ${serviceGroups(category,collection).length?`<label>Service Type<select data-price-field="serviceGroup"><option value="">Select Service Type</option>${serviceGroups(category,collection).map(([id,name])=>`<option value="${E(id)}" ${id===rowService?'selected':''}>${E(name)}</option>`).join('')}</select></label>`:''}
 <label>Cost Component<select data-price-field="costComponent"><option value="">Select Cost Component</option>${opts.map(x=>`<option value="${E(x.id)}" ${x.id===value?'selected':''}>${E(x.name)}</option>`).join('')}</select></label>
 ${category==='GHA'?`<label>Operation Type<select data-price-field="serviceType"><option value="">Select Operation Type</option>${['DOM','INT','ALT'].map(v=>`<option value="${v}" ${r.serviceType===v?'selected':''}>${v}</option>`).join('')}</select></label>`:category==='AIRPORT_OPERATOR'?`<label>Operation Type<select data-price-field="serviceType"><option value="">Select Operation Type</option>${['DOM','INT'].map(v=>`<option value="${v}" ${r.serviceType===v?'selected':''}>${v}</option>`).join('')}</select></label>`:''}
 <label>Aircraft / Class / Band<input data-price-field="aircraftGroup" value="${E(r.aircraftGroup||'')}" placeholder="Optional"></label>
 <label>Effective From<input data-price-field="effectiveFrom" type="date" value="${E(r.effectiveFrom||'')}"></label>
 <label>Effective To<input data-price-field="effectiveTo" type="date" value="${E(r.effectiveTo||'')}"></label>
 <label>Rate<input data-price-field="price" type="number" min="0" step="any" value="${E(r.price??'')}"></label>
 <label>Currency<input data-price-field="currency" maxlength="3" value="${E(r.currency||'')}"></label>
 <label>Basis / UOM<input data-price-field="priceBasis" value="${E(r.priceBasis||rule?.uom||selectedComp?.uom||'')}" placeholder="Select UOM"></label>
 <label>Annual Forecast Volume<input data-price-field="forecastQuantity" type="number" min="0" step="any" value="${E(r.forecastQuantity??'')}" placeholder="Enter annual volume"></label>
 ${category==='AIRPORT_OPERATOR'?`<details class="planning-revision-fields"><summary>Airport Operator Rate Conditions</summary>
 <label>MTOW Min<input data-price-field="mtowMin" type="number" min="0" step="any" value="${E(r.mtowMin??'')}"></label>
 <label>MTOW Max<input data-price-field="mtowMax" type="number" min="0" step="any" value="${E(r.mtowMax??'')}"></label>
 <label>Free Parking Minutes<input data-price-field="freeMinutes" type="number" min="0" step="any" value="${E(r.freeMinutes??'')}"></label>
 <label>Included Minutes / First Period<input data-price-field="includedMinutes" type="number" min="0" step="any" value="${E(r.includedMinutes??'')}"></label>
 <label>Billing Interval (minutes)<input data-price-field="billingInterval" type="number" min="0" step="any" value="${E(r.billingInterval??'')}"></label>
 <label>Minimum Charge<input data-price-field="minimumCharge" type="number" min="0" step="any" value="${E(r.minimumCharge??'')}"></label>
 </details>`:category==='CATERING'?`<details class="planning-revision-fields"><summary>Meal & Eligibility Details</summary>
 <label>Meal Type<input data-price-field="mealType" value="${E(r.mealType||'')}"></label>
 <label>Cabin Class<input data-price-field="cabinClass" value="${E(r.cabinClass||'')}"></label>
 <label>Route / Sector<input data-price-field="routeSector" value="${E(r.routeSector||'')}"></label>
 <label>Service Scenario (SOG)<input data-price-field="serviceScenario" value="${E(r.serviceScenario||'')}"></label>
 <label>Eligibility / Condition<input data-price-field="eligibility" value="${E(r.eligibility||'')}"></label>
 </details>`:''}
 <label>Rate Conditions<input data-price-field="priceNote" value="${E(r.priceNote||'')}"></label>
 <button type="button" class="ge-btn secondary compact-btn" data-remove-price>Remove</button></div>`;
}
function planningCapacityRow(r={}){return `<div class="ge-p29-price-row ge-p29-capacity-row planning-canonical-capacity-row">
 <div><label>Effective From<input data-capacity-field="effectiveFrom" type="date" value="${E(r.effectiveFrom||'')}"></label></div>
 <div><label>Effective To<input data-capacity-field="effectiveTo" type="date" value="${E(r.effectiveTo||'')}"></label></div>
 <div><label>Capacity (pax)<input data-capacity-field="capacity" type="number" min="0" step="1" value="${E(r.capacity??'')}"></label></div>
 <div><label>Note<input data-capacity-field="note" value="${E(r.note||'')}"></label></div>
 <button type="button" class="ge-btn secondary compact-btn" data-remove-capacity>Remove</button></div>`}
function form(x,mode={}){
 const createRevision=Boolean(mode.createRevision&&x&&agreementCapable(x.collection,x.row));
 const collection=x?.collection||collectionFor(),r=x?.row||{},cats=categories(d),currentCategory=String(r.planningCategoryId||x?.category||selected||''),m=canonicalPlanningModel(r,collection,currentCategory);
 if(createRevision){m.agreementAction=mode.agreementAction;m.supersedesId=String(r.id);m.startDate='';m.endDate='';m.documentNumber='';m.documentStatus='Not Submitted';m.priceSchedules=[];m.capacitySchedules=[];m.pricePerPax='';}
 const schema=fieldsFor(collection,x?.category||selected).filter(k=>!['id','planningCategoryId','region','airport','station','stationCode','stations','name','product','title','systemName','serviceType','serviceCategory','loungeServiceType','categoryService','pic','owner','agreementAction','supersedesId','startDate','endDate','from','until','currency','pricePerPax','rate','basePrice','documentNumber','agreement','documentReference','documentType','documentStatus','status','recordStatus','remarks','pricePeriods','priceSchedules','capacity','capacitySchedules'].includes(k));
 const originalStations=[...new Set([...(x?.sourceRow? [m.station] : arr(r.stations)),m.station].map(v=>String(v||'').trim().toUpperCase()).filter(Boolean))];
 const stationChoices=[...new Set([...airportOptions(),...originalStations].filter(Boolean))].sort();
 const finance=financeDomain(collection,currentCategory),serviceList=serviceGroups(currentCategory,collection),serviceChoice=String(r.costServiceType||r.serviceGroup||'');
 const recordNameLabel=collection==='stationMaterials'?'Material / Item Name':collection==='airportSystems'?'System / Facility Name':collection==='boSpaces'?'Space / Building Name':currentCategory==='GHA'?'Ground Handling Provider':currentCategory==='AIRPORT_OPERATOR'?'Airport Operator':currentCategory==='CATERING'?'Catering Provider':'Service / Provider Name';

 const serviceChoices=[...new Map(cats.map(c=>[String(c.id),c])).values()];
 const input=k=>{const v=Array.isArray(r[k])?r[k].join('; '):r[k]??'',number=['areaSize','quantity','budgetAmount','charge'].includes(k),date=['contractPeriod'].includes(k);return `<label>${E(fieldLabels[k]||k)}<input id="plan_extra_${k}" class="ge-input" type="${number?'number':date?'date':'text'}" ${number?'step="any"':''} value="${E(v)}"></label>`};
 const content=`<div class="planning-canonical-agreement-form">
 <div class="formgrid ge-p29-form-grid">
  <label>Region (from Airport Master)<input id="planRegion" class="ge-input" type="text" readonly aria-readonly="true" value="${E(masterRegionForStation(m.station))}" placeholder="Not configured"></label>
  ${collection==='lounges'?`<label>Station<select id="planStation" class="ge-input"><option value="">Select Station</option>${stationChoices.map(v=>`<option value="${E(v)}" ${v===m.station?'selected':''}>${E(v)}</option>`).join('')}</select></label>`:`<div class="ge-p29-span2 ge-ref-multi-field"><div class="ge-ref-field-label">Station</div><div id="planStations" class="ge-ref-multi" data-values="${E(JSON.stringify(originalStations))}"><button type="button" class="ge-ref-multi-trigger" aria-expanded="false" aria-haspopup="listbox">${originalStations.length?E(originalStations.slice(0,3).join(', ')+(originalStations.length>3?' +'+(originalStations.length-3):'')):'Select Station'}</button><div class="ge-ref-multi-pop"><input id="planStationSearch" type="text" placeholder="Search Station" aria-label="Search Station"><div id="planStationOptions">${stationChoices.map(v=>`<label><input type="checkbox" value="${E(v)}" ${originalStations.includes(v)?'checked':''}><span>${E(v)}</span></label>`).join('')}</div><div class="ge-ref-multi-actions"><button type="button" class="ge-btn compact ge-ref-multi-cancel">Cancel</button><button type="button" class="ge-btn compact primary ge-ref-multi-ok">OK</button></div></div></div><input id="planStation" type="hidden" value="${E(m.station)}"></div>`}
  <label>${recordNameLabel}<input id="planName" class="ge-input" value="${E(m.name)}"></label>
  ${collection==='lounges'?`<label>Service Type<select id="planLoungeServiceType" class="ge-input">${LOUNGE_TYPES.map(type=>`<option value="${E(type)}" ${loungeType(r)===type?'selected':''}>${E(type)}</option>`).join('')}</select></label>`:''}
  ${page==='service-provider'&&providerCategory(currentCategory)?`<label>Provider Category<input class="ge-input" value="${E(cats.find(c=>c.id===currentCategory)?.name||currentCategory)}" readonly aria-readonly="true"><input id="planCategory" type="hidden" value="${E(currentCategory)}"></label>`:`<label>Category<select id="planCategory" class="ge-input"><option value="">Select Category</option>${serviceChoices.map(c=>`<option value="${E(c.id)}" ${String(c.id)===String(currentCategory||m.serviceType)?'selected':''}>${E(c.name)}</option>`).join('')}</select></label>`}
  ${finance?`<label>Service Type<select id="planServiceType" class="ge-input"><option value="">Select Service Type</option>${serviceList.map(([id,name])=>`<option value="${E(id)}" ${id===serviceChoice?'selected':''}>${E(name)}</option>`).join('')}</select></label>`:''}
  <label>PIC<input id="planPic" class="ge-input" value="${E(m.pic)}"></label>
  <label>Agreement Start Date<input id="planStart" class="ge-input" type="date" value="${E(m.startDate)}"></label>
  <label>Agreement End Date<input id="planEnd" class="ge-input" type="date" value="${E(m.endDate)}"></label>
  <label>Currency (Single Rate)<input id="planCurrency" class="ge-input" maxlength="3" value="${E(m.currency)}" placeholder="IDR"></label>
  ${!finance?`<label>Rate per Pax (Single Rate)<input id="planPrice" class="ge-input" type="number" min="0" step="0.01" value="${E(m.pricePerPax)}"></label>`:''}
  <label>Agreement Reference<input id="planDocumentNumber" class="ge-input" value="${E(m.documentNumber)}"></label>
  <label>Document Type<input id="planDocumentType" class="ge-input" list="planDocumentTypes" value="${E(m.documentType)}" placeholder="Select or enter document type"><datalist id="planDocumentTypes">${[...new Set(['FRA','TOR','PKS / Agreement',...(window.GEStore?.get?.()?.documents||[]).map(r=>r.documentType).filter(Boolean)])].map(t=>'<option value="'+E(t)+'">').join('')}</datalist></label>
  <label>Document Status<select id="planDocumentStatus" class="ge-input">${documentStatusOptions(m.documentStatus)}</select></label>
  ${agreementCapable(collection,r)?`<label>Record Status<select id="planRecordStatus" class="ge-input">${['Draft','Published','Archived'].map(v=>`<option value="${v}" ${(createRevision?'Draft':(r.recordStatus==='Active'?'Published':r.recordStatus||'Draft'))===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Service Status<select id="planServiceStatus" class="ge-input">${['Planned','Operational','Suspended','Discontinued'].map(v=>`<option value="${v}" ${(createRevision?'Planned':(r.serviceStatus||'Planned'))===v?'selected':''}>${v}</option>`).join('')}</select></label>`:''}
  <label class="ge-p29-span2">Remarks<textarea id="planRemarks" class="ge-input" rows="3">${E(m.remarks)}</textarea></label>
 </div>
 ${schema.length?`<details class="planning-revision-fields"><summary>Additional Details</summary><div class="planning-revision-grid">${schema.map(input).join('')}</div></details>`:''}
 <section class="ge-p29-price-section"><div class="ge-p29-section-head"><div><b>${finance?'Cost Components & Price Periods':'Price Schedule'}</b><small>${finance?'Select the service type, then add applicable cost components and effective periods.':'Add rates for each applicable effective period.'}</small></div><button type="button" class="ge-btn secondary compact-btn" id="planAddPrice">+ Add Price Period</button></div><div id="planPrices" class="ge-p29-price-rows">${(m.priceSchedules.length?m.priceSchedules:[{}]).map(t=>finance?providerPriceRow(t,currentCategory,m.station,collection,serviceChoice):planningPriceRow(t)).join('')}</div><div class="ge-p29-input-note">${finance?'Estimates require a valid rate, unit basis, and forecast volume. Conditional charges require supporting usage data.':'When a price schedule is provided, it takes precedence over the single rate.'}</div></section>
 ${!finance?`<section class="ge-p29-price-section ge-p29-capacity-section"><div class="ge-p29-section-head"><div><b>Capacity Schedule</b><small>Capacity can vary by effective period.</small></div><button type="button" class="ge-btn secondary compact-btn" id="planAddCapacity">+ Add Capacity Period</button></div><div id="planCapacity" class="ge-p29-price-rows">${(m.capacitySchedules.length?m.capacitySchedules:[{}]).map(planningCapacityRow).join('')}</div></section>
 `:""}
 <label class="ge-p29-file-field">Document Attachment<input id="planDocument" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png"></label>
 </div>`;
 const layer=modal(createRevision?'Create '+AGREEMENT_ACTIONS[mode.agreementAction]:(x?'Edit '+(cats.find(c=>c.id===x.category)?.name||d.title):'Add '+(cats.find(c=>String(c.id)===String(selected))?.name||d.title)),content,async el=>{
  const category=el.querySelector('#planCategory').value;if(category&&!cats.some(c=>String(c.id)===String(category)))throw Error('Category not found.');
  const target=x?{...(x.sourceRow||r)}:{id:globalThis.crypto?.randomUUID?.()||String(Date.now())};
  if(createRevision){target.id=globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);target.serviceRecordId=agreementRoot(r,collection);delete target.supersededBy;delete target.pricePeriods;delete target.annualEstimate;delete target.documentKey;delete target.documentName;delete target.priceScheduleHistory;delete target.status;delete target.approvedAt;delete target.documentApprovedAt;delete target.businessCode;delete target.approvedBudget;delete target.revisedApproved;delete target.actualCost;}
  const selectedStations=collection==='lounges'?[el.querySelector('#planStation').value.trim().toUpperCase()].filter(Boolean):(()=>{try{return JSON.parse(el.querySelector('#planStations')?.dataset.values||'[]')}catch{return[]}})();const stationCode=selectedStations[0]||'',name=el.querySelector('#planName').value.trim(),docStatus=el.querySelector('#planDocumentStatus').value.trim()||'Draft';
  target.region=masterRegionForStation(stationCode)||((stationCode===m.station)?m.region:'');target.name=name;target.pic=el.querySelector('#planPic').value.trim();target.planningCategoryId=category;target.serviceType=category;target.serviceCategory=category;if(finance){target.costServiceType=el.querySelector('#planServiceType')?.value||'';target.serviceGroup=target.costServiceType;}
  target.agreementAction=createRevision?mode.agreementAction:(r.agreementAction||'new');target.supersedesId=createRevision?String(r.id):(r.supersedesId||'');target.startDate=el.querySelector('#planStart').value;target.endDate=el.querySelector('#planEnd').value;target.from=target.startDate;target.until=target.endDate;
  target.currency=el.querySelector('#planCurrency').value.trim().toUpperCase();const priceField=el.querySelector('#planPrice');if(priceField){const singlePrice=priceField.value;target.pricePerPax=singlePrice===''?null:Number(singlePrice);}target.documentNumber=el.querySelector('#planDocumentNumber').value.trim();target.documentType=el.querySelector('#planDocumentType').value.trim();target.documentStatus=docStatus;if(!agreementCapable(collection,target))target.status=docStatus;target.remarks=el.querySelector('#planRemarks').value.trim();
  if(collection==='groundHandlers'){target.stations=stationCode?[stationCode]:[];target.station=stationCode;target.agreement=target.documentNumber;if(!providerCategory(category))target.basePrice=target.pricePerPax;if(collection==='groundHandlers'&&Array.isArray(target.stations))target.stations=[...new Set(target.stations)]}else if(collection==='lounges'){target.airport=stationCode;target.serviceCategory=category||'LOUNGE';target.loungeServiceType=el.querySelector('#planLoungeServiceType')?.value||loungeType(r)}else if(collection==='documents'){target.stationCode=stationCode;target.title=name}else if(collection==='stationMaterials'){target.stationCode=stationCode;target.product=name}else if(collection==='airportSystems'){target.airport=stationCode;target.systemName=name}else if(collection==='boSpaces'){target.stationCode=stationCode}else if(collection==='serviceProcurement'){target.stationCode=stationCode;target.provider=target.provider||name;target.agreement=target.documentNumber;if(!providerCategory(category))target.rate=target.pricePerPax}else if(collection==='serviceAlignments'){target.station=stationCode}else if(collection==='airportCosts'){target.station=stationCode}
  for(const k of schema){const node=el.querySelector('#plan_extra_'+k);if(!node)continue;const raw=node.value.trim();target[k]=['areaSize','quantity','budgetAmount','charge'].includes(k)?(raw===''?null:Number(raw)):raw}
  target.priceSchedules=[...el.querySelectorAll('#planPrices .planning-canonical-price-row')].map(row=>{const o={};row.querySelectorAll('[data-price-field]').forEach(n=>o[n.dataset.priceField]=n.value);if(o.price!=='')o.price=Number(o.price);if(o.forecastQuantity!==undefined&&o.forecastQuantity!=='')o.forecastQuantity=Number(o.forecastQuantity);o.currency=String(o.currency||'').toUpperCase();return o}).filter(o=>o.costComponent||o.effectiveFrom||o.effectiveTo||o.price!==''&&o.price!=null||o.priceNote);
  target.capacitySchedules=[...el.querySelectorAll('#planCapacity .planning-canonical-capacity-row')].map(row=>{const o={};row.querySelectorAll('[data-capacity-field]').forEach(n=>o[n.dataset.capacityField]=n.value);if(o.capacity!=='')o.capacity=Number(o.capacity);return o}).filter(o=>o.effectiveFrom||o.effectiveTo||o.capacity||o.note);
  if(agreementCapable(collection,target)){
   if(target.startDate&&target.endDate&&target.endDate<target.startDate)throw Error('Agreement end date must not precede start date.');
   for(const item of target.priceSchedules){
    if(item.effectiveFrom&&item.effectiveTo&&item.effectiveTo<item.effectiveFrom)throw Error('Price period end date must not precede its start date.');
    if(item.price!==''&&item.price!==null&&item.price!==undefined&&(!Number.isFinite(Number(item.price))||Number(item.price)<0))throw Error('Enter a valid non-negative rate.');
   }
  }
  if(finance){
    for(const item of target.priceSchedules){if(item.price!==''&&item.price!==undefined&&item.price!==null&&(!Number.isFinite(Number(item.price))||Number(item.price)<0))throw Error('Enter a valid rate.');if(item.effectiveFrom&&item.effectiveTo&&item.effectiveTo<item.effectiveFrom)throw Error('Price period end date must not precede its start date.');if(item.mtowMin&&item.mtowMax&&Number(item.mtowMax)<Number(item.mtowMin))throw Error('MTOW maximum must not be below the minimum.');if(item.currency&&!/^[A-Z]{3}$/.test(item.currency))throw Error('Currency must be a three-letter code.');}
    target.calculationReadiness=costEstimate(target,new Date().getFullYear()).ready?'Ready':'Missing Inputs';
    target.annualEstimate=costEstimate(target,new Date().getFullYear()).ready?costEstimate(target,new Date().getFullYear()).totals:null;
  }
  target.recordStatus=agreementCapable(collection,target)?(el.querySelector('#planRecordStatus')?.value||'Draft'):(docStatus==='Verified'&&name&&stationCode?'Active':'Draft');if(agreementCapable(collection,target))target.serviceStatus=el.querySelector('#planServiceStatus')?.value||'Planned';
  if(agreementCapable(collection,r)&&x&&!createRevision){
   const before=JSON.stringify(arr(r.priceSchedules));
   if(before!==JSON.stringify(target.priceSchedules))target.priceScheduleHistory=[...arr(r.priceScheduleHistory),{changedAt:new Date().toISOString(),previousSchedules:arr(r.priceSchedules).map(v=>({...v}))}];
  }
  if(createRevision){
   if(!target.documentNumber)throw Error('Enter the new agreement reference.');
   if(agreementRows(collection).some(item=>String(item.documentNumber||'').trim().toUpperCase()===target.documentNumber.toUpperCase()&&String(station(item))===stationCode))throw Error('Agreement reference already exists at this station.');
   if(!target.startDate||!target.endDate)throw Error('Enter the new agreement start and end dates.');
   if(target.endDate<target.startDate)throw Error('Agreement end date must not precede start date.');
   if(agreementRows(collection).some(item=>String(item.supersedesId||'')===String(r.id)))throw Error('This agreement already has a successor. Open the latest agreement to create another revision.');
   if(target.station!==station(r)&&stationCode!==station(r))throw Error('A renewal must use the same station as its predecessor.');
  }
  if(target.priceSchedules.length && !finance){target.pricePeriods=target.priceSchedules.map(v=>({from:v.effectiveFrom,until:v.effectiveTo,monthlyRate:v.price,currency:v.currency,note:v.priceNote}));}
  const file=el.querySelector('#planDocument')?.files?.[0];if(file){target.documentKey='planning_doc_'+Date.now();if(window.GEFiles?.put)await window.GEFiles.put(target.documentKey,file);target.documentName=file.name}
  state[collection]=currentRows.call(null,state[collection]);
  const groupId=target.agreementGroupId||target.id;const applyStation=(base,code,index)=>{const out={...base,agreementGroupId:groupId,id:index===0?base.id:(globalThis.crypto?.randomUUID?.()||base.id+'-'+index),stationCode:code,station:code,region:masterRegionForStation(code)||'',stations:[code]};if(collection==='airportSystems')out.airport=code;if(collection==='lounges')out.airport=code;return out};
  if(selectedStations.length>1&&target.priceSchedules.some(p=>p.forecastQuantity!==''&&p.forecastQuantity!=null)){target.annualEstimate=null;target.calculationReadiness='Missing Station Forecast';target.priceSchedules=target.priceSchedules.map(p=>({...p,forecastQuantity:''}));}
  if(createRevision&&selectedStations.length!==1)throw Error('Create agreement revisions for one station at a time.');
  if(createRevision){target.recordStatus=el.querySelector('#planRecordStatus')?.value||'Draft';state[collection].push(applyStation(target,stationCode,0));}
  else if(!x){const stationList=selectedStations.length?selectedStations:[''];for(const [i,code] of stationList.entries())state[collection].push(applyStation(target,code,i));}else{const existingIndex=state[collection].findIndex(v=>String(v.id)===String(r.id));if(existingIndex<0)throw Error('Record no longer exists. Reload the page.');const sourceBefore=x.sourceRow||r;const oldStations=[...new Set([...arr(sourceBefore.stations),sourceBefore.station||sourceBefore.stationCode||sourceBefore.airport].filter(Boolean))];const stationList=selectedStations.length?selectedStations:[''];const retained=oldStations.filter(code=>!stationList.includes(code));if(oldStations.length>1&&target.priceSchedules?.some(p=>p.forecastQuantity!==''&&p.forecastQuantity!=null)){target.priceSchedules=target.priceSchedules.map(p=>({...p,forecastQuantity:''}));target.annualEstimate=null;target.calculationReadiness='Missing Station Forecast';}state[collection][existingIndex]=applyStation(target,stationList[0]||'',0);for(const [i,code] of stationList.slice(1).entries())state[collection].push(applyStation(target,code,i+1));for(const code of retained){const kept={...sourceBefore,id:globalThis.crypto?.randomUUID?.()||String(Date.now())};if(oldStations.length>1){kept.priceSchedules=arr(kept.priceSchedules).map(p=>({...p,forecastQuantity:''}));kept.annualEstimate=null;kept.calculationReadiness='Missing Station Forecast';}state[collection].push(applyStation(kept,code,0));}}
  GEStore.save(state);await GEStore.flush();
 });
 const regionNode=layer.querySelector('#planRegion'),stationNode=layer.querySelector('#planStation');
 const stationPicker=layer.querySelector('#planStations');
 if(stationPicker){
  const trigger=stationPicker.querySelector('.ge-ref-multi-trigger'),pop=stationPicker.querySelector('.ge-ref-multi-pop'),search=stationPicker.querySelector('#planStationSearch'),checks=[...stationPicker.querySelectorAll('#planStationOptions input[type=checkbox]')];
  const saved=()=>{try{return JSON.parse(stationPicker.dataset.values||'[]')}catch{return[]}};
  const update=()=>{const codes=saved();if(stationNode)stationNode.value=codes[0]||'';if(regionNode)regionNode.value=codes.map(code=>masterRegionForStation(code)||'Not Mapped').join(' / ');trigger.textContent=codes.length?codes.slice(0,3).join(', ')+(codes.length>3?' +'+(codes.length-3):''):'Select Station';};
  const close=apply=>{if(apply)stationPicker.dataset.values=JSON.stringify(checks.filter(c=>c.checked).map(c=>c.value));pop.classList.remove('show');trigger.setAttribute('aria-expanded','false');search.value='';checks.forEach(c=>{c.closest('label').hidden=false;c.closest('label').style.display=''});update();};
  const open=()=>{const chosen=new Set(saved());checks.forEach(c=>c.checked=chosen.has(c.value));pop.classList.add('show');trigger.setAttribute('aria-expanded','true');search.focus()};
  trigger.addEventListener('click',()=>pop.classList.contains('show')?close(false):open());
  search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();checks.forEach(c=>{const row=c.closest('label');row.hidden=Boolean(q)&&!c.value.toLowerCase().includes(q);row.style.display=row.hidden?'none':''})});
  pop.querySelector('.ge-ref-multi-cancel').addEventListener('click',()=>close(false));
  pop.querySelector('.ge-ref-multi-ok').addEventListener('click',()=>close(true));
  stationPicker.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(false);trigger.focus()}});
  document.addEventListener('pointerdown',e=>{if(pop.classList.contains('show')&&!stationPicker.contains(e.target))close(false)});
  update();
 }
 stationNode?.addEventListener('change',()=>{if(regionNode)regionNode.value=masterRegionForStation(stationNode.value)});
 const serviceNode=layer.querySelector('#planServiceType');const refreshComponents=()=>{if(!finance)return;layer.querySelectorAll('#planPrices [data-price-field=costComponent]').forEach(select=>{const row=select.closest('.planning-canonical-price-row');const group=row?.querySelector('[data-price-field=serviceGroup]')?.value||serviceNode?.value||'';const components=serviceCostComponents(currentCategory,collection,group,stationNode?.value||'');const old=select.value;const choices=[...components];if(old&&!choices.some(x=>x.id===old)){const known=costComponents(currentCategory,stationNode?.value||'',collection).find(x=>x.id===old);if(known)choices.push(known)}select.innerHTML='<option value="">Select Cost Component</option>'+choices.map(x=>`<option value="${E(x.id)}" ${x.id===old?'selected':''}>${E(x.name)}</option>`).join('')})};serviceNode?.addEventListener('change',()=>{layer.querySelectorAll('#planPrices [data-price-field=serviceGroup]').forEach(sel=>{if(!sel.value)sel.value=serviceNode.value});refreshComponents()});layer.querySelector('#planPrices')?.addEventListener('change',e=>{if(e.target?.dataset?.priceField==='serviceGroup')refreshComponents()});refreshComponents();
 // Price basis comes from Master Data when the component is selected. No silently invented tariff rates.
 layer.querySelector('#planPrices')?.addEventListener('change',event=>{
  if(event.target?.dataset?.priceField!=='costComponent')return;
  const entry=event.target.closest('.planning-canonical-price-row'),component=event.target.value;
  const picked=costComponents(currentCategory,stationNode?.value||'',collection).find(x=>x.id===component);
  const rule=matchingRule(FINANCIAL_DOMAINS[collection]?.category||currentCategory,component,stationNode?.value||'',entry?.querySelector('[data-price-field="effectiveFrom"]')?.value||'');
  const basis=entry?.querySelector('[data-price-field="priceBasis"]');
  if(basis&&!basis.value.trim())basis.value=String(rule?.uom||picked?.uom||'');
 });
 const priceBox=layer.querySelector('#planPrices'),capacityBox=layer.querySelector('#planCapacity');
 layer.querySelector('#planAddPrice')?.addEventListener('click',()=>priceBox.insertAdjacentHTML('beforeend',finance?providerPriceRow({},currentCategory,stationNode?.value||'',collection,serviceNode?.value||''):planningPriceRow({})));
 layer.querySelector('#planAddCapacity')?.addEventListener('click',()=>capacityBox.insertAdjacentHTML('beforeend',planningCapacityRow({})));
 priceBox?.addEventListener('click',e=>{if(e.target.closest('[data-remove-price]')){const row=e.target.closest('.planning-canonical-price-row');if(priceBox.querySelectorAll('.planning-canonical-price-row').length>1)row.remove();else row.querySelectorAll('input').forEach(i=>i.value='')}});
 capacityBox?.addEventListener('click',e=>{if(e.target.closest('[data-remove-capacity]')){const row=e.target.closest('.planning-canonical-capacity-row');if(capacityBox.querySelectorAll('.planning-canonical-capacity-row').length>1)row.remove();else row.querySelectorAll('input').forEach(i=>i.value='')}});
}
function period(y){return `<div class="planning-price-period"><input type="date" value="${E(y.from||'')}" aria-label="Effective from"><input type="date" value="${E(y.until||'')}" aria-label="Effective until"><input type="number" min="0" value="${E(y.monthlyRate||'')}" placeholder="Monthly rate"><input type="number" min="0" value="${E(y.yearlyRate||'')}" placeholder="Annual rate"><button class="ge-btn" type="button" data-remove-period>Remove</button></div>`}
async function init(){try{if(hub){state=GEStore.get();renderHub();}await GEStore.waitAuth();if(planningDisposed||!host.isConnected)return;if(window.gxHasPermission?.('planning')===false)throw Error('You do not have access to Planning Workspace.');const baseKeys=['airports','referenceCatalog'];const pageKeys=hub?['lounges','groundHandlers','serviceProcurement','boSpaces','stationMaterials','airportSystems','documents','touchpointStandards','serviceAlignments']:page==='service-provider'?['lounges','groundHandlers','serviceProcurement','boSpaces']:page==='lounge-list'?['lounges']:arr(d?.collections);const keys=[...new Set([...baseKeys,...pageKeys])];state=await GEStore.hydrate(keys);if(planningDisposed||!host.isConnected)return;const critical=page==='lounge-list'?['lounges']:page==='service-provider'?['lounges','groundHandlers','serviceProcurement']:hub?['lounges','groundHandlers','serviceProcurement','boSpaces','stationMaterials','airportSystems','documents','touchpointStandards','serviceAlignments']:arr(d?.collections);hub?renderHub():renderDomain();gePlanningRerender=e=>{if(!state)return;const changed=e?.detail?.collections||[];if(!changed.length||changed.some(k=>['referenceCatalog','airports',...Object.values(definitions).flatMap(v=>v.collections)].includes(k))){hub?renderHub():renderDomain()}};window.addEventListener('gx-data-background-refresh',gePlanningRerender);window.addEventListener('gx-data-hydrated',gePlanningRerender)}catch(e){if(!planningDisposed&&host.isConnected)host.innerHTML=header()+`<div class="ge-card" role="alert">Unable to load data: ${E(e.message)}</div>`}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
