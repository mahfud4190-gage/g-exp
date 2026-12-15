'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.resolve(__dirname,'../netlify/functions');
const sandbox=(file)=>{
 const context={exports:{},Buffer,console,Date,Set,Number,String,Object,Array,Error,JSON};
 context.require=id=>{
  if(id==='./_firebase')return {bad:(statusCode,code,message)=>({statusCode,body:JSON.stringify({ok:false,code,message})}),ok:data=>({statusCode:200,body:JSON.stringify(data)}),bearer:e=>/Bearer (.+)/.exec(e.headers?.authorization||'')?.[1]||'',firebase:()=>{throw Error('backend deliberately not available during static policy test')}};
  if(id==='firebase-admin/firestore')return {FieldValue:{serverTimestamp:()=>new Date().toISOString(),increment:x=>x}};
  if(id==='firebase-admin/storage')return {getStorage:()=>{throw Error('storage unavailable')}};
  if(id==='./ge-document-storage')return {fileDocId:k=>k,provider:()=> 'firebase',readFirebase:async()=>Buffer.alloc(0),uploadFirebase:async()=>({storageProvider:'firebase'})};
  if(id==='crypto')return {randomUUID:()=> 'test-id'};
  throw Error('Unexpected dependency '+id);
 };
 vm.runInNewContext(fs.readFileSync(path.join(dir,file),'utf8'),context,{filename:file});return context.exports;
};
let n=0;const test=(title,fn)=>{fn();console.log('PASS',title);n++};
const u=sandbox('station-360-update.js')._test,a=sandbox('station-360-attachment.js')._test;
test('Only HO Admin and Superadmin can use the Station 360 writer',()=>{
 for(const r of [{role:'Branch Office',accessLevel:'Admin'},{role:'Admin',accessLevel:'Admin'},{role:'Head Office',accessLevel:'Editor'},{role:'Management',accessLevel:'Admin'},{role:'Viewer',accessLevel:'Editor'}])assert(!u.actorIsEditor(r),JSON.stringify(r));
 for(const r of [{role:'Head Office',accessLevel:'Admin'},{role:'GE Team',accessLevel:'Admin'},{role:'Super Admin',accessLevel:'Viewer'}])assert(u.actorIsEditor(r),JSON.stringify(r));
});
test('Authorized HO admin and Superadmin have expected network scope',()=>{
 assert(u.allowedStation({role:'Head Office',accessLevel:'Admin'},'DPS'));assert(u.allowedStation({role:'Super Admin'},'CGK'));
 assert(!u.allowedStation({role:'Branch Office',assignedStations:['CGK']},'DPS'));
});
test('Date input does not silently accept invalid dates',()=>{
 assert(u.validDate('2028-02-29'));assert(!u.validDate('2027-02-29'));assert(!u.validDate('2027'));assert(u.validDate(''));
});
test('Station attachment uploader has equally strict role policy',()=>{
 assert(a.editor({role:'Super Admin'}));assert(a.editor({role:'Head Office',accessLevel:'Admin'}));assert(!a.editor({role:'Branch Office',accessLevel:'Admin'}));assert(!a.editor({role:'Management',accessLevel:'Editor'}));
});
test('Attachment reader respects assigned station',()=>{
 assert(a.scoped({role:'Branch Office',assignedStations:['DPS']},'DPS'));
 assert(!a.scoped({role:'Branch Office',assignedStations:['DPS']},'CGK'));
 assert(a.scoped({role:'Head Office',accessLevel:'Admin'},'CGK'));
});
test('Allowed attachment targets are restricted to canonical records',()=>{
 assert(a.target('documents','fra-123'));assert(a.target('serviceProcurement','svc-99'));
 assert(!a.target('auditLogs','1'));assert(!a.target('documents','../path'));
});
test('Magic bytes check rejects disguised PDF and JPEG',()=>{
 assert(a.matchesMagic(Buffer.from('%PDF-1.7\n'), 'application/pdf'));
 assert(!a.matchesMagic(Buffer.from('not a pdf'), 'application/pdf'));
 assert(!a.matchesMagic(Buffer.from('MZ'), 'image/jpeg'));
});
console.log('STATION_360_ACCESS_CONTRACT_PASS checks='+n);
