(function(){
 'use strict';
 async function token(){const user=await window.GXFirebase?.currentUser?.();if(!user)throw new Error('Authentication required.');return user.getIdToken()}
 async function request(key,options={}){
  const t=await token(),q=new URLSearchParams({key});
  if(options.view)q.set('view',options.view);
  const r=await fetch('/api/edition1-file?'+q.toString(),{method:options.method||'GET',headers:{Authorization:'Bearer '+t,...(options.body?{'Content-Type':'application/json'}:{})},body:options.body?JSON.stringify(options.body):undefined,cache:'no-store'});
  if(!r.ok){const p=await r.json().catch(()=>({}));const err=new Error(p.message||'File operation failed.');err.status=r.status;err.code=p.code;throw err}
  return r;
 }
 async function put(key,file,context={}){
  if(!(file instanceof Blob))throw new Error('Select a file to upload.');
  if(file.size>5*1024*1024)throw new Error('Maximum upload size is 5 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());let binary='';const part=0x8000;
  for(let i=0;i<bytes.length;i+=part)binary+=String.fromCharCode(...bytes.subarray(i,i+part));
  const r=await request(key,{method:'POST',body:{base64:btoa(binary),originalName:file.name||'document',contentType:file.type||'application/octet-stream',stationCode:context.stationCode||'',previousKey:context.previousKey||''}});
  return r.json();
 }
 async function get(key){try{return await (await request(key,{view:'preview'})).blob()}catch(e){if(e.status===404)return null;throw e}}
 async function del(key){const r=await request(key,{method:'DELETE'});return !!(await r.json()).archived}
 function filenameFromHeader(header){const m=/filename="([^"]+)"/i.exec(header||'');return m?m[1]:''}
 async function download(key,name){
  const r=await request(key);const file=await r.blob();
  const url=URL.createObjectURL(file),a=document.createElement('a');
  a.href=url;a.download=filenameFromHeader(r.headers.get('Content-Disposition'))||name||'document';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);return true;
 }
 async function share(key,allowedUserIds){const r=await request(key,{method:'PATCH',body:{allowedUserIds}});return r.json()}
 async function preview(key){
  const blob=await get(key);if(!blob)throw new Error('File not found.');
  const allowed=['application/pdf','image/jpeg','image/png','image/webp','image/gif','image/x-icon','image/vnd.microsoft.icon'];
  if(!allowed.includes(blob.type))throw new Error('Preview is not available for this file type.');
  return URL.createObjectURL(blob); // Caller must revoke when preview closes.
 }
 // Existing page integrations (put/get/del/download) remain stable.
 window.GEFiles={put,get,del,download,preview,share,source:'G-Exp Document Service'};
})();
