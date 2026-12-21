/* Edition 1 overlay manager.
 * All page dialogs are promoted to document.body so they own the full viewport,
 * including the fixed portal header and sidebar. No page-local stacking context
 * can trap a modal underneath the shell.
 */
(function(){
'use strict';
if(window.__GE_EDITION1_OVERLAY_MANAGER__) return;
window.__GE_EDITION1_OVERLAY_MANAGER__=true;
const selectors=[
  '.initiative-dialog', '.modal-backdrop', '.tp-modal-backdrop',
  '.map-move-modal-backdrop', '#r8InitiativeBackdrop', '#r9InitiativeBackdrop',
  '.r9-portal-dialog', '.ge-viewport-overlay', '.modal.open', '.overlay-backdrop.show', '[data-overlay-backdrop].show', 'dialog[open]', '.ge-ref-backdrop', '.ge-id-backdrop', '.planning-dialog-layer', '.ge-modal-backdrop', '#geGlobalRefModal', '#geV251EventModal',
  '#geV2542DraftModal', '#geCalListModalV2533', '#geV2532ListModal'
];
const matches=()=>document.querySelectorAll(selectors.join(','));
function promote(){matches().forEach(el=>{if(el.matches('dialog.gx-dialog')||el.id==='geGlobalRefModal'||el.closest('#geGlobalRefModal'))return;if(el.parentElement!==document.body)document.body.appendChild(el)});}
function install(){
  promote();
  new MutationObserver(promote).observe(document.body,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
