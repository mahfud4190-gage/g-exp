'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const load=p=>fs.readFileSync(p,'utf8');
const sandbox={window:{},console,Date,Set,Map,Object,Number,String,URLSearchParams};
vm.createContext(sandbox);
vm.runInContext(load('assets/clean-page-registry.js'),sandbox);
const pages=sandbox.window.GE_PAGE_REGISTRY;
const budget=pages['budget-cost'];
for(const id of ['gxSingle','gxCost','gxActual','gxBulk','gxWorkbook','gxLounge','gxRelationships','gxWorksheet']){
 assert(budget.html.includes('id="'+id+'"'));
 assert(budget.html.match(new RegExp('<dialog[^>]+id="'+id+'"')),'Authoring belongs in a modal: '+id);
}
assert(budget.html.indexOf('id="register"')<budget.html.indexOf('id="bName"'));
assert(budget.scripts.findIndex(s=>s.src==='assets/edition1-store.js')<budget.scripts.findIndex(s=>s.src==='assets/budget-cost.js'));
assert(budget.scripts.some(s=>s.code?.includes('GEFinanceMount')));
assert(pages.inisiatif.html.includes('initiativeWorkProgramRegister'));
const ui=load('assets/gexp-financial-ui.js');
assert(!ui.includes('refreshBulkStationOptions'));
const start=ui.indexOf('function reviewBudgetRows('),end=ui.indexOf("$('bStation').addEventListener",start);
assert(start>=0&&end>start);
vm.runInContext(ui.slice(start,end)+'\nthis.review=reviewBudgetRows;',sandbox);
const common={year:'2027',domain:'LOUNGE',currency:'IDR',costElement:'5504041',name:'Lounge',status:'Proposed'};
const rows=[{station:'AMQ',proposed:'120000',name:'',center:'A'}, {station:'DPS',proposed:'0',name:'',center:'B'}, {station:'CGK',proposed:'',name:'',center:''}];
const allowed=new Set(['AMQ','DPS','CGK']);
const review=(list,shared=common,existing=[])=>sandbox.review(list,shared,existing,allowed);
const good=review(rows);
assert.equal(good[0].data.proposedAmount,120000);assert.equal(good[1].data.proposedAmount,0);
assert.equal(good[2].data,undefined);
assert(!Object.hasOwn(good[0].data,'approvedAmount'));
assert(!Object.hasOwn(good[0].data,'revisedApprovedAmount'));
assert.equal(good[1].data.ownerType,'BO');
assert.equal(review([rows[0],rows[0]])[0].error,'Duplicate row');
assert.equal(review([rows[0]],common,[good[0].data])[0].error,'Already in register');
assert.equal(review([{...rows[0],station:'XYZ'}])[0].error,'Invalid BO');
assert.equal(review([{...rows[0],proposed:'10,000'}])[0].data.proposedAmount,10000);
assert.equal(review([{...rows[0],proposed:'10,00'}])[0].error,'Check amount');
assert.equal(review([{...rows[0],proposed:''}])[0].error,'Check amount');
assert.equal(review([{...rows[0],proposed:''}],{...common,status:'Draft'})[0].data.proposedAmount,null);
const network=load('assets/network-control.js');
const e=network.lastIndexOf('})();');
assert(e>0);
const role={role:'Head Office',accessLevel:'Admin'};
const data={airports:[{code:'AMQ',region:'East'},{code:'DPS',region:'West'},{code:'CGK',region:'West'}],documents:[
 {id:'f1',stationCode:'AMQ',type:'FRA',title:'Draft FRA',documentNumber:'FRA-1',status:'Draft',budgetYear:2027},
 {id:'f2',stationCode:'DPS',type:'FRA',title:'Approved FRA',documentNumber:'FRA-2',status:'Approved',budgetYear:2027},
 {id:'f3',stationCode:'DPS',type:'FRA',title:'Submitted FRA',documentNumber:'FRA-3',status:'Submitted',budgetYear:2027},
 {id:'f4',stationCode:'ZZZ',type:'FRA',title:'Unknown BO',status:'Draft'}
],lounges:[{id:'l1',station:'AMQ',agreement:'PKS-1',name:'Lounge',until:'2027-12-31'}],stationMaterials:[{id:'e1',stationCode:'DPS',name:'Wheelchair',quantity:0}],personnel:[{id:'p1',stations:['AMQ','DPS'],name:'Shared Staff',headcount:3}]};
sandbox.window.GEStore={get:()=>data};
sandbox.window.gxGetSession=()=>role;
vm.runInContext(network.slice(0,e)+'\nwindow.test={buildIndex,categoryRows,selectedRows,detailRows,editableFields,payloadFor,compactCell,permitted,isEditor,state};\n'+network.slice(e),sandbox);
const n=sandbox.window.test;n.buildIndex();
assert.equal(n.selectedRows().join(','),'AMQ,CGK,DPS');
assert.match(n.detailRows('CGK',true),/No records in this period/);
assert.match(n.detailRows('AMQ',true),/PKS-1/);
assert.match(n.compactCell('agreement','AMQ'),/Need Validation/);assert.match(n.compactCell('agreement','AMQ'),/2027-12-31/);
n.state.region='West';assert.equal(n.selectedRows().join(','),'CGK,DPS');n.state.region='all';
n.state.period='single';n.state.from=2028;assert.equal(n.categoryRows('fra','AMQ').length,0);n.state.period='all';
assert.equal(n.categoryRows('fra','DPS').length,2);
const draft=n.categoryRows('fra','AMQ')[0],approved=n.categoryRows('fra','DPS')[0],submitted=n.categoryRows('fra','DPS')[1];
assert(n.editableFields(draft).title);
assert.equal(Object.keys(n.editableFields(approved)).length,0);
assert.equal(n.editableFields(submitted).utilizationEndDate,undefined);
assert.equal(Object.keys(n.editableFields(n.categoryRows('personnel','AMQ')[0])).length,0);
const eq=n.categoryRows('equipment','DPS')[0];
assert.equal(n.payloadFor({x:eq,changes:{quantity:'0'}}).changes.quantity,0);
assert.throws(()=>n.payloadFor({x:eq,changes:{quantity:''}}),/whole number/);
assert.throws(()=>n.payloadFor({x:draft,changes:{budgetAmount:'9'}}),/locked/);
role.accessLevel='Viewer';assert(!n.isEditor());assert.equal(Object.keys(n.editableFields(draft)).length,0);assert(!n.detailRows('AMQ',false).includes('data-edit='));
role.role='Branch Office';assert(!n.permitted());
console.log('BUDGET_NETWORK_RUNTIME_PASS register-first, modal hosts, scoped batch data, duplicates, missing vs zero, all-BO roster, period, role and record locks');
