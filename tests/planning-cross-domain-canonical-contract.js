'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('assets/planning-domains.js','utf8');
const start=source.indexOf('const AGREEMENT_ACTIONS='),end=source.indexOf('const persistPlanningDomains=',start);
assert(start>=0&&end>start,'Shared lineage helpers must exist');
const collections=['lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials'];
const data=Object.fromEntries(collections.map(name=>[name,[
 {id:`${name}-old`,station:'CGK',stationCode:'CGK',documentNumber:'AGR-1',agreement:'AGR-1',startDate:'2024-01-01',endDate:'2027-12-31',recordStatus:'Published',priceSchedules:[{price:100,currency:'IDR',priceBasis:'pax',effectiveFrom:'2024-01-01',effectiveTo:'2027-12-31'}]},
 {id:`${name}-new`,station:'CGK',stationCode:'CGK',documentNumber:'AGR-2',agreement:'AGR-2',startDate:'2026-11-01',endDate:'2029-12-31',recordStatus:'Draft',agreementAction:'renewal',supersedesId:`${name}-old`,serviceRecordId:`${name}-old`,priceSchedules:[{price:120,currency:'IDR',priceBasis:'pax',effectiveFrom:'2026-11-01',effectiveTo:'2029-12-31'}]}
]]));
const sandbox={state:data,Date,arr:x=>Array.isArray(x)?x:[],station:x=>x.station||x.stationCode||'',lifecycleStatus:()=>'',E:x=>String(x)};
vm.runInNewContext(source.slice(start,end)+'\nthis.api={agreementCapable,agreementRoot,agreementFamily,agreementStatus,currentRateSummary,agreementDocStatus,documentStatusOptions};',sandbox);
const api=sandbox.api;
for(const name of collections){
 const [old,rev]=data[name];
 assert(api.agreementCapable(name,old),`Agreement support: ${name}`);
 assert.equal(api.agreementRoot(rev,name),`${name}-old`);
 assert.equal(api.agreementFamily(rev,name).length,2);
 assert.notEqual(api.agreementStatus(old,name),'Superseded','Draft successor must not replace predecessor');
 assert.equal(api.agreementStatus(rev,name),'Pending Publication','Draft agreement must not be shown as active');
 rev.recordStatus='Published';
 assert.equal(api.agreementStatus(old,name),'Superseded');
 assert.equal(old.priceSchedules[0].price,100,'Prior tariff unchanged');
}
assert.equal(api.agreementDocStatus({documentStatus:'Aktif'}),'Legacy Status — Review Required');
assert(api.documentStatusOptions('Aktif').includes('value="Aktif"'), 'Legacy document status must survive an ordinary Edit');
assert(!api.agreementCapable('documents',{documentNumber:'REF-1'}),'Non-service document is not an agreement');
assert(!api.agreementCapable('stationMaterials',{}),'Uncontracted material is not forced into agreement lifecycle');
assert(!source.includes('prior.supersededBy=base.id'),'Legacy predecessor mutation must not be present');
assert(!source.includes('id="planAgreementAction"'),'Agreement action is not editable in the basic form');
assert(!source.includes('id="planSupersedesId"'),'Predecessor is not editable in the basic form');
assert(source.includes('data-create-agreement="${act}"'),'Revision action is reached from Details');
assert(source.includes('target.priceScheduleHistory=[...arr(r.priceScheduleHistory)'),'All agreement price changes maintain previous rates');
assert(source.includes('agreementCapable(x.collection,x.row)?agreementStatus'),'Cards and tables use shared agreement status');
assert(source.includes('if(agreementCapable(x.collection,r)){'),'Details reuse canonical history for all covered domains');
assert(source.includes('if(createRevision&&selectedStations.length!==1)'),'Revision has a single-station boundary');
assert(!source.includes('target.status=docStatus;if(collection'), 'Document status must not impersonate service status');
console.log('PLANNING_CROSS_DOMAIN_CANONICAL_CONTRACT_PASS');
