'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..');
const station=fs.readFileSync(path.join(root,'assets/station-360-integrations.js'),'utf8');
const calendar=fs.readFileSync(path.join(root,'assets/calendar-unified.js'),'utf8');
const backend=fs.readFileSync(path.join(root,'netlify/functions/station-360-update.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/portal.css'),'utf8');
const ctx={window:{},console};vm.runInNewContext(fs.readFileSync(path.join(root,'assets/clean-page-registry.js'),'utf8'),ctx);
const registry=ctx.window.GE_PAGE_REGISTRY;
const page=registry['station-360'];
let n=0;function test(name,fn){fn();console.log('PASS',name);n++}
test('Station 360 original sections preserved',()=>{
 for(const token of ['id="station"','id="content"','r70StationSummary','Required → Current','assets/station-360.js','assets/station-requirement-summary.js'])assert((page.html+page.scripts.map(x=>x.src||x.code||'').join(' ')).includes(token),token);
});
test('Integrated Station 360 is additive and loaded only once',()=>{
 assert.equal(page.scripts.filter(s=>s.src==='assets/station-360-integrations.js').length,1);
 assert(page.html.includes('geStation360Integrations'));
});
test('BO pages preserved, original planning writer untouched',()=>{
 for(const p of ['service-provider','station-resources','planning-documents-hub','capability-classification','monitoring-assessment','budget-cost'])assert(registry[p],p);
});
test('Station 360 role editing has explicit HO Admin and Superadmin only',()=>{
 assert(station.includes("['head office','ge team','ground experience team'].includes(role)&&level==='admin'"));
 assert(!station.includes("level==='editor'"));
});
test('FRA uses canonical documents and restricted update gateway',()=>{
 assert(station.includes("coreKeys=['documents'"));
 assert(station.includes("writeThrough('documents'"));
 assert(station.includes('/api/station-360-update'));
 assert(!station.includes("GEStore.saveRecord('documents'"));
});
test('Station 360 read-only finance remains owned by Budget & Financial',()=>{
 assert(station.includes('app.html?page=budget-cost'));assert(!station.includes("saveRecord('financialBudgets'"));
});
test('Multi-period FRA and agreement registers are distinct and no synthetic expiry',()=>{
 for(const token of ['All Periods','Single Year','Year Range','inPeriod(x,\'agreement\')','utilizationStartDate','utilizationEndDate'])assert(station.includes(token),token);
 assert(calendar.includes('no fabricated end-of-fiscal-year expiry'));
});
test('People, equipment, sky priority, capability, monitoring read from canonical records',()=>{
 for(const token of ['personnel','stationMaterials','skyPriority','stationCapabilities','monitoringAssessments'])assert(station.includes("domainRows('"+token+"'"),token);
});
test('Server operation restricts collection & mutable fields and protects FRA status',()=>{
 for(const token of ['HO_ADMIN_ONLY','FIELD_NOT_ALLOWED','STATION_MISMATCH','LOCKED_FRA','FRA_WORKFLOW_LOCKED','INVALID_PERIOD','changedFields'])assert(backend.includes(token),token);
 assert(!backend.includes('localStorage'));
});
test('Calendar quarter and station deep link integrate without replacing old calendar',()=>{
 assert(registry.calendar.scripts.some(x=>x.src==='assets/calendar-unified.js'));
 assert(calendar.includes('ge-unified-quarter-grid'));
 assert(station.includes('app.html?page=calendar&amp;station='));
});
test('No forbidden overrides added to new component rules',()=>{
 assert(css.includes('.ge360-period-controls'));
 assert(!css.slice(css.indexOf('/* Integrated Station 360 canonical period filter */')).includes('!important'));
});
console.log(`STATION_360_INTEGRATED_CONTRACT_PASS checks=${n}`);
