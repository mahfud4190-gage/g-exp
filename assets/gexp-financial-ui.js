/* G-Exp canonical Budget & Financial authoring. All mutations go through GEBudgetCost -> Firestore. */
window.GEFinanceMount=function(){'use strict';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const root=$('gxFinance');
if(!root||root.dataset.mounted||!window.GEBudgetCost)return;
root.dataset.mounted='1';
const recent=new Set();
const session=window.gxGetSession?.()||{};
const admin=session.role==='Super Admin'||session.role==='Admin'||session.accessLevel==='Admin';
const writable=!window.gxIsExternal?.()&&(admin||session.accessLevel==='Editor');
for(const control of root.querySelectorAll('button:not(#gxReset)'))if(!writable)control.hidden=true;
for(const id of ['bApproved','bRevised','bRef'])if(!admin)$(id).readOnly=true;
if(!admin)$('bStatus').querySelector('option[value="Approved"]').disabled=true;
const open=id=>{const d=$(id);d.querySelector('.gx-message').textContent='';if(!d.open)d.showModal()};
const close=d=>{d.close();if(d.id==='gxWorksheet')worksheetBudgetId=''};
root.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>open(b.dataset.open));
document.querySelectorAll('.gx-dialog [data-dismiss]').forEach(b=>b.onclick=()=>close(b.closest('dialog')));
$('gxFind').oninput=renderRegister;
$('gxYear').onchange=$('gxStatus').onchange=renderRegister;
$('gxReset').onclick=()=>{resetFilters();renderRegister()};
$('geBulkToggle').onclick=()=>open('gxBulk');
$('register').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const x=GEBudgetCost.budget(b.dataset.editBudget||b.dataset.budgetWorksheet);if(!x)return;
 if(b.hasAttribute('data-edit-budget')){if(writable)fillEdit(x);}
 else{worksheetBudgetId=String(x.id);worksheetDetail(x);open('gxWorksheet')}
};
root.querySelector('.gx-sheet').insertAdjacentHTML('afterend','<p class="gx-note">Select a budget name to open its worksheet. ¹ Revised approval takes precedence. A dash indicates unavailable data.</p>');

const amount=id=>$(id).value.trim()===''?null:Number($(id).value),value=id=>String($(id)?.value||'').trim();
const fmt=(v,c='IDR')=>v==null||!Number.isFinite(Number(v))?'Not available':`${esc(c||'IDR')} ${Number(v).toLocaleString('en-US',{maximumFractionDigits:2})}`;
const status=message=>{if(root.isConnected&&$('financialStatus'))$('financialStatus').textContent=message;};
const state=()=>GEStore.get();
const scopeStations=()=>[...new Set((state().airports||[]).filter(x=>x.status!=='Inactive').map(x=>String(x.code||x.iata||x.stationCode||x.airportCode||'').trim().toUpperCase()).filter(code=>/^[A-Z]{3}$/.test(code)&&code!=='ALL'&&GEBudgetCost.allowedStation(code)))].sort();
function options(id,arr,label='Select',getText=x=>x.name||x.title||x.id){const el=$(id);if(!el)return;const old=el.value;el.innerHTML=`<option value="">${esc(label)}</option>`+arr.map(x=>`<option value="${esc(x.id)}">${esc(getText(x))}</option>`).join('');if(arr.some(x=>String(x.id)===old))el.value=old;}
const recordSources={LOUNGE:['lounges'],GHA:['groundHandlers'],AIRPORT_OPERATOR:['serviceProcurement'],CATERING:['serviceProcurement'],SPACE_BUILDING:['boSpaces'],AIRPORT_SYSTEMS:['airportSystems'],STATION_MATERIAL:['stationMaterials'],INITIATIVE:['initiatives']};
function planningRecords(){const cols=recordSources[value('bDomain')]||[],station=value('bStation');return cols.flatMap(collection=>(state()[collection]||[]).filter(x=>!station||String(x.station||x.stationCode||x.airport||'').toUpperCase().includes(station)).map(x=>({id:collection+':'+x.id,name:[x.businessCode||x.name||x.title||x.product||x.id,x.station||x.stationCode||''].filter(Boolean).join(' · ')})));}
function updatePlanningOptions(){options('bPlanningRef',planningRecords(),'Select planning record');}
let forecastRows=[];
function drawForecastRows(){const host=$('loungeForecastRows');if(!host)return;host.innerHTML=`<table data-table-manual="true"><thead><tr><th>Fiscal Year</th><th>Rate / Visitor</th><th>Forecast Visitors</th><th>Escalation (%)</th><th>Estimated Cost</th><th>Action</th></tr></thead><tbody>${forecastRows.map((x,i)=>`<tr data-fy-row="${i}"><td><input type="number" min="2000" max="2100" step="1" data-forecast="year" value="${esc(x.year??'')}"></td><td><input type="number" min="0" step="any" data-forecast="rate" value="${esc(x.rate??'')}"></td><td><input type="number" min="0" step="any" data-forecast="visitors" value="${esc(x.visitors??'')}"></td><td><input type="number" min="-100" max="100" step="0.01" data-forecast="escalationPercent" value="${esc(x.escalationPercent??'')}"></td><td>${x.rate!=null&&x.visitors!=null?fmt(Number(x.rate)*Number(x.visitors),value('bCur')):'Not available'}</td><td><button type="button" class="ge-btn" data-remove-forecast="${i}">Remove</button></td></tr>`).join('')||'<tr><td colspan="6">Add one row per forecast year.</td></tr>'}</tbody></table>`;
 host.querySelectorAll('[data-forecast]').forEach(e=>e.addEventListener('input',()=>{const i=Number(e.closest('[data-fy-row]').dataset.fyRow),f=e.dataset.forecast;forecastRows[i][f]=e.value===''?null:Number(e.value);const x=forecastRows[i];e.closest('tr').cells[4].innerHTML=x.rate!=null&&x.visitors!=null?fmt(x.rate*x.visitors,value('bCur')):'Not available'}));
 host.querySelectorAll('[data-remove-forecast]').forEach(e=>e.addEventListener('click',()=>{forecastRows.splice(Number(e.dataset.removeForecast),1);drawForecastRows()}));
}
function validForecastRows(){const years=new Set();return forecastRows.map(x=>{const year=x.year,rate=x.rate,visitors=x.visitors,escalation=x.escalationPercent;if(!Number.isSafeInteger(year)||year<2000||year>2100||years.has(year)||rate==null||visitors==null||!Number.isFinite(rate)||rate<0||!Number.isFinite(visitors)||visitors<0||!Number.isFinite(visitors)||escalation!=null&&(!Number.isFinite(escalation)||escalation< -100||escalation>100))throw Error('Every forecast requires a unique fiscal year, valid rate, nonnegative visitors and escalation between -100% and 100%.');years.add(year);return {year,ratePerVisitor:rate,forecastVisitors:visitors,escalationPercent:escalation,calculatedCost:rate*visitors}})}
$('addForecastYear').addEventListener('click',()=>{const recent=forecastRows.length?Number(forecastRows[forecastRows.length-1].year||value('bYear')||new Date().getFullYear()):Number(value('bYear')||new Date().getFullYear())-1;forecastRows.push({year:recent+1,rate:null,visitors:null,escalationPercent:null});drawForecastRows()});
function showLounge(){const lounge=value('bDomain')==='LOUNGE';if($('loungeForecastEditor'))$('loungeForecastEditor').style.display=lounge?'':'none';for(const id of ['bRate','bVisitors','bCalculated','bRateFrom','bRateTo']){const el=$(id)?.closest('label');if(el)el.style.display=lounge?'':'none';}updateCalculation();}
function updateCalculation(){const rate=amount('bRate'),visitors=amount('bVisitors'),valid=rate!==null&&visitors!==null&&Number.isFinite(rate)&&Number.isFinite(visitors)&&rate>=0&&visitors>=0; $('bCalculated').value=valid?String(rate*visitors):'';}
function fillEdit(x){open('gxSingle');$('gxSingleHeading').textContent='Edit Budget';$('bApproval').open=['Approved','Verified'].includes(x.status);$('bEditId').value=x.id;const map={bName:x.name,bYear:x.year,bOwner:x.ownerType,bStation:x.station,bCategory:x.category,bCur:x.currency,bProposed:x.proposedAmount,bApproved:x.approvedAmount,bRevised:x.revisedApprovedAmount,bStatus:x.status,bRef:x.approvalReference,bFunding:x.fundingSource,bNotes:x.remarks,bInitiative:x.initiativeId,bDomain:x.planningDomain,bCostCenter:x.costCenter,bCostElement:x.costElement,bEscalation:x.annualEscalationPercent,bRate:x.ratePerVisitor,bVisitors:x.annualForecastVisitors,bRateFrom:x.rateEffectiveFrom,bRateTo:x.rateEffectiveTo};
 for(const [id,v] of Object.entries(map)){const el=$(id);if(!el)continue;if(el.tagName==='SELECT'&&v&&!Array.from(el.options).some(o=>o.value===String(v)))el.add(new Option(v,v));el.value=v??'';}
 const region=(state().airports||[]).find(a=>String(a.code||a.iata||a.stationCode||'').toUpperCase()===x.station);$('bRegion').value=region?.region||region?.networkRegion||'';
 forecastRows=(Array.isArray(x.annualForecasts)?x.annualForecasts:[]).map(r=>({year:r.year,rate:r.ratePerVisitor,visitors:r.forecastVisitors,escalationPercent:r.escalationPercent}));drawForecastRows();updatePlanningOptions();$('bPlanningRef').value=x.planningCollection&&x.planningRecordId?x.planningCollection+':'+x.planningRecordId:'';showLounge();$('saveBudget').textContent='Update Budget';$('bName').focus();}
function clearEdit(){for(const id of ['bEditId','bName','bYear','bStation','bRegion','bCategory','bProposed','bApproved','bRevised','bRef','bFunding','bNotes','bInitiative','bDomain','bPlanningRef','bCostCenter','bCostElement','bEscalation','bRate','bVisitors','bCalculated','bRateFrom','bRateTo'])if($(id))$(id).value='';$('bOwner').value='BO';$('bCur').value='IDR';$('bStatus').value='Draft';$('saveBudget').textContent='Save Budget';forecastRows=[];drawForecastRows();showLounge();}
function projection(x){if(x.planningDomain!=='LOUNGE')return null;const r=x.ratePerVisitor,v=x.annualForecastVisitors;if(r==null||v==null||!Number.isFinite(Number(r))||!Number.isFinite(Number(v)))return null;const escalation=x.annualEscalationPercent;return {base:Number(r)*Number(v),next:escalation==null?null:Number(r)*(1+Number(escalation)/100)*Number(v)};}
/* Read-only worksheet for the selected Budget Register record.
 * Uses the existing persisted calculation basis; no second budget authoring path. */
let worksheetBudgetId='';
function worksheetDetail(x){
 const host=$('budgetWorksheetDetail');if(!host)return;
 if(!x){host.hidden=true;host.replaceChildren();return;}
 const calc=projection(x),curr=x.currency||'IDR',money=n=>fmt(n,curr),available=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n));
 const line=(k,v)=>`<tr><th scope="row">${esc(k)}</th><td>${esc(v??'Not available')}</td></tr>`;
 const rate=available(x.rate)?Number(x.rate):available(x.ratePerVisitor)?Number(x.ratePerVisitor):null;
 const qty=available(x.quantity)?Number(x.quantity):available(x.annualForecastVisitors)?Number(x.annualForecastVisitors):null;
 const derived=rate===null||qty===null?null:rate*qty;
 const isLounge=x.planningDomain==='LOUNGE'||String(x.category||'').toLowerCase()==='lounge';
 const annual=Array.isArray(x.annualForecasts)?x.annualForecasts:[];
 const rows=annual.length?annual.map(r=>{
  const rRate=available(r.ratePerVisitor)?Number(r.ratePerVisitor):null;
  const rVisitors=available(r.forecastVisitors)?Number(r.forecastVisitors):null;
  const calc=rRate===null||rVisitors===null?null:rRate*rVisitors;
  return `<tr><td>${esc(r.year??'—')}</td><td>${money(rRate)}</td><td>${rVisitors===null?'Not available':esc(rVisitors.toLocaleString('en-US',{maximumFractionDigits:2}))}</td><td>${available(r.escalationPercent)?esc(r.escalationPercent)+'%':'Not specified'}</td><td>${money(calc)}</td></tr>`;
 }).join(''):'';
 const monthly=Array.isArray(x.monthlyAllocation)?x.monthlyAllocation:[];
 const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const period=monthly.length?`<h4>Monthly Cost Allocation</h4><div class="ge-table-wrap"><table data-table-manual><thead><tr><th>Month</th><th>Amount</th></tr></thead><tbody>${months.map((m,i)=>`<tr><td>${m}</td><td>${money(monthly[i])}</td></tr>`).join('')}</tbody></table></div>`:'';
 const calculation=isLounge?(annual.length?`<h4>Multi-Year Lounge Calculation</h4><div class="ge-table-wrap"><table data-table-manual><thead><tr><th>Fiscal Year</th><th>Rate / Visitor</th><th>Forecast Visitors</th><th>Escalation</th><th>Estimated Cost</th></tr></thead><tbody>${rows}</tbody></table></div>`:`<h4>Lounge Cost Calculation</h4><p>Rate per Visitor × Forecast Visitors = ${money(derived)}.</p>`):`<h4>Cost Calculation</h4><p>${rate!==null&&qty!==null?`Quantity ${esc(qty.toLocaleString('en-US',{maximumFractionDigits:2}))} × Unit Rate ${money(rate)} = ${money(derived)}.`:'The source does not contain a complete quantity and rate calculation. No estimate is inferred.'}</p>`;
 host.hidden=false;
 host.innerHTML=`<div class="ge-panel-head"><div><h3>Budget Worksheet</h3><p>${esc(x.businessCode||x.id)} · ${esc(x.name||'Budget')}</p></div></div>
 <p>Calculation basis and original workbook references for this budget. Budget changes are managed in Budget &amp; Financial.</p>
 <div class="ge-table-wrap"><table data-table-manual><tbody>
 ${line('Fiscal Year',x.year||'Not available')}${line('Station',x.station||'Not available')}
 ${line('PK / AK',[x.pkCode,x.akCode].filter(Boolean).join(' · ')||'Not available')}
 ${line('Cost Center',x.costCenter||'Not available')}${line('Cost Element',[x.costElement,x.costElementName].filter(Boolean).join(' · ')||'Not available')}
 ${line('Contract Period',x.contractPeriod||'Not available')}
 ${line('Source',[x.sourceSheet,x.sourceRow?'Row '+x.sourceRow:''].filter(Boolean).join(' · ')||'Manual Entry')}
 ${line('Currency',curr)}${calc?line('Annual Cost Estimate',money(calc.base))+line('Next Year Estimate',money(calc.next)):''}${line('Proposed Budget',money(x.proposedAmount))}
 ${line('Approved Budget',money(x.approvedAmount))}${line('Revised Approved Budget',money(x.revisedApprovedAmount))}
 </tbody></table></div>${calculation}${period}`;
 $('closeBudgetWorksheet')?.addEventListener('click',()=>{close($('gxWorksheet'));worksheetDetail(null)});
}
function refresh(){const d=GEBudgetCost.read();
 const currencyCodes=[...new Set(['IDR',...(state().currencies||[]).filter(x=>x.status!=='Inactive').map(x=>String(x.code||'').toUpperCase()).filter(x=>/^[A-Z]{3}$/.test(x))])].sort();
 for(const id of ['bCur','cCur']){const old=value(id)||'IDR';$(id).innerHTML=currencyCodes.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');$(id).value=currencyCodes.includes(old)?old:'IDR';}
const costElements=(state().referenceCatalog||[]).filter(x=>['costElement','id:costElement','cost-element','id:cost-element'].includes(String(x.kind))&&x.status!=='Inactive').map(x=>({id:String(x.code||x.id||''),name:x.name||''})).filter(x=>x.id).sort((a,b)=>a.id.localeCompare(b.id));options('bCostElement',costElements,'Select Cost Element',x=>x.id+' · '+x.name);
const stats=GEBudgetCost.stats();$('mB').textContent=stats.budgets;$('mC').textContent=stats.costObjects;$('mA').textContent=stats.allocations;$('mX').textContent=stats.actuals;
 const stations=scopeStations().map(id=>({id}));for(const id of ['bStation','cStation','fStation'])options(id,stations,'Select station',x=>x.id);
 options('bInitiative',state().initiatives||[],'No linked initiative',x=>x.name||x.title||x.id);
 options('cInit',state().initiatives||[],'No linked initiative',x=>x.name||x.title||x.id);
 options('fBudget',d.budgets,'Select budget',x=>[x.businessCode,x.name,x.station,x.year].filter(Boolean).join(' · '));
 options('fCost',d.costObjects,'Select cost object',x=>[x.name,x.station].filter(Boolean).join(' · '));
 updatePlanningOptions();showLounge();drawForecastRows();
 if(!$('geBudgetBulkDraft').children.length)mountBulkDraft();
 $('gxCodes').innerHTML=stations.map(x=>`<option value="${esc(x.id)}"></option>`).join('');
 for(const [target,source] of [['gxCur','bCur'],['gxCE','bCostElement']]){
   const old=value(target);$(target).innerHTML=$(source).innerHTML;
   $(target).value=old||(target==='gxCur'?'IDR':'');
 }
 for(const [id,key,label] of [['gxYear','year','All Years'],['gxStatus','status','All Statuses']]){
   const values=[...new Set(d.budgets.map(x=>String(x[key]??'')).filter(Boolean))].sort().map(id=>({id}));
   options(id,values,label,x=>x.id);
 }
 renderRegister();
 if(worksheetBudgetId)worksheetDetail(d.budgets.find(x=>String(x.id)===worksheetBudgetId));
}
function resetFilters(){for(const id of ['gxFind','gxYear','gxStatus'])$(id).value=''}
function renderRegister(){
 const register=$('register'),q=value('gxFind').toLowerCase();
 const all=GEBudgetCost.read().budgets;
 const results=all.filter(x=>(!value('gxYear')||String(x.year)===value('gxYear'))&&(!value('gxStatus')||x.status===value('gxStatus'))&&
 [x.businessCode,x.name,x.station,x.ownerType,x.pkCode,x.akCode,x.costCenter,x.costElement,x.planningDomain].join(' ').toLowerCase().includes(q))
 .sort((a,b)=>Number(recent.has(String(b.id)))-Number(recent.has(String(a.id)))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
 $('gxCount').textContent=results.length+' of '+all.length;
 if(!register.querySelector('#geBudgetRegisterTable'))register.innerHTML='<table id="geBudgetRegisterTable" data-table-manual="true"><colgroup><col style="width:10%"><col style="width:23%"><col style="width:7%"><col style="width:7%"><col><col><col><col style="width:11%"><col style="width:6%"></colgroup><thead><tr><th>BO / HO</th><th>Budget / Worksheet</th><th>Year</th><th>CCY</th><th>Proposed</th><th>Approved¹</th><th>Actual</th><th>Status</th><th>Edit</th></tr></thead><tbody></tbody></table>';
 register.querySelector('#geBudgetRegisterTable tbody').innerHTML=results.map(x=>{
   const pos=GEBudgetCost.budgetPosition(x.id);
   const money=n=>n==null||n===''?'—':Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
   const caption=[x.businessCode,x.pkCode,x.akCode,x.planningDomain||x.category].filter(Boolean).join(' · ');
   return `<tr class="${recent.has(String(x.id))?'gx-recent':''}"><th scope="row">${esc(x.station||x.ownerType||'—')}</th><td><button class="gx-link" type="button" data-budget-worksheet="${esc(x.id)}" title="${esc(caption)}">${esc(x.name||x.businessCode||'Worksheet')}</button></td><td>${esc(x.year||'—')}</td><td>${esc(x.currency||'—')}</td><td class="gx-amount">${money(x.proposedAmount)}</td><td class="gx-amount">${money(x.revisedApprovedAmount??x.approvedAmount)}</td><td class="gx-amount">${money(pos?.actual)}</td><td>${esc(x.status||'—')}</td><td>${writable?`<button class="gx-link" data-edit-budget="${esc(x.id)}">Edit</button>`:                 '—'}</td></tr>`;
 }).join('')||'<tr><td colspan="9">No matching budgets.</td></tr>';
}

async function submit(button,save){
 if(!writable||button.disabled)return;
 const dialog=button.closest('dialog'),msg=dialog.querySelector('.gx-message');
 button.disabled=true;msg.textContent='Saving…';dialog.querySelectorAll('[data-dismiss]').forEach(b=>b.disabled=true);
 dialog.oncancel=e=>e.preventDefault();
 try{
   const saved=await save();
   if(!root.isConnected)return;
   close(dialog);
   if(button.id==='saveBudget'){recent.add(String(saved.id));resetFilters()}
   status('Saved successfully.');
   try{refresh()}catch{status('Saved. Reload the register to see updated values.')}
 }catch(e){msg.textContent='Save failed. '+e.message}
 finally{button.disabled=false;dialog.querySelectorAll('[data-dismiss]').forEach(b=>b.disabled=false);dialog.oncancel=null}
}
function saveBudget(){const raw=value('bPlanningRef'),split=raw.indexOf(':');const planningCollection=split>=0?raw.slice(0,split):'',planningRecordId=split>=0?raw.slice(split+1):'';const rate=amount('bRate'),visitors=amount('bVisitors'),annualEscalationPercent=amount('bEscalation');
 if(annualEscalationPercent!==null&&(annualEscalationPercent< -100||annualEscalationPercent>100))throw Error('Escalation must be between -100% and 100%.');
 const annualForecasts=value('bDomain')==='LOUNGE'?validForecastRows():[];const data={annualForecasts,name:value('bName'),year:value('bYear'),ownerType:value('bOwner'),station:value('bStation'),region:$('bRegion').value,category:value('bCategory'),currency:value('bCur')||'IDR',proposedAmount:amount('bProposed'),approvedAmount:amount('bApproved'),revisedApprovedAmount:amount('bRevised'),status:value('bStatus')||'Draft',approvalReference:value('bRef'),fundingSource:value('bFunding'),remarks:value('bNotes'),initiativeId:value('bInitiative'),planningDomain:value('bDomain'),planningCollection,planningRecordId,costCenter:value('bCostCenter'),costElement:value('bCostElement'),annualEscalationPercent,ratePerVisitor:value('bDomain')==='LOUNGE'?rate:null,annualForecastVisitors:value('bDomain')==='LOUNGE'?visitors:null,rateEffectiveFrom:value('bRateFrom'),rateEffectiveTo:value('bRateTo'),calculatedAnnualCost:value('bDomain')==='LOUNGE'&&rate!==null&&visitors!==null?rate*visitors:null};
 if(!data.name||!/^20\d\d$|^2100$/.test(data.year))throw Error('Enter a budget name and a valid fiscal year.');
 if(data.ownerType==='BO'&&!scopeStations().includes(data.station))throw Error('Select an assigned Branch Office.');
 if(data.status==='Proposed'&&data.proposedAmount===null)throw Error('A proposal requires an amount.');
 if([data.proposedAmount,data.approvedAmount,data.revisedApprovedAmount].some(x=>x!=null&&(!Number.isFinite(x)||x<0)))throw Error('Check budget amounts.');
 if(!data.approvalReference)data.approvalReference=null;
 if(!admin){delete data.approvedAmount;delete data.revisedApprovedAmount;delete data.approvalReference;}
 if(value('bEditId'))data.id=value('bEditId');return GEBudgetCost.save('budgets',data);
}
function region(){const x=(state().airports||[]).find(a=>String(a.code||a.iata||a.stationCode||'').toUpperCase()===value('bStation'));$('bRegion').value=x?.region||x?.networkRegion||'';updatePlanningOptions();}
// A review snapshots the payload. Any subsequent edit requires another review.
function mountBulkDraft(){
 const block=$('geBudgetBulkDraft');
 block.innerHTML=`<div class="ge-form-grid">
 <label>Fiscal Year<input id="gxFY" type="number" min="2000" max="2100" value="${new Date().getFullYear()}"></label>
 <label>Planning Domain<select id="gxDomain">${$('bDomain').innerHTML}</select></label>
 <label>Currency<select id="gxCur"></select></label>
 <label>Default Budget Name<input id="gxName" placeholder="Use for rows with no name"></label>
 <label>Cost Element<select id="gxCE"></select></label>
 <label>Save As<select id="gxStage"><option>Draft</option><option>Proposed</option></select></label></div>
 <div class="gx-tools"><button class="ge-btn" id="gxAll">Add All Branch Offices</button><button class="ge-btn" id="geBulkAdd">Add Row</button>
 <button class="ge-btn" id="gxClear">Clear Rows</button></div>
 <p>Paste Excel cells into the first BO field in column order. Leave unused rows blank. Amounts may use commas for thousands and a decimal point.</p>
 <datalist id="gxCodes"></datalist><div class="gx-sheet"><table data-table-manual="true"><colgroup><col style="width:13%"><col style="width:19%"><col style="width:25%"><col style="width:17%"><col></colgroup>
 <thead><tr><th>BO</th><th>Proposed Amount</th><th>Budget Name</th><th>Cost Center</th><th>Review</th></tr></thead><tbody id="geBulkRows"></tbody></table></div>
 <div class="gx-tools"><button class="ge-btn" id="geBulkReview">Review Rows</button><button class="ge-btn primary" id="geBulkConfirm" hidden>Confirm</button><span id="geBulkMessage" role="status"></span></div>`;
 const rows=$('geBulkRows'),confirm=$('geBulkConfirm'),message=$('geBulkMessage');
 const fields=['station','proposed','name','center'];
 let reviewed=[],busy=false;
 function invalidate(){
   reviewed=[];confirm.hidden=true;message.textContent='';
   for(const tr of rows.rows)if(!tr.dataset.saved)tr.lastElementChild.textContent='—';
 }
 function add(code=''){
   const tr=rows.insertRow();
   tr.innerHTML=fields.map((key,i)=>`<td><input aria-label="${['BO','Proposed amount','Budget name','Cost center'][i]}" data-bulk="${key}" ${i===0?'list="gxCodes"':i===1?'inputmode="decimal"':i===2?'placeholder="Use default"':''}></td>`).join('')+'<td>—</td>';
   tr.querySelector('input').value=code;return tr;
 }
 function read(tr){return Object.fromEntries([...tr.querySelectorAll('input')].map(e=>[e.dataset.bulk,e.value.trim()]))}
 function review(){
   invalidate();
   const shared={year:value('gxFY'),domain:value('gxDomain'),currency:value('gxCur'),costElement:value('gxCE'),name:value('gxName'),status:value('gxStage')};
   const existing=GEBudgetCost.read().budgets,allowed=new Set(scopeStations());
   const items=[...rows.rows].filter(t=>!t.dataset.saved).map(tr=>({tr,raw:read(tr)}));
   const checks=reviewBudgetRows(items.map(i=>i.raw),shared,existing,allowed);
   let errors=0;
   checks.forEach(({data,error},i)=>{
     const tr=items[i].tr;tr.lastElementChild.textContent=error|| (data?'Ready':'Skipped');
     if(error)errors++;
     if(data&&!error)reviewed.push({tr,data});
   });
   message.textContent=`${reviewed.length} ready · ${errors} to correct. Only reviewed rows will be saved.`;
   confirm.hidden=!!errors||!reviewed.length;
   confirm.textContent=shared.status==='Draft'?'Save Drafts ('+reviewed.length+')':'Submit Proposals ('+reviewed.length+')';
 }
 function rowsReset(){rows.replaceChildren();add();invalidate()}
 block.addEventListener('input',invalidate);
 block.addEventListener('change',e=>{if(e.target.tagName==='SELECT')invalidate()});
 $('geBulkAdd').onclick=()=>{add().querySelector('input').focus();invalidate()};
 $('gxClear').onclick=()=>{if(window.confirm('Clear this grid? Saved records will be retained.'))rowsReset()};
 $('gxAll').onclick=()=>{
   const current=new Set([...rows.rows].map(t=>read(t).station.toUpperCase()));
   for(const tr of [...rows.rows])if(!Object.values(read(tr)).some(Boolean))tr.remove();
   for(const code of scopeStations())if(!current.has(code))add(code);
   invalidate();
 };
 rows.onpaste=e=>{
   if(busy||e.target.dataset.bulk!=='station')return;
   const text=e.clipboardData.getData('text/plain').replace(/\r/g,'').replace(/\n+$/,'');
   if(!/[\t\n]/.test(text))return;
   e.preventDefault();invalidate();
   const start=e.target.closest('tr').sectionRowIndex;
   const lines=text.split('\n').map(x=>x.split('\t'));
   if(lines.some(x=>x.length>4)||lines.some((x,i)=>rows.rows[start+i]?.dataset.saved)){
     message.textContent='Paste up to four columns into unsaved rows.';return;
   }
   if(lines.some((x,i)=>rows.rows[start+i]&&Object.values(read(rows.rows[start+i])).some(Boolean))&&!window.confirm('Replace the selected grid rows?'))return;
   lines.forEach((line,i)=>{const tr=rows.rows[start+i]||add();tr.querySelectorAll('input').forEach((el,j)=>el.value=line[j]?.trim()||'')});
 };
 $('geBulkReview').onclick=review;
 confirm.onclick=async()=>{
   if(!writable||busy||confirm.hidden||!reviewed.length)return;
   const snapshot=JSON.stringify(reviewed.map(r=>r.data));review();
   if(confirm.hidden||snapshot!==JSON.stringify(reviewed.map(r=>r.data)))return;
   busy=true;const batch=reviewed.slice();reviewed=[];confirm.hidden=true;
   const controls=[...$('gxBulk').querySelectorAll('input:enabled,button:enabled,select:enabled')];
   controls.forEach(el=>el.disabled=true);
   let count=0;
   try{
     for(const {tr,data} of batch){
       message.textContent='Saving '+(count+1)+' of '+batch.length+'…';
       try{
         const saved=await GEBudgetCost.save('budgets',data);
         tr.dataset.saved='yes';tr.lastElementChild.textContent='Saved · '+saved.status;
         recent.add(String(saved.id));count++;
       }catch(err){tr.lastElementChild.textContent=err.message||'Save failed'}
     }
   }finally{
     busy=false;controls.forEach(el=>el.disabled=!!el.closest('[data-saved]'));
     const result=`${count} saved · ${batch.length-count} failed.`;
     message.textContent=result;status(result);
     if(!root.isConnected)return;
     resetFilters();refresh();
     if(count===batch.length){$('gxBulk').close();rowsReset()}
   }
 };
 $('gxBulk').oncancel=e=>{if(busy)e.preventDefault()};
 rowsReset();
}
function reviewBudgetRows(lines,common,existing,allowed){
 const key=x=>[x.station,x.year,x.planningDomain,x.name].map(v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ')).join('|');
 const seen=new Set(existing.map(key));
 const counts=new Map();
 const result=lines.map(x=>{
   if(!x.proposed&&!x.name&&!x.center)return {};
   const station=x.station.toUpperCase(),name=x.name||common.name;
   const amountText=x.proposed.replace(/^(\d{1,3}(?:,\d{3})+)(\.\d+)?$/,m=>m.replace(/,/g,''));
   const data={station,name,year:Number(common.year),planningDomain:common.domain,currency:common.currency,
     costCenter:x.center,costElement:common.costElement,ownerType:'BO',status:common.status,proposedAmount:amountText===''?null:Number(amountText)};
   const id=key(data); counts.set(id,(counts.get(id)||0)+1);
   let error='';
   if(!allowed.has(station))error='Invalid BO';
   else if(!/^20\d\d$|^2100$/.test(common.year))error='Check fiscal year';
   else if(!common.domain||!common.currency||!['Proposed','Draft'].includes(common.status))error='Check shared fields';
   else if(!name)error='Name required';
   else if((!x.proposed&&data.status==='Proposed')||(x.proposed&&(!/^\d+(\.\d+)?$/.test(amountText)||!Number.isFinite(data.proposedAmount))))error='Check amount';
   else if(seen.has(id))error='Already in register';
   return {data,error};
 });
 for(const x of result)if(x.data&&!x.error&&counts.get(key(x.data))>1)x.error='Duplicate row';
 return result;
}
$('bStation').addEventListener('change',region);$('bDomain').addEventListener('change',()=>{updatePlanningOptions();showLounge()});['bRate','bVisitors'].forEach(x=>$(x).addEventListener('input',updateCalculation));$('newBudget').addEventListener('click',()=>{clearEdit();$('bYear').value=new Date().getFullYear();$('gxSingleHeading').textContent='New Budget';$('gxSingle').querySelectorAll('details').forEach(el=>el.open=false);open('gxSingle')});
$('fCost').addEventListener('change',()=>{const c=GEBudgetCost.costObject(value('fCost'));if(c?.station)$('fStation').value=c.station;});
$('saveBudget').addEventListener('click',()=>submit($('saveBudget'),saveBudget));
$('saveCO').addEventListener('click',()=>submit($('saveCO'),()=>GEBudgetCost.save('costObjects',{name:value('cName'),initiativeId:value('cInit'),category:value('cCat'),station:value('cStation'),currency:value('cCur'),owner:value('cOwner'),status:value('cStatus')})));
$('saveFinancial').addEventListener('click',()=>submit($('saveFinancial'),()=>{const b=GEBudgetCost.budget(value('fBudget')),co=GEBudgetCost.costObject(value('fCost'));return GEBudgetCost.save(value('fType'),{budgetId:value('fBudget'),costObjectId:value('fCost'),amount:amount('fAmount'),station:value('fStation')||co?.station||b?.station||'',currency:co?.currency||b?.currency||'IDR',period:value('fPeriod'),reference:value('fRef'),status:value('fStatus')})}));
window.geFinanceListeners?.abort();
const listeners=window.geFinanceListeners=new AbortController();
const update=()=>{if(!root.isConnected){listeners.abort();return}if(GEBudgetCost.stats().onlineReady){if(document.querySelector('.gx-dialog[open]'))renderRegister();else refresh()}};
for(const event of ['gx-data-hydrated','gx-data-background-refresh'])window.addEventListener(event,update,{signal:listeners.signal});
const launchers=root.querySelectorAll('button:not(#gxReset)');
function lock(flag){launchers.forEach(b=>b.disabled=flag)}
async function load(){
 lock(true);status('Loading financial records…');
 try{
   await GEBudgetCost.ready();
   await GEStore.hydrate(['airports','initiatives','lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials','currencies','referenceCatalog']);
   if(!root.isConnected)return;
   refresh();lock(false);
   const target=new URLSearchParams(location.search).get('budgetId'),b=target&&GEBudgetCost.budget(target);
   if(b){if(writable)fillEdit(b);else{worksheetBudgetId=String(b.id);worksheetDetail(b);open('gxWorksheet')}}
   status('');
 }catch(e){
   if(!root.isConnected)return;
   status('Unable to load online financial data. '+e.message+' ');
   const retry=document.createElement('button');retry.className='ge-btn compact';retry.textContent='Retry';retry.onclick=load;$('financialStatus').append(retry);
 }
}
load();
};
