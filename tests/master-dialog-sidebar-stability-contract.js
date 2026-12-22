// Guards against the Master Data modal being detached or hidden during route transitions.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const app=read('app.html');
const ui=read('assets/portal-ui-runtime.js');
const registry=read('assets/clean-page-registry.js');
const master=read('assets/master-reference.js');
assert(!app.includes('document.head.appendChild(canonicalUi)'), 'Do not reappend canonical stylesheet on navigation');
assert(ui.includes("el.id==='geGlobalRefModal'||el.closest('#geGlobalRefModal')"), 'UI runtime must not detach Master Data modal');
assert(!app.includes('assets/edition1-overlay-manager.js')&&!registry.includes('assets/edition1-overlay-manager.js'), 'Retired overlay manager must not be loaded');
assert(master.includes("host.classList.remove('ge-portal-overlay')"), 'Master Data modal must not inherit hidden shared overlay state');
console.log('MASTER_DIALOG_SIDEBAR_STABILITY_PASS');
