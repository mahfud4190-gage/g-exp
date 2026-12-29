'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const box={window:{}};vm.createContext(box);
vm.runInContext(read('assets/clean-page-registry.js'),box);
const pages=box.window.GE_PAGE_REGISTRY;
const finance=pages['budget-cost'].html, network=pages['airport-experience'].html;
const dialogs=[...finance.matchAll(/<dialog\b[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/dialog>/g)];
assert.equal(dialogs.length,8);
for(const [,id,html] of dialogs){
 assert(html.startsWith('<div class="gx-dialog-head">'),id+' must own its header');
 assert(html.includes('data-dismiss aria-label="Close dialog"'),id+' must have accessible close');
 assert(html.includes('gx-body'),id+' must have scrollable body');
 if(['gxSingle','gxCost','gxActual'].includes(id)){
  assert.match(html,/<div role="status" class="gx-message"><\/div><div class="gx-dialog-footer"><button[^>]*data-dismiss>Cancel<\/button><button[^>]*id="save/);
 }
}
assert(network.indexOf('id="interactiveMap"')<network.indexOf('id="gxLegacyNetwork"'));
assert(network.indexOf('id="gxLegacyNetwork"')<network.indexOf('id="rows"'));
assert(network.indexOf('id="rows"')<network.indexOf('id="geNetworkControl"'));
const src=read('assets/network-control.js');
assert(!src.includes('map.before(host)'));
assert(src.includes('if(legacy)legacy.hidden=true'));
assert(src.includes('if(legacy)legacy.hidden=false'));
const css=read('assets/portal.css');
assert(css.includes('#cleanPageOutlet #gxLegacyNetwork[hidden]{display:none}'));
assert(css.includes('.ge-network-management:not(.gx-focus) .gx-records-sheet{max-height:none;overflow:visible;'));
assert(css.includes('.gx-sheet table{overflow:visible;'));
assert(css.includes('.gx-dialog:not([open]){display:none}'));
assert(css.includes('.gx-dialog-footer{flex:0 0 auto;display:flex'));
assert(css.includes('padding:16px 24px;border-top:1px solid'));
assert(css.includes('.gx-dialog-head{flex:0 0 auto;'));
const shared=read('assets/global-ui-canonical.css');
assert(shared.includes('--ui-label-font:14px')&&shared.includes('font-size:var(--ui-label-font);font-weight:600'));
assert(shared.includes('--ui-field-font:13px')&&shared.includes('font-size:var(--ui-field-font);font-weight:400;line-height:1.4'));
const changedCss=css.slice(css.indexOf('/* Network Management Control — single scoped layout contract.'));
assert(!changedCss.includes('!important'));
// Exercise the single canonical overlay owner. Retired files contain no executable code.
const app=read('app.html'),reg=read('assets/clean-page-registry.js'),ui=read('assets/portal-ui-runtime.js');
for(const retired of ['assets/overlay.js','assets/edition1-overlay-manager.js']){
 assert(!app.includes(retired)&&!reg.includes(retired),'Retired overlay must not be loaded');
 if(fs.existsSync(retired))assert(!read(retired).replace(/\/\*[\s\S]*?\*\//g,'').trim(),'Retired module has executable code');
}
const sandbox2={window:{},document:{readyState:'loading',addEventListener(){},body:{}},MutationObserver:class{observe(){}},URLSearchParams,location:{search:''}};
vm.createContext(sandbox2);vm.runInContext(ui,sandbox2);
const nativeParent={},body=sandbox2.document.body;let moved=0;
body.appendChild=el=>{moved++;el.parentElement=body};
function node(native,id){
 const set=new Set();const attrs=new Map();return {nodeType:1,id,parentElement:nativeParent,isConnected:true,matches:s=>native?s==='dialog':s.includes('.modal-backdrop'),closest:()=>null,classList:{contains:x=>set.has(x),add:x=>set.add(x),remove:x=>set.delete(x)},querySelector:()=>null,getAttribute:x=>attrs.get(x)||null,setAttribute:(k,v)=>attrs.set(k,v),hasAttribute:k=>attrs.has(k)};
}
const promote=sandbox2.window.GEOverlayV30.promote,native=node(true,'gxCost'),legacy=node(false,'other'),master=node(false,'geGlobalRefModal');
promote(native);promote(master);promote(legacy);
assert.equal(native.parentElement,nativeParent);assert.equal(master.parentElement,nativeParent);
assert.equal(legacy.parentElement,body);assert.equal(moved,1);
assert(legacy.classList.contains('ge-viewport-overlay')&&!legacy.classList.contains('ge-portal-overlay'));
assert(!native.classList.contains('ge-viewport-overlay'));
const pageOverlay=node(false,'pageOverlay');pageOverlay.closest=s=>s==='#cleanPageOutlet'?{}:null;
pageOverlay.remove=()=>{pageOverlay.isConnected=false};
promote(pageOverlay);assert.equal(pageOverlay.parentElement,body);
sandbox2.window.GEOverlayV30.disposePage();
assert.equal(pageOverlay.isConnected,false);assert.equal(legacy.isConnected,true);
assert(app.includes('GEOverlayV30?.disposePage?.();outlet.innerHTML=def.html'));
const tableRuntime=read('assets/table-runtime.js'),presentation=read('assets/presentation-stabilization.js');
assert(tableRuntime.includes('function classifyTable(table)'));
assert(!presentation.includes('function classifyTable(')&&!presentation.includes('gx-table-standard'));
assert(tableRuntime.indexOf('if(manual){geTableActionCells')<tableRuntime.indexOf('  classifyTable(table);'));
assert.equal((ui.match(/new MutationObserver/g)||[]).length,1);
assert(!css.includes('!important')&&!shared.includes('!important'));
assert(css.includes('.gx-matrix-sheet>table{table-layout:auto'));
console.log('BUDGET_NETWORK_LAYOUT_OWNERSHIP_PASS native owner, legacy promotion, all dialog headers, footer, map order, common typography');
