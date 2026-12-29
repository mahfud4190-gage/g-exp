'use strict';
const assert=require('node:assert/strict');const path=require('node:path');
const S=require('../netlify/functions/ge-document-storage');
for(const key of ['monitoring/CGK/test-image.png','planning_doc_123','portal_asset_456']){
 assert.equal(S.keyOf(key),key);assert.equal(S.fileDocId(key).length,64);
}
for(const key of ['../private','/root/path','bad key','folder/../../secret',''])assert.throws(()=>S.keyOf(key));
assert.equal(S.provider(),'firebase');
assert.throws(()=>S.mime('text/html'));assert.throws(()=>S.mime('image/svg+xml'));
assert.equal(S.mime('image/png'),'image/png');assert.equal(S.mime('application/pdf'),'application/pdf');
assert.equal(S.safeName('../foo\r\nbar.pdf'),'.._foo__bar.pdf');
const fs=require('node:fs');const a=fs.readFileSync(path.join(__dirname,'../netlify/functions/edition1-file.js'),'utf8');
for(const fragment of ['canRead(a,doc)','FILE_FORBIDDEN','FILE_KEY_EXISTS','upload-failed','download-watermarked','status:\'archived\''])assert.ok(a.includes(fragment),fragment);
console.log('Document service contract: PASS');
