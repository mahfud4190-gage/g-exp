'use strict';
// Private storage adapter: no browser tokens, Drive links or public ACLs.
const {createHash} = require('node:crypto');
const MAX_BYTES = 5 * 1024 * 1024; // Existing client/Netlify JSON payload compatibility.
const allowedTypes = new Set([
  'image/jpeg','image/png','image/webp','image/gif','image/x-icon','image/vnd.microsoft.icon',
  'application/pdf','text/plain','text/csv','application/octet-stream',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword','application/vnd.ms-excel'
]);
const fail=(statusCode,code,message)=>Object.assign(new Error(message),{statusCode,code});
function keyOf(key){
  if(typeof key!=='string'||!key||key.length>240||!(/^[\w.\-/]+$/).test(key)||key.includes('..')||key.startsWith('/'))
    throw fail(400,'INVALID_FILE_KEY','Invalid file reference.');
  return key;
}
const fileDocId=key=>createHash('sha256').update(keyOf(key)).digest('hex');
function safeName(name){const value=String(name||'document').replace(/[\r\n\\/\x00-\x1f]/g,'_').trim().slice(0,150);return value||'document'}
function mime(type){const m=String(type||'application/octet-stream').toLowerCase().trim();if(!allowedTypes.has(m))throw fail(415,'UNSUPPORTED_FILE_TYPE','This file type is not supported.');return m}
function provider(){const mode=String(process.env.GE_FILE_STORAGE_PROVIDER||'firebase').toLowerCase();if(!['firebase','drive'].includes(mode))throw fail(503,'FILE_PROVIDER_INVALID','File storage provider is not configured.');return mode}
let cachedToken=null;
async function accessToken(){
  const client_id=process.env.GE_GOOGLE_CLIENT_ID,client_secret=process.env.GE_GOOGLE_CLIENT_SECRET,refresh_token=process.env.GE_GOOGLE_REFRESH_TOKEN;
  if(!client_id||!client_secret||!refresh_token)throw fail(503,'DRIVE_UNCONFIGURED','Google Drive connection is not configured.');
  if(cachedToken&&cachedToken.expires>Date.now()+60000)return cachedToken.value;
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id,client_secret,refresh_token,grant_type:'refresh_token'})});
  if(!r.ok)throw fail(503,'DRIVE_AUTH_FAILED','Google Drive authentication failed.');
  const d=await r.json();if(!d.access_token)throw fail(503,'DRIVE_AUTH_FAILED','Google Drive access token was not returned.');
  cachedToken={value:d.access_token,expires:Date.now()+Math.max(0,Number(d.expires_in)||300)*1000};return cachedToken.value;
}
async function uploadDrive(buffer,originalName,contentType){
  const token=await accessToken();const folder=process.env.GE_GOOGLE_DRIVE_FOLDER_ID;
  // Resumable upload avoids ad-hoc multipart boundary construction and never makes a public permission.
  const init=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':contentType,'X-Upload-Content-Length':String(buffer.length)},body:JSON.stringify({name:originalName,mimeType:contentType,...(folder?{parents:[folder]}:{})})});
  if(!init.ok)throw fail(502,'DRIVE_UPLOAD_FAILED','Could not initialize Google Drive upload.');
  const url=init.headers.get('location');if(!url||!url.startsWith('https://www.googleapis.com/'))throw fail(502,'DRIVE_UPLOAD_FAILED','Google Drive upload endpoint was not returned.');
  const upload=await fetch(url,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':contentType,'Content-Length':String(buffer.length)},body:buffer});
  if(!upload.ok)throw fail(502,'DRIVE_UPLOAD_FAILED','Google Drive upload failed.');
  const result=await upload.json();if(!result.id)throw fail(502,'DRIVE_UPLOAD_FAILED','Google Drive file ID was not returned.');
  return {storageProvider:'drive',driveFileId:result.id};
}
async function readDrive(id){
  if(!/^[a-zA-Z0-9_-]+$/.test(String(id||'')))throw fail(400,'INVALID_DRIVE_ID','Invalid storage reference.');
  const token=await accessToken();const r=await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`,{headers:{Authorization:`Bearer ${token}`}});
  if(r.status===404)throw fail(404,'FILE_NOT_FOUND','Document not found.');
  if(!r.ok)throw fail(502,'DRIVE_READ_FAILED','Could not retrieve file from Google Drive.');
  const arr=await r.arrayBuffer();return Buffer.from(arr);
}
async function uploadFirebase(buffer,key,originalName,contentType,uid){
  const {getStorage}=require('firebase-admin/storage');const file=getStorage().bucket().file(key);
  // Never replace existing binaries on a new upload.
  const [exists]=await file.exists();if(exists)throw fail(409,'FILE_KEY_EXISTS','This file reference already exists.');
  await file.save(buffer,{resumable:false,preconditionOpts:{ifGenerationMatch:0},metadata:{contentType,metadata:{originalName,uploadedBy:uid}}});
  return {storageProvider:'firebase',storageKey:key};
}
async function readFirebase(key){
  const {getStorage}=require('firebase-admin/storage');const file=getStorage().bucket().file(key);const [buffer]=await file.download();return buffer;
}
async function inspectLegacy(key){
  const {getStorage}=require('firebase-admin/storage');
  const file=getStorage().bucket().file(key);try{const [m]=await file.getMetadata();return {storageProvider:'firebase',storageKey:key,originalName:m.metadata?.originalName||key,uploadedBy:m.metadata?.uploadedBy||null,contentType:m.contentType||'application/octet-stream',legacy:true};}
  catch(e){if(e.code===404||e.code===403)throw fail(404,'FILE_NOT_FOUND','File was not found or cannot be accessed.');throw e}
}
async function watermark(buffer,contentType,actor){
  let PDFDocument,rgb,degrees;try{({PDFDocument,rgb,degrees}=require('pdf-lib'))}catch{throw fail(503,'WATERMARK_UNAVAILABLE','Watermark service is not installed.');}
  const pdf=contentType==='application/pdf'?await PDFDocument.load(buffer,{ignoreEncryption:false}):await PDFDocument.create();
  if(contentType==='image/jpeg'||contentType==='image/png'){
    const img=contentType==='image/png'?await pdf.embedPng(buffer):await pdf.embedJpg(buffer);
    const page=pdf.addPage([img.width,img.height]);page.drawImage(img,{x:0,y:0,width:img.width,height:img.height});
  }
  const mark=`G-EXP  |  ${String(actor.uid).slice(0,32)}  |  ${new Date().toISOString().slice(0,16)} UTC`;
  for(const page of pdf.getPages()){
    const {width,height}=page.getSize();const fontSize=Math.max(9,Math.min(16,width/34));
    page.drawText('CONFIDENTIAL',{x:width*.16,y:height*.42,size:Math.max(15,Math.min(44,width/14)),color:rgb(.44,.47,.53),opacity:.20,rotate:degrees(30)});
    page.drawText(mark,{x:Math.min(24,width*.04),y:Math.max(8,height*.025),size:fontSize,color:rgb(.36,.39,.44),opacity:.65});
  }
  return Buffer.from(await pdf.save());
}
module.exports={MAX_BYTES,fail,keyOf,fileDocId,safeName,mime,provider,uploadDrive,readDrive,uploadFirebase,readFirebase,inspectLegacy,watermark};
