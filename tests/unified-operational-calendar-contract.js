/* Unified Operational Calendar regression: schema, dates, scope, projection, routing, preservation. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const js=fs.readFileSync(path.join(root,'assets/calendar-unified.js'),'utf8');
const registry=fs.readFileSync(path.join(root,'assets/clean-page-registry.js'),'utf8');
const station=fs.readFileSync(path.join(root,'assets/station-360-integrations.js'),'utf8');
const history=fs.readFileSync(path.join(root,'HISTORY.md'),'utf8');
let pass=0;
function test(name,fn){fn();console.log('PASS',name);pass++}
function env(session={role:'Management'}){
 const state={
  documents:[
   {id:'fra-A',documentType:'FRA',stationCode:'DPS',documentNumber:'FRA-001',budgetYear:2027,utilizationEndDate:'2027-01-31'},
   {id:'fra-B',category:'FRA',stationCode:'DPS',documentNumber:'FRA-002',budgetYear:2027,utilizationEndDate:'2027-01-31'},
   {id:'fra-only-year',documentType:'FRA',stationCode:'DPS',budgetYear:2028},
   {id:'fra-pks-date',documentType:'FRA',stationCode:'CGK',effectiveTo:'2027-12-31',budgetYear:2027},
   {id:'pks-A',documentType:'PKS',stationCode:'DPS',documentNumber:'PKS-A',effectiveTo:'2027-09-30'}
  ],
  lounges:[{id:'l-1',stationCode:'CGK',agreementNumber:'AGR-1',contractEnd:'2027-11-30'}],
  financialBudgets:[{id:'b-1',stationCode:'DPS',reviewDueDate:'2027-05-15'}],
  monitoringAssessments:[{id:'m-1',stationCode:'DPS',scheduledDate:'2027-06-01'}],
  stationMaterials:[{id:'e-1',stationCode:'DPS',inspectionDueDate:'2027-10-20'}]
 };
 const mockWindow={GEStore:{get:()=>state},gxGetSession:()=>session,geCalAllEventsV2533:()=>[{id:'init-1',title:'Existing Initiative',eventType:'initiative',date:'2027-12-01'}]};
 const mockDocument={readyState:'loading',addEventListener:()=>{},getElementById:()=>null,querySelector:()=>null};
 const ctx={window:mockWindow,document:mockDocument,console,location:{search:''},Date,URLSearchParams,encodeURIComponent,Set,Array};
 vm.runInNewContext(js,ctx,{filename:'calendar-unified.js'});
 return {data:state,api:mockWindow.GEUnifiedCalendar,events:()=>[...mockWindow.geCalAllEventsV2533(),...mockWindow.GEUnifiedCalendar.projectEvents()]};
}
test('FRA expiry uses utilization date not PKS end or fiscal year',()=>{
 const e=env().events().filter(r=>r.eventType==='fra');assert.equal(e.length,2);assert(e.every(r=>r.date==='2027-01-31'));
});
test('Same station and month supports multiple FRA records',()=>{
 const e=env().events().filter(r=>r.eventType==='fra');assert.notEqual(e[0].id,e[1].id);assert(e.every(x=>x.airport==='DPS'));
});
test('Agreements and monitoring / budget / equipment are distinct category events',()=>{
 const e=env().events();for(const t of ['agreement','budget','monitoring','equipment'])assert(e.some(x=>x.eventType===t));
});
test('Existing Initiative is preserved without duplication',()=>{assert.equal(env().events().filter(x=>x.id==='init-1').length,1)});
test('Branch Office event projection is restricted to assigned station',()=>{
 const e=env({role:'Branch Office',assignedStations:['DPS']}).events();assert(e.filter(x=>x.id.startsWith('unified:')).every(x=>x.airport==='DPS'));
});
test('Date parser validates ISO and DD/MM/YYYY without guessing',()=>{
 const {api}=env();assert.equal(api.isoDate('2027-02-29'),'');assert.equal(api.isoDate('31/01/2027'),'2027-01-31');assert.equal(api.isoDate('2027'),'');
});
test('Calendar and Station 360 use existing routes and no new collection writes',()=>{
 assert(registry.includes('assets/calendar-unified.js'));
 assert(station.includes('app.html?page=calendar&amp;station='));
 assert(!/saveRecord|deleteRecord|localStorage\.setItem/.test(js));
});
test('No forbidden CSS overrides and one HISTORY',()=>{
 const css=fs.readFileSync(path.join(root,'assets/portal.css'),'utf8');assert(!css.includes('.ge-unified-quarter-grid!important'));
 assert(history.includes('Unified Operational Calendar'));
});
console.log(`${pass} unified calendar contract checks passed`);
