'use strict';
const {bad,ok,bearer,firebase}=require('./_firebase');
const S=require('./ge-document-storage');
const ADMIN=new Set(['Super Admin','Admin']);
async function actor(event){
 const token=bearer(event);if(!token)throw S.fail(401,'AUTH_REQUIRED','Authentication required.');
 const {auth,db}=firebase();let decoded;try{decoded=await auth.verifyIdToken(token,true)}catch{throw S.fail(401,'AUTH_INVALID','Invalid or expired authentication token.');}
 const snap=await db.collection('users').doc(decoded.uid).get();if(!snap.exists)throw S.fail(403,'PROFILE_NOT_FOUND','User profile not found.');
 const p=snap.data()||{};if(String(p.status||'Active').toLowerCase()!=='active')throw S.fail(403,'ACCOUNT_INACTIVE','Account inactive.');
 return {uid:decoded.uid,role:p.role||'',accessLevel:p.accessLevel||'Viewer',stations:(Array.isArray(p.assignedStations)&&p.assignedStations.length?p.assignedStations:Array.isArray(p.airports)?p.airports:[]).map(x=>String(typeof x==='object'?(x.stationCode||x.code||x.id):x).toUpperCase()),scopeType:String(p.scopeType||'').toUpperCase(),db};
}
function canEdit(a){return ADMIN.has(a.role)||a.accessLevel==='Editor'||a.accessLevel==='Admin';}
function canRead(a,doc){
 if(ADMIN.has(a.role)||doc.uploadedBy===a.uid||Array.isArray(doc.allowedUserIds)&&doc.allowedUserIds.includes(a.uid))return true;
 return !!doc.stationCode&&(a.scopeType==='ALL'||a.stations.includes(doc.stationCode))&&doc.visibility==='station';
}
function canManage(a,doc){return ADMIN.has(a.role)||doc.uploadedBy===a.uid&&canEdit(a);}
function response(buffer,type,name,inline=false){
 const basename=S.safeName(name);return {statusCode:200,headers:{'Content-Type':type,'Content-Disposition':`${inline?'inline':'attachment'}; filename="${basename.replace(/"/g,'')}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},body:buffer.toString('base64'),isBase64Encoded:true};
}
async function log(a,action,docId){try{await a.db.collection('geFileAudit').add({actorId:a.uid,action,fileDocId:docId,createdAt:new Date().toISOString()});}catch(e){console.error('File audit unavailable',e.code||e.message);}}
exports.handler=async event=>{
 try{
  const a=await actor(event),qs=event.queryStringParameters||{},key=S.keyOf(qs.key||'');const id=S.fileDocId(key),ref=a.db.collection('geFileRecords').doc(id);
  const method=event.httpMethod;
  if(method==='POST'){
   if(key.startsWith('station360/'))throw S.fail(403,'PROTECTED_ATTACHMENT','Use the Station 360 upload workflow for record-linked attachments.');
   if(!canEdit(a))throw S.fail(403,'FORBIDDEN','Editor access required.');
   let body;try{body=JSON.parse(event.body||'{}')}catch{throw S.fail(400,'INVALID_JSON','Invalid JSON.');}
   if(typeof body.base64!=='string'||!body.base64||!(/^[A-Za-z0-9+/]+={0,2}$/).test(body.base64))throw S.fail(400,'FILE_REQUIRED','Valid file content is required.');
   if(body.base64.length>S.MAX_BYTES*4/3+8)throw S.fail(413,'FILE_TOO_LARGE','Maximum file size is 5 MB.');
   const buffer=Buffer.from(body.base64,'base64');if(!buffer.length||buffer.length>S.MAX_BYTES)throw S.fail(413,'FILE_TOO_LARGE','Maximum file size is 5 MB.');
   const contentType=S.mime(body.contentType||'application/octet-stream'),name=S.safeName(body.originalName||key);
   const inferred=/^(?:monitoring|network-photo)\/([A-Za-z]{3,4})\//.exec(key);
   const stationCode=String(body.stationCode||inferred?.[1]||'').toUpperCase().trim();if(stationCode&&!/^[A-Z]{3,4}$/.test(stationCode))throw S.fail(400,'INVALID_STATION','Invalid station.');
   if(stationCode&&!ADMIN.has(a.role)&&a.scopeType!=='ALL'&&!a.stations.includes(stationCode))throw S.fail(403,'STATION_FORBIDDEN','Station is outside your access scope.');
   const prior=body.previousKey?S.keyOf(body.previousKey):'';let previous=null;
   if(prior){const ps=await a.db.collection('geFileRecords').doc(S.fileDocId(prior)).get();if(!ps.exists||!canManage(a,ps.data()))throw S.fail(403,'VERSION_FORBIDDEN','Previous document is not available for versioning.');previous={id:ps.id,...ps.data()};}
   // Protect legacy Firebase keys from being shadowed by a new Drive object.
   try{await S.inspectLegacy(key);throw S.fail(409,'FILE_KEY_EXISTS','This file reference exists in legacy storage.');}
   catch(e){if(e.code!=='FILE_NOT_FOUND')throw e;}
   const record={key,uploadedBy:a.uid,stationCode:stationCode||null,visibility:stationCode?'station':'owner',allowedUserIds:[],originalName:name,contentType,size:buffer.length,version:previous?(Number(previous.version)||1)+1:1,previousDocId:previous?.id||null,status:'uploading',createdAt:new Date().toISOString()};
   try{await ref.create(record)}catch(e){if(e.code===6||e.code==='already-exists'||e.code===409)throw S.fail(409,'FILE_KEY_EXISTS','This file key is already registered.');throw e}
   try{
    const stored=S.provider()==='drive'?await S.uploadDrive(buffer,name,contentType):await S.uploadFirebase(buffer,key,name,contentType,a.uid);
    await ref.update({...stored,status:'active',activatedAt:new Date().toISOString()});await log(a,'upload',id);
    return ok({ok:true,key,name,size:buffer.length,contentType,version:record.version,storageProvider:stored.storageProvider});
   }catch(e){await ref.update({status:'upload-failed',failureAt:new Date().toISOString()}).catch(()=>{});throw e}
  }
  const snap=await ref.get();let doc=snap.exists?snap.data():null;
  if(!doc){doc=await S.inspectLegacy(key);}
  if(!canRead(a,doc))throw S.fail(403,'FILE_FORBIDDEN','You cannot access this document.');
  if(key.startsWith('station360/')){
    const parts=/^station360\/([A-Z0-9_-]{2,12})\/(documents|lounges|groundHandlers|serviceProcurement|boSpaces|airportSystems)\/([\w.:-]{1,150})\/([\w-]{10,})$/.exec(key);
    if(!parts)throw S.fail(403,'PROTECTED_ATTACHMENT','Invalid record-linked reference.');
    const station=parts[1],ref=a.db.collection('portalData').doc(parts[2]).collection('records').doc(parts[3]),snapshot=await ref.get(),r=snapshot.data()||{};
    const raw=r.stations||r.stationCodes||r.stationCode||r.station||r.airport||r.relatedAirport||r.bo||[];
    const stations=(Array.isArray(raw)?raw:String(raw).split(/[,;|]/)).map(v=>String(typeof v==='object'?(v.stationCode||v.code||v.id):v).toUpperCase());
    if(!snapshot.exists||!stations.includes(station)||!Array.isArray(r.station360Attachments)||!r.station360Attachments.some(x=>x.key===key))throw S.fail(403,'ATTACHMENT_SCOPE','Attachment is not linked to an accessible station record.');
    if(method==='PATCH'||method==='DELETE')throw S.fail(403,'PROTECTED_ATTACHMENT','Station 360 attachment history is immutable from the generic file endpoint.');
  }
  if(doc.status&&doc.status!=='active')throw S.fail(404,'FILE_NOT_FOUND','File is not available.');
  if(method==='PATCH'){
   if(!ADMIN.has(a.role)||!snap.exists)throw S.fail(403,'SHARING_FORBIDDEN','Only administrators can set explicit recipients.');
   let body;try{body=JSON.parse(event.body||'{}')}catch{throw S.fail(400,'INVALID_JSON','Invalid JSON.');}
   const recipients=body.allowedUserIds;
   if(!Array.isArray(recipients)||recipients.length>40||recipients.some(x=>typeof x!=='string'||!x||x.length>128))throw S.fail(400,'INVALID_RECIPIENTS','Provide up to 40 valid user IDs.');
   const unique=[...new Set(recipients)];
   for(const uid of unique){const u=await a.db.collection('users').doc(uid).get();if(!u.exists||String(u.data().status||'Active').toLowerCase()!=='active')throw S.fail(400,'INVALID_RECIPIENTS','All recipients must be active users.');}
   await ref.update({allowedUserIds:unique,sharingUpdatedBy:a.uid,sharingUpdatedAt:new Date().toISOString()});
   await log(a,'sharing-update',id);return ok({ok:true,recipients:unique.length});
  }
  if(method==='DELETE'){
   if(!canManage(a,doc))throw S.fail(403,'FILE_FORBIDDEN','You cannot manage this document.');
   if(!snap.exists)throw S.fail(409,'LEGACY_REVIEW_REQUIRED','Legacy files must be reviewed before they can be deleted.');
   await ref.update({status:'archived',archivedBy:a.uid,archivedAt:new Date().toISOString()});
   await log(a,'archive',id);return ok({ok:true,archived:true,key}); // Keep binary and history intact.
  }
  if(method==='GET'){
   const data=doc.storageProvider==='drive'?await S.readDrive(doc.driveFileId):await S.readFirebase(doc.storageKey||key);
   const isPreview=qs.view==='preview';
   if(isPreview){
    const supported=['application/pdf','image/jpeg','image/png','image/webp','image/gif','image/x-icon','image/vnd.microsoft.icon'].includes(doc.contentType);
    if(!supported)throw S.fail(415,'PREVIEW_NOT_SUPPORTED','Preview is not available for this file type.');
    await log(a,'preview',id);return response(data,doc.contentType,doc.originalName,true);
   }
   const requiresWatermark=process.env.GE_FILE_WATERMARK_DOWNLOADS==='true'&&!ADMIN.has(a.role);
   if(requiresWatermark){
    if(!['application/pdf','image/jpeg','image/png'].includes(doc.contentType))throw S.fail(415,'WATERMARK_FORMAT_UNSUPPORTED','Watermarked download is not supported for this format.');
    const marked=await S.watermark(data,doc.contentType,a);await log(a,'download-watermarked',id);
    const name=S.safeName(doc.originalName).replace(/\.[^.]+$/,'')+'-watermarked.pdf';return response(marked,'application/pdf',name);
   }
   await log(a,'download',id);return response(data,doc.contentType||'application/octet-stream',doc.originalName||key);
  }
  throw S.fail(405,'METHOD_NOT_ALLOWED','Method not allowed.');
 }catch(e){return bad(e.statusCode||500,e.code||'EDITION1_FILE_ERROR',e.statusCode?e.message:'File operation failed.');}
};
