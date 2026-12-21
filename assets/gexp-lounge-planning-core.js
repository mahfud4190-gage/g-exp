/* G-Exp Lounge Visitor & Budget Planning — pure calculation and import validation.
 * Null means unknown; never coerce missing facts into zero or overwrite approvals.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.GELoungePlanningCore=api;})(typeof window!=='undefined'?window:globalThis,function(){'use strict';
 const text=v=>String(v??'').trim(),upper=v=>text(v).toUpperCase();
 const number=v=>v===null||v===undefined||text(v)===''?null:(Number.isFinite(Number(v))?Number(v):null);
 const positive=v=>{const n=number(v);return n!==null&&n>=0?n:null};
 const ratio=v=>{const n=number(v);if(n===null)return null;return n>1&&n<=100?n/100:n>=0&&n<=1?n:null};
 const validYear=v=>Number.isInteger(Number(v))&&Number(v)>=2000&&Number(v)<=2100;
 const add=(a,b)=>a===null||b===null?null:a+b;
 const mul=(a,b)=>a===null||b===null?null:a*b;
 const money=(v,c)=>v===null||v===undefined?'Not available':`${text(c)||'IDR'} ${Number(v).toLocaleString('en-US',{maximumFractionDigits:2})}`;
 function visitors(input){
  const method=upper(input.method||'SOURCE');let base=null;
  if(method==='SOURCE')base=positive(input.sourceVisitors);
  else if(method==='RPP')base=positive(input.rppVisitors);
  else if(method==='MANUAL')base=positive(input.manualVisitors);
  else if(method==='HISTORICAL'||method==='PRIOR FORECAST'){const hist=positive(method==='PRIOR FORECAST'?input.priorForecast:input.historicalVisitors),growth=number(input.growth);base=hist===null||growth===null?null:hist*(1+growth);}
  else if(method==='FLIGHT-BASED'||method==='FLIGHT BASED'){
   const flights=positive(input.flights),seats=positive(input.businessSeats),slf=ratio(input.slf),bu=ratio(input.businessUtilization);
   const platinum=positive(input.platinumPerFlight),elite=positive(input.elitePlusPerFlight),other=positive(input.otherPerFlight),loyalty=ratio(input.loyaltyUtilization);
   // Flight-based buckets must be mutually exclusive; source classification is validated separately.
   const business=flights===null||seats===null||slf===null||bu===null?null:flights*seats*slf*bu;
   const loyaltyCount=flights===null||platinum===null||elite===null||other===null||loyalty===null?null:flights*(platinum+elite+other)*loyalty;
   base=add(business,loyaltyCount);
  }
  const buffer=number(input.buffer),factor=buffer===null?null:1+buffer;
  if(base===null)return {visitors:null,base:null,method,validation:'Need Validation'};
  if(method!=='MANUAL'&&method!=='SOURCE'&&factor===null)return {visitors:null,base,method,validation:'Need Validation'};
  if(factor!==null&&factor<0)return {visitors:null,base,method,validation:'Need Validation'};
  return {visitors:(method==='MANUAL'||method==='SOURCE')?base:base*factor,base,method,validation:'Calculated'};
 }
 function tariff(x){const approved=positive(x.approved),override=positive(x.override),existing=positive(x.existing),esc=number(x.escalation),tax=number(x.additionalTax);
  const base=approved!==null?approved:override!==null?override:existing===null||esc===null?null:existing*(1+esc);
  if(base===null||tax===null||tax<0)return {rate:null,base,validation:'Need Validation'};
  return {rate:base*(1+tax),base,validation:'Calculated'};
 }
 function monthly(annualVisitors,rate,profile){const qty=positive(annualVisitors),unit=positive(rate);if(qty===null||unit===null)return null;
  const weights=Array.isArray(profile)?profile.map(number):null;
  if(weights&&weights.length!==12)return null;
  const splits=weights&&weights.every(x=>x!==null&&x>=0)&&weights.reduce((a,b)=>a+b,0)>0?weights.map(x=>x/weights.reduce((a,b)=>a+b,0)):Array(12).fill(1/12);
  return splits.map((share,i)=>({month:i+1,visitors:qty*share,requirement:qty*share*unit}));
 }
 function reconcile(x){const requirement=positive(x.requirement),existingFRA=positive(x.existingFRA),approvedFRA=positive(x.approvedFRA),approvedBudget=positive(x.approvedBudget),actual=positive(x.actual);
  return {requirement,existingFRACoverage:existingFRA,approvedFRACoverage:approvedFRA,
   newFRARequirement:requirement===null||existingFRA===null?null:Math.max(0,requirement-existingFRA),
   uncoveredRequirement:requirement===null||approvedFRA===null?null:Math.max(0,requirement-approvedFRA),
   remainingFRA:approvedFRA===null||actual===null?null:approvedFRA-actual,
   remainingBudget:approvedBudget===null||actual===null?null:approvedBudget-actual};
 }
 const normalizeStation=v=>upper(v);
 const invalidStation=v=>!(/^[A-Z0-9]{3,4}$/.test(v))||v==='ALL'||v==='ALL STATION';
 function mapGrid(grid,expected){const header=grid?.[4];if(!Array.isArray(header)||!expected.every(x=>header.includes(x)))throw Error('Workbook sheet does not match the approved Lounge Planning template.');return (grid||[]).slice(5).filter(r=>r&&r.some(v=>text(v)!=='')).map((row,i)=>({sourceRow:i+6,...Object.fromEntries(header.map((h,j)=>[text(h),row[j]??null]).filter(x=>x[0]))}));}
 function workbookRows(grids){const needed={'Visitor Plan':['Station','Year','Method'],'Rate Planning':['Station','Year','Currency'],'FRA Register':['Station','Year','FRA type'],'Monthly Plan':['Station','Year','Currency'],'Budget Calculation':['Station','Year','Currency']};
  const parsed={};for(const [sheet,keys] of Object.entries(needed)){if(!grids[sheet])throw Error('Required worksheet missing: '+sheet);parsed[sheet]=mapGrid(grids[sheet],keys);}
  const keyed=(rows)=>new Map(rows.map(r=>[`${normalizeStation(r.Station)}|${r.Year}`,r]));
  const byRate=keyed(parsed['Rate Planning']),byMonthly=keyed(parsed['Monthly Plan']),byBudget=keyed(parsed['Budget Calculation']);
  const fraGroups=new Map();for(const r of parsed['FRA Register']){const k=`${normalizeStation(r.Station)}|${r.Year}`;if(!fraGroups.has(k))fraGroups.set(k,[]);fraGroups.get(k).push(r);}
  const duplicate=new Set(),seen=new Set();const results=[];
  for(const v of parsed['Visitor Plan']){const station=normalizeStation(v.Station),year=Number(v.Year),key=`${station}|${year}`;const issues=[];
   if(invalidStation(station))issues.push('Invalid or combined station');if(!validYear(year))issues.push('Invalid fiscal year');if(seen.has(key))issues.push('Duplicate station/year');seen.add(key);
   const r=byRate.get(key),fraRows=fraGroups.get(key)||[],m=byMonthly.get(key),b=byBudget.get(key);
   if(!r)issues.push('Rate Planning missing');if(!m)issues.push('Monthly Plan missing');
   const forecast=visitors({method:v.Method,sourceVisitors:v['Source full-year visitor'],rppVisitors:v['RPP annual reference'],manualVisitors:v['Manual annual visitor'],historicalVisitors:v['2026 actual visitor'],priorForecast:v['Prior-year forecast'],growth:v.Growth,flights:v['Planned flights'],businessSeats:v['Business seats / flight'],slf:v['Business SLF'],businessUtilization:v['Business utilization'],platinumPerFlight:v['Platinum / flight'],elitePlusPerFlight:v['Elite Plus / flight'],otherPerFlight:v['Other / flight'],loyaltyUtilization:v['Loyalty / other utilization'],buffer:v['Buffer (derived methods)']});
   const rate=r?tariff({approved:r['Approved rate (manual)'],override:r['Rate override'],existing:r['Existing tariff / pax'],escalation:r['Annual escalation'],additionalTax:r['Additional tax %']}):{rate:null};
   if(forecast.visitors===null)issues.push('Forecast inputs incomplete');if(rate.rate===null)issues.push('Rate basis requires validation');
   if(fraRows.some(f=>positive(f['Approved amount'])!==null))issues.push('FRA approval requires canonical record verification');
   const currency=upper(r?.Currency||m?.Currency||b?.Currency||'');if(!/^[A-Z]{3}$/.test(currency))issues.push('Currency missing');
   const monthNames=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
   const sourceMonthlyVisitors=m?monthNames.map(name=>positive(m[name+' visitor'])):null;
   const sourceMonthlyRequirement=m?monthNames.map(name=>positive(m[name+' requirement'])):null;
   const expected=mul(forecast.visitors,rate.rate),sourceReq=positive(b?.['Full-year requirement']);
   if(expected!==null&&sourceReq!==null&&Math.abs(expected-sourceReq)>Math.max(1,sourceReq*0.005))issues.push('Calculated requirement differs from workbook');
   results.push({station,year,key,currency,method:forecast.method,visitors:forecast.visitors,rate:rate.rate,calculatedRequirement:expected,sourceRequirement:sourceReq,sourceRow:v.sourceRow,sourceMonthlyVisitors,sourceMonthlyRequirement,sourceServiceId:r?.['Master service ID']||null,sourceReference:fraRows.map(f=>text(f['FRA reference'])).filter(Boolean).join('; ')||null,sourceFRAAmount:null,sourceFRARecords:fraRows.length,issues,source:{visitor:v['Source']||'',rate:r?.Source||'',fra:fraRows.map(f=>f.Source).filter(Boolean).join('; ')}});
  }
  return results;
 }
 return {number,positive,visitors,tariff,monthly,reconcile,mapGrid,workbookRows,money,normalizeStation,invalidStation};
});
