'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../assets/gexp-lounge-planning-core.js');
assert.equal(C.visitors({method:'Source',sourceVisitors:null}).visitors,null,'Unknown historical figures must stay null');
assert.equal(C.visitors({method:'Manual',manualVisitors:100,buffer:.1}).visitors,100,'Manual input is not silently buffered');
assert.equal(C.visitors({method:'Historical',historicalVisitors:100,growth:.05,buffer:.1}).visitors,115.50000000000001);
assert.equal(C.visitors({method:'Flight-based',flights:10,businessSeats:10,slf:.8,businessUtilization:.5,platinumPerFlight:1,elitePlusPerFlight:2,otherPerFlight:1,loyaltyUtilization:.5,buffer:0}).visitors,60);
assert(Math.abs(C.tariff({existing:100,escalation:.05,additionalTax:.11}).rate-116.55)<1e-10);
assert.equal(C.tariff({existing:100,escalation:null,additionalTax:0}).rate,null,'Missing escalation cannot become zero');
assert.equal(C.reconcile({requirement:1000,existingFRA:300,approvedFRA:600,approvedBudget:800,actual:null}).remainingBudget,null);
assert.equal(C.reconcile({requirement:1000,existingFRA:300,approvedFRA:600}).newFRARequirement,700);
assert.equal(C.monthly(120,10).length,12);
assert.equal(C.invalidStation('HND/NRT'),true);
const registry=fs.readFileSync('assets/clean-page-registry.js','utf8'),ui=fs.readFileSync('assets/gexp-lounge-planning-ui.js','utf8');
const context={window:{}};vm.runInNewContext(registry,context,{timeout:2000});
for(const name of ['lounge-list','budget-cost']){
 const p=context.window.GE_PAGE_REGISTRY[name];assert(p.html.includes('gexpLoungePlanning'));
 for(const src of ['assets/xlsx.full.min.js','assets/gexp-lounge-planning-core.js','assets/gexp-lounge-planning-ui.js'])assert(p.scripts.some(x=>x.src===src),name+' must load '+src);
}
assert(ui.includes("GEBudgetCost.save('forecasts'"),'Draft forecasts must use canonical financial write route');
assert(!ui.includes("GEBudgetCost.save('budgets'"),'Lounge planning must not mutate budget approval');
assert(!ui.includes("saveRecord('documents'"),'FRA import must not fabricate approval');
assert(ui.includes('sourceHash')&&ui.includes('Need Validation')&&ui.includes('Confirm Selected Draft Forecasts'));
console.log('LOUNGE_VISITOR_BUDGET_INTEGRATION_CONTRACT_PASS');
