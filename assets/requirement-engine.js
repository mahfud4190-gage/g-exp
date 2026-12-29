/* Pure, read-only requirement evaluation shared by Station/HO views. */
(function(root){
  'use strict';
  const rows=x=>Array.isArray(x)?x:[];
  function alignmentSummary(alignments,source){const raw=rows(alignments).filter(x=>x.relationship===source),keys=new Set(raw.map(x=>[x.airline,x.capability].join('|')));
    return {records:raw.length,combinations:keys.size,repeated:raw.length-keys.size,explicitStationScope:raw.filter(x=>rows(x.stations).length>0).length};
  }
  function evaluate(data,{source,station,partner=''}){const requirements=rows(data.requirements).filter(r=>r.source===source&&r.status==='Active'&&
      (r.scopeType==='ALL'||(r.scopeType==='SPECIFIC'&&rows(r.stationCodes).includes(station)))&&(!partner||!r.airlineId||r.airlineId===partner));
    const count={Available:0,Partial:0,Unavailable:0,Unknown:0},issues=[],mapped=[];let numerator=0,denominator=0;
    for(const r of requirements){const current=rows(data.current).find(x=>x.stationCode===station&&x.capabilityId===r.capabilityId);
      const evidence=!!(current?.sourceRef||current?.evidenceReference),status=evidence&&['Available','Partial','Unavailable'].includes(current?.availability)?current.availability:'Unknown';count[status]++;
      const weight=Number(r.weight);if(weight>0){denominator+=weight;if(status==='Available')numerator+=weight}else issues.push('WEIGHT_MISSING');
      if(!r.capabilityId)issues.push('CAPABILITY_MISSING');if(status==='Unknown')issues.push('CURRENT_UNVERIFIED');
      if(status==='Partial')issues.push('PARTIAL_RULE_PENDING');mapped.push({requirement:r,status,capability:current});
    }
    if(!requirements.length)issues.push('NO_REQUIREMENTS');
    if((source==='SkyTeam'||source==='Interline')&&!partner)issues.push('PARTNER_NOT_SELECTED');
    const canScore=!issues.length&&denominator>0;
    return {rows:mapped,counts:count,issues:[...new Set(issues)],numerator,denominator,percent:canScore?Math.round(numerator/denominator*100):null};
  }
  // A verified station/category catalogue is required before displaying a ratio.
  function evaluateControl(requirements,profile,station,category,sourceRows){
    const active=rows(requirements).filter(r=>r.controlCategoryId===category&&r.status==='Active');
    const scope=profile?.controlApplicability?.[category];
    const evidence=rows(sourceRows);
    if(!scope||scope.validated!==true||!Array.isArray(scope.requirementIds))
      return {state:evidence.length||active.length?'Need Validation':'No Data',completed:null,required:null};
    if(scope.period&&scope.period!=='all')return {state:'Need Validation',completed:null,required:null};
    const selected=[...new Set(scope.requirementIds)].map(id=>active.find(r=>String(r.id)===String(id)));
    if(selected.some(r=>!r))return {state:'Need Validation',completed:null,required:null};
    let completed=0,required=0;
    for(const r of selected){
      const a=r.applicabilityByStation?.[station];
      if(!a||a.validated!==true||!['Required','Optional','Not Applicable'].includes(a.status))return {state:'Need Validation',completed:null,required:null};
      if(a.status!=='Required')continue;
      required++;
      if(a.fulfillmentStatus==='Fulfilled'&&a.evidenceReference&&evidence.some(x=>String(x.record?.id)===String(a.evidenceReference)&&!x.shared))completed++;
    }
    if(!required&&selected.length&&selected.every(r=>r.applicabilityByStation[station].status==='Not Applicable'))return {state:'Not Applicable',completed:null,required:null};
    return {state:'Verified',completed,required};
  }
  root.GERequirementEngine={alignmentSummary,evaluate,evaluateControl};
})(typeof window!=='undefined'?window:globalThis);
