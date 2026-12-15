'use strict';
/* Private canonical record attachments for Station 360; Firebase Storage existing provider.
 * No public URLs and no second business register. 5 MB limit matches existing upload API.
 */
const {bad,ok,bearer,firebase}=require('./_firebase');
const S=require('./ge-document-storage');
const {FieldValue}=require('firebase-admin/firestore');
const {randomUUID}=require('crypto');
const MAX_BYTES=5*1024*1024;
const COLLECTIONS=new Set(['documents','lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems']);
const VIEW_ROLES=new Set(['super admin','superadmin','super administrator','management','head office','ge team','ground experience team','branch office']);
const SUPPORTED=new Set(['application/pdf','image/jpeg','image/png','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
const roleOf=a=>String(a.role||'').trim().toLowerCase();
const editor=a=>['super admin','superadmin','super administrator'].includes(roleOf(a))||(['head office','ge team','ground experience team'].includes(roleOf(a))&&String(a.accessLevel||'').toLowerCase()==='admin');
const stationsOf=r=>{const raw=r.stations||r.stationCodes||r.stationCode||r.station||r.airport||r.relatedAirport||r.bo||[];return (Array.isArray(raw)?raw:String(raw).split(/[,;|]/)).map(v=>String(typeof v==='object'?(v.stationCode||v.code||v.id):v).trim().toUpperCase()).filter(Boolean)};
const actorStations=a=>(Array.isArray(a.assignedStations)&&a.assignedStations.length?a.assignedStations:Array.isArray(a.airports)?a.airports:[]).map(v=>String(typeof v==='object'?(v.stationCode||v.code||v.id):v).toUpperCase());
const scoped=(a,station)=>['super admin','superadmin','super administrator'].includes(roleOf(a))||String(a.scopeType||'').toUpperCase()==='ALL'||(['head office','ge team','ground experience team'].includes(roleOf(a))&&String(a.accessLevel||'').toLowerCase()==='admin')||actorStations(a).includes(station);
const target=(c,id)=>COLLECTIONS.has(c)&&/^[\w.:-]{1,150}$/.test(id);
const matchesMagic=(buf,type)=>type==='application/pdf'?buf.subarray(0,5).toString('ascii')==='%PDF-':type==='image/png'?buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='image/jpeg'?buf[0]===255&&buf[1]===216&&buf[2]===255:type==='image/webp'?buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP':buf.toString('ascii',0,2)==='PK';
exports.handler=async event=>{
 try{
  if(!['GET','POST'].includes(event.httpMethod))return bad(405,'METHOD_NOT_ALLOWED','GET or POST required.');
  const token=bearer(event);if(!token)return bad(401,'AUTH_REQUIRED','Authentication required.');
  const {auth,db}=firebase();const decoded=await auth.verifyIdToken(token,true),snap=await db.collection('users').doc(decoded.uid).get(),a=snap.data()||{};
  if(!snap.exists||String(a.status||'Active').toLowerCase()==='inactive'||!VIEW_ROLES.has(roleOf(a)))return bad(403,'FORBIDDEN','User not authorized.');
  const request=event.httpMethod==='POST'?JSON.parse(event.body||'{}'):(event.queryStringParameters||{});
  const c=String(request.collection||''),id=String(request.id||''),station=String(request.station||'').trim().toUpperCase();
  if(!target(c,id)||!/^[A-Z0-9_-]{2,12}$/.test(station)||!scoped(a,station))return bad(403,'OUT_OF_SCOPE','File or station not authorized.');
  const ref=db.collection('portalData').doc(c).collection('records').doc(id),recordSnap=await ref.get(),record=recordSnap.data()||{};
  if(!recordSnap.exists||!stationsOf(record).includes(station))return bad(404,'RECORD_NOT_FOUND','Station record not found.');
  const attachments=Array.isArray(record.station360Attachments)?record.station360Attachments:[];
  if(event.httpMethod==='GET'){
   const attachment=attachments.find(x=>String(x.id)===String(request.attachmentId||''));
   if(!attachment||!String(attachment.key||'').startsWith('station360/'))return bad(404,'ATTACHMENT_NOT_FOUND','Attachment not found.');
   const fileMeta=await db.collection('geFileRecords').doc(S.fileDocId(attachment.key)).get();if(!fileMeta.exists||fileMeta.data()?.status!=='active')return bad(404,'ATTACHMENT_NOT_FOUND','Attachment is not available.');const meta=fileMeta.data();const buffer=meta.storageProvider==='drive'?await S.readDrive(meta.driveFileId):await S.readFirebase(meta.storageKey||attachment.key);
   const name=String(attachment.name||'document').replace(/[\r\n"\\]/g,'_').slice(0,160);
   return {statusCode:200,headers:{'Content-Type':SUPPORTED.has(attachment.contentType)?attachment.contentType:'application/octet-stream','Content-Disposition':`inline; filename="${name}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'},body:buffer.toString('base64'),isBase64Encoded:true};
  }
  if(!editor(a))return bad(403,'HO_ADMIN_ONLY','Only HO Admin or Superadmin can upload from Station 360.');
  if(attachments.length>=50)return bad(409,'ATTACHMENT_LIMIT','Maximum 50 attachments per record.');
  const name=String(request.fileName||'').trim().replace(/[\r\n\\/]/g,'_').slice(0,160),contentType=String(request.contentType||'');
  if(!name||!SUPPORTED.has(contentType)||!String(request.base64||'').length)return bad(400,'INVALID_FILE','Unsupported or missing attachment.');
  const encoded=String(request.base64||'');if(encoded.length>Math.ceil(MAX_BYTES*4/3)+8)return bad(413,'FILE_TOO_LARGE','Maximum 5 MB per file.');
  const buffer=Buffer.from(encoded,'base64');if(!buffer.length||buffer.length>MAX_BYTES||!matchesMagic(buffer,contentType))return bad(400,'INVALID_BINARY','File signature does not match its type, or size is invalid.');
  const attachmentId=randomUUID(),key=`station360/${station}/${c}/${id}/${attachmentId}`;
  const fileRef=db.collection('geFileRecords').doc(S.fileDocId(key));
  await fileRef.create({key,uploadedBy:decoded.uid,stationCode:station,visibility:'station',allowedUserIds:[],originalName:name,contentType,size:buffer.length,version:1,status:'uploading',createdAt:new Date().toISOString()});
  try{const stored=S.provider()==='drive'?await S.uploadDrive(buffer,name,contentType):await S.uploadFirebase(buffer,key,name,contentType,decoded.uid);await fileRef.update({...stored,status:'active',activatedAt:new Date().toISOString()});}
  catch(error){await fileRef.update({status:'upload-failed',failedAt:new Date().toISOString()}).catch(()=>{});throw error;}
  const attachment={id:attachmentId,key,name,contentType,size:buffer.length,uploadedAt:new Date().toISOString(),uploadedBy:decoded.uid};
  try{
   await db.runTransaction(async tx=>{
    const latest=await tx.get(ref),value=latest.data()||{},prior=Array.isArray(value.station360Attachments)?value.station360Attachments:[];
    if(!latest.exists||!stationsOf(value).includes(station)||prior.length>=50)throw Object.assign(new Error('Record changed during upload.'),{statusCode:409});
    const updates={station360Attachments:[...prior,attachment],updatedAt:FieldValue.serverTimestamp(),updatedBy:decoded.uid};
    if(!value.documentKey){updates.documentKey=key;updates.documentName=name;}
    tx.update(ref,updates);
    tx.set(db.collection('portalMetadata').doc('cacheState'),{version:FieldValue.increment(1),updatedAt:FieldValue.serverTimestamp(),lastCollection:c},{merge:true});
    tx.set(db.collection('portalData').doc('auditLogs').collection('records').doc(),{actorId:decoded.uid,actorRole:a.role,action:'Upload',module:'station-360',targetType:c,targetId:id,stationCode:station,attachmentId,filename:name,timestamp:FieldValue.serverTimestamp(),result:'SUCCESS'});
   });
  }catch(e){await fileRef.update({status:'archived',archivedAt:new Date().toISOString(),failureReason:'canonical record changed'}).catch(()=>{});throw e;}
  return ok({ok:true,attachment:{id:attachment.id,name:attachment.name,contentType:attachment.contentType,size:attachment.size}});
 }catch(e){console.error('[Station 360 Attachment]',e);return bad(e.statusCode||500,e.code||'FILE_FAILED',e.statusCode?e.message:'Unable to process attachment.');}
};
exports._test={editor,scoped,stationsOf,matchesMagic,target};
