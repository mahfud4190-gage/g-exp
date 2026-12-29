/* G-Exp financial relationships: Initiative and Planning are read-only views.
 * Budget & Financial remains the only writer for links, allocations and transfers.
 */
(function(){'use strict';if(!window.GEBudgetCost||!window.GEStore)return;
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const href=id=>'app.html?page=budget-cost'+(id?'&budgetId='+encodeURIComponent(id):'');
const fmt=(v,c='IDR')=>v===null||v===undefined||!Number.isFinite(Number(v))?'Not available':E(c||'IDR')+' '+Number(v).toLocaleString('en-US',{maximumFractionDigits:2});
const title=x=>E(x.businessCode||x.pkCode||x.name||x.id);
function row(x,link){const approval=x.revisedApprovedAmount??x.approvedAmount;return `<tr><td><a href="${href(x.id)}">${title(x)}</a></td><td>${E(x.station||x.ownerType||'HO')}</td><td>${E(x.year||'—')}</td><td>${fmt(x.proposedAmount,x.currency)}</td><td>${fmt(approval,x.currency)}</td>${link?`<td>${fmt(link.allocatedAmount,x.currency)}</td>`:''}<td>${E(x.status||'Draft')}</td></tr>`;}
function table(rows,withAllocation=false){return `<div class="ge-table-wrap"><table data-table-manual><thead><tr><th>Budget</th><th>Station / Owner</th><th>Fiscal Year</th><th>Proposed</th><th>Approved / Revised</th>${withAllocation?'<th>Allocated to Initiative</th>':''}<th>Status</th></tr></thead><tbody>${rows.map(({budget,link})=>row(budget,link)).join('')}</tbody></table></div>`;}
function workTable(programs,activities,budgets){if(!activities.length)return '<p>No imported work programs or activities are available.</p>';const byId=new Map(programs.map(x=>[String(x.id),x]));return `<div class="ge-table-wrap"><table><thead><tr><th>PK Code</th><th>Work Program</th><th>AK Code</th><th>Activity</th><th>Owner</th><th>Budget</th></tr></thead><tbody>${activities.map(a=>{const p=byId.get(String(a.programId))||{},lines=budgets.filter(b=>String(b.activityId)===String(a.id));return `<tr><td>${E(a.pkCode||p.pkCode||'—')}</td><td>${E(p.name||'—')}</td><td>${E(a.akCode||'—')}</td><td>${E(a.name||'—')}</td><td>${E(a.ownerCode||'—')}</td><td>${lines.length?lines.map(b=>`<a href="${href(b.id)}">${title(b)}</a>`).join(', '):'No linked budget'}</td></tr>`}).join('')}</tbody></table></div>`;}
function linkedFor(id,budgets,links){const entries=new Map();for(const b of budgets){if(id&&String(b.initiativeId||'')===String(id))entries.set(String(b.id),{budget:b,link:null});}
 for(const l of links){if(l.status!=='Active'||String(l.initiativeId)!==String(id))continue;const budget=budgets.find(b=>String(b.id)===String(l.budgetId));if(budget)entries.set(String(budget.id),{budget,link:l});}
 return [...entries.values()];}
function render(){const finance=GEBudgetCost.read(),budgets=finance.budgets||[],st=GEStore.get(),links=st.financialBudgetLinks||[];
 const globalPanel=document.getElementById('initiativeFinancePanel');if(globalPanel){globalPanel.hidden=true;globalPanel.style.display='none';} // Linked budgets belong to the selected Initiative detail.
 const detail=document.getElementById('initiativeLinkedBudgetDetail');if(detail){const id=detail.dataset.initiativeId,rows=linkedFor(id,budgets,links);detail.innerHTML=`<h3>Linked Budgets</h3><p>Budget records are managed from <a href="${href()}">Budget & Financial</a>.</p>`+(rows.length?table(rows,true):'<p>No budget linked to this Initiative.</p>');}
 const p=document.getElementById('planningFinancialSummary');if(p){const domain=new URLSearchParams(location.search).get('page')||'',category=new URLSearchParams(location.search).get('category')||'',mapping={'lounge-list':['LOUNGE'],'service-provider':['LOUNGE','GHA','AIRPORT_OPERATOR','CATERING'],'space-building':['SPACE_BUILDING'],'station-resources':['STATION_MATERIAL'],'airport-systems-planning':['AIRPORT_SYSTEMS'],'airport-cost-structure':['AIRPORT_OPERATOR'],'planning-workspace':[]};const types=mapping[domain]||[];const matches=domain==='planning-workspace'?budgets:budgets.filter(x=>types.includes(x.planningDomain)&&(!category||x.planningDomain===category));p.innerHTML=matches.length?table(matches.map(budget=>({budget}))):'<p>No linked budgets for this domain.</p>';}
 const workHost=document.getElementById('initiativeWorkProgramRegister');if(workHost){const panel=workHost.closest('.ge-panel');if(panel&&!panel.dataset.compact){panel.dataset.compact='true';const heading=panel.querySelector('h3'),p=panel.querySelector('p');const detailWrap=document.createElement('details');detailWrap.className='ge-work-program-register';const summary=document.createElement('summary');summary.textContent='Imported Work Programs & Activities';detailWrap.append(summary,workHost);panel.replaceChildren(detailWrap);}
 workHost.innerHTML=workTable(st.workPrograms||[],st.workActivities||[],budgets);const summary=workHost.closest('details')?.querySelector('summary');if(summary)summary.textContent=`Imported Work Programs & Activities (${(st.workActivities||[]).length})`;
 }
 const edit=document.getElementById('initiativeBudgetReadonly');if(edit){const id=document.getElementById('initiativeEditIdV224')?.value||'',rows=linkedFor(id,budgets,links);edit.innerHTML=`<strong>Linked Budgets</strong><p>${rows.length?rows.map(({budget,link})=>`${E(budget.year)} · ${fmt(link?.allocatedAmount??budget.revisedApprovedAmount??budget.approvedAmount,budget.currency)}`).join(' · '):'No linked budget.'} <a href="${href()}">View Budget & Financial</a></p>`;}
}
window.geRenderLinkedFinancial=render;
// A Planning financial summary only needs financialBudgets. Do not wait for all
// financial collections or work program registers before rendering service cards.
const route=new URLSearchParams(location.search).get('page')||'';
const planningRoute=new Set(['service-provider','lounge-list','space-building','station-resources','airport-systems-planning','airport-cost-structure','planning-workspace']);
const planningOnly=planningRoute.has(route)&&!!document.getElementById('planningFinancialSummary');
const financialKeys=planningOnly?['financialBudgets']:null;
let financeReady=false;
const panelError=message=>{
 for(const id of (planningOnly?['planningFinancialSummary']:['initiativeFinancialSummary','planningFinancialSummary','initiativeLinkedBudgetDetail'])){
  const n=document.getElementById(id);if(n)n.textContent=message;
 }
};
const loadFinancial=async()=>{
 try{
  if(planningOnly){
   const host=document.getElementById('planningFinancialSummary');
   if(host)host.textContent='Loading financial summary independently of service records…';
   await GEStore.waitAuth();
   await GEStore.hydrate(financialKeys);
  }else{
   await GEBudgetCost.ready();
   await GEStore.hydrate(['financialBudgetLinks','workPrograms','workActivities']);
  }
  financeReady=true;
  if(document.getElementById('planningFinancialSummary')||document.getElementById('initiativeLinkedBudgetDetail')||document.getElementById('initiativeWorkProgramRegister')||document.getElementById('initiativeBudgetReadonly'))render();
 }catch(e){panelError('Unable to load linked budgets. Please reopen this view to retry.');}
};
loadFinancial();
window.addEventListener('gx-data-hydrated',()=>{if(financeReady)render()});
window.addEventListener('gexp-initiative-detail-opened',()=>{if(financeReady)render()});
window.addEventListener('gx-data-background-refresh',event=>{if((event.detail?.collections||[]).some(x=>['financialBudgets','financialBudgetLinks','financialAllocations','financialActuals','financialCommitments','financialForecasts','workPrograms','workActivities'].includes(x))&&financeReady)render()});
})();
