/* G-Exp canonical Budget & Financial authoring. All mutations go through GEBudgetCost -> Firestore. */
(function(){'use strict';
const $=id=>document.getElementById(id), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
if(!$('saveBudget')||!window.GEBudgetCost)return;
const amount=id=>$(id).value.trim()===''?null:Number($(id).value),value=id=>String($(id)?.value||'').trim();
const fmt=(v,c='IDR')=>v==null||!Number.isFinite(Number(v))?'Not available':`${esc(c||'IDR')} ${Number(v).toLocaleString('en-US',{maximumFractionDigits:2})}`;
const status=message=>{if($('financialStatus'))$('financialStatus').textContent=message;};
const state=()=>GEStore.get();
const scopeStations=()=> (state().airports||[]).filter(x=>x.status!=='Inactive').map(x=>String(x.code||x.iata||x.stationCode||'').toUpperCase()).filter(Boolean);
function options(id,arr,label='Select',getText=x=>x.name||x.title||x.id){const el=$(id);if(!el)return;const old=el.value;el.innerHTML=`<option value="">${esc(label)}</option>`+arr.map(x=>`<option value="${esc(x.id)}">${esc(getText(x))}</option>`).join('');if(arr.some(x=>String(x.id)===old))el.value=old;}
const recordSources={LOUNGE:['lounges'],GHA:['groundHandlers'],AIRPORT_OPERATOR:['serviceProcurement'],CATERING:['serviceProcurement'],SPACE_BUILDING:['boSpaces'],AIRPORT_SYSTEMS:['airportSystems'],STATION_MATERIAL:['stationMaterials'],INITIATIVE:['initiatives']};
function planningRecords(){const cols=recordSources[value('bDomain')]||[],station=value('bStation');return cols.flatMap(collection=>(state()[collection]||[]).filter(x=>!station||String(x.station||x.stationCode||x.airport||'').toUpperCase().includes(station)).map(x=>({id:collection+':'+x.id,name:[x.businessCode||x.name||x.title||x.product||x.id,x.station||x.stationCode||''].filter(Boolean).join(' · ')})));}
function updatePlanningOptions(){options('bPlanningRef',planningRecords(),'Select planning record');}
let forecastRows=[];
function drawForecastRows(){const host=$('loungeForecastRows');if(!host)return;host.innerHTML=`<table><thead><tr><th>Fiscal Year</th><th>Rate / Visitor</th><th>Forecast Visitors</th><th>Escalation (%)</th><th>Estimated Cost</th><th>Action</th></tr></thead><tbody>${forecastRows.map((x,i)=>`<tr data-fy-row="${i}"><td><input type="number" min="2000" max="2100" step="1" data-forecast="year" value="${esc(x.year??'')}"></td><td><input type="number" min="0" step="any" data-forecast="rate" value="${esc(x.rate??'')}"></td><td><input type="number" min="0" step="any" data-forecast="visitors" value="${esc(x.visitors??'')}"></td><td><input type="number" min="-100" max="100" step="0.01" data-forecast="escalationPercent" value="${esc(x.escalationPercent??'')}"></td><td>${x.rate!=null&&x.visitors!=null?fmt(Number(x.rate)*Number(x.visitors),value('bCur')):'Not available'}</td><td><button type="button" class="ge-btn" data-remove-forecast="${i}">Remove</button></td></tr>`).join('')||'<tr><td colspan="6">Add one row per forecast year.</td></tr>'}</tbody></table>`;
 host.querySelectorAll('[data-forecast]').forEach(e=>e.addEventListener('change',()=>{const i=Number(e.closest('[data-fy-row]').dataset.fyRow),f=e.dataset.forecast;forecastRows[i][f]=e.value===''?null:Number(e.value);drawForecastRows()}));
 host.querySelectorAll('[data-remove-forecast]').forEach(e=>e.addEventListener('click',()=>{forecastRows.splice(Number(e.dataset.removeForecast),1);drawForecastRows()}));
}
function validForecastRows(){const years=new Set();return forecastRows.map(x=>{const year=x.year,rate=x.rate,visitors=x.visitors,escalation=x.escalationPercent;if(!Number.isSafeInteger(year)||year<2000||year>2100||years.has(year)||rate==null||visitors==null||!Number.isFinite(rate)||rate<0||!Number.isFinite(visitors)||visitors<0||!Number.isFinite(visitors)||escalation!=null&&(!Number.isFinite(escalation)||escalation< -100||escalation>100))throw Error('Every forecast requires a unique fiscal year, valid rate, nonnegative visitors and escalation between -100% and 100%.');years.add(year);return {year,ratePerVisitor:rate,forecastVisitors:visitors,escalationPercent:escalation,calculatedCost:rate*visitors}})}
$('addForecastYear').addEventListener('click',()=>{const recent=forecastRows.length?Number(forecastRows[forecastRows.length-1].year||value('bYear')||new Date().getFullYear()):Number(value('bYear')||new Date().getFullYear())-1;forecastRows.push({year:recent+1,rate:null,visitors:null,escalationPercent:null});drawForecastRows()});
function showLounge(){const lounge=value('bDomain')==='LOUNGE';if($('loungeForecastEditor'))$('loungeForecastEditor').style.display=lounge?'':'none';for(const id of ['bRate','bVisitors','bCalculated','bRateFrom','bRateTo']){const el=$(id)?.closest('label');if(el)el.style.display=lounge?'':'none';}updateCalculation();}
function updateCalculation(){const rate=amount('bRate'),visitors=amount('bVisitors'),valid=rate!==null&&visitors!==null&&Number.isFinite(rate)&&Number.isFinite(visitors)&&rate>=0&&visitors>=0; $('bCalculated').value=valid?String(rate*visitors):'';}
function fillEdit(x){$('bEditId').value=x.id;const map={bName:x.name,bYear:x.year,bOwner:x.ownerType,bStation:x.station,bCategory:x.category,bCur:x.currency,bProposed:x.proposedAmount,bApproved:x.approvedAmount,bRevised:x.revisedApprovedAmount,bStatus:x.status,bRef:x.approvalReference,bFunding:x.fundingSource,bNotes:x.remarks,bInitiative:x.initiativeId,bDomain:x.planningDomain,bCostCenter:x.costCenter,bCostElement:x.costElement,bEscalation:x.annualEscalationPercent,bRate:x.ratePerVisitor,bVisitors:x.annualForecastVisitors,bRateFrom:x.rateEffectiveFrom,bRateTo:x.rateEffectiveTo};
 for(const [id,v] of Object.entries(map)){if($(id))$(id).value=v??'';}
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
 const curr=x.currency||'IDR',money=n=>fmt(n,curr),available=n=>n!==null&&n!==undefined&&n!==''&&Number.isFinite(Number(n));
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
 host.innerHTML=`<div class="ge-panel-head"><div><h3>Budget Worksheet</h3><p>${esc(x.businessCode||x.id)} · ${esc(x.name||'Budget')}</p></div><button type="button" class="ge-btn secondary" id="closeBudgetWorksheet">Close</button></div>
 <p>Calculation basis and original workbook references for this budget. Budget changes are managed in Budget &amp; Financial.</p>
 <div class="ge-table-wrap"><table data-table-manual><tbody>
 ${line('Fiscal Year',x.year||'Not available')}${line('Station',x.station||'Not available')}
 ${line('PK / AK',[x.pkCode,x.akCode].filter(Boolean).join(' · ')||'Not available')}
 ${line('Cost Center',x.costCenter||'Not available')}${line('Cost Element',[x.costElement,x.costElementName].filter(Boolean).join(' · ')||'Not available')}
 ${line('Contract Period',x.contractPeriod||'Not available')}
 ${line('Source',[x.sourceSheet,x.sourceRow?'Row '+x.sourceRow:''].filter(Boolean).join(' · ')||'Manual Entry')}
 ${line('Currency',curr)}${line('Proposed Budget',money(x.proposedAmount))}
 ${line('Approved Budget',money(x.approvedAmount))}${line('Revised Approved Budget',money(x.revisedApprovedAmount))}
 </tbody></table></div>${calculation}${period}`;
 $('closeBudgetWorksheet')?.addEventListener('click',()=>{worksheetBudgetId='';worksheetDetail(null)});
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
 const budgetRows=d.budgets.map(x=>{const pos=GEBudgetCost.budgetPosition(x.id),calc=projection(x);return `<tr><td>${esc(x.businessCode||x.id)}</td><td><b>${esc(x.name||'Draft')}</b><div>${esc([x.pkCode,x.akCode].filter(Boolean).join(' · ')||x.planningDomain||x.category||'')}</div></td><td>${esc(x.station||x.ownerType||'HO')}</td><td>${esc(x.year||'—')}</td><td>${fmt(x.proposedAmount,x.currency)}</td><td>${fmt(x.revisedApprovedAmount??x.approvedAmount,x.currency)}</td><td>${fmt(calc?.base,x.currency)}${calc?.next!=null?`<small> · Next year at ${esc(x.annualEscalationPercent)}%: ${fmt(calc.next,x.currency)}</small>`:''}</td><td>${fmt(pos?.actual,x.currency)}</td><td>${esc(x.status||'Draft')}</td><td><button type="button" class="ge-btn secondary" data-budget-worksheet="${esc(x.id)}">Worksheet</button> <button type="button" class="ge-btn" data-edit-budget="${esc(x.id)}">Edit</button></td></tr>`}).join('');
 // Keep one table DOM instance: the shared table runtime attaches one pager per table.
 // Replacing the entire table on each Firestore refresh previously orphaned pagers.
 const register=$('register');
 if(!register.querySelector('#geBudgetRegisterTable'))register.innerHTML='<table id="geBudgetRegisterTable" data-table-manual="true"><thead><tr><th>Budget ID</th><th>Budget / Domain</th><th>Station / Owner</th><th>Fiscal Year</th><th>Proposed</th><th>Approved / Revised</th><th>Annual Cost Estimate</th><th>Actual</th><th>Status</th><th>Action</th></tr></thead><tbody></tbody></table>';
 register.querySelector('#geBudgetRegisterTable tbody').innerHTML=budgetRows||'<tr><td colspan="10">No budgets recorded.</td></tr>';
 $('register').querySelectorAll('[data-edit-budget]').forEach(btn=>btn.addEventListener('click',()=>{const x=d.budgets.find(x=>String(x.id)===btn.dataset.editBudget);if(x)fillEdit(x)}));
 $('register').querySelectorAll('[data-budget-worksheet]').forEach(btn=>btn.addEventListener('click',()=>{worksheetBudgetId=btn.dataset.budgetWorksheet;worksheetDetail(d.budgets.find(x=>String(x.id)===worksheetBudgetId));}));
 if(worksheetBudgetId)worksheetDetail(d.budgets.find(x=>String(x.id)===worksheetBudgetId));
}
async function submit(button,save){if(button.disabled)return;button.disabled=true;status('Saving to Firestore…');try{await save();refresh();status('Saved successfully and confirmed by server.')}catch(e){status('Save failed: '+(e?.message||e))}finally{button.disabled=false}}
function saveBudget(){const raw=value('bPlanningRef'),split=raw.indexOf(':');const planningCollection=split>=0?raw.slice(0,split):'',planningRecordId=split>=0?raw.slice(split+1):'';const rate=amount('bRate'),visitors=amount('bVisitors'),annualEscalationPercent=amount('bEscalation');
 if(annualEscalationPercent!==null&&(annualEscalationPercent< -100||annualEscalationPercent>100))throw Error('Escalation must be between -100% and 100%.');
 const annualForecasts=value('bDomain')==='LOUNGE'?validForecastRows():[];const data={annualForecasts,name:value('bName'),year:value('bYear'),ownerType:value('bOwner'),station:value('bStation'),region:$('bRegion').value,category:value('bCategory'),currency:value('bCur')||'IDR',proposedAmount:amount('bProposed'),approvedAmount:amount('bApproved'),revisedApprovedAmount:amount('bRevised'),status:value('bStatus')||'Draft',approvalReference:value('bRef'),fundingSource:value('bFunding'),remarks:value('bNotes'),initiativeId:value('bInitiative'),planningDomain:value('bDomain'),planningCollection,planningRecordId,costCenter:value('bCostCenter'),costElement:value('bCostElement'),annualEscalationPercent,ratePerVisitor:value('bDomain')==='LOUNGE'?rate:null,annualForecastVisitors:value('bDomain')==='LOUNGE'?visitors:null,rateEffectiveFrom:value('bRateFrom'),rateEffectiveTo:value('bRateTo'),calculatedAnnualCost:value('bDomain')==='LOUNGE'&&rate!==null&&visitors!==null?rate*visitors:null};
 if(value('bEditId'))data.id=value('bEditId');return GEBudgetCost.save('budgets',data);
}
function region(){const x=(state().airports||[]).find(a=>String(a.code||a.iata||a.stationCode||'').toUpperCase()===value('bStation'));$('bRegion').value=x?.region||x?.networkRegion||'';updatePlanningOptions();}
/* Multi-station draft authoring via the same canonical GEBudgetCost.save path.
 * Never imports approval/actuals, never treats blanks as zero, never silently overwrites.
 */
function mountBulkDraft(){
 const parent=$('newBudget')?.closest('.ge-panel');if(!parent||$('geBudgetBulkDraft'))return;
 const block=document.createElement('section');block.id='geBudgetBulkDraft';block.className='ge-budget-bulk';
 block.innerHTML='<div class="ge-budget-bulk-head"><div><h4>Multi-Station Draft Entry</h4><p>Create several proposed budget drafts in one review. Approved, revised and actual values remain unchanged.</p></div><button type="button" class="ge-btn secondary" id="geBulkToggle" aria-expanded="false">Open Draft Grid</button></div><div id="geBulkWorkspace" hidden><div class="ge-budget-bulk-scroll"><table data-table-manual="true"><thead><tr><th>Station</th><th>Fiscal Year</th><th>Planning Domain</th><th>Budget Name</th><th>Currency</th><th>Proposed Amount</th><th>Review</th><th>Action</th></tr></thead><tbody id="geBulkRows"></tbody></table></div><div class="ge-budget-bulk-actions"><button type="button" class="ge-btn secondary" id="geBulkAdd">Add Row</button><button type="button" class="ge-btn primary" id="geBulkReview">Review Drafts</button><button type="button" class="ge-btn primary" id="geBulkConfirm" hidden>Confirm &amp; Save Valid Drafts</button></div><p id="geBulkMessage" role="status" aria-live="polite">Not submitted. Existing budgets will not be overwritten.</p></div>';
 parent.insertAdjacentElement('afterend',block);
 const workspace=block.querySelector('#geBulkWorkspace'), rows=block.querySelector('#geBulkRows'),message=block.querySelector('#geBulkMessage'),confirm=block.querySelector('#geBulkConfirm');
 const stationOptions=()=>scopeStations().map(code=>`<option value="${esc(code)}">${esc(code)}</option>`).join('');
 const domains=['LOUNGE','GHA','AIRPORT_OPERATOR','CATERING','SPACE_BUILDING','AIRPORT_SYSTEMS','STATION_MATERIAL','INITIATIVE'];
 const currencyOptions=()=>[...new Set(['IDR',...(state().currencies||[]).filter(x=>x.status!=='Inactive').map(x=>x.code).filter(Boolean)])].map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('');
 function addRow(){const tr=document.createElement('tr');tr.innerHTML=`<td><select aria-label="Station" data-bulk="station"><option value="">Select BO</option>${stationOptions()}</select></td><td><input aria-label="Fiscal Year" data-bulk="year" type="number" min="2000" max="2100" value="${esc(value('bYear')||String(new Date().getFullYear()))}"></td><td><select aria-label="Planning Domain" data-bulk="domain"><option value="">Select domain</option>${domains.map(d=>`<option value="${d}">${d}</option>`).join('')}</select></td><td><input aria-label="Budget Name" data-bulk="name" placeholder="Budget description"></td><td><select aria-label="Currency" data-bulk="currency">${currencyOptions()}</select></td><td><input aria-label="Proposed Amount" data-bulk="proposed" type="number" min="0" step="any" placeholder="Optional"></td><td class="ge-budget-bulk-result">Pending review</td><td><button type="button" class="ge-btn secondary" data-bulk-remove>Remove</button></td>`;rows.appendChild(tr);tr.querySelector('[data-bulk-remove]').addEventListener('click',()=>{tr.remove();invalidate()});tr.querySelectorAll('input,select').forEach(x=>x.addEventListener('input',invalidate));invalidate();}
 let reviewed=[];function invalidate(){reviewed=[];confirm.hidden=true;rows.querySelectorAll('.ge-budget-bulk-result').forEach(e=>{if(e.dataset.saved!=='true')e.textContent='Pending review'});}
 function read(tr){const o={};tr.querySelectorAll('[data-bulk]').forEach(el=>o[el.dataset.bulk]=el.value.trim());return o;}
 function key(x){return [x.station.toUpperCase(),x.year,x.domain,x.name.toLowerCase().replace(/\s+/g,' ')].join('|')}
 function review(){const existing=(GEBudgetCost.read().budgets||[]).map(b=>key({station:String(b.station||''),year:String(b.year||''),domain:String(b.planningDomain||''),name:String(b.name||'')}));const seen=new Set(existing);reviewed=[];
  rows.querySelectorAll('tr').forEach(tr=>{const x=read(tr),result=tr.querySelector('.ge-budget-bulk-result');if(result.dataset.saved==='true')return;let error='';
   if(!scopeStations().includes(x.station))error='Select a valid BO';else if(!/^20\d\d$/.test(x.year))error='Invalid fiscal year';else if(!domains.includes(x.domain))error='Select a domain';else if(!x.name)error='Budget name required';else if(x.proposed!==''&&(!Number.isFinite(Number(x.proposed))||Number(x.proposed)<0))error='Invalid proposed amount';else if(seen.has(key(x)))error='Potential duplicate — review existing record';
   if(!error){seen.add(key(x));reviewed.push({tr,x});result.textContent='Valid Draft';}else result.textContent=error;
  });confirm.hidden=!reviewed.length;message.textContent=`${reviewed.length} draft(s) valid for submission. Records with errors or duplicates are excluded. Approval remains unchanged.`;}
 block.querySelector('#geBulkToggle').addEventListener('click',e=>{workspace.hidden=!workspace.hidden;e.currentTarget.setAttribute('aria-expanded',String(!workspace.hidden));e.currentTarget.textContent=workspace.hidden?'Open Draft Grid':'Close Draft Grid';});
 block.querySelector('#geBulkAdd').addEventListener('click',addRow);block.querySelector('#geBulkReview').addEventListener('click',review);
 confirm.addEventListener('click',async()=>{if(!reviewed.length)return;const batch=[...reviewed];confirm.disabled=true;let saved=0,failed=0;
  for(const {tr,x} of batch){const status=tr.querySelector('.ge-budget-bulk-result');try{await GEBudgetCost.save('budgets',{name:x.name,year:Number(x.year),station:x.station,ownerType:'BO',planningDomain:x.domain,currency:x.currency,status:'Draft',proposedAmount:x.proposed===''?null:Number(x.proposed),approvedAmount:null,revisedApprovedAmount:null});status.textContent='Saved Draft';status.dataset.saved='true';tr.querySelectorAll('input,select,[data-bulk-remove]').forEach(el=>el.disabled=true);saved++;}catch(e){status.textContent='Save failed: '+String(e.message||e);failed++;}}
  reviewed=[];confirm.hidden=true;confirm.disabled=false;message.textContent=`${saved} draft(s) saved; ${failed} failed. Review unsuccessful rows before trying again.`;refresh();});
 addRow();addRow();addRow();
}
mountBulkDraft();

$('bStation').addEventListener('change',region);$('bDomain').addEventListener('change',()=>{updatePlanningOptions();showLounge()});['bRate','bVisitors'].forEach(x=>$(x).addEventListener('input',updateCalculation));$('newBudget').addEventListener('click',clearEdit);
$('fCost').addEventListener('change',()=>{const c=GEBudgetCost.costObject(value('fCost'));if(c?.station)$('fStation').value=c.station;});
$('saveBudget').addEventListener('click',()=>submit($('saveBudget'),saveBudget));
$('saveCO').addEventListener('click',()=>submit($('saveCO'),()=>GEBudgetCost.save('costObjects',{name:value('cName'),initiativeId:value('cInit'),category:value('cCat'),station:value('cStation'),currency:value('cCur'),owner:value('cOwner'),status:value('cStatus')})));
$('saveFinancial').addEventListener('click',()=>submit($('saveFinancial'),()=>{const b=GEBudgetCost.budget(value('fBudget')),co=GEBudgetCost.costObject(value('fCost'));return GEBudgetCost.save(value('fType'),{budgetId:value('fBudget'),costObjectId:value('fCost'),amount:amount('fAmount'),station:value('fStation')||co?.station||b?.station||'',currency:co?.currency||b?.currency||'IDR',period:value('fPeriod'),reference:value('fRef'),status:value('fStatus')})}));
window.addEventListener('gx-data-hydrated',()=>{if(GEBudgetCost.stats().onlineReady){refresh();refreshBulkStationOptions();}});
GEBudgetCost.ready().then(async()=>{await GEStore.hydrate(['airports','initiatives','lounges','groundHandlers','serviceProcurement','boSpaces','airportSystems','stationMaterials','currencies','referenceCatalog']);refresh();refreshBulkStationOptions();const target=new URLSearchParams(location.search).get('budgetId');const b=target&&GEBudgetCost.budget(target);if(b)fillEdit(b);status('Financial records are ready. Proposed, Approved and Revised values remain separate.');}).catch(e=>status('Unable to load online financial data: '+e.message));
})();
