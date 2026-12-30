'use strict';
// Canonical projectEvents planning audit. Identity comes only from authenticated actor.
const PLAN=['date','time','startDate','endDate','dueDate','actualStartDate','actualDate'];
const PROTECTED=['planHistory','scheduleBaseline','planRevision','planChangedAt','planChangedBy'];
const TRACK=['title','category','activitySubcategory','activityProgram','activityType','initiativeId','airport','pic','picUserId','journeyScopes','touchpoints','priority','reminder','startDate','endDate','date','time','dueDate','actualStartDate','actualDate','executionProgress','status','outputMetrics','targetText','achievementText','remark','budgetId','workActivityId','documentIds','dependencyIds'];
const fail=(message,code,statusCode=400)=>{throw Object.assign(new Error(message),{code,statusCode})};
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const snapshot=r=>Object.fromEntries(PLAN.map(k=>[k,r[k]??'']));
function prepareActivityPlan(prev,input,actor,action,now=new Date().toISOString()){
 const patch={...input},reason=String(patch.planChangeReason||'').trim(),expected=patch.expectedPlanRevision;
 delete patch.planChangeReason;delete patch.expectedPlanRevision;
 for(const k of PROTECTED)delete patch[k];
 const oldRevision=Number(prev.planRevision||0);
 if(action==='UPDATE'&&Number(expected)!==oldRevision)fail('This activity changed. Refresh before saving.','PLAN_CONFLICT',409);
 const next={...prev,...patch};
 const before=snapshot(prev),after=snapshot(next);
 const changes=Object.fromEntries(TRACK.filter(k=>JSON.stringify(prev[k]??null)!==JSON.stringify(next[k]??null)).map(k=>[k,{before:prev[k]??null,after:next[k]??null}]));
 const scheduleChanged=PLAN.some(k=>before[k]!==after[k]);
 if(action==='CREATE'||scheduleChanged){
  for(const k of PLAN.filter(k=>k!=='time'))if(after[k]&&!iso(after[k]))fail('Invalid schedule date.','PLAN_DATE_INVALID');
  if(after.startDate&&after.endDate&&after.endDate<after.startDate)fail('End date cannot precede start date.','PLAN_RANGE_INVALID');
  if(after.actualStartDate&&after.actualDate&&after.actualDate<after.actualStartDate)fail('Actual end cannot precede actual start.','PLAN_RANGE_INVALID');
  if(action==='UPDATE'&&!reason)fail('A reason is required to change schedule.','PLAN_REASON_REQUIRED');
 }
 if('outputMetrics' in patch){
  if(!Array.isArray(patch.outputMetrics)||patch.outputMetrics.length>30)fail('Invalid output metrics.','OUTPUT_INVALID');
  for(const m of patch.outputMetrics)if(!m.name?.trim()||!m.unit?.trim()||['target','actual'].some(k=>m[k]!=null&&(typeof m[k]!=='number'||!Number.isFinite(m[k])||m[k]<0)))fail('Invalid output metric.','OUTPUT_INVALID');
 }
 const history=Array.isArray(prev.planHistory)?prev.planHistory:[];
 const revision=oldRevision+1;
 const entry={revision,action:action==='CREATE'?'Created':'Updated',at:now,actorId:String(actor.id),actorName:actor.name||actor.username||actor.email||String(actor.id),actorRole:actor.role,username:actor.username||actor.email||'',reason,before,after,changes};
 const baseline=prev.scheduleBaseline|| (action==='CREATE'?after:before);
 // Preserve historic money fields, never accept a second budget source.
 for(const k of ['budget','estimatedCost','actualCost']){if(Object.prototype.hasOwnProperty.call(patch,k)&&JSON.stringify(patch[k]??null)!==JSON.stringify(prev[k]??null))fail('Use Budget & Financial for monetary changes.','BUDGET_SINGLE_ENTRY');delete patch[k]}
 return {patch:{...patch,planRevision:revision,scheduleBaseline:baseline,planHistory:[...history,entry],planChangedAt:now,planChangedBy:String(actor.id)},entry};
}
function validateActivityDependencies(id,next,rows){
 const byId=new Map(rows.map(r=>[String(r.id),r]));
 byId.set(String(id),{...next,id:String(id)});
 const depIds=r=>Array.isArray(r.dependencyIds)?r.dependencyIds.map(String):[];
 const visited=new Set(),stack=new Set();
 function walk(key){
  if(stack.has(key))fail('Dependency cycle is not allowed.','PLAN_DEPENDENCY_CYCLE');
  if(visited.has(key))return;
  const r=byId.get(key);if(!r)fail('Dependency is unavailable.','PLAN_DEPENDENCY_MISSING');
  stack.add(key);
  for(const predecessor of depIds(r)){
   const prior=byId.get(predecessor);
   if(!prior)fail('Dependency is unavailable.','PLAN_DEPENDENCY_MISSING');
   if(!r.startDate||!prior.endDate||r.startDate<=prior.endDate)fail('A dependent activity must begin after the predecessor ends.','PLAN_DEPENDENCY_CONFLICT');
   walk(predecessor);
  }
  stack.delete(key);visited.add(key);
 }
 walk(String(id));
 for(const row of rows)if(depIds(row).includes(String(id)))walk(String(row.id));
}
// Initiative / workflow schedules remain owned by the initiative document.
const projectDates=r=>({start:String(r.startDate||''),end:String(r.endDate||r.dueDate||r.due||r.date||''),due:String(r.dueDate||r.due||r.date||'')});
const milestoneList=r=>Array.isArray(r.workflow)?r.workflow:Array.isArray(r.milestones)?r.milestones:[];
const scheduleVector=r=>({initiative:projectDates(r),milestones:milestoneList(r).map(w=>({title:String(w.title||w.name||''),...projectDates(w)}))});
function prepareProjectSchedule(prev,request,actor,now=new Date().toISOString()){
 if(!request||!['Initiative','Milestone'].includes(request.kind))fail('Invalid schedule target.','PLAN_TARGET_INVALID');
 if(Number(request.expectedRevision)!==Number(prev.projectPlanRevision||0)||JSON.stringify(request.expectedSchedule)!==JSON.stringify(scheduleVector(prev)))fail('Project schedule changed. Refresh before saving.','PLAN_CONFLICT',409);
 const reason=String(request.reason||'').trim();if(!reason)fail('A reason is required.','PLAN_REASON_REQUIRED');
 const index=request.kind==='Milestone'?Number(request.index):-1,steps=milestoneList(prev),target=index<0?prev:steps[index];
 if(!target||request.kind==='Milestone'&&(!Number.isInteger(index)||index<0))fail('Milestone no longer exists.','PLAN_TARGET_INVALID');
 if(/completed|cancelled|canceled/i.test(target.status||'')||/completed|cancelled|canceled/i.test(prev.status||''))fail('Completed or cancelled plans are locked.','PLAN_LOCKED',409);
 const old=projectDates(target),start=String(request.startDate||''),end=String(request.endDate||'');
 if(!iso(end)||(start&&!iso(start))||(start&&start>end)||(!old.start&&start)||(old.start&&!start))fail('Invalid planned interval.','PLAN_RANGE_INVALID');
 // Due-only records remain due-only. A separate submission deadline is not moved.
 const changed={...target};
 if(old.start)changed.startDate=start;
 if(target.endDate)changed.endDate=end;
 else if(target.dueDate)changed.dueDate=end;
 else if(target.due)changed.due=end;
 else if(target.date)changed.date=end;
 else changed.dueDate=end;
 if(target.endDate&&old.due===old.end){if(target.dueDate)changed.dueDate=end;if(target.due)changed.due=end;if(target.date)changed.date=end}
 const patch=index<0?Object.fromEntries(['startDate','endDate','dueDate','due','date'].filter(k=>k in changed&&changed[k]!==target[k]).map(k=>[k,changed[k]])):{[Array.isArray(prev.workflow)?'workflow':'milestones']:steps.map((w,i)=>i===index?changed:w)};
 const candidate={...prev,...patch};
 const bounds=projectDates(candidate);
 for(const w of milestoneList(candidate)){const b=projectDates(w);if((bounds.start&&b.start&&b.start<bounds.start)||(bounds.start&&b.end&&b.end<bounds.start)||(bounds.end&&b.end&&b.end>bounds.end))fail('Milestone dates fall outside the initiative plan. Adjust the related record first.','PLAN_DEPENDENCY_CONFLICT')}
 const entry={revision:Number(prev.projectPlanRevision||0)+1,action:'Schedule Updated',kind:request.kind,index,title:String(target.title||target.name||''),at:now,actorId:String(actor.id),actorName:actor.name||actor.username||actor.email||String(actor.id),actorRole:actor.role,username:actor.username||actor.email||'',reason,before:old,after:projectDates(changed),beforeSchedule:scheduleVector(prev),afterSchedule:scheduleVector(candidate)};
 return {patch:{...patch,projectPlanRevision:entry.revision,projectPlanBaseline:prev.projectPlanBaseline||scheduleVector(prev),projectPlanHistory:[...(Array.isArray(prev.projectPlanHistory)?prev.projectPlanHistory:[]),entry]},entry};
}
function recordSourceProjectSchedule(prev,patch,actor,now=new Date().toISOString()){
 const clean={...patch};for(const k of ['projectPlanRevision','projectPlanBaseline','projectPlanHistory','projectScheduleRequest'])delete clean[k];
 const before=scheduleVector(prev),after=scheduleVector({...prev,...clean});
 if(JSON.stringify(before)===JSON.stringify(after))return {patch:clean,entry:null};
 const entry={revision:Number(prev.projectPlanRevision||0)+1,action:'Schedule Updated',kind:'Source editor',at:now,actorId:String(actor.id),actorName:actor.name||actor.username||actor.email||String(actor.id),actorRole:actor.role,username:actor.username||actor.email||'',reason:'Schedule changed in source editor',beforeSchedule:before,afterSchedule:after};
 return {patch:{...clean,projectPlanRevision:entry.revision,projectPlanBaseline:prev.projectPlanBaseline||before,projectPlanHistory:[...(Array.isArray(prev.projectPlanHistory)?prev.projectPlanHistory:[]),entry]},entry};
}
module.exports={prepareActivityPlan,validateActivityDependencies,prepareProjectSchedule,recordSourceProjectSchedule,scheduleVector};
