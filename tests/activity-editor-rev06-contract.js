'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
const runtime=read('assets/edition1-business-runtime.js'),registry=read('assets/clean-page-registry.js'),boot=read('assets/edition1-page-boot.js');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(registry,ctx);
const html=ctx.window.GE_PAGE_REGISTRY.calendar.html;
const modal=html.slice(html.indexOf('id="geV251EventModal"'));
const must=['geV251EventCategory','geCalActivityTypeV2535','geCalInitiativeV2535','geCalJourneyEditV2535','geCalTouchEditV2535','geActivityProgress','geCalSaveActivityBtnV2535'];
for(const id of must) assert.equal((modal.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id+' must exist exactly once');
for(const id of ['geV251EventTouchpointR2','geV252ActivityType','geV252JourneyScopes','geV252Touchpoints','geCalProjectFieldsV2533','geCalProjectFieldsV2535','geCalRealV2535'])assert(!modal.includes(id),id+' is retired');
assert.match(modal,/<select id="geV251EventCategory">/);
assert(!modal.includes('<datalist'));assert(!modal.includes('multiple size='));
for(const id of ['geCalJourneyEditV2535','geCalTouchEditV2535'])assert.match(modal,new RegExp('<div id="'+id+'" class="ge-picker-r11"'));
assert(!runtime.includes('geUpgradeCalendarModalV252'));assert(!boot.includes('geUpgradeCalendarModalV252'));assert(!runtime.includes('geCalProjectFieldsV2533'));
assert(runtime.includes("window.GEFormPicker={mount:picker,values:picked}"));
assert(runtime.includes("window.GEFormPicker.values('geCalJourneyEditV2535')"));
assert(runtime.includes("window.GEFormPicker.values('geCalTouchEditV2535')"));
// Exercise real shared picker event functions in a lightweight DOM test double.
const node=()=>({hidden:false,checked:false,value:'',dataset:{},style:{},attrs:{},classList:{_open:false,contains(){return this._open},add(){this._open=true},remove(){this._open=false},toggle(){this._open=!this._open}},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},focus(){}});
function pickerRoot(){
 const root=node(),trigger=node(),pop=node(),search=node(),all=node(),summary=node(),clear=node(),cancel=node(),ok=node();
 const allLabel=node();allLabel.hasAttribute=k=>k==='data-all-option';let options=[],labels=[];
 root.querySelector=sel=>({'.ge-picker-field':trigger,'.ge-picker-pop':pop,'.ge-picker-search':search,'[data-all-option] input':all,'[data-picker-clear]':clear,'[data-picker-cancel]':cancel,'[data-picker-ok]':ok}[sel]);
 root.querySelectorAll=sel=>sel==='.ge-picker-options input[type="checkbox"]'?[all,...options]:sel==='.ge-picker-options label'?[allLabel,...labels]:[];
 trigger.querySelector=()=>summary;all.value='__ALL__';
 Object.defineProperty(root,'innerHTML',{set(html){root.markup=html;options=[...html.matchAll(/<input type="checkbox" value="([^"]+)"([^>]*)>/g)].filter(m=>m[1]!=='__ALL__').map(m=>Object.assign(node(),{value:m[1],checked:m[2].includes('checked')}));labels=options.map(o=>Object.assign(node(),{dataset:{label:o.value.toLowerCase()},hasAttribute:()=>false}));}});
 return {root,trigger,pop,search,all,summary,clear,cancel,ok,options:()=>options,labels:()=>labels};
}
const journey=pickerRoot(),touch=pickerRoot(),fixtures={journey:journey.root,touch:touch.root};
const sb={window:{},document:{getElementById:id=>fixtures[id],querySelectorAll:()=>[]},setTimeout:f=>f()};
vm.createContext(sb);
vm.runInContext("const arr=v=>Array.isArray(v)?v:String(v||'').split(/[|,;]/).map(x=>x.trim()).filter(Boolean);const esc=v=>String(v);"+runtime.slice(runtime.indexOf('function picker(id,items'),runtime.indexOf('/* Historical PIC source label')) ,sb);
const picker=sb.window.GEFormPicker;
const choose=(f,v)=>{const x=f.options().find(o=>o.value===v);x.checked=true;x.onchange()};
picker.mount('journey',['Pre-Flight','Post-Flight','Not related'],['Pre-Flight'],{exclusive:'Not related',display:v=>v});
journey.trigger.onclick();choose(journey,'Post-Flight');journey.ok.onclick();assert.equal(picker.values('journey').join('|'),'Pre-Flight|Post-Flight');
journey.trigger.onclick();choose(journey,'Not related');assert(journey.options().find(o=>o.value==='Not related').checked);assert.equal(journey.options().filter(o=>o.checked).length,1);journey.cancel.onclick();
journey.trigger.onclick();assert.equal(journey.options().filter(o=>o.checked).map(o=>o.value).join('|'),'Pre-Flight|Post-Flight');journey.all.checked=true;journey.all.onchange();assert(!journey.options().find(o=>o.value==='Not related').checked);journey.ok.onclick();assert.equal(picker.values('journey').length,2);
picker.mount('touch',['Lounge','Check-in Counter','Boarding Gate'],[]);touch.trigger.onclick();choose(touch,'Lounge');choose(touch,'Boarding Gate');touch.ok.onclick();assert.equal(picker.values('touch').join('|'),'Lounge|Boarding Gate');
touch.trigger.onclick();touch.search.value='lounge';touch.search.oninput();assert(touch.labels().find(l=>l.dataset.label==='boarding gate').hidden);touch.clear.onclick();touch.ok.onclick();assert.equal(picker.values('touch').length,0);
// Existing source fields must remain, output and execution progress are separate, compatibility real is not a second input.
assert(runtime.includes("executionProgress:optionalNumber('geActivityProgress')"));
assert(runtime.includes("outputActual:optionalNumber('geActivityActual')"));
assert(runtime.includes("await window.GEStore.saveRecord('events',old?'UPDATE':'CREATE',obj.id,obj)"));
// Execute the actual canonical save function against a mock store; no Firebase writes.
(async()=>{
 const fieldIds=[...modal.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);const fields=Object.fromEntries(fieldIds.map(id=>[id,Object.assign(node(),{checkValidity:()=>true})]));
 fields.geV251EventModal=node();fields.geV251EventModal.classList.add();
 const values={geV251EventTitle:'Training pilot',geV251EventDate:'2027-01-03',geV251EventAirport:'DPS',geV251EventCategory:'Training',geCalActivityTypeV2535:'standalone',geActivityProgress:'75',geActivityUnit:'Participants',geActivityTarget:'100',geActivityActual:'80'};
 for(const [id,v] of Object.entries(values))fields[id].value=v;
 const saved=[],alerts=[],data={events:[],airports:[{code:'DPS'}]},selection={geCalJourneyEditV2535:['Pre-Flight','Post-Flight'],geCalTouchEditV2535:['Lounge','Boarding Gate']};
 const context={data,crypto:{randomUUID:()=> 'activity-test'},alert:x=>alerts.push(x),document:{getElementById:id=>fields[id],querySelector:()=>null},window:{GEFormPicker:{values:id=>selection[id]},GEStore:{saveRecord:async(...arg)=>saved.push(arg)},geSetCalendarWorkspace(){}},geCalBuildFiltersV2533(){}};
 vm.createContext(context);vm.runInContext("const GE_NO_JOURNEY='Tidak Terkait Journey';function geCalElV2535(id){return document.getElementById(id)}"+runtime.slice(runtime.indexOf('async function geCalSaveActivityV2535()'),runtime.indexOf('async function geCalDeleteActivityV2535()'))+';this.save=geCalSaveActivityV2535;',context);
 await context.save();assert.equal(saved.length,1);assert.equal(saved[0][0],'events');assert.equal(saved[0][1],'CREATE');const row=saved[0][3];assert.equal(row.category,'Training');assert.equal(row.journeyScopes.join('|'),'Pre-Flight|Post-Flight');assert.equal(row.touchpoints.join('|'),'Lounge|Boarding Gate');assert.equal(row.executionProgress,75);assert.equal(row.outputActual,80);
 data.events.push({...row,id:'activity-test'});fields.geV251EventIdR2.value='activity-test';fields.geActivityProgress.value='90';await context.save();assert.equal(saved[1][1],'UPDATE');assert.equal(saved[1][3].real,90);assert.equal(saved[1][3].executionProgress,90);
 selection.geCalJourneyEditV2535=['Tidak Terkait Journey','Pre-Flight'];await context.save();assert.equal(saved.length,2);assert(alerts.length);
 console.log('REV06_ACTIVITY_EDITOR_CONTRACT_PASS single registry owner, standard select, shared multi-picker, apply/cancel, search, exclusive scope, actual create/update payload');
})().catch(e=>{console.error(e);process.exitCode=1});
