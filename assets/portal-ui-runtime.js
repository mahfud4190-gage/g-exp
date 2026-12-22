/* Shared portal UI behavior: one overlay stack, one confirmation dialog, one control language. */
(function(){'use strict';
// One owner for legacy overlays. Native dialogs and self-owned modal types remain in their original DOM.
const VIEWPORT='.initiative-dialog,.modal-backdrop,.tp-modal-backdrop,.map-move-modal-backdrop,.r9-portal-dialog,.modal.open';
const BODY_ONLY='#r8InitiativeBackdrop,#r9InitiativeBackdrop,.ge-viewport-overlay,.overlay-backdrop.show,[data-overlay-backdrop].show,.ge-ref-backdrop,.ge-id-backdrop,.planning-dialog-layer,.ge-modal-backdrop,#geV251EventModal,#geV2542DraftModal,#geCalListModalV2533,#geV2532ListModal';
const PORTAL='.overlay-backdrop,.ge-id-backdrop,.ge-ref-backdrop,.r70-backdrop,[data-modal-root]';
const OVERLAYS=[VIEWPORT,BODY_ONLY,PORTAL].join(',');
const focusMemory=new WeakMap();
const owned=new Set();
const pageOwned=new Set();
const skip=el=>!el||el.nodeType!==1||el.matches('dialog')||el.id==='geGlobalRefModal'||el.closest('#geGlobalRefModal')||el.matches('.planning-dialog-layer,.ge-confirm-layer');
const isOpen=el=>el.isConnected&&(el.classList.contains('show')||el.classList.contains('open')||el.hasAttribute('open') );
const focusables=el=>[...el.querySelectorAll('button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.hidden&&(x.getClientRects?.().length||x.offsetParent!==null));
function syncScrollLock(){
 if(!document.documentElement?.classList||!document.body?.classList)return;
 const open=[...owned].some(isOpen);
 document.documentElement.classList.toggle('p30-overlay-open',open);
 document.body.classList.toggle('p30-overlay-open',open);
 if(open){if(!Object.prototype.hasOwnProperty.call(document.body.dataset,'p30Overflow'))document.body.dataset.p30Overflow=document.body.style.overflow||'';document.body.style.overflow='hidden'}
 else if(Object.prototype.hasOwnProperty.call(document.body.dataset,'p30Overflow')){document.body.style.overflow=document.body.dataset.p30Overflow;delete document.body.dataset.p30Overflow}
}
function promote(el, discovered=false){
 if(skip(el))return;
 if(el.parentElement!==document.body){if(el.closest('#cleanPageOutlet'))pageOwned.add(el);document.body.appendChild(el)}
 // Existing specialized overlays retain their own geometry; a viewport overlay never receives the portal-overlay class too.
 if(el.matches(VIEWPORT)||el.classList.contains('ge-viewport-overlay')){
  if(el.classList.contains('ge-portal-overlay'))el.classList.remove('ge-portal-overlay');if(!el.classList.contains('ge-viewport-overlay'))el.classList.add('ge-viewport-overlay');
  const card=el.querySelector('.initiative-dialog-card,.modal-card,.tp-modal,.map-move-modal-card,.r8-modal-card,.r9-dialog-card,.box,[role="dialog"]');
  if(card){if(!card.classList.contains('ge-viewport-overlay-card'))card.classList.add('ge-viewport-overlay-card');if(!card.hasAttribute('role'))card.setAttribute('role','dialog');if(card.getAttribute('aria-modal')!=='true')card.setAttribute('aria-modal','true')}
  if(el.getAttribute('aria-modal')!=='true')el.setAttribute('aria-modal','true');
  owned.add(el);
 }else if(discovered||el.matches(PORTAL)){
  if(!el.classList.contains('ge-portal-overlay'))el.classList.add('ge-portal-overlay');if(!el.getAttribute('role'))el.setAttribute('role','dialog');if(el.getAttribute('aria-modal')!=='true')el.setAttribute('aria-modal','true');
 }
}
function reconcile(){
 for(const el of owned){
  if(!el.isConnected){owned.delete(el);pageOwned.delete(el);focusMemory.delete(el);continue}
  if(isOpen(el)){if(!focusMemory.has(el)){focusMemory.set(el,document.activeElement);if(!el.contains(document.activeElement))focusables(el)[0]?.focus({preventScroll:true})}}
  else if(focusMemory.has(el)){const target=focusMemory.get(el);focusMemory.delete(el);if(target?.isConnected)target.focus({preventScroll:true})}
 }
 syncScrollLock();
}
function legacyKeydown(e){
 // A native modal or separately owned confirmation/planning overlay handles its own keyboard controls.
 if(document.querySelector('dialog[open],.ge-confirm-layer,.planning-dialog-layer'))return;
 const open=[...owned].filter(isOpen),top=open[open.length-1];if(!top)return;
 if(e.key==='Escape'&&!/(delete|hapus|deactivate|nonaktif|critical)/i.test(top.textContent||'')){top.classList.remove('show','open');if(top.hasAttribute('open'))top.removeAttribute('open');if(top.getAttribute('aria-hidden')==='false')top.setAttribute('aria-hidden','true');reconcile()}
 if(e.key==='Tab'){
  const list=focusables(top);if(!list.length)return;
  if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list[list.length-1].focus()}
  else if(!e.shiftKey&&document.activeElement===list[list.length-1]){e.preventDefault();list[0].focus()}
 }
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function promoteOverlays(root=document){
 const items=[...(root.querySelectorAll?.(OVERLAYS)||[])];const discovered=new Set();
 root.querySelectorAll?.('[id*="Modal"],[id*="Dialog"]').forEach(el=>{
  if(skip(el))return;
  const open=el.classList.contains('show')||el.hasAttribute('open')||el.getAttribute('aria-hidden')==='false';
  const wrapper=el.matches(PORTAL)||!!el.querySelector('.modal-card,.initiative-dialog-card,.planning-modal,.ge-id-modal,.ge-ref-modal');
  if(open&&wrapper&&!items.includes(el)){items.push(el);discovered.add(el)}
 });
 items.forEach(el=>promote(el,discovered.has(el)));reconcile();
}
// Existing business callers use this API; it is now owned by this runtime, not another script.
function disposePageOverlays(){
 for(const el of pageOwned){owned.delete(el);focusMemory.delete(el);el.remove()}
 pageOwned.clear();syncScrollLock();
}
window.GEOverlayV30={promote,scan:promoteOverlays,disposePage:disposePageOverlays};
function normalizeButtons(root=document){
 const targets='.initiative-dialog button,.modal-card button,.planning-modal button,.ge-id-modal button,.ge-ref-modal button,#r43Monitoring button';
 const custom='.modal-x,.planning-modal-close,.ge-picker-trigger-r11,.ge-form-section-select,.ge-form-field-select,.ge-assess-tabs>button';
 root.querySelectorAll?.(targets).forEach(button=>{
  if(button.matches(custom))return;
  if(!button.classList.contains('ge-btn')&&!button.classList.contains('btn'))button.classList.add('ge-btn');
  const label=(button.textContent||'').trim().toLowerCase();
  if(/delete|hapus|remove/.test(label)){
   if(!button.classList.contains('danger'))button.classList.add('danger');
  }else if(/save|submit|publish|create|add|apply|update|confirm|simpan|tambah/.test(label)&&!button.classList.contains('danger')&&!button.classList.contains('primary')){
   button.classList.add('primary');
  }
 });
}
function normalizeMap(){document.querySelectorAll('.map-region-cards,.map-region-cards-v216').forEach(el=>{if(!el.hidden)el.hidden=true;if(el.getAttribute('aria-hidden')!=='true')el.setAttribute('aria-hidden','true')})}
function normalizePageTitle(){const route=new URLSearchParams(location.search).get('page');if(!route)return;const subpages=new Set(['lounge-list','service-provider','space-building','station-resources','airport-systems-planning','planning-documents-hub','planning-standards','airport-cost-structure','branch-office-planning','gaso-planning','planning-documents']);if(subpages.has(route))return;const candidates=[...document.querySelectorAll('.ge-nav-link.active,.ge-nav-link[aria-current="page"],nav a.active,.sidebar a.active')];const active=candidates.find(a=>{const href=a.getAttribute('href')||'';return href.includes('page='+route)||href.endsWith('/'+route+'.html')||href.endsWith(route+'.html')});const label=active?.querySelector('span:not(.ni)')?.textContent?.trim()||active?.textContent?.trim();if(!label)return;const title=document.querySelector('#cleanPageOutlet .ge-page-head h1,#cleanPageOutlet .hero h2,#cleanPageOutlet h1');if(title&&title.dataset.subpageTitle!=="1"&&title.textContent!==label)title.textContent=label}
function apply(){if(typeof window.GE_MAP_REGION==='undefined')window.GE_MAP_REGION='';promoteOverlays(document);normalizeButtons(document);normalizeMap();normalizePageTitle()}
window.gePortalApplyStandards=apply;
window.gePortalConfirm=function({title='Confirm Action',message='',confirmLabel='Confirm',cancelLabel='Cancel',danger=false}={}){return new Promise(resolve=>{document.getElementById('gePortalConfirmDialog')?.remove();const layer=document.createElement('div');layer.id='gePortalConfirmDialog';layer.className='ge-confirm-layer';layer.innerHTML=`<section class="ge-confirm-card" role="dialog" aria-modal="true" aria-labelledby="geConfirmTitle"><header><div><h2 id="geConfirmTitle">${esc(title)}</h2><p>${esc(message)}</p></div><button type="button" class="ge-confirm-x" aria-label="Close">×</button></header><footer><button type="button" class="ge-btn" data-cancel>${esc(cancelLabel)}</button><button type="button" class="ge-btn ${danger?'danger':'primary'}" data-confirm>${esc(confirmLabel)}</button></footer></section>`;document.body.appendChild(layer);let done=false;const finish=v=>{if(done)return;done=true;document.removeEventListener('keydown',onKey,true);layer.remove();resolve(v)};layer.querySelector('[data-cancel]').onclick=()=>finish(false);layer.querySelector('.ge-confirm-x').onclick=()=>finish(false);layer.querySelector('[data-confirm]').onclick=()=>finish(true);layer.addEventListener('click',e=>{if(e.target===layer)finish(false)});const onKey=e=>{if(e.key==='Escape'){document.removeEventListener('keydown',onKey,true);finish(false)}};document.addEventListener('keydown',onKey,true);layer.querySelector('[data-confirm]')?.focus({preventScroll:true})})};
let standardsFrame=0;
const watchedNodes=OVERLAYS+',dialog,[id*="Modal"],[id*="Dialog"],.map-region-cards,.map-region-cards-v216';
const observer=new MutationObserver(records=>{
 const hasUiChange=records.some(record=>{
  if(record.type==='attributes')return record.target.matches(watchedNodes);
  if(record.removedNodes.length&&owned.size)return true;
  return Array.from(record.addedNodes).some(node=>node.nodeType===1&&(node.matches(watchedNodes)||node.querySelector(watchedNodes)));
 });
 if(!hasUiChange||standardsFrame)return;
 standardsFrame=requestAnimationFrame(()=>{standardsFrame=0;apply();});
});
const watch=()=>{observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','aria-hidden']});document.addEventListener('keydown',legacyKeydown,true)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{apply();watch()});else{apply();watch()}
})();
