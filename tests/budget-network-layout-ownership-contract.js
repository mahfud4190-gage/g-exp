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
assert(css.includes('.ge-network-management:not(.gx-focus) .gx-sheet{max-height:none;overflow:visible;'));
assert(css.includes('.gx-sheet table{overflow:visible;'));
assert(css.includes('.gx-dialog:not([open]){display:none}'));
assert(css.includes('.gx-dialog-footer{flex:0 0 auto;display:flex'));
assert(css.includes('padding:16px 24px;border-top:1px solid'));
assert(css.includes('.gx-dialog-head{flex:0 0 auto;'));
assert(css.includes('font-size:14px;font-weight:600;min-width:0'));
assert(css.includes('font-size:13px;font-weight:400;line-height:1.4'));
const changedCss=css.slice(css.indexOf('/* Network Management Control — single scoped layout contract.'));
assert(!changedCss.includes('!important'));
// Exercise the actual two overlay controllers, not merely a grep for a guard.
for(const file of ['assets/edition1-overlay-manager.js','assets/overlay.js']){
 const parent={};let moved=0;let decorated=0;
 const native={nodeType:1,id:'gxCost',parentElement:parent,matches:s=>s==='dialog.gx-dialog'||s.includes('dialog[open]'),closest:()=>null,classList:{contains:()=>false,add:()=>decorated++},querySelector:()=>null,getAttribute:()=>null,setAttribute:()=>decorated++};
 const legacy={...native,id:'legacy',matches:s=>s!=='dialog.gx-dialog',classList:{contains:()=>true,add:()=>{}},setAttribute:()=>{}};
 const doc={readyState:'complete',querySelectorAll:()=>[native,legacy],documentElement:{classList:{toggle(){}}},body:{dataset:{},style:{},classList:{toggle(){},contains(){return false}},appendChild(el){if(el===native)throw Error('Native dialog moved');el.parentElement=this;moved++}},addEventListener(){}};
 const ctx={document:doc,window:{},MutationObserver:class{observe(){}}};vm.createContext(ctx);
 vm.runInContext(read(file),ctx);
 assert.equal(native.parentElement,parent,'Native dialog must remain inside its owning page: '+file);
 assert.equal(decorated,0,'Native dialog must not be managed as legacy overlay');
 assert.equal(moved,1,'Unrelated legacy overlay should still be promoted');
}
console.log('BUDGET_NETWORK_LAYOUT_OWNERSHIP_PASS all eight dialog headers, footer, native ownership, map order, one list, scoped density, legacy promotion');
