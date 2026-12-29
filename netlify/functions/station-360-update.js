'use strict';
/* Narrow write-through gateway for Station 360. It never creates shadow collections.
 * BO input pages retain their existing canonical flows.
 */
const {bad,ok,bearer,firebase}=require('./_firebase');
const {FieldValue}=require('firebase-admin/firestore');
const GROUPS={
 documents:new Set(['title','documentNumber','budgetYear','utilizationStartDate','utilizationEndDate','remarks','linkedAgreementIds','linkedBudgetIds','budgetAmount','requestType']),
 stationMaterials:new Set(['condition','availability','quantity','inspectionDueDate','maintenanceDueDate','remarks']),
 personnel:new Set(['headcount','quantity','availability','qualification','remarks','reportingPeriod']),
 skyPriority:new Set(['availability','readiness','complianceStatus','remarks','reportingPeriod']),
 stationCapabilities:new Set(['condition','availability','remarks','evidenceReference']),
 monitoringAssessments:new Set(['remarks','dueDate','scheduledDate']),
 monitoringWorks:new Set(['remarks','dueDate','scheduledDate'])
};
function actorIsEditor(x){const role=String(x.role||'').trim().toLowerCase(),level=String(x.accessLevel||'').trim().toLowerCase();return ['super admin','superadmin','super administrator'].includes(role)||(['head office','ge team','ground experience team'].includes(role)&&level==='admin');}
function stationList(x){const raw=x.stations||x.stationCodes||x.stationCode||x.station||x.airport||x.relatedAirport||x.bo||[];return (Array.isArray(raw)?raw:String(raw).split(/[,;|]/)).map(x=>String(typeof x==='object'?(x.stationCode||x.code||x.id):x).trim().toUpperCase()).filter(Boolean);}
function allowedStation(x,station){const assigned=(Array.isArray(x.assignedStations)&&x.assignedStations.length?x.assignedStations:x.airports)||[];if(String(x.role||'').toLowerCase().startsWith('super'))return true;if(String(x.scopeType||'').toUpperCase()==='ALL'||(['head office','ge team','ground experience team'].includes(String(x.role||'').toLowerCase())&&String(x.accessLevel||'').toLowerCase()==='admin'))return true;return assigned.some(s=>String(typeof s==='object'?(s.stationCode||s.code||s.id):s).toUpperCase()===station);}
function plain(v){return v===null||['string','number','boolean'].includes(typeof v)||Array.isArray(v)&&v.length<=100&&v.every(x=>typeof x==='string');}
function validDate(v){if(v==='')return true;if(typeof v!=='string'||!/^(\d{4})-(\d\d)-(\d\d)$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;}
exports.handler=async event=>{
 if(event.httpMethod!=='POST')return bad(405,'METHOD_NOT_ALLOWED','POST required.');
 try{
  const token=bearer(event);if(!token)return bad(401,'AUTH_REQUIRED','Authentication required.');
  const {auth,db}=firebase();const decoded=await auth.verifyIdToken(token,true);
  const actorSnap=await db.collection('users').doc(decoded.uid).get(),actor=actorSnap.data()||{};
  if(!actorSnap.exists||String(actor.status||'Active').toLowerCase()==='inactive'||!actorIsEditor(actor))return bad(403,'HO_ADMIN_ONLY','Station 360 updates require HO Admin or Superadmin.');
  const body=JSON.parse(event.body||'{}'),collection=String(body.collection||''),station=String(body.station||'').trim().toUpperCase(),id=String(body.id||'').trim(),create=body.action==='CREATE',changes=body.changes||{};
  if(!GROUPS[collection]||!station||!/^[A-Z0-9_-]{2,12}$/.test(station)||!id||id.length>150||!/^[\w.:-]+$/.test(id))return bad(400,'INVALID_TARGET','Unsupported collection, station or record.');
  if(!allowedStation(actor,station))return bad(403,'STATION_SCOPE','Station not assigned.');
  if(!changes||Array.isArray(changes)||typeof changes!=='object'||!Object.keys(changes).length||Object.keys(changes).some(k=>!GROUPS[collection].has(k)||!plain(changes[k])))return bad(400,'FIELD_NOT_ALLOWED','Only approved metadata fields can be updated.');
  if(Object.entries(changes).some(([k,v])=>/date$/i.test(k)&&!validDate(v)))return bad(400,'INVALID_DATE','Dates must be valid YYYY-MM-DD values.');
  if(['budgetAmount','quantity','headcount'].some(k=>Object.hasOwn(changes,k)&&(!Number.isFinite(changes[k])||changes[k]<0)))return bad(400,'INVALID_NUMBER','Nonnegative numeric value required.');
  if(Object.values(changes).some(x=>typeof x==='string'&&x.length>3000))return bad(400,'TOO_LONG','Field exceeds maximum length.');
  if(create&&collection!=='documents')return bad(403,'CREATE_NOT_ALLOWED','Only FRA metadata can be created here.');
  const ref=db.collection('portalData').doc(collection).collection('records').doc(id);
  const result=await db.runTransaction(async tx=>{
   const snapshot=await tx.get(ref),prev=snapshot.exists?snapshot.data():null;
   if(create&&prev)return {error:'ALREADY_EXISTS'};if(!create&&!prev)return {error:'NOT_FOUND'};
   if(create){if(String(body.recordType)!=='FRA'||!changes.title||!changes.documentNumber||!Number.isInteger(changes.budgetYear)||changes.budgetYear<2000||changes.budgetYear>2100)return {error:'INVALID_FRA'};}
   else if(!stationList(prev).includes(station))return {error:'STATION_MISMATCH'};
   if(collection==='documents'){
    if(changes.utilizationStartDate&&changes.utilizationEndDate&&changes.utilizationStartDate>changes.utilizationEndDate)return {error:'INVALID_PERIOD'};
    const isFRA=prev?/\bFRA\b/i.test([prev.documentType,prev.category,prev.type,prev.documentCategory].join(' ')):true;
    if(!isFRA)return {error:'NOT_FRA'};
    if(prev&&['approved','superseded'].includes(String(prev.status||'').toLowerCase()))return {error:'LOCKED_FRA'};
    if(prev&&String(prev.status||'').toLowerCase()!=='draft'&&Object.keys(changes).some(k=>['budgetAmount','budgetYear','utilizationStartDate','utilizationEndDate','documentNumber'].includes(k)))return {error:'FRA_WORKFLOW_LOCKED'};
   }
   if(prev&&body.expectedUpdatedAt&&String(body.expectedUpdatedAt)!==String(prev.updatedAt?.toDate?.().toISOString?.()||prev.updatedAt||''))return {error:'CONFLICT'};
   const now=FieldValue.serverTimestamp();
   const data={...changes,updatedAt:now,updatedBy:decoded.uid};
   if(create)Object.assign(data,{stationCode:station,documentType:'FRA',category:'FRA',status:'Draft',currency:'IDR',createdAt:now,createdBy:decoded.uid});
   tx.set(ref,data,{merge:true});
   tx.set(db.collection('portalMetadata').doc('cacheState'),{version:FieldValue.increment(1),updatedAt:now,lastCollection:collection},{merge:true});
   const audit=db.collection('portalData').doc('auditLogs').collection('records').doc();
   tx.set(audit,{actorId:decoded.uid,actorRole:actor.role,action:create?'Create':'Update',module:'station-360',targetType:collection,targetId:id,stationCode:station,changedFields:Object.keys(changes),timestamp:now,result:'SUCCESS'});
   return {id};
  });
  if(result.error)return bad(result.error==='CONFLICT'?409:403,result.error,'Record was not updated. Reopen the station details or use the source workflow.');
  return ok({ok:true,id:result.id,collection});
 }catch(err){console.error('[Station 360 Update]',err);return bad(err.statusCode||500,err.code||'UPDATE_FAILED',err.statusCode?err.message:'Unable to update station record.');}
};
exports._test={actorIsEditor,stationList,allowedStation,validDate,GROUPS};
