/* ==============================================================
   Canonical shared table controls
   Every table: 10 / 20 / 50 rows + clickable sortable headers.
   The displayed "No" value stays attached to its original row.
   ============================================================== */
const GETableState = new WeakMap();

function geComparable(text){
  const s=String(text??'').trim();
  const normalized=s.replace(/\s+/g,' ');
  if(/^[-+]?\d+(?:[.,]\d+)?%?$/.test(normalized)){
    return {type:'number', value:Number(normalized.replace('%','').replace(',','.'))};
  }
  const idDate=normalized.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if(idDate)return {type:'number',value:new Date(+idDate[3],+idDate[2]-1,+idDate[1]).getTime()};
  const iso=normalized.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if(iso)return {type:'number',value:new Date(+iso[1],+iso[2]-1,+iso[3]).getTime()};
  const monthNames={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11};
  const namedDate=normalized.toLowerCase().match(/^(\d{1,2})\s+([a-z]{3,9})\s+(\d{4})$/i);
  if(namedDate){const key=namedDate[2].slice(0,3),month=monthNames[key];if(month!==undefined)return {type:'number',value:new Date(+namedDate[3],month,+namedDate[1]).getTime()};}
  const currency=normalized.match(/^(IDR|USD|SGD|AUD|JPY|CNY|SAR|MYR)\s*([\d.,]+)/i);
  if(currency)return {type:'number',value:Number(currency[2].replace(/[.,]/g,''))};
  return {type:'text',value:normalized.toLocaleLowerCase('id-ID')};
}
function geCompare(a,b){
  if(a.type==='number'&&b.type==='number')return a.value-b.value;
  return String(a.value).localeCompare(String(b.value),'id',{numeric:true,sensitivity:'base'});
}
function geTablePage(total,page,size){
  const pages=Math.max(1,Math.ceil(total/size));
  const current=Math.max(1,Math.min(page,pages));
  const start=(current-1)*size;
  return {page:current,pages,start,end:Math.min(start+size,total),total,size};
}
function geUpdatePager(controls,model){
  controls.querySelector('select').value=String(model.size);
  const info=model.total
    ?`Showing ${model.start+1}–${model.end} of ${model.total} records`
    :'No records';
  const label=`Page ${model.page} / ${model.pages}`;
  const infoNode=controls.querySelector('.table-info'),pageNode=controls.querySelector('.table-page-info');
  if(infoNode.textContent!==info)infoNode.textContent=info;
  if(pageNode.textContent!==label)pageNode.textContent=label;
  controls.querySelector('.prev').disabled=model.page<=1;
  controls.querySelector('.next').disabled=model.page>=model.pages;
}
function geCreatePager(model,onChange){
  const controls=document.createElement('nav');
  controls.className='table-controls';
  controls.setAttribute('aria-label','Table pagination');
  controls.innerHTML=`<div class="table-size-control"><span>Show</span>
    <select aria-label="Rows per page"><option>10</option><option>20</option><option>50</option></select>
    <span>records</span></div>
    <div class="table-page-control"><span class="table-info" aria-live="polite"></span>
      <button type="button" class="table-page-btn prev" aria-label="Previous page">‹</button>
      <span class="table-page-info"></span>
      <button type="button" class="table-page-btn next" aria-label="Next page">›</button>
    </div>`;
  geUpdatePager(controls,model);
  controls.querySelector('select').onchange=e=>onChange(1,Number(e.target.value),'select');
  controls.querySelector('.prev').onclick=()=>onChange(model.page-1,model.size,'.prev');
  controls.querySelector('.next').onclick=()=>onChange(model.page+1,model.size,'.next');
  return controls;
}
function geIsActionHeader(cell){
  return cell.hasAttribute('data-table-action')||/^(actions?|aksi|kelola|tindakan|manage|controls?)$/i.test(cell.textContent.trim().replace(/[↑↓↕]/g,'').trim());
}
function geTableActionCells(table,rows){
  const headers=[...(table.tHead?.rows[0]?.cells||[])];
  let column=0;
  const actionColumns=new Set();
  for(const header of headers){
    if(header.colSpan===1&&geIsActionHeader(header)){
      header.classList.add('ge-table-action-heading');
      actionColumns.add(column);
    }
    column+=header.colSpan;
  }
  if(!actionColumns.size)return;
  table.closest('.table-scroll,.table-wrap,.ge-table-wrap')?.classList.add('ge-table-action-scroll');
  const control='button,a[href],form';
  for(const row of rows){
    let index=0;
    for(const cell of row.cells){
      if(cell.colSpan===1&&actionColumns.has(index)){
        cell.classList.add('ge-table-action-cell');
        const direct=[...cell.children].filter(item=>item.matches(control));
        if(direct.length){
          let group=[...cell.children].find(item=>item.classList.contains('ge-table-action-group'));
          if(!group){
            group=table.ownerDocument.createElement('div');
            group.className='ge-table-action-group';
            cell.insertBefore(group,direct[0]);
          }
          group.append(...direct);
        }
        for(const item of cell.children){
          if(!item.matches(control)&&[...item.children].some(child=>child.matches(control)))item.classList.add('ge-table-action-group');
        }
      }
      index+=cell.colSpan;
    }
  }
}
function geTableApply(table){
  const state=GETableState.get(table);
  const tbody=table.tBodies[0];
  if(!state||!tbody)return;
  const rows=[...tbody.rows];
  const displayed=rows.filter(row=>!row.hidden&&row.cells[0]?.tagName==='TD'&&
    (row.cells.length>1||row.cells[0].colSpan===1));
  Object.assign(state.model,geTablePage(displayed.length,state.model.page,state.model.size));
  const records=new Set(displayed);
  const visible=new Set(displayed.slice(state.model.start,state.model.end));
  rows.forEach(row=>{
    const display=!records.has(row)&&row.cells.length===1&&row.cells[0].colSpan>1?'':visible.has(row)?'':'none';
    if(row.style.display!==display)row.style.display=display;
  });
  geTableActionCells(table,rows);
  geUpdatePager(state.controls,state.model);
}
function geTableSort(table,col,th){
  const state=GETableState.get(table); if(!state)return;
  const tbody=table.tBodies[0]; if(!tbody)return;
  const dir=(state.sortCol===col && state.sortDir==='asc')?'desc':'asc';
  state.sortCol=col; state.sortDir=dir; state.model.page=1;
  [...table.tHead.querySelectorAll('th')].forEach(h=>{h.classList.remove('sort-asc','sort-desc');h.removeAttribute('aria-sort')});
  th.classList.add(dir==='asc'?'sort-asc':'sort-desc');
  th.setAttribute('aria-sort',dir==='asc'?'ascending':'descending');

  const rows=[...tbody.rows].map((row,idx)=>({row,idx,key:geComparable(row.cells[col]?.textContent||'')}));
  rows.sort((a,b)=>{const c=geCompare(a.key,b.key); return (c===0?a.idx-b.idx:c)*(dir==='asc'?1:-1)});
  rows.forEach(x=>tbody.appendChild(x.row));
  geTableApply(table);
}
function geBindTableHead(table,state){
  const headers=table.tHead?.rows[0]?.cells||[];
  [...headers].forEach((th,col)=>{
    if(state.headers.has(th)||geIsActionHeader(th)||th.onclick||th.matches('[data-sort],[data-sub-sort]')||th.querySelector('button,a,input,select'))return;
    state.headers.add(th);
    th.classList.add('sortable-th');
    th.tabIndex=0;
    th.title='Klik untuk mengurutkan data';
    th.addEventListener('click',()=>geTableSort(table,col,th));
    th.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();geTableSort(table,col,th)}});
  });
}
  const geTableRoute = () => {const f=(location.pathname.split('/').pop()||'index.html').toLowerCase();if(f==='app.html'){const r=String(new URLSearchParams(location.search).get('page')||'index').toLowerCase();const a=(window.GE_ROUTE_ALIASES||{})[r]||r;return a.split('?')[0]+'.html'}return f};
  const TABLE_ROUTES = new Set([
    'service-planning.html','lounge-list.html','branch-office-planning.html','gaso-planning.html','planning-documents.html',
    'admin.html','customer-experience.html','readiness.html','budget-cost.html','station-material.html','airport-systems.html',
    'bo-space.html','lounge-procurement.html','lounge-visitor.html','lounge-flights.html','lounge-purchase.html','data.html',
    'network-stations.html','agreement-service.html','initiative-traceability.html','initiative-conversion.html','improvement-intake.html',
    'calendar.html','touchpoint.html','service-capability.html','service-locations.html','master-data.html','audit-log.html'
  ]);

  const STATUS = {
    positive: new Set(['covered','valid','completed','available','active','on track','compliant','verified','published','ready','achieved','feasible','effective','paid','current','on time','exceed','meet','supports','departed','ok','meet','exceed']),
    warning: new Set(['follow-up','attention','partial','expiring soon','pending','pending verification','review','at risk','below','gap identified','not updated','under review','hold','on hold','upcoming','scheduled','delayed','partially achieved','review','below','partial / review']),
    critical: new Set(['expired','critical','overdue','not available','failed','fail','not compliant','not achieved','invalid','rejected','cancelled','not feasible','unable to verify','warn','tidak terdapat dokumen legalitas yang valid','terminated']),
    process: new Set(['in progress','on progress','submitted','processing','draft','proposed','planning','implementation','training','inspection','open','in_progress','processing','on progress']),
    neutral: new Set(['unknown','n/a','na','not configured','not assessed','not applicable','unavailable','no data','archived','superseded','legacy imported','not started','inactive','future'])
  };

  function semanticStatus(value){
    const v=String(value??'').trim().toLowerCase();
    for(const [kind,set] of Object.entries(STATUS)) if(set.has(v)) return kind;
    if(v==='resolved') return 'positive';
    return null;
  }

  function decorateStatusElement(el){
    if(!el || el.dataset.gxStatusDecorated==='1') return;
    const kind=semanticStatus(el.textContent);
    if(!kind) return;
    el.dataset.gxStatusDecorated='1';
    el.classList.add('gx-status-badge','gx-status-'+kind);
    el.setAttribute('data-status-semantic',kind);
  }

  function decorateStatusCells(table){
    const heads=[...(table.tHead?.rows?.[0]?.cells||[])].map(x=>String(x.textContent||'').trim().toLowerCase());
    [...table.tBodies].forEach(tb=>[...tb.rows].forEach(row=>Array.from(row.cells).forEach((cell,i)=>{
      const h=heads[i]||'';
      if(/status|state|result|availability|publication|workflow|condition|severity|decision|pencapaian/i.test(h)){
        if(cell.children.length===1 && cell.firstElementChild.matches?.('span,.pill,.planning-status,[class*="status"]')) decorateStatusElement(cell.firstElementChild);
        else {
          const kind=semanticStatus(cell.textContent);
          if(kind&&!cell.querySelector('button,a,input,select,textarea,form')){
            const text=cell.textContent.trim();
            cell.textContent='';
            const span=document.createElement('span');
            span.className='gx-status-badge gx-status-'+kind;
            span.dataset.statusSemantic=kind;
            span.textContent=text;
            cell.appendChild(span);
          }
        }
      }
    })));
  }

  function classifyTable(table){
    if(!TABLE_ROUTES.has(geTableRoute())||table.hasAttribute('data-table-manual')) return;
    table.dataset.gxTableStandard='1';
    table.classList.add('gx-table-standard');
    const heads=[...(table.tHead?.rows?.[0]?.cells||[])];
    heads.forEach((th,i)=>{
      const h=String(th.textContent||'').trim().toLowerCase();
      const cells=[...(table.tBodies?.[0]?.rows||[])].map(r=>r.cells[i]).filter(Boolean);
      let type='text';
      if(/action|kelola|manage|update|hapus|decision|trace|link/i.test(h)) type='action';
      else if(/status|state|result|availability|publication|workflow|condition|severity/i.test(h)) type='status';
      else if(/document|dokumen|lampiran|reference|referensi|file/i.test(h)) type='document';
      else if(/date|tanggal|waktu|mulai|berakhir|period|due|deadline|tahun/i.test(h)) type='date';
      else if(/price|harga|amount|cost|budget|nilai|currency/i.test(h)) type='currency';
      else if(/no\.?$|count|total|score|value|jumlah|gap|size|capacity/i.test(h)) type='number';
      th.classList.add('gx-col-'+type);
      if(type==='action') th.setAttribute('aria-label',(th.textContent.trim()||'Action')+' — kolom tindakan');
      cells.forEach(cell=>{
        cell.classList.add('gx-cell-'+type);
        if(type==='document' || cell.textContent.trim().length>55){
          const full=cell.textContent.trim();
          if(full) cell.title=full;
          cell.classList.add('gx-cell-long');
        }
      });
    });
    decorateStatusCells(table);
  }




if(typeof window!=="undefined"){window.GX_SEMANTIC_STATUS_V34=semanticStatus;
window.GEStatusBadge={decorate:decorateStatusElement};}

function geEnhanceTable(table){
  if(!table.tHead||!table.tBodies.length)return;
  const tbody=table.tBodies[0];
  const manual=table.hasAttribute('data-table-manual');
  if(manual){geTableActionCells(table,[...tbody.rows]);return}
  classifyTable(table);
  const existing=GETableState.get(table);
  if(existing){
    geBindTableHead(table,existing);
    geTableApply(table);
    return;
  }
  const anchor=table.closest('.table-scroll,.ge-table-wrap,.table-wrap')||table;
  const wrap=anchor.parentElement;
  if(!wrap)return;
  const model=geTablePage(0,1,10);
  const controls=geCreatePager(model,(page,size)=>{
    Object.assign(model,{page,size});
    geTableApply(table);
  });
  wrap.insertBefore(controls,anchor);
  const state={model,controls,headers:new WeakSet(),sortCol:null,sortDir:null};
  GETableState.set(table,state);
  geBindTableHead(table,state);
  geTableApply(table);
}
function geEnhanceAllTables(){
  document.querySelectorAll('table').forEach(geEnhanceTable);
}
function geStartTables(){
  setTimeout(geEnhanceAllTables,0);
  const pageObserver=new MutationObserver(records=>{
    const changed=new Set();
    for(const {addedNodes,removedNodes,target} of records){
      // A replaced table may leave its pager outside the wrapper.
      for(const node of removedNodes||[]){
        if(node.nodeType!==1)continue;
        const removed=node.matches('table')?[node]:node.querySelectorAll('table');
        for(const old of removed){
          if(old.isConnected)continue;
          GETableState.get(old)?.controls?.remove();
          GETableState.delete(old);
        }
      }
      const table=target.nodeType===1?target.closest('table'):null;
      if(table)changed.add(table);
      for(const node of addedNodes){
        if(node.nodeType!==1)continue;
        if(node.matches('table'))changed.add(node);
        else node.querySelectorAll('table').forEach(candidate=>changed.add(candidate));
      }
    }
    changed.forEach(table=>{if(table.isConnected)geEnhanceTable(table)});
  });
  pageObserver.observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',geStartTables,{once:true});
else geStartTables();
