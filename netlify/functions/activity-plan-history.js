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
module.exports={prepareActivityPlan,validateActivityDependencies};
