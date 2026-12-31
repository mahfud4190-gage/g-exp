'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {prepareProjectSchedule,scheduleVector,recordSourceProjectSchedule}=require('../netlify/functions/activity-plan-history');
const actor={id:'ho-actual',name:'HO Admin',role:'Admin',username:'ho'};
const original={name:'Annual training',startDate:'2027-01-01',endDate:'2027-03-31',dueDate:'2027-04-05',workflow:[{title:'Prepare',dueDate:'2027-02-01',status:'Planned'},{title:'Deliver',startDate:'2027-03-01',endDate:'2027-03-05',status:'Planned'}]};
const req={kind:'Milestone',index:0,expectedRevision:0,expectedSchedule:scheduleVector(original),startDate:'',endDate:'2027-02-03',reason:'Trainer availability'};
const moved=prepareProjectSchedule(original,req,actor);
assert.equal(moved.patch.workflow[0].dueDate,'2027-02-03');assert.equal(moved.patch.workflow[0].startDate,undefined);assert.equal(moved.entry.actorId,'ho-actual');assert.equal(moved.entry.reason,req.reason);assert.equal(moved.patch.projectPlanBaseline.milestones[0].end,'2027-02-01');
assert.throws(()=>prepareProjectSchedule(original,{...req,reason:''},actor),{code:'PLAN_REASON_REQUIRED'});
assert.throws(()=>prepareProjectSchedule({...original,...moved.patch},req,actor),{code:'PLAN_CONFLICT'});
assert.throws(()=>prepareProjectSchedule(original,{...req,endDate:'2027-04-01'},actor),{code:'PLAN_DEPENDENCY_CONFLICT'});
assert.throws(()=>prepareProjectSchedule(original,{...req,startDate:'2027-02-01'},actor),{code:'PLAN_RANGE_INVALID'});
const movedParent=prepareProjectSchedule(original,{...req,kind:'Initiative',startDate:'2027-01-01',endDate:'2027-04-02'},actor);assert.equal(movedParent.patch.endDate,'2027-04-02');assert.equal(movedParent.patch.dueDate,undefined);
const edited=recordSourceProjectSchedule({...original,...moved.patch},{endDate:'2027-04-02',projectPlanHistory:[]},actor);assert.equal(edited.patch.projectPlanRevision,2);assert.equal(edited.patch.projectPlanHistory.length,2);
const runtime=fs.readFileSync('assets/edition1-business-runtime.js','utf8');
const tabs=['General','Scope','Schedule','Output','Resources','Documents','History'].map(t=>({dataset:{activityTab:t},classList:{toggle(k,v){this.active=v}},setAttribute(k,v){this[k]=v}}));
const panels=tabs.map(t=>({dataset:{activityPanel:t.dataset.activityTab}}));
const metric={};let metrics=0;
const modal={querySelectorAll:s=>s==='[data-activity-tab]'?tabs:panels,querySelector:()=>metric};
const sandbox={geCalElV2535:()=>modal,geAddActivityMetric:()=>metrics++};vm.createContext(sandbox);
vm.runInContext(runtime.slice(runtime.indexOf('function geActivityTab('),runtime.indexOf('function geActivityOptions('))+';geBindActivityTabs(geCalElV2535());',sandbox);
for(const t of tabs){t.onclick();assert.equal(panels.filter(p=>!p.hidden).length,1);assert.equal(panels.find(p=>!p.hidden).dataset.activityPanel,t.dataset.activityTab);assert.equal(t['aria-selected'],'true')}
metric.onclick();assert.equal(metrics,1);
const planner={Date,geActivityCategory:e=>e.category,geCalEscV2533:v=>String(v),window:{geCalendarOpenMonthR30(){},geCalOpenDetailV2533(){}},geCalShowListV2533(){}};
vm.createContext(planner);vm.runInContext(runtime.slice(runtime.indexOf('function gePlannerISO('),runtime.indexOf('function geCalRenderV2533(){',runtime.indexOf('function gePlannerISO(')))+';this.month=gePlannerMonthRows;this.annual=gePlannerAnnual;',planner);
const events=[{id:'a',eventType:'manual',title:'Lounge Training',category:'Training',date:'2026-12-28',startDate:'2026-12-28',endDate:'2027-01-03'},{id:'b',title:'Decoration',date:'2027-01-12',category:'Decoration'},...Array.from({length:4},(_,i)=>({id:'x'+i,title:'Other '+i,date:'2027-01-15',category:'Thematic'}))];
assert.equal(planner.month(events,2027,0).length,6);assert.equal(planner.month(events,2027,1).length,0);
let grid={querySelectorAll:()=>[]};planner.annual(grid,events,2027,'year');assert.equal((grid.innerHTML.match(/class="calendar-year-month"/g)||[]).length,12);assert(grid.innerHTML.includes('Lounge Training'));assert(grid.innerHTML.includes('+2 more'));planner.annual(grid,events,2027,'quarter');assert.equal((grid.innerHTML.match(/class="ge-planner-quarter"/g)||[]).length,4);planner.annual(grid,events,2027,'timeline');assert(grid.innerHTML.includes('Training'));
const calls=[],handlers={},bar={dataset:{ganttId:'m-p-0',planPoint:'1',start:'2027-02-01',end:'2027-02-01',days:'100'},style:{left:'20%',width:'1%'},getBoundingClientRect:()=>({left:200,width:14}),parentElement:{getBoundingClientRect:()=>({width:1000})},classList:{add(){},remove(){}},addEventListener(k,v){handlers[k]=v}};
const drag={document:{querySelectorAll:s=>s==='[data-plan-move]'?[bar]:[]},window:{},geOpenGanttScheduleDraft:(...x)=>calls.push(x),setTimeout:()=>{}};
vm.createContext(drag);vm.runInContext(runtime.slice(runtime.indexOf('function geMoveActivityDates('),runtime.indexOf('function geOpenGanttScheduleDraft('))+runtime.slice(runtime.indexOf('function geBindGanttPlanDrag('),runtime.indexOf('function geBindGanttTooltipR17('))+';geBindGanttPlanDrag()',drag);
const event=x=>({button:0,clientX:x,pointerId:1,preventDefault(){}});
bar.onpointerdown(event(205));handlers.pointermove(event(235));handlers.pointerup(event(235));assert.equal(calls.length,1);assert.equal(calls[0][0],'m-p-0');assert.equal(calls[0][1].startDate,'');assert.equal(calls[0][1].endDate,'2027-02-04');assert.equal(bar.style.left,'20%');
bar.onpointerdown(event(205));handlers.pointermove(event(225));handlers.pointercancel(event(225));assert.equal(calls.length,1);
console.log('REV08_PASS: all seven tab clicks, add metric, planner overlap and 12 months, quarter/timeline, pointer-confirm proposal and cancel, milestone due-only, server actor, conflict and dependency validation');

// Rev09 — prevent the real cascade collision and test explicit resize handles,
// including intervals rendered narrower than the old 12px edge threshold.
const portal=fs.readFileSync('assets/portal.css','utf8'),canonical=fs.readFileSync('assets/global-ui-canonical.css','utf8'),shell=fs.readFileSync('assets/clean-shell.css','utf8');
assert(!/\.calendar-year-(month|grid)\b/.test(canonical+shell),'Annual layout must not be redefined by a later stylesheet');
const monthRule=portal.match(/\.calendar-year-month\{([^}]+)\}/)[1];
assert.match(monthRule,/display:flex;flex-direction:column/);
assert.match(monthRule,/border:0/);
const headerRule=portal.match(/\.ge-planner-month-head\{([^}]+)\}/)[1];
assert.match(headerRule,/flex:none/);assert.match(headerRule,/width:100%/);assert(!headerRule.includes('border-bottom'));
const eventRule=portal.match(/\.ge-planner-event\{([^}]+)\}/)[1];
assert.match(eventRule,/border:0/);assert(!eventRule.includes('border-left'));
planner.annual(grid,events,2027,'year');
const cards=[...grid.innerHTML.matchAll(/<section class="calendar-year-month">([\s\S]*?)<\/section>/g)];
assert.equal(cards.length,12);
for(let m=0;m<12;m++){
 const name=new Date(2027,m,1).toLocaleDateString('en-US',{month:'long'});
 assert(cards[m][1].startsWith('<button type="button" class="ge-planner-month-head"'));
 assert(cards[m][1].includes('<strong>'+name+'</strong>'));
 assert(cards[m][1].indexOf('ge-planner-month-head')<cards[m][1].indexOf('ge-planner-month-items'));
}
vm.runInContext(runtime.slice(runtime.indexOf('function geGanttPlanHandles('),runtime.indexOf('function geBindGanttPlanDrag(')),drag);
const handles=vm.runInContext("geGanttPlanHandles(10,0.7)",drag);
assert(handles.includes('data-plan-edge="start"'));assert(handles.includes('data-plan-edge="end"'));
assert(vm.runInContext("geGanttPlanHandles(0,0.7,'range')",drag).includes('data-gantt-anchor="range"'));
assert(portal.includes('.ge-plan-handle[data-plan-edge="start"]{top:0}'));
assert(portal.includes('.ge-plan-handle[data-plan-edge="end"]{bottom:0}'));
let spanCalled=0;
const narrow={...bar,dataset:{ganttId:'range',planPoint:'0',start:'2027-02-01',end:'2027-02-02',days:'400'},style:{left:'10%',width:'.7%'},getBoundingClientRect:()=>({left:100,width:7}),parentElement:{getBoundingClientRect:()=>({width:1000})},addEventListener(k,v){handlers[k]=v},setPointerCapture(){spanCalled++}};
drag.document.querySelectorAll=s=>s==='[data-plan-move]'?[narrow]:[];
drag.setTimeout=fn=>fn();vm.runInContext('geBindGanttPlanDrag()',drag);
function pointer(x,edge){return {...event(x),target:{closest:s=>s==='[data-plan-edge]'&&edge?{dataset:{planEdge:edge}}:null}}}
function resize(edge,px){const before=calls.length;narrow.onpointerdown(pointer(100,edge));handlers.pointermove(pointer(100+px));handlers.pointerup(pointer(100+px));assert.equal(calls.length,before+1);assert.equal(narrow.style.left,'10%');assert.equal(narrow.style.width,'.7%');return calls.at(-1)[1]}
let proposal=resize('end',10);assert.equal(proposal.startDate,'2027-02-01');assert.equal(proposal.endDate,'2027-02-06');
proposal=resize('start',-5);assert.equal(proposal.startDate,'2027-01-30');assert.equal(proposal.endDate,'2027-02-02');
proposal=resize('end',-10);assert.equal(proposal.startDate,'2027-02-01');assert.equal(proposal.endDate,'2027-02-01');
proposal=resize('start',10);assert.equal(proposal.startDate,'2027-02-02');assert.equal(proposal.endDate,'2027-02-02');
proposal=resize(null,10);assert.equal(proposal.startDate,'2027-02-05');assert.equal(proposal.endDate,'2027-02-06');
const beforeCancel=calls.length;narrow.onpointerdown(pointer(100,'end'));handlers.pointermove(pointer(110));handlers.pointercancel(pointer(110));assert.equal(calls.length,beforeCancel);
narrow.onpointerdown(pointer(100,'end'));handlers.pointermove(pointer(110));handlers.pointermove(pointer(100));handlers.pointerup(pointer(100));assert.equal(calls.length,beforeCancel);
narrow.onpointerdown(pointer(100,'start'));handlers.pointermove(pointer(90));handlers.lostpointercapture(pointer(90));assert.equal(calls.length,beforeCancel);assert(spanCalled>=8);
console.log('REV09_PASS: one planner CSS owner, 12 ordered headers, borderless cards, 7px bar start/end handles, extend/shorten/move, one-day floor, cancelled/zero/lost-pointer no proposal');
let allowEdit=true;
const renderCtx={Date,Math,esc:String,geScaleRangeR16:()=>({min:new Date('2027-01-01T00:00:00'),max:new Date('2027-12-31T00:00:00')}),geTimelineHeaderR16:()=>({cells:[{days:365,label:'2027',sub:''}]}),geGanttGroupedRows:r=>r,geGanttStateR16:{scale:'default',group:'hierarchy'},geGanttSortStateR13:{key:'title',dir:1},geDate:v=>v?new Date(v+'T00:00:00'):null,window:{geCalendarCanEdit:()=>allowEdit}};
vm.createContext(renderCtx);
vm.runInContext(runtime.slice(runtime.indexOf('function gantt(rows,tp)'),runtime.indexOf('function geMoveActivityDates('))+runtime.slice(runtime.indexOf('function geGanttPlanHandles('),runtime.indexOf('function geBindGanttPlanDrag(')),renderCtx);
const sample={id:'range',kind:'Activity',title:'Training',start:'2027-02-01',due:'2027-02-02',status:'Planned'};
const render=r=>renderCtx.gantt([r],'');
assert.equal((render(sample).match(/data-plan-edge=/g)||[]).length,2);
assert.equal((render({...sample,kind:'Milestone',start:''}).match(/data-plan-edge=/g)||[]).length,0);
assert.equal((render({...sample,status:'Completed'}).match(/data-plan-edge=/g)||[]).length,0);
allowEdit=false;assert.equal((render(sample).match(/data-plan-edge=/g)||[]).length,0);
console.log('REV09_RENDER_PASS: editable range renders two physical handles; due-only, closed and read-only records do not');

// Rev10: sibling grips receive their own captured pointer events, including a narrow bar.
const hEvents={};
const makeGrip=edge=>({dataset:{ganttAnchor:'range',planEdge:edge},style:{left:'10%'},addEventListener(k,v){hEvents[edge+':'+k]=v},setPointerCapture(){spanCalled++}});
const grips=[makeGrip('start'),makeGrip('end')];narrow.parentElement.querySelectorAll=()=>grips;
vm.runInContext('geBindGanttPlanDrag()',drag);
const oldCount=calls.length;
grips[1].onpointerdown(pointer(100));hEvents['end:pointermove'](pointer(110));hEvents['end:pointerup'](pointer(110));
assert.equal(calls.length,oldCount+1);assert.equal(calls.at(-1)[1].endDate,'2027-02-06');assert.equal(calls.at(-1)[1].startDate,'2027-02-01');
grips[0].onpointerdown(pointer(100));hEvents['start:pointermove'](pointer(95));hEvents['start:pointerup'](pointer(95));
assert.equal(calls.at(-1)[1].startDate,'2027-01-30');assert.equal(calls.at(-1)[1].endDate,'2027-02-02');
allowEdit=true;assert.match(render(sample),/<\/button><button type="button" class="ge-plan-handle"/);
renderCtx.geGanttCanChange=r=>allowEdit&&r.status!=='Completed';
assert.equal(renderCtx.geGanttContextActions(sample)[1].label,'Edit Schedule');
assert.equal(renderCtx.geGanttContextActions({...sample,start:''})[1].label,'Set Planned Period');
allowEdit=false;assert.deepEqual(Array.from(renderCtx.geGanttContextActions(sample),x=>x.key),['details','history']);
const dueOnly={title:'Deadline only',dueDate:'2027-03-02'};
const define={kind:'Initiative',expectedRevision:0,expectedSchedule:scheduleVector(dueOnly),startDate:'2027-02-01',endDate:'2027-02-28',definePeriod:true,reason:'Set actual plan'};
const defined=prepareProjectSchedule(dueOnly,define,actor);
assert.equal(defined.patch.startDate,define.startDate);assert.equal(defined.patch.endDate,define.endDate);assert.equal(defined.patch.dueDate,undefined);assert.equal(defined.entry.actorId,actor.id);
const registry=fs.readFileSync('assets/clean-page-registry.js','utf8');
const reg={window:{}};vm.createContext(reg);vm.runInContext(registry,reg);
const cal=Object.values(reg.window.GE_PAGE_REGISTRY).find(x=>x.html.includes('id="geCalFiltersV252"'));
assert(cal,'Calendar filter host must be in actual page registry');
for(const id of ['geCalFiltersV252','geCalResetFilters','geCalInitiativeV2541'])assert(cal.html.includes('id="'+id+'"'),id);
console.log('REV10_PASS: independent captured start/end grips, context action roles, explicit planned period and preserved deadline, calendar filter host');

// A separate deadline remains independent even when it originally equals planned end.
const sameDate={name:'Separate deadline',startDate:'2027-02-01',endDate:'2027-03-02',dueDate:'2027-03-02'};
const changedSame=prepareProjectSchedule(sameDate,{...define,expectedSchedule:scheduleVector(sameDate),startDate:sameDate.startDate,endDate:'2027-03-05'},actor);
assert.equal(changedSame.patch.endDate,'2027-03-05');assert.equal(changedSame.patch.dueDate,undefined);
assert.equal((registry.match(/geCalFiltersV252/g)||[]).length,1);
assert(!runtime.includes('function geAddCalendarFiltersV252('));
