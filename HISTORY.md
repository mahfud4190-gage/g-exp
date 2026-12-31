## 2026-12-21 — Rev04: source-level UI and runtime consolidation (first validated consolidation tranche)

- Baseline: exact local Rev03 working snapshot reconstructed from the uploaded branch archive and available delta files. Live GitHub branch and deployed application were not verified. Apply only over matching Rev03; retain a rollback commit. Do not stack earlier revisions after this one.
- Audited all five existing stylesheets: 5,585 rule blocks initially, 341 repeated-selector groups (485 additional occurrences). Removed 422 identical declarations within the same stylesheet and condition, 389 simple declarations already shadowed by the same selector, and 44 legacy generic button selector occurrences. These are source removals, not cascade overrides. Existing global-ui-canonical.css owns shared control typography and spacing tokens; existing page-specific CSS remains for distinct component requirements. No new stylesheet, no !important, no CSS-ignore layer. Post-consolidation: 5,438 rule blocks, 273 repeated selector groups (360 additional occurrences), including 206 different-property-value candidates; these include legitimate conditional/specific fallback rules and still need property/cascade/visual review. Not a claim that every remaining repetition is a defect or that every UI spacing issue has been measured.
- Shared portal-ui-runtime.js now owns legacy overlay promotion, focus handling and lifecycle. Removed both competing active overlay implementations and their 40 route script references plus the old app script reference. The two retired source paths contain comment-only replacements to support upload-and-replace deployment; they may be physically deleted after application. Native dialogs remain native; specialized Planning, confirmation and Master Data dialogs retain their own component behavior. Page-owned promoted overlays are removed when their route is replaced; global overlays are retained. No new overlay implementation file.
- Existing table-runtime.js now owns table classification and table status decoration alongside sorting and pagination. Removed the corresponding table mutations from presentation-stabilization.js. Manually owned sheet tables retain their independent layout contract and do not receive the auto classifier. Shared status presentation remains available outside tables. Removed 57 redundant route references to portal.css (app shell loads it once).
- Rev03 Budget dialog and Network map/one-roster contracts remain: native modal header/close/footer, register-first Budget and batch entry, map before one consolidated BO table, canonical role/source restrictions and fallback if the matrix cannot mount. No changes to financial calculation, Firestore persistence, approval policy, Station 360 data, BO owning pages, Project/Gantt data or Calendar calculation. Static cache revision renewed to separate prior cached assets.
- Static audit of 68 page templates found zero duplicate IDs; 63 inline-style elements remain for review (not equivalent to 63 defects). Residual legacy global assignment candidates include Calendar extension wrappers, Account & Access Management, storage/file fallback adapters, Planning follow-up wrapper, and map constants. They require a call-path and behavior audit rather than indiscriminate deletion. The remaining legacy Indonesian strings and per-page spacing/density cases require actual route-by-route validation. Full repository/UI consolidation is not certified complete.
- Validation: npm test exit 0, 60 embedded regression contracts, independent finance/network/Calendar and UI integrity suites (68 pages, 404 route asset references), plus Master Data dialog/sidebar stability. Ownership test exercises native vs legacy vs Master Data overlays, page-owned disposal, table owner separation, modal header/footer and map order. Non-vendor asset JavaScript syntax checks passed; stylesheet structural audit completed. No live browser pixel measurements or Firebase/Netlify tests: local browser executable/display unavailable. No production release certification.
- Installation: use a new Git branch or Deploy Preview, replace the included files at their matching repository-root paths, run npm test, then clear/refresh cached portal assets and verify actual user-role routes. Delta-only archive and one HISTORY.md. Do not deploy to production until rendered and live data checks pass.

## 2026-12-21 — Rev03: Native dialog ownership and single Network roster repair

- User Deploy Preview exposed a detached Budget dialog header/Close control, oversized field values, touching Save action and duplicate BO lists. Root cause: legacy overlay controllers reparented live native dialogs out of `#cleanPageOutlet`, losing scoped layout and applying legacy overlay behavior. Both controllers now leave `dialog.gx-dialog` with its owning page and browser-native top layer. Other legacy overlays retain their previous behavior.
- All eight Budget & Financial dialogs have a contained title bar and accessible top-right Close control. Single Budget, Cost Object and Allocation/Actual use a separate action footer (Cancel and Save), scrollable body, 24 px body padding and 16 px footer/field spacing. Field labels 14 px semibold and values/placeholders 13 px regular inherit the portal font. Preserve entry IDs, data, workflow and save authorization. Network review/FRA dialogs use the same header and Close control.
- Network & Map: map stays in its original position before the Network section; one consolidated BO roster below it. Hide the old duplicate roster only after successful canonical matrix mounting; retain it for BO users or a failed matrix load so previous authorized functionality is not removed. Original station identity is available from the consolidated row expansion, with existing Station 360 navigation. Normal Network table uses page scroll instead of a fixed-height nested scroll; Focus View retains a bounded sheet. Correct the inherited table overflow that trapped sticky headers.
- Scope: two page templates, two overlay managers and associated Budget/Network layout/runtime and tests. No new business collection, approval changes, role changes, Firestore writes, live deployment, or changes to Project/Gantt or Station 360 implementation. No added !important.
- Validation: npm test succeeded (60 embedded contracts, 68-page / 501 asset-reference UI integrity, existing finance/network/Calendar contracts). New layout ownership test executes both overlay controllers with mock DOM and verifies native dialog preservation, legacy promotion, all eight modal headers, separate form actions, map order, legacy fallback and scoped density. JS syntax and CSS balance passed. Actual browser rendering and live data still require Deploy Preview verification: Chromium executable is absent and local X server cannot open a display; source/mock DOM tests do not prove pixel-level appearance.
- Apply only after Rev02 to the repository root, replacing existing files at matching paths. This delta uses the exact prior delivered Rev02 source snapshot; current remote branch has not been verified. Use Deploy Preview before production.

## 2026-12-21 — Budget & Financial / Network working view repair (Rev02)

- Baseline: reconstructed from the uploaded g-exp-g-exp1(1).zip and available subsequent deltas, ending with G-Exp_Delta_Budget_Network_Usability_Repair_20261221.zip. Current live GitHub branch and deployed Firebase data have not been independently verified. This is an incremental delta against that reconstructed baseline; do not apply over a divergent branch without comparing files.
- Fixed the undefined refreshBulkStationOptions runtime reference; explicitly mount the existing financial, workbook, lounge and relationship controllers after route navigation. Reuse the authoritative GEStore and GEBudgetCost services, including canonical station scope.
- Budget & Financial is register-first. Existing submissions remain in a single filterable table. Single-record entry, cost object, financial entry and advanced fields move into dialogs. Batch Entry supports multiple BO rows, shared fields, paste, validation, duplicate checks and confirmation, with per-row results. A blank amount is not zero. Batch creation does not approve any budget. Existing worksheet, workbook import, lounge forecast, allocation and budget relationship workflows remain available. Reused canonical Initiative work-program register host.
- Network displays the canonical complete BO roster in a compact cross-domain matrix, with an All Records view and filters. A consolidated source-linked table replaces stacked per-category detail cards. HO Admin/Superadmin can stage permitted edits across multiple BO records and confirm together; management and other permitted HO roles are read-only. Existing BO pages, single-station Station 360, map, and agreement/initiative approval workflows are retained. Existing locked or ambiguous multi-station records cannot be changed through Network. No replacement business collection, direct Firebase writes, data migration or approval bypass.
- Scoped density, field/action separation, sticky headers, focused views and orphan pager cleanup. Target styles: 12–16 px field/action spacing, compact sheet rows (nominal minimum 36 px), inherited portal typography. No added !important declarations. Source audit examined 68 page templates and identified 52 direct field/action adjacency patterns in 23 templates plus 43 in 12 dynamic render scripts (95 candidates, not verified visual failures). Includes fixes for Budget entry actions, upload/review actions, service capability controls and improvement toolbar. Full rendered-layout audit remains pending.
- Validation: npm test exit 0, 60 embedded regression contracts plus existing independent suites, 68 pages / 501 asset references, new budget/network runtime contract, workbook import, budget relationships and network/calendar contracts. Changed JS syntax passes; CSS brace counts balanced. Live Netlify/Firebase and pixel-level layout not verified (browser executable unavailable locally). 
- Installation: extract at repository root, replacing only the included changed files, preserve their paths, then run npm test and deploy-preview. Do not reapply earlier drafts over these files. Review deployment preview before promoting. No GitHub push or production data modification was performed.

## 2026-12-21 — Budget register pagination, BO source consistency, batch draft entry
- Fixed recurring stacked table pagers by keeping one manual Budget Register table across financial refreshes.
- Added a compact multi-station draft review grid using existing GEBudgetCost.save; no approval or actual write, duplicate preflight, per-row errors.
- Network matrix BO roster now follows canonical airport master used by the Airport Experience list/map; source data only falls back when canonical airport master is empty.
- No Firestore data migration, no changes to Station 360, map marker editing, or approval workflows.

## 2026-12-15 — G-Exp branch g-exp1 Netlify regression and canonical financial host repair (delta)
- Baseline: exact user-uploaded g-exp-g-exp1(1).zip (not an earlier delta or reconstructed source). No GitHub or Firebase changes performed.
- Initiative Save action keeps its existing form submit handler and explicit type="submit"; corrected the displayed label from "Simpan" to "Save" to satisfy the active R103 regression assertion and English UI standard.
- Corrected the existing Budget & Financial route to load the already present canonical gexp-financial-ui.js rather than its obsolete inline authoring script. Restored matching Budget, Cost Object, Allocation/Actual controls, read-only Worksheet detail host, and existing GEBudgetCost Firestore persistence. No new financial collection created.
- Initiative route now initializes the existing BudgetCost read service before gexp-financial-linked.js; replaced the manual Initiative Budget input with linked budget read-only detail while retaining a non-editable legacy field identifier for existing runtime compatibility.
- Airport Systems Planning now mounts the existing gexp-operational-usage.js with its expected dedicated host, leaving Planning domain renderer and station data intact.
- Regression validated on the uploaded branch snapshot: npm test exits 0, regression gate 60 contracts, UI integrity 68 pages / 491 asset references, and financial-operational contract passes. Live Netlify/Firebase functional validation remains outstanding.
- No change to Network Control, Station 360, Calendar, Google Drive integration, Firestore data, or unrelated styling. Runtime idle issue remains on hold.

## 2026-12-15 — Airport Experience Network management control and Initiative build repair (delta)
- Corrected information architecture: Airport Experience Network is the multi-station consolidated HO/Management control; Station 360 remains single-station drill-down. The original network map, station table, original Station 360 sections and operational BO pages are retained.
- Added category-, station-, search- and period-filtered network-wide FRA, agreement, people, equipment, Sky Priority, capability, monitoring, and initiative registers using existing canonical GEStore records. No shadow Firestore collection or fake financial totals. Budget approval remains in Budget & Financial.
- Restricted network inline metadata editing to HO Admin/Superadmin; all writes use the existing server-validated `/api/station-360-update` endpoint and do not change agreement lifecycle, FRA approval, or budget approvals. Management/HO read-only access retained; BO continues using owning operational pages.
- Fixed Initiative form Save button to `type="submit"` without changing the save handler, resolving the Netlify regression contract that blocked deploy-preview.
- Static validation: regression gate 59 checks passed, 68-page UI integrity passed, network-control contract passed, JS syntax passed. Live Netlify/Firebase behavior not verified; no GitHub changes made by assistant.


## 2026-12-15 — Station 360 + Unified Operational Calendar integrated delta (source-only)
- Preserves original Station 360 identity, responsibility, capability, readiness, Agreement/CX, location/touchpoint mapping, and Data Attention.
- Adds read-through operational registers for FRA, agreements, people, station materials, Sky Priority, capability and monitoring; existing BO pages remain their owning editors.
- Restricted Station 360 write-through API for HO Admin / Superadmin; no new Firestore business collection, no approval workflow bypass. FRA utilization start/end dates are separate from agreement end.
- Adds Quarter view and cross-domain event projection to existing Calendar & Gantt, with valid-date-only event construction and no fabricated fiscal year end.
- Adds authenticated upload and preview of PDF/image attachments on existing FRA and PKS canonical records, with reference shown in Planning Details; existing Firebase Storage remains the default through the compatible shared file adapter. Download uses the authenticated file service, preserving configured watermark policy. Agreement creation, renewal, and approvals remain in canonical Planning modules.
- Known limits: Financial Budget remains linked to Budget & Financial (no unsupported GEStore collection); editing PKS business terms and agreement approval stays with canonical Service Planning; Firebase/Netlify live tests not performed.
- Google Drive remains on hold. Older Station 360/Calendar deltas need not be installed first.

## 2026-12-03 — Shared Planning Workspace agreement and UI alignment

- Consolidated agreement lineage across Lounge, GHA, Airport Operator, Catering, Space & Building, and Airport Systems using the same canonical helpers; Station Material participates only when explicitly linked to an agreement. No new Firebase collection or data migration.
- Renewal, Replacement, Amendment and Extension now originate in Details and append a new agreement record with `supersedesId` and `serviceRecordId` rather than modifying the prior record. Standard Edit has no editable agreement-action/predecessor controls. Multiple-station revisions are blocked; each station must be updated independently.
- Reused the same agreement history, active-period rate summary, capacity schedule, previous price revisions, status separation, and read-only linked-budget context across agreement-bearing Planning domains. Existing domain-specific fields and rate calculations remain intact.
- Existing agreement IDs and historical prices are retained. Draft successors do not supersede published predecessors; incomplete Draft agreements display Pending Publication instead of falsely appearing Active. Prevented ordinary Delete of agreements with children or published history; archived agreements remain available through history.
- Reused canonical Grid/Details pagination from the preceding shared-UI delta, preserved domain-specific card categories, and corrected Planning form labels to professional English. Unknown historical document statuses are visibly flagged for review and preserved on Edit rather than silently replaced.
- Validation: repository regression gate 59/59 and UI integrity gate pass; Lounge, shared pagination, cross-domain lifecycle, and history safety contracts pass. Browser interaction and live Firestore were not tested; idle-runtime work remains on hold.

## 2026-11-26 — Integrated Budget Workbook Import (PK / AK / Cost Element / Lounge)

- Budget & Financial is the only workbook import entry point; Initiative shows a **read-only** Work Program / Activity register with links to related budget records.
- Added `Summary` → Work Programs (PK), Work Activities (AK) and individual Draft financial budget lines. Company PK/AK identity uses **owner + fiscal year + code/number**, not title: the supplied workbook contains identical PK titles under multiple legitimate codes (e.g. PK 35/70/91). Existing PK/AK numbers are preserved when valid; missing codes are allocated atomically by fiscal year and organizational owner. Numbering follows the currently evidenced company convention `YY.OWNER.PK` and `YY.OWNER.PK.AK`. The executing unit is recorded separately from the organizational owner.
- Added `Kertas Kerja` → annual Lounge budget proposals by station/provider/year, keeping rate and forecast visitor volume (including non-integer planning estimates) without rounding or implicit approval. Missing visitor values remain null / incomplete Drafts, never inferred as 0; the supplied workbook has three incomplete Lounge fiscal forecasts.
- Added `List CE` mapping to a distinct Cost Element master reference (`referenceCatalog.kind=costElement`). Existing active codes are reused; only Superadmin can explicitly register missing referenced Cost Elements from the workbook, with preview. Cost Component master is not substituted.
- Added server-verified import preview, explicit confirmation, atomic Firestore transaction, company-code collision checks, deterministic re-import identity, conflict rejection instead of silent overwrite, audit log, and server cache version bump. No deletes, no production data migration, no browser-local business-data writes.
- Approved / Revised Approved amounts remain **unset** on import. Manual budget authoring retains its existing approval permissions and only uses active Cost Elements from Master Data.
- Automated validation: repository regression gate 59/59 and isolated import transaction contract (preview, master matching, idempotence, company PK/AK numbers, duplicate titles with distinct codes, incomplete Lounge forecasts, proposal conflict). The supplied sample `Budgeting.xlsx` was parsed as 38 Summary lines + 84 Lounge annual lines = 122 valid draft lines.
- Limitations: no live Netlify/browser production session tested. Existing Initiative matching is **not auto-guessed by title**; imported PK/AK are shown read-only in the Initiative register and budget associations can be reconciled explicitly. Runtime idle fix remains on hold.

# Ground Experience Portal — Work History

This is the single canonical work-history file for the portal. Entries are grouped by functional area/page so changes, root causes, deleted files, and validation can be traced without versioned history files.

## Global / Shared UI
- Canonical control geometry: buttons, fields, dropdowns, modal layering, active sidebar state, responsive/mobile behavior, and desktop density.
- Replacement cleanup: versioned runtime asset names were migrated to domain/canonical names; obsolete files are removed explicitly, not disabled by overwrite.

## Network & Map
- Preserve Station/Airport detail information hierarchy while adding optional image thumbnails and gallery behavior.
- Gallery upload/display is additive; it must not rearrange provider/service metadata.

## Monitoring & Assessment
- Professional flat workspace tabs; submission filters use in-field labels only.
- Share Checklist uses portal dialog and public short-link routes. Public share routes boot without protected-shell authentication.
- Submission includes KPI summary, pie chart, bar chart, and pageable/sortable history.

## Initiative & Improvement
- Grid/List share the same filter source. Journey, touch point, achievement, priority and search filters are synchronized.
- List table follows the Lounge table standard and exposes Update/Delete according to permissions.

## Improvement Opportunity
- Dashboard cards, Source Intake, Create Opportunity, Review/Disposition and Integrity sections use a responsive page layout.
- Page-level runtime errors are contained inside the page and must never replace the portal shell.

## Planning Workspace / Service & Provider
- Lounge/Tenant is the presentation reference for GHA, Airport Operator and other provider categories.
- Unassigned is hidden from the user-facing workspace; existing uncategorized records are not deleted.
- Provider category images are configurable through the central category-image mapping.

## Lounge / Tenant
- Add/Edit/Delete and station/provider filters use canonical bindings.
- Card/detail views retain Lounge/Tenant naming and parent navigation to Service & Provider.

## Master Data & Partners
- Master references and IDs are Add/Edit capable.
- Only Touch Points sourced from NPS/CSI remain locked; manually maintained Touch Points remain editable.
- Currency and exchange-rate collections are supported by the data API.

## Audit Log
- CRUD audit events from both the canonical and legacy audit stores are merged for Super Admin viewing.
- Login and logout are written as server-side audit events.

## Performance & Cache
- Static assets use Service Worker caching and data collections use scoped IndexedDB cache with background refresh.
- Protected-route authentication remains authoritative; public checklist share routes bypass the protected bootstrap only where explicitly allowed.

## Deployment
- Netlify regression gate must pass before handoff. Obsolete runtime files are deleted explicitly from the repository; no auto-delete build step is used.

## 2026-10-15 — Canonical UI & Runtime Regression Recovery

### Global / Shared
- Standardized desktop density so browser 100% uses the compact portal density previously seen around 90%, while mobile remains 100%.
- Kept dropdown, text field, radio, and checkbox content left-aligned.
- Restored visible active-sidebar state and constrained button content so zoom does not escape button borders.
- Changed Service Worker navigation caching to network-first and static assets to stale-while-revalidate to prevent stale `app.html` / authentication bootstrap mismatches while preserving fast repeat navigation.

### Network & Map
- Restored station-detail hierarchy after gallery support: provider metadata and service tabs retain their layout; service/lounge/facility images stay inside record content and no longer reshape the station header.
- Made station detail responsive without oversized/overflowing tab controls.

### Monitoring & Assessment
- Reworked Overview / Monitoring Works / Form Templates / Submissions into flat professional navigation tabs without elevated-button shadows.
- Standardized submission filters and Download Data to one control height and kept filters self-describing without separate field titles.
- Protected shared-checklist routes against stale cached HTML/auth bootstrap mismatch.

### Initiative & Improvement
- Normalized the initial “Semua Journey” state so search and Grid View render correctly on first open, not only after changing Journey filters.
- Aligned List View table presentation with the Lounge/Tenant table language and kept Update/Delete action rendering for editable roles.

### Improvement Opportunity
- Reworked the page to a full-width two-column workspace with separated KPI cards, source intake, create opportunity, register, and integrity panels.
- Added initialization guards to prevent duplicate event binding / page lockups after route re-entry.

### Planning Workspace / Service & Provider
- Removed Unassigned from category presentation.
- Standardized provider cards to the Lounge-style content hierarchy with station identity limited to about 15–20% of card width.
- Standardized filter row and Grid/Details/action heights; editable roles use Edit/Delete while viewer-only roles use View.
- Category imagery remains configurable through `GE_PLANNING_CATEGORY_IMAGES`.

### Lounge/Tenant
- Kept child title `Lounge/Tenant Planning` under the top-level `Service & Provider` navigation.
- Restored canonical initialization for Add/Edit controls after Firestore hydration rather than relying on suppressed DOMContentLoaded handlers.
- Standardized heading/back-action and Grid/Details heights.

### Master Data & Partners
- Preserved editable reference/ID behavior while keeping NPS/CSI-derived locked Touch Points read-only.
- Ensured deployment includes server allow-list support for `currencies` and `exchangeRates`.
- Standardized master tabs and content-height panels to avoid blank oversized areas.

### Audit Log
- Authentication audit path remains enabled for Login and Logout; canonical mutation flows continue to write their page/module audit records.

### Deployment / Regression
- Added pending-auth shell hiding expected by the navigation readiness regression gate.
- No new R/P/V runtime identity was introduced by this work.


## 2026-10-15 — Planning Workspace Canonical Interaction Alignment

### Planning Workspace / Service & Provider
- Standardized Grid/Details to one segmented-control behavior shared with Lounge/Tenant.
- Standardized provider-category cards to the Lounge/Tenant card hierarchy; station identity is a compact square element and card actions use the same control geometry.
- Back navigation to Service & Provider uses one page-head placement across child pages.
- Service/provider pages show agreement attention for Expired and Expiring Soon records.
- Category totals use source-record counts; station-expanded entries are reported separately to avoid inflated GHA totals.
- Bulk Upload now opens a dedicated review flow before import, including total/ready/failed validation counts and preview.
- Delete uses the shared confirmation dialog and emits a success confirmation after persistence.

### Lounge / Tenant
- Restored the child page title as `Lounge/Tenant Planning` and retained Service & Provider only as the parent breadcrumb/navigation.
- Fixed Grid/Details switching recursion that could make Details unresponsive.
- Rebound Add and view controls during canonical page initialization.
- Region filtering now derives region from the station/airport master when the lounge record itself has no region value.
- Added Expired / Expiring Soon status filtering and standardized delete confirmation/result feedback.

### Ground Handling Agent / Airport Operator / Other Provider Categories
- Source-record totals no longer use station-expanded row counts, preventing totals such as 66/15 when the selected GHA source contains 12 records.
- Per-station rows/cards are still preserved for operational display where one source record covers multiple stations.


## Planning Workspace — Canonical behavior recovery
- Restored Lounge/Tenant child title; first-level sidebar title normalization no longer overwrites Planning Workspace subpages.
- Unified Grid/Details segmented control and Planning Workspace card proportions.
- Replaced Planning Workspace native dialog usage with one fixed shared overlay layer so Close/Cancel/Save remain interactive above header/sidebar even with desktop density mode.
- Shared delete confirmation now uses the same fixed overlay behavior instead of browser/native dialog.
- Generic bulk upload uses the same professional import/review pattern and accepts XLSX/CSV when the shared reader is available.
- Lounge/Tenant page hydrates Airport/Region master data and rebinds Add/Grid/Details on SPA route entry.
- Service & Provider child pages use `data` wording, support Show agreement history, and retain Expired / Expiring Soon lifecycle filters and warnings.

## Stability Recovery — rollback two unintended UI revisions

### Scope
- Restored the visual and functional baseline from immediately before the two revisions that unintentionally redesigned Planning Workspace, Service & Provider, and Initiative state behavior.
- Recovery intentionally avoids redesigning unrelated pages.

### Planning Workspace / Service & Provider
- Restored the pre-regression renderer, typography, card hierarchy, page structure, and page-specific lifecycle.
- Removed the two-revision replacement path that changed the Planning Workspace hub and Service & Provider presentation beyond the requested scope.
- This recovery is a baseline reset only; future shared-component consolidation must preserve this visual baseline first.

### Initiative & Improvement
- Restored the pre-regression `activeJourney` lifecycle and rendering path so the initial page does not inherit the newer shared state that could suppress all Initiative data.
- No visual redesign was introduced.

### Navigation / Performance
- Preserved the existing route lifecycle to avoid introducing cross-page regression.
- Repeated `app.html` navigation now uses a cached static shell with background refresh through the service worker.
- Route assets are pre-warmed on pointer/focus/touch intent and the shared business-data cache is warmed earlier after login.
- API and Firebase traffic remain live; business data is not permanently pinned to the static cache.

### Regression rule
- A correction to one page must not redesign another page or replace its renderer unless that renderer is explicitly inside the agreed scope.


## Stability Recovery — Planning data, modal visibility, Initiative state, navigation latency
- Root cause: canonical UI applied `position:fixed` to every `[role=dialog]` / `[aria-modal=true]`, which could detach a dialog card from its overlay layout and leave only the dark overlay visible. Fixed the global rule and gave the Planning modal card a dedicated canonical class.
- Root cause: cached empty planning/initiative collections could remain on the critical render path until the background manifest refresh. Added an explicit `GEStore.refresh()` path and a one-time fresh recovery when critical collections are unexpectedly empty.
- Root cause: the consolidated Initiative interaction layer referenced the lexical `activeJourney` variable from a different IIFE, producing `activeJourney is not defined`. The canonical interaction layer now owns `window.GE_ACTIVE_JOURNEY` and derives state from the active Journey tab.
- Service & Provider category panels now reuse the existing Planning Workspace hub card/panel pattern instead of introducing another category-card design.
- Navigation latency: Firebase profile validation is reused for up to five minutes for the same authenticated UID; business collection cache already uses a five-minute manifest interval. This removes repeated profile reads without making business data permanently stale.

## Planning Workspace / Initiative Recovery — 2026-10-16

### Planning Workspace — Lounge/Tenant canonicalization
- Root cause: `lounge-list` still loaded the legacy Lounge/Tenant renderer and handlers, while GHA/Airport Operator used `planning-domains.js`. Visual alignment therefore did not create shared behavior; Add/Edit, filters, Grid/Details and navigation continued to diverge.
- Replaced the Lounge/Tenant route with the same `planning-domains.js` renderer used by the other Planning Workspace Service & Provider categories.
- Added Lounge/Tenant as a forced `LOUNGE` category in the shared Planning Workspace domain configuration, with the same back-navigation, filter, Grid/Details, pagination, Add/Edit/Delete and dialog owner.
- Added Lounge/Tenant-specific field mapping to the shared form without restoring the legacy Lounge-specific runtime path.
- Improved legacy `serviceProcurement` category inference so existing Airport Operator/GHA/Lounge-labelled records are classified into the shared Service & Provider view when `planningCategoryId` is absent.

### Initiative & Improvement
- Root cause: the canonical picker rendered as a button-like trigger with a visible glyph, creating an inconsistent multi-select appearance.
- Replaced the picker trigger with a field-style combobox surface while retaining checkbox multi-select behavior, keyboard access and left-aligned text.
- Normalized the Super Administrator/Super Admin role alias in Initiative scope/edit/delete checks.
- Main Initiative page now initializes deterministically to All Journey unless an explicit `journey` query is supplied; Journey switching uses the canonical window state.

### Regression protection
- Updated the regression contracts so Lounge/Tenant is required to use the shared Planning Workspace controls instead of the retired legacy Lounge-specific markup.
- Validation: 59 regression contracts passed; UI integrity gate passed for 68 pages / 594 asset references; local build passed.

## Monitoring & Assessment — submission recovery, share link and QR
- Submission filter toolbar uses placeholder/select content only; redundant field titles removed and control height/spacing aligned.
- Monitoring data recovery now revalidates `formTemplates`, `monitoringWorks`, and `formSubmissions` only when cached data is unexpectedly empty, with a 5-minute session guard to avoid repeated reads on every page entry.
- Share Checklist now separates the full working URL from the short code. A custom short URL is shown only when `GE_SHORT_LINK_ORIGIN` is configured; the portal no longer pretends a long Deploy Preview hostname is a short URL.
- Added locally rendered QR code for the working `/s/<code>` route. QR generation is bundled locally so internal share URLs are not sent to a third-party QR service.
- Share dialog keeps Copy Link, Copy Code, optional Copy Short Link, and Copy QR Link actions in one workflow.


## 2026-10-16 — Runtime ownership and stale-data recovery

### Global runtime
- Removed the obsolete visual scaffold flash by keeping the route outlet hidden until the canonical page owner finishes initialization.
- Rotated the static service-worker cache and IndexedDB business-data cache once to discard stale UI/data produced by failed revisions; subsequent page opens continue to reuse the new cache.
- Planning modal ownership is corrected in the shared overlay manager: the full `.planning-dialog-layer` is promoted to `document.body`; the dialog card is no longer detached from its overlay and pushed into page flow.

### Planning Workspace
- Removed `Lounge/Tenant Planning` from the top-level Planning Workspace hub; Lounge remains a child of Service & Provider.
- Planning pages hydrate only the collections needed by the current page, then perform a direct fresh read when all critical collections are unexpectedly empty.
- Existing Expired / Expiring Soon lifecycle filters remain part of the shared Planning Workspace renderer.

### Monitoring & Assessment
- Registry-level legacy Monitoring/Checklist markup was removed; `form-management.js` is now the visible owner from first paint.
- When both Monitoring Forms and Monitoring Works are unexpectedly empty, a canonical fresh read is performed immediately rather than waiting on a stale empty cache.

### Initiative & Improvement
- Removed the internal “Proven V224…” implementation note from the user interface.
- Late journey-state access uses the canonical `GE_ACTIVE_JOURNEY` state instead of an out-of-scope lexical variable.


## 2026-10-16 — Planning / Initiative / Master Data PR recovery

### Planning Workspace
- Add/Edit now uses the Lounge/Tenant canonical agreement form structure across Planning Workspace pages: Region, Station, service/provider identity, service type, PIC, agreement action/replacement, agreement dates, single price/currency, document identity/type/status, remarks, Price Schedule, Capacity Schedule, and document attachment. Collection-specific fields remain available under Additional Details so existing domain data is not discarded.
- Category hub cards now use the same `planning-workspace-card` behavior and photo geometry for Service & Provider, Space & Building, Station Material / Tools / Equipment, Airport Systems, Planning Documents, and Standards / Reference. The separate `planning-category-visual` rendering path is no longer used.
- Status filter no longer collapses to only Expired / Expiring Soon when records fail to hydrate. Stable baseline values include Valid, Pending, Invalid, Active, Draft, Inactive, Superseded, Expired, and Expiring Soon; record-specific values are appended.
- Legacy/copied Planning records without `planningCategoryId` remain visible in All Records through category inference and an Unassigned compatibility state instead of being silently filtered out.
- Planning routes reuse the canonical cache without a second blocking refresh; cached-empty snapshots are revalidated in the background so navigation does not wait on a duplicate data request.
- Client-side Planning audit injection was retired; successful mutations are audited by the canonical server adapter.

### Initiative & Improvement / scope
- Initiative route now revalidates initiatives and its dependent collections on entry, so Firestore data copied outside the portal is not hidden behind a previously cached empty collection.
- Station scoping now recognizes canonical `assignedStations[]` (with legacy `airports[]` fallback) in both browser and server adapters; lounge scope likewise recognizes `assignedLounges[]`.

### Master Data
- Removed the privileged `auditLogs` hydrate dependency from Master Data initialization and removed client-side audit-log writes from Add/Edit save. This prevents Admin/Editor saves from failing because Audit Log is Super Admin-only while retaining server-side mutation audit.

### Validation
- Added regression protection for the recovery paths. Full regression gate and UI integrity gate must pass before handoff.

## Canonical route/data recovery — 2026-10-16
- Planning Workspace Add/Edit re-aligned to the canonical Lounge/Tenant modal geometry and field hierarchy; page width no longer dictates modal width.
- Planning domain modal rows retain the Lounge/Tenant two-column form, Price Schedule, Capacity Schedule, and attachment pattern with responsive collapse only at mobile breakpoints.
- Portal collection hydration keeps cached-empty arrays on the immediate render path and revalidates them in the background, bypassing the manifest-version shortcut because direct Firestore imports/copies do not necessarily bump portal metadata. Populated cache snapshots revalidate in the background after their freshness window.
- Internal page navigation now switches the canonical `app.html` outlet in place instead of hard-reloading the shell on every sidebar/card navigation. Header/sidebar state remains persistent; route-specific Planning runtime is disposed/reloaded safely.
- Runtime HTML/JS/CSS service-worker strategy changed to network-first to prevent a newly deployed shell from mixing with stale page/runtime assets.
- Station scope readers use `assignedStations[]` as the canonical user field with legacy `airports[]` only as compatibility fallback.

## 2026-10-16 — Persistent Shell, Firestore Scope & Airport Experience Regression Recovery

### Global / Navigation
- Removed the route-pending shell hide/reveal gate. Header and sidebar remain mounted while the content outlet changes.
- Route changes preserve outlet height during initialization and release it after mount, preventing collapse/reflow that looked like zoom-in/zoom-out.
- Removed the visible `Memuat data perencanaan…` placeholder from Planning Workspace routes.

### Firestore / Data Visibility
- Server station scope now reads canonical `assignedStations[]` first and uses legacy `airports[]` only as compatibility fallback.
- Rotated the scoped browser cache schema so stale snapshots from the previous scope contract are not reused.
- Lounge/Tenant page boot no longer requests privileged `auditLogs`; audit remains server-side after successful mutations.

### Master Data & Partners
- Master Data initialization no longer hydrates `auditLogs`, which could abort Add/Edit binding before table actions were attached.
- Existing Add/Edit implementation and canonical modal behavior are preserved.

### Airport Experience Network
- Corrected the previous route recovery that had restricted the accepted R43 foundation to Monitoring & Assessment while leaving Service Experience on its static scaffold. The existing foundation now initializes again on Network & Map, Station 360, Service Experience, Capability & Classification, and Monitoring & Assessment; no new foundation renderer was introduced.
- Removed the competing R40 four-tab map detail renderer and its now-unused R40 styles. R42 is the single station-detail owner and retains six operational information tabs: Service, Lounge, People, Facility, System, and Contract.
- Photo/gallery behavior remains additive to station record content. Photo upload no longer hydrates privileged `auditLogs` before saving metadata; the canonical store/server mutation path handles persistence and audit.

### Monitoring & Assessment / Shared Checklist
- Restored the approved one-question-per-card presentation within `checklist-share.css` and aligned Guest respondent identity fields in a dedicated responsive row; global form styles remain untouched.
- Public Guest forms no longer expose internal Touch Point/Journey/3P mapping hints. Internal form completion retains mapping context, while locked previews/submission details remain unchanged.

### Firestore / Planning / Initiative
- Cached empty collections no longer block page rendering or trigger a second awaited refresh. Empty snapshots are revalidated directly in the background, independent of the manifest version; populated cache snapshots revalidate after their freshness window.
- Cache identity now includes role/access level and canonical station scope, with a schema rotation to prevent reuse of snapshots created under an older scope contract.
- Server scope reads `assignedStations[]` first, accepts object/string station values, falls back to legacy `airports[]`, and normalizes the `Super Administrator` role alias before authorization/scope checks.
- Planning Workspace and Initiative keep their initial render non-blocking; Firestore revalidation events rerender their existing canonical views when records arrive.
- Added a runtime regression test with a simulated IndexedDB empty snapshot and delayed Firestore response; it verifies that the route returns immediately and the view receives fresh records through the background-refresh event.

## G-Exp — Integrated Planning & Financial Delta (2026-11-22)
- Kept the existing source repository and this single canonical `HISTORY.md`; no extra history/changelog file created and no production GitHub/Firestore mutation performed.
- Master reference: editable Airport-to-Region mapping, service cost components, calculation rule reference parameters (including global or station applicability), provider category Catering, billing UOM expansion, and Superadmin-only business code prefix/digit configuration.
- Planning Workspace: automatic Region from Airport Master; provider-specific tariff/price-period fields for GHA, Airport Operator, and Catering (Inflight/SOG); draft-friendly partial record input; read-only Airport Operator Space Rent linked from Space & Building; non-destructive Create-only provider bulk upload with grouped agreement rows, preview, and three domain XLSX templates.
- XLSX upload: added a standalone Planning Workspace reader for the existing XLSX zip/XML format, including XML namespace support; existing legacy data and all other page handlers remain unchanged.
- Annual cost: provisional rate × user-entered forecast quantity, separated by currency and effective year; incomplete or unsupported tier/percentage/rule conditions must not be shown as a final validated annual figure. Contractual MTOW/duration thresholds and authoritative forecast integrations require further controlled validation.
- Financial: `financialBudgets`, `financialCostObjects`, `financialAllocations`, `financialActuals`, `financialAdjustments`, `financialCommitments`, and `financialForecasts` use the existing online GEStore/Firestore service, with server scope/approval checks, financial non-delete rule, and separate approved vs actual/committed balances. No business-data localStorage write was introduced in the new financial module. Pre-existing browser finance records remain untouched; optional reviewed legacy import requires explicit confirmation and must not silently overwrite online records.
- Initiative: added optional milestone weight and progress inputs, an independent weighted-progress indication when the weights form a valid 100% set, without overwriting historic manual progress; portfolio now also includes GHA.
- Server: role-constrained financial operations, server-side business reference sequencing for supported new records, and bounded revision history for budget/tariff changes. Document IDs and legacy records are preserved.
- Limitations and deferred validation: legacy `assets/improvement.js` still contains browser-local business-data persistence and has NOT yet been migrated to Firestore; full historical data migration, exact PJP4U/PJP2U MTOW/duration formulas, flight/pax forecast source integration, real invoice/payment reconciliation, fully consolidated dashboards, and production Firebase/Netlify/browser E2E tests are NOT complete. Do not state that all localStorage data is online or all cost calculations are final. No existing legacy browser data was deleted.
- Verification: JavaScript syntax checks for changed source; repository regression gate 59/59 passes; workbook header/ZIP/XML inspection passes. Further permissions/security and live CRUD/upload tests are needed before production rollout.

## G-Exp — Context-aware Cost & Budget Planning refinement (2026-11-22)
- Based on the approved integrated G-Exp planning delta. This entry updates the existing canonical HISTORY.md only; no new history files.
- Planning Workspace Add/Edit now keeps provider category contextual to the selected GHA, Airport Operator, or Catering page. A separate service-group choice drives eligible tariff components: Basic/AHAN/Special for GHA, charge type for Airport Operator, and Inflight/SOG for Catering. Individual tariff rows may have different service groups within one agreement; their DOM/INT/ALT operation is a distinct attribute.
- Space & Building, Station Material, and Airport Systems now support optional domain-specific cost components and tariff periods within their existing collections, without forcing financial data on non-financial inventory records. Matching Master Data categories and UOM/calculation-basis options were extended for those domains.
- Non-Lounge Planning Add/Edit has searchable multi-station selection. On save, each selected station gets its own record/station identity and automatically derived Region, with a shared agreement group reference. Legacy multi-station records are split only when explicitly edited, preserving other stations' records; Lounge-specific input and operations remain untouched.
- When the same rate is applied to multiple stations, forecast quantities and annual estimates are NOT copied to each BO; station-specific forecasts must be added later. Annual estimates are held as not calculable for overlapping/segmented price periods or conditional MTOW/duration/percentage charges without verified inputs, to prevent misleading cost totals.
- GHA, Airport Operator and Catering XLSX templates now include optional Service Group while preserving the previous business-column contract. Space & Building, Station Material and Airport Systems receive category-specific downloadable tariff CSV headers compatible with the existing preview/import path. The import accepts a semicolon/comma-delimited Station list but creates separate records, detects duplicates, and remains Create-only.
- Existing Firestore collections, canonical GEStore save/flush, access rules and all unrelated page renderers were preserved. No production Firestore/GitHub writes, silent migration, deleted data, or replacement of earlier source files outside this scope. Do not confuse the new calculation readiness output with a validated PJP4U/PJP2U invoice calculation.
- Verification: syntax checks passed for modified JavaScript and repository regression gate reports 59/59 PASS. Live Netlify/Firebase/browser CRUD and role-scope E2E tests are still necessary before production deployment.

## G-Exp — Canonical Station multi-select correction (2026-11-22)
- Replaced the oversized custom `details`/full-checkbox Station picker introduced in the prior Cost & Budget delta with the existing G-Exp `ge-ref-multi` dropdown visual contract (compact trigger, searchable options, normal checkboxes, Batal/OK confirmation).
- Removed unapproved user-facing instructions, including `boleh menyusul`, from the Station field. The label is simply `Station`, and the empty value is `Pilih Station`.
- Preserved multi-station save behavior, per-station record creation, Region lookup, forecast safeguards, and existing Lounge selector. Cancel or outside dismissal never commits tentative Station selections.
- No extra CSS overrides, new component stylesheet, new history file, or unrelated module changes. Regression gate: 59/59 PASS; JavaScript syntax PASS. Browser interaction and Firebase save still require deploy-preview verification.

## G-Exp — Planning Cost Form UX / Canonical Station Selector Correction (2026-11-22)
- Corrected Planning Workspace Station multi-select to use the same compact `.ge-picker-*` presentation contract as Initiative, rather than the Master Reference `.ge-ref-multi` controls which had oversized checkbox/label alignment under Planning dialog styles. Added searchable option list and standard All, Clear, Cancel, Apply interactions (localized as Semua Station, Kosongkan, Batal, OK). Existing station-per-record persistence, region derivation, and multi-station safeguards are unchanged.
- Replaced provider tariff free-text Aircraft field with a dropdown sourced from the existing Aircraft Master (`aircraftConfigs`), only for GHA and Airport Operator where relevant. Previously stored aircraft values are retained as a selectable legacy option. No aircraft field is shown on Catering/other non-aircraft tariff rows.
- Replaced free-text UOM field with a dropdown of canonical unit definitions and active UOM Master entries, showing existing/suggested unit from applicable cost component/calculation rule; no invented unit is silently saved. Replaced tariff Currency text input with dropdown from Currency Master, with existing legacy values preserved for editing.
- Reworded annual quantity as `Perkiraan Jumlah Penggunaan per Tahun`, removed `Optional`, `Boleh kosong`, and generic filler from tariff row. Applied controlled, scoped styles in the existing `assets/portal.css` owner rather than layered global overrides, and kept Lounge-specific price input unchanged.
- Hydrates aircraft and currencies together with existing Airport/Reference master sources. Only `assets/planning-domains.js`, `assets/portal.css`, and this existing `HISTORY.md` changed. No GitHub/Firebase changes or production data mutation.
- Verification: modified JS syntax check PASS, repository regression gate 59/59 PASS. Live browser visual acceptance and Firestore integration still require deploy-preview verification.

## G-Exp — Cost & Budget field terminology correction (2026-11-22)
- Standardized user-facing labels, select prompts, and relevant messages in the contextual Planning Cost & Budget form to professional English. Preserved established terms including Service Type, Cost Component, Operation Type, Aircraft Type, Effective From/To, Rate, Currency, Rate Basis / UOM, Annual Forecast Volume, and Rate Conditions.
- Removed colloquial/nonstandard field wording and unnecessary financial-form helper text, including placeholder instructions about entering data later. Station multi-select now shows Search stations, All Stations, Clear, Cancel, OK, and Select station.
- Updated built-in cost component and service names for Space & Building, Station Material, and Airport Systems to English **display names only**; canonical codes and stored data values are unchanged. Master Data entries maintained by users are not automatically translated or overwritten.
- Kept Lounge-specific labels and nonfinancial input contracts unchanged; did not alter CSS, forms' field identifiers, station splitting, Firestore persistence, calculations, permissions, or import schema.
- Scope: `assets/planning-domains.js` and existing `HISTORY.md` only. Validation: JS syntax and repository regression gate 59/59 PASS. Browser visual and live Firestore E2E tests have not been run.

## G-Exp — Reporting Period selector: All Periods default (2026-11-23)
- Replaced the long list of pre-generated year combinations in the existing header Period selector with All Periods, Single Year and Year Range modes. Start/End Year inputs appear only when needed. On each page load, All Periods is selected by default, ignoring old saved filters.
- Initiative views use one overlap predicate for both chart summary and list filters, including records whose planningYear already contains a multi-year range. Changing the reporting filter never writes or changes initiative planning records or import data.
- Existing dashboard change event and legacy period key remain compatible. The current choice is a UI filter only, not a business record. No Initiative Import delta is included.
- Scope: assets/portal-shell.js, assets/edition1-business-runtime.js, assets/portal.css, and this existing HISTORY.md. No other module, Firestore document, or template changed.

## 2026-11-25 — Initiative Picker, Documents, Runtime Recovery & Notifications
- Initiative multi-select search: restore native hiding of nonmatching options despite canonical flex label rules; preserve selection and filter semantics.
- Initiative document section: standard English labels, compact Add Document buttons without clipping, shorter reference/execution descriptions.
- Portal route script loading: retry failed runtime assets once with a fresh URL, preserve shared pending-load promises and keep the persistent shell.
- Cache runtime: prefetch assets for the active page rather than every registered page at idle; refresh the service-worker static cache generation.
- Notifications: treat inbox-read or notification-read state as acknowledged; show unread notifications in the popup and retain all messages in Inbox; notification navigation remains available on read-save failures.
- No changes to Firestore schema, service-provider pricing, Initiative records, permissions, or approved financial calculations.
- Validation: JS syntax checks and the repository's 59 regression checks plus runtime/data/UI contracts passed. Live deployed browser, idle/sleep, and Firebase behavior remain unverified.


## 2026-11-25 — Inbox, Notifications, Milestone Quick Edit & Activity Ownership

- Inbox: message-row click opens details; opening marks the message Read using one synchronized Inbox/Notifications state; added recipient-only Read/Unread and Pin/Unpin actions with explicit confirmation before Delete. No bulk-delete or automatic cleanup.
- Notifications: fixed an inline-comment parsing defect that suppressed the badge/list update and notification click handler. Notification item navigation no longer waits on read acknowledgement.
- Initiative Milestone: in-card Quick Edit for Weight (%) and Actual Progress (%), with total-weight validation, persistence confirmation, and preservation of other milestone fields. English labels corrected only within the affected Initiative/Milestone and Inbox UI.
- Calendar & Gantt: shared ownership filter (My Activities, My Initiatives, My Unit, My Station, Shared Activities, All Accessible), default My Activities; filtered Calendar KPI counts match visible activities. Existing server data scope remains authoritative.
- Inbox API: recipient-specific state changes and explicit message deletion; updated read-state contract regression expectation to reflect synchronized notification status.
- Idle/runtime reload behavior remains out of scope at the user's request. No changes to Cost & Budget, Firestore collection layout, or unrelated UI modules.

## 2026-11-25 — Personal Inbox Recipient Ownership Correction
- Personal Inbox is scoped to the authenticated recipient UID for every role, including Super Admin; administrative visibility does not make the administrator the message recipient. No legacy records were deleted or assigned to an arbitrary account.
- Inbox list, unread summaries, direct message links, and message actions are limited to the signed-in recipient; the client verifies authoritative authentication before a state change.
- New Inbox messages require a valid, active recipient; ordinary user submissions retain their existing individual support-administrator routing. State updates accept only Read/Unread and Pin/Unpin fields; recipient identity cannot be changed through these actions.
- No Firestore migration, automatic recipient reassignment, cache deletion, or changes to other modules. Existing unassigned messages require deliberate administrative reconciliation rather than silent reassignment.

## 2026-11-26 — Single-Entry Budget & Operational Usage Integration
- Central authoring: Budget & Financial is the sole UI for creating/updating Proposed, Approved and Revised Approved budgets, including linked Initiative/Planning record, station, fiscal year, funding reference, currency, Cost Center and Cost Element. Existing linked Initiative/Planning views are read-only and navigate to the central record. Legacy Initiative/Milestone/FRA budget fields are not removed from existing Firestore records and are no longer independently edited through their forms.
- Financial integrity: server rejects independent Initiative budget mutations and non-authorized approval-field changes. Approved budgets require a valid approved amount and approval reference; revision history is preserved. No Firestore schema migration or automatic deletion.
- Lounge cost plan: rate × annual forecast visitors, editable annual escalation assumptions and separate multi-year forecast rows (year, rate, visitors, escalation); year-specific forecasts do not automatically create Approved budgets. Estimated values do not become Actual or Allocated spending.
- Operational Usage: SSBD/Kiosk day/station/system-type transaction counts use an authenticated Firestore `operationalUsage` collection; manual entry and Excel preview/import are offered in Airport Systems. Import detects duplicates and rejects invalid/conflicting dates; existing daily records cannot be silently overwritten or deleted. SSBD report workbook is a source example, not automatically uploaded to production.
- Role-based dashboard: scoped SSBD and Kiosk usage and current-fiscal-year Approved Budget summaries; no fabricated adoption/availability metrics and no currency mixing.
- Validation: 59/59 existing regression tests, UI integrity checks, plus `financial-operational-contract.js` pass in source tests. Browser interactive and production Firestore tests remain outstanding. Idle runtime intentionally unchanged.


## 2026-11-26 — Initiative Budget Links, Governed Reallocation & Import Preview UX

- Budget & Financial is the only interface for linking imported or manually created budget records to existing Initiatives. Linking without an allocation is allowed for Drafts; positive allocations require approved capacity. Relations are stored as dedicated server-owned records, and Unlink preserves the underlying budget and history.
- Reallocation records preserve source/destination budget IDs, original PK/AK and Cost Center/Element references, fiscal year, currency, request reason and reference, requester, approver, and approval history. Submit does not change approved values; only a separate authorized approver may approve or reject. Approval atomically adjusts the two revised approved amounts after checking reserved allocations, commitments and actuals.
- Initiative Detail/Timeline displays linked budgets read-only with links to the central Budget & Financial page; imported PK/AK are accessible in a compact collapsible register instead of permanently occupying a large empty panel. No title-based automatic links.
- Initiative grid Detail/Timeline and Update use delegated events and normalized IDs, with visible feedback for missing records. A target of 0% is not labelled Exceed; achievement is Not Assessed until a meaningful target is recorded.
- Integrated Workbook Import preview has one English pagination control for the budget rows; validation conflicts remain available in an expandable, nonpaginated detail list. Import behavior, Cost Element matching and approval rules are unchanged.
- Firestore production not touched; no migration, implicit deletes or background job. Idle page runtime remains on hold.
- Validation: repository regression gate plus focused transaction simulation for linking, protected allocations, approvals, rejected transfers, and replay rejection. Live browser and real Firestore permissions still require deploy-preview validation.

## 2026-11-26 — Initiative Save Completion & Per-Budget Worksheet
- Initiative Save now uses the actual submit control and awaits a single authoritative Firestore `saveRecord` confirmation for the Initiative; modal closes and shows success after confirmed persistence. Failed saves keep form data and modal visible. A concurrent duplicate submit is blocked.
- PIC assignment notification runs as a separate follow-up and cannot block a successful Initiative save or keep the modal open; notification failure is reported separately. No automatic deletion or migration.
- Budget & Financial Register adds a read-only Worksheet action for each budget. It displays source workbook sheet/row, PK/AK and Cost Center/Element, Proposed/Approved/Revised amounts, and persisted calculation lines: yearly Lounge rate × visitors and Summary quantity × rate / monthly breakdown when present. Missing inputs display Not available rather than zero. Edit stays in the existing Budget & Financial form.
- No changes to server financial approval, Firestore collections, Idle runtime, or unrelated modules. Existing source regression gate was updated for the corrected Initiative save contract and adds a Worksheet contract. Browser/production Firestore verification still required.


## 2026-12-03 — Lounge agreement lineage and planning detail (delta)
- Lounge / Tenant / Snack Box: added a non-destructive Create Renewal / Replacement / Amendment / Extension flow from Agreement Details. Each creates a separate agreement record linked by `supersedesId` and persistent service lineage; predecessor records remain available.
- Added agreement history, effective price and capacity schedules, current-rate display, status distinctions, and relevant planning fields to the detail view, grid, and list. Price schedule edits retain the preceding schedule snapshot.
- Document Status uses a controlled English dropdown; Record Status and Service Status are separate. Existing legacy values are mapped for display without automated data migration or deletion.
- Existing agreement Edit no longer silently changes an old agreement into a renewal. Agreement creation is a dedicated action; deleting an agreement with successors is blocked.
- Scope: only canonical Lounge/Tenant/Snack Box planning records in `assets/planning-domains.js` and related CSS. Other provider domains, budget calculations, Firestore schema, runtime idle and import behavior unchanged.
- Validation: JS syntax and existing regression contracts; deploy/browser and production Firestore testing remain required.

## 2026-12-03 — Shared Planning UI consistency (delta)
- Lounge/Tenant/Snack Box card now shows a single service subtype (Lounge, Tenant, or Snack Box). Existing records use an explicit subtype if present, otherwise a conservative legacy descriptor fallback; the parent `LOUNGE` classification and existing IDs remain unchanged.
- Lounge Edit now shows only actionable fields; Agreement Action and Previous Agreement are no longer disabled controls in Edit. Agreement lifecycle actions stay in the existing Details workflow.
- Planning Grid and Details share one page state and one canonical-style pagination toolbar with 10/20/50 page sizes. Planning details table opts out of the global table enhancer to prevent duplicate pagination controls.
- Canonical table pagination labels and accessibility names now use English globally; table CSS and unrelated page-specific layouts remain unchanged.
- No Firestore data migration or deletion, no runtime idle changes. Browser/deploy preview verification required.

## 2026-12-03 — Canonical Planning Monitoring Cards (delta)
- Planning Workspace Grid now uses one shared monitoring-card structure across all domain pages: service/facility identity, station, optional provider, up to four domain-relevant facts, and one priority attention indicator where grounded by data.
- Lounge/Tenant/Snack Box uses its actual subtype; other domain cards use the category matched to the domain. Display names avoid duplicate provider prefixes when a clearly formatted provider-name prefix exists.
- Agreement-bearing records show current agreement, expiry, applicable rate and agreement status; non-agreement records show relevant operational/procurement fields rather than placeholder agreement data. Full document status, price/contract history, and administrative operations stay in Details.
- Whole-card click plus keyboard Enter/Space opens Details. Removed prominent Edit/Delete actions from the Grid cards only; Details and Details View table retain existing actions/permissions.
- Updated the canonical Planning card CSS in its existing ownership rules (no !important) for compact information hierarchy, hover and focus states. No Firestore write/schema changes, no budget calculation or runtime idle changes.
- Checked repository regression gate 59/59, page integrity 68 pages, and added Planning Monitoring Card contract check. Deploy browser interactions require validation.

## 2026-12-04 — Planning card legacy identity and non-blocking financial summary (delta)
- Planning monitoring cards now interpret a legacy Lounge `Company - Lounge Name` value for presentation only when the organization and service suffix can be identified unambiguously. The displayed title uses the service name and the provider line uses the company name, without rewriting Firestore fields or changing other domains.
- Planning routes no longer eagerly hydrate all eight financial collections via BudgetCost. The linked-financial view hydrates the `financialBudgets` collection separately after authentication, while normal planning records and service cards render independently.
- Initiative and Budget & Financial routes retain the original full financial readiness behavior; no financial calculations, approval rules, or Firestore schema are changed.
- The linked budget panel uses a distinct loading state and a failure message; it never treats a pending financial request as a confirmed empty budget.
- Validation: JavaScript syntax and new legacy identity/lazy-loading contract passed. Repository regression checks executed; full UI integrity remains blocked by pre-existing missing `assets/gexp-planning-tabular.js` in supplied baseline. Production Netlify timing and Firestore interactions not verified.

## 2026-12-04 — Restore approved Planning Card composition (delta)
- Restored the existing Planning Grid card structure, typography, spacing, category badge, field layout, and Details/Edit/Delete buttons. Reverted the compact whole-card Details treatment from the previous monitoring redesign.
- Retained the read-only legacy Lounge identity separator: Banua Premiere Lounge appears as the service title, PT Banua Agung Anitama as the provider; original Firestore fields are untouched.
- Removed unused monitoring-card-specific CSS rules from their canonical source without adding overrides. Financial lazy loading introduced in the previous delta remains untouched.
- Updated Planning card contract test to protect the approved action row and composition. No budget, agreement, Firestore, or runtime idle changes.

## 2026-12-07 — Planning Workspace shared Details table consistency (delta)
- Unified Details View sorting through the existing Planning domain renderer for Service & Provider (Lounge/GHA/Airport Operator/Catering), Space & Building, Station Material, Airport Systems and other Planning lists using that renderer. All nine data columns now support sorting, including Region, Provider, dates, numeric rate and calculated status; Actions is not sortable.
- Split Agreement Reference, Start, Expiry and Current Rate into independent table columns; non-agreement lists use generic Reference/Start Date/End Date labels. Missing values remain missing, not invented zero rates; date and rate sorts use normalized data and operate on the filtered full result before pagination.
- Reused the existing read-only legacy Lounge service/provider name separation for Details View while preserving original Firestore fields. Station display remains one entry per station, using the existing stationRecords projection.
- Replaced Planning-specific header underline/rounded outline hover with subtle table header hover and accessible keyboard focus, without changing other table styles or the approved Grid cards and Details/Edit/Delete actions. Long tables scroll horizontally, one canonical pagination control retained.
- Validation: JS syntax, repository regression gate (59/59), UI integrity gate (68 pages / 477 references), and all relevant Planning contract tests including new sorting/hover contract. Not yet validated in live Netlify browser with Firestore records.
- Deliberately excluded the previously rejected 2026-12-06 two-sheet Financial Master export delta and the on-hold runtime-idle changes.

## 2026-12-15 — Network management table and Project/Gantt regression correction (delta)
- Repaired the proven blank Project/Gantt view: canonical activity ownership helpers were scoped to a separate runtime closure and unavailable to the workspace renderer, causing a ReferenceError before rendering. Exported the existing helper functions to the shared runtime without changing ownership logic or project data.
- Rebuilt Network Management Control inside its own contained card with canonical horizontal padding, responsive filter grid, readable table cells, and aligned actions; preserved Airport Experience Network map and Station List.
- Default Network Management to one row per Branch Office across the network, with count drill-down by category. In category mode, retain station rows marked Not reported when source records are absent; multiple FRA/PKS continue as independent rows. Allow HO Admin/Superadmin to edit permitted metadata inline via the existing validated Station 360 endpoint, and to create Draft FRA metadata in the same canonical collection without bypassing approval. Management/HO view remains read-only.
- Use the existing source workflows for agreement lifecycle, approved budget changes, and categories without creation endpoints. Network tables opt out of generic ten-row pagination to keep the full network in one table without a duplicate pager.
- Tests: repository npm test and independent browser DOM smoke checks; live deployment and Firestore write paths remain untested. No data migration, production Firestore changes, GitHub writes, Google Drive activation, or runtime idle changes.

## 2026-12-16 — Airport Experience Network Vertical Network Matrix (delta)
- Replaced the category-switch and horizontally sprawling Network Control layout with a vertical Branch Office master table (one row per station), retaining the original Airport Experience map and Station List.
- The main table shows Services, Capability, Monitoring/CX, Agreements, and Attention from existing source records; clicking Details expands the selected BO in place to show all FRA, PKS, HR, Equipment, Sky Priority, Capability, Monitoring, and Initiative registers without leaving the page or changing categories.
- Each expanded register retains independently linked records, periods and source actions; HO Admin/Superadmin may update permitted metadata via the existing authenticated canonical endpoint and create FRA drafts in that BO context. Non-editors have read-only details. Budget approvals and PKS lifecycle remain in their original workflows.
- Business references no longer fall back to raw record UUIDs in FRA/PKS detail. The station list excludes non-IATA pseudo-codes; missing records are represented in detail without filling the overview with repeated placeholder rows.
- Replaced overlapping Network Control CSS blocks with one scoped style contract: inherited G-Exp font, consistent 24px container padding, 42px controls, structured tables, and responsive filter columns; no `!important`. Station 360, BO pages and Project/Gantt behavior are not modified.
- Updated the Network/Calendar regression contract to check vertical expansion and canonical behavior instead of the retired category drilldown. Local `npm test` passed (60 regression contracts, 68-page UI integrity); live Netlify/Firestore testing pending.

## 2026-12-21 — Lounge Visitor & Budget Planning staged integration (delta)
- Added workbook source review to the existing Lounge/Tenant Planning and Budget & Financial pages; no new standalone portal page or competing master collection.
- Reused the deployed XLSX reader and added canonical worksheet mapping for Visitor Plan, Rate Planning, FRA Register, Monthly Plan and Budget Calculation, with per-station/year validation and monthly source comparison. Workbook Summary and all-years FRA approval are **not** inserted as budget lines.
- Added pure reusable forecast/rate/reconciliation helpers for Source, RPP, Manual, Historical, Prior Forecast and Flight-Based methods, monthly distribution and distinct FRA/budget balances. Unknown values remain null; no cross-currency consolidation and no inferred FRA approval.
- Authorized users on Budget & Financial may review one station/year, document a manual adjustment, explicitly select valid rows and confirm creation of **Draft only** records through the pre-existing `GEBudgetCost.save('forecasts')` / `financialForecasts` canonical path, with source file hash, original values and trace; existing station/service/year draft records are not silently overwritten.
- Existing Lounge Service, Agreement, FRA, approved RKAP, actual expenses, Station 360, Network, Calendar and role workflows remain unchanged. The full FRA lifecycle/import, actual-month reconciliation and management dashboard publication remain **not implemented by this delta** and require domain-owner integration and live acceptance before use.
- Added dedicated regression contract; repository npm test and UI integrity gates pass locally. No live Netlify/Firestore commit was performed.

## 2026-12-29 — Rev05: Network Control Matrix, Activity Workspace and image exports (Stage C delta)
- Baseline: reconstructed local g-exp1 archive plus previously supplied deltas; exact deployed Git commit and live data were not available for verification. Apply to a matching Rev04 baseline only, preferably a separate review branch. No production data or deployment changes.
- Network & Map: retained the map before the single consolidated all-BO view. The matrix covers FRA, TOR, PKS, Other Documents, Premises, Process, People, Equipment, Sky Priority, SkyTeam, Skytrax, Capability, Monitoring, Measurement, Initiatives and Activities. Source-backed subgroup headers may be opened independently; compact cells open a separate closeable panel, preserve scroll, show source records and authorized edits; All Records and existing review/save gateway remain. The original fallback roster is hidden after successful load.
- Requirements: added read-only evaluation to the existing engine. Ratios require an explicitly validated station/category catalogue (`airports.controlApplicability[category]`: validated flag and requirementIds) and active requirementMatrix rows with controlCategoryId, validated applicabilityByStation, fulfillmentStatus and matching evidenceReference. Missing/uncertain scope displays Need Validation / No Data; explicit N/A and 0/0 differ; no inferred ratio. Subgroup keys use category:label. Period-specific validation/catalogue authoring and migration remain pending owner approval. No fabricated defaults or new collections. Existing requirement evaluation remains intact.
- Calendar: extended the existing events record and activity editor with category (existing category field), subcategory, program/theme, output unit, output target/actual, separate execution progress and existing dates. Save is routed through the existing authenticated GEStore.saveRecord path and waits for acknowledgement. Single-station validation when station provided; no blank-to-zero conversion for newly edited activity numeric fields. Existing category and source filters remain; common category/subcategory/program/station/from/to filters carry across views. Calendar range markers and expiry projections remain separate.
- Activity Register and Output & Achievement use canonical activity records and retained initiative/milestone rows in the register; no aggregation of different output units; canceled or missing target/actual cannot yield an achievement rate. Gantt may order by initiative hierarchy, category, program or station. Download PNG uses the filtered records and range: month/week grid, day/quarter/year/agenda schedule listing, or Gantt timeline; long listings are split into numbered pages. Browser download behavior still needs acceptance.
- Documents: document-type suggestions in the existing planning editor use FRA/TOR/PKS and existing document types. Distinct FRA/TOR/PKS/other document projections avoid double counting the same document across these categories. Existing service/provider agreement records remain separate linked sources; official taxonomy and cross-record agreement deduplication are still owner decisions.
- Workbook review only: Laporan G-Exp.xlsx sheets FRA, Lounge, Sewa Ruang and Station Material mapped conceptually to documents, lounges, boSpaces and stationMaterials/service procurement, respectively. Repeated references and service lines, status/approval ambiguities, currency and tier pricing, and stationless records require validation. Blank approved amounts are unknown. Workbook was not modified, packaged or imported.
- Scope limitations: detailed touchpoint/brand requirement catalogue, validated denominator management, evidence/approval policy, workActivities linkage, dashboard/Station 360 expanded indicators, full document import mapping/preview, multi-station bulk activity entry and end-to-end approval remain future controlled work. No live role, Firestore, Netlify or visual acceptance. Local Chromium executable could not start, so no screenshot/browser visual pass is claimed.
- Tests: npm test includes prior 60 regression contracts, existing independent contracts, 68-page integrity gate, unified calendar tests, and the new Rev05 functional contract for verified ratios, missing/NA, common filters, dates, output and document separation. CSS updated in the existing scoped source; no additional override sheet or !important. Only changed files and this single HISTORY.md are delivered.

## 2026-12-29 — Rev06: Canonical Activity Editor (delta)
- Root cause: the legacy Calendar modal upgrade and subsequent activity editor each appended their own controls. Replaced these competing form builders with a single registry-owned Activity editor shared by Calendar, Gantt and Activity Register; retired obsolete dynamic field injection from the page boot path. No duplicate Activity Type, Linked Initiative, Journey Scope or Touch Points controls.
- Journey Scope and Touch Points now use the existing Initiative checkbox dropdown component, with search, All, Clear, Cancel and Apply. Not Related to Journey is mutually exclusive with journey stages. Touch Point choices use the existing master and retain historical selections. Selected arrays and legacy record compatibility are retained.
- Activity Category uses the existing standard select styling, with approved activity categories and existing record values. No new category master or database collection. Linked Initiative remains a single selector; field labels use Professional English.
- Execution Progress is the sole actual progress input; Planned Completion remains a separate plan value. Retain legacy real value when unchanged and synchronize on explicit progress edits. Output quantities remain separate.
- Tests: new activity editor contract covers unique fields, shared picker behavior, category select and create/update payloads through the existing store interface. No production database changes, schema migration, deployment or unrelated page redesign. Browser visual acceptance and live authenticated persistence remain pending.

## 2026-12-30 — Rev07: Activity Workspace & Plan History (delta)
- Replaced the flat Activity form with seven sections (General, Scope, Schedule, Output, Resources, Documents, History). Existing category/select and shared checkbox dropdown retained. Category/subcategory choices use the shared activity catalogue embedded in the runtime, with optional active existing referenceCatalog values; program choices reuse existing work programs, catalogue and historical activity values. This is not a new master CRUD interface. Station/PIC use existing records; a historical value is retained if absent from the available master. Single station per record; no multi-station bulk create in this revision.
- Planned start/end, optional submission deadline, actual start/end and execution progress are distinct. No automatic deadline or end-date fabrication on save. Legacy single date remains a Calendar marker. Multiple named output metrics (target/actual nullable, distinct units) use existing events records; legacy first-output compatibility retained. The output report displays metrics separately. Existing linked work activity, financial budget and document records can be selected; no financial value edits or new file upload service. Legacy monetary values are retained unmodified.
- Gantt Activity bars support move and edge resize for editable, fully visible, unfinished Activity intervals; the existing Activity editor opens on Schedule with before/after comparison. Reason and explicit confirmation required; cancel means no write. The timeline uses inclusive days and the real submission deadline. Optional baseline and actual bands are also reflected in Gantt PNG export. Initiative and milestone bars remain in their existing source workflows; direct drag and plan history for those owners are not enabled in Rev07.
- projectEvents server write now uses one transaction for record, immutable-to-client revision history, cache version and global audit log. Records include server-authenticated actor ID, username, name, role, server time, original baseline, previous/revised schedule, changes and reason. Revision mismatch and concurrent changes reject without overwrite. Dependency check prevents invalid order, cycles and deletion of a predecessor with dependents. Deletion retains historical schedule in existing auditLogs. Old records start collecting history from first Rev07 update; past unrecorded activity cannot be reconstructed. No production migration or new collection.
- Scope limitations: separate catalogue administration, bulk multi-station activity creation, multi-predecessor editing UI, Initiative/Milestone drag/history, expanded Station 360/Network/Dashboard projection, document upload from Activity and live authenticated/visual acceptance remain pending. No changes made to those unrelated page implementations. Local Chromium executable is unavailable, so no browser visual pass or production write is claimed.
- Tests: retained earlier shared picker and regression tests; new Rev07 contract exercises date shifting, backend plan history and conflict validation, fake actor prevention, reason/confirm/cancel, missing vs zero, multiple outputs and actual editor save payload with mock store. Only delta files and this single HISTORY.md delivered.

## 2026-12-30 — Rev08: Calendar Annual Planner & Gantt Schedule Control (delta)
- Fixed the canonical Activity editor tab event binding at its owner: all seven tab controls call the scoped tab switch directly, and Add Output uses the same scoped callback. No extra form, global handler alias, or replacement CSS layer.
- Year View uses a 12-month planner with actual schedule titles, date labels, station/category and category color accents. Up to four records per month, with a clickable remaining-record list; month headers open the detailed Month View and event titles open their source-linked detail. Quarter groups the same twelve months into four quarters; Timeline shows category-by-month counts linking to the corresponding records. Manual activities crossing a month boundary are included in each applicable month, while period totals count each record once. Existing Initiative/Milestone deadline projections remain a distinct monitoring concept; end-date-only source records now appear as well. Year, Quarter and Timeline PNGs use the shared period/category filters. Existing Month/Week and Gantt export retained.
- Gantt resolves Activity, Initiative and Milestone schedules from their original source records. Due-only Initiative/Milestone records have a draggable date marker rather than a fictitious start date; date intervals have move and edge-resize controls. Authorized users only; records outside the visible range or completed/cancelled are not draggable. Moving an interval does not silently change a distinct submission deadline. Activity opens its existing Schedule tab; Initiative/Milestone opens a comparison and confirmation dialog with mandatory reason; cancellation does not save. Schedule history can be opened via the project deadline cell, independently of drag.
- Initiative and Milestone schedule updates use the existing initiatives API and workflow array; server checks the authenticated role, scope, revision and schedule snapshot, locks completed/cancelled records, retains baseline, rejects dates outside the parent plan, and saves the change + audit log + cache version atomically. Existing editor schedule changes also generate history; deletion retains plan history in existing audit logs. No new collection, automatic cascade, or fabricated historical dates. History captures account, role, change time, reason and old/new dates. Historical data prior to recorded revisions is unavailable.
- Validation: local complete npm test regression suite including Rev08 executable handler and server-rule tests; seven tabs, month crossing, four quarters, timeline, due-only pointer move/cancel, mandatory reason, server actor, stale snapshot and dependency guard. UI registry comparison confirms only Calendar page markup changed. No browser visual validation or authenticated Firestore/Netlify deployment was performed (local Chromium executable unavailable); production acceptance remains pending. Test fixtures are examples, not business data.
- This package is a replacement-file delta relative to Rev07, not a full source tree or a migration. Retain all other repository files, extract at repository root, overwrite corresponding paths, and run npm test / Netlify preview. If Rev07 was not installed, apply it first; this delta contains revised versions of the changed overlapping source files and test gate. Single HISTORY.md.

## 2026-12-30 — Rev09: Annual Planner Layout Ownership & Gantt Duration Handles (delta)
- Corrected the verified Rev08 Annual Planner regression: global-ui-canonical.css still contained the former two-column month grid, nested typography, hover border and responsive grid rules, which took precedence over the new planner layout. Removed those obsolete definitions; portal.css is now the single owner of the annual/quarter month layout. Month heading and record count are a full-width top row; items and remaining-count link are stacked below. Removed the visible month/event border and header baseline, replacing the event stripe with a category dot. Kept all existing month/detail/+more actions, filters, category and record semantics. Annual/Quarter PNG uses full month names, quiet backgrounds and category dots; still includes all matching items. Other pages' styles were not redesigned.
- Replaced the old width-dependent edge hit zone (disabled at widths below 12px) with two explicit 14px resize targets on editable ranged Gantt bars. Center moves the entire interval, left handle changes only the start, right handle changes only the end; a one-day range can extend in either direction. Shortening is clamped to a minimum of one day. At timeline boundaries handles reposition within the row. Confirm/cancel, role restrictions, audit history, original baseline, parent/dependency checks and authenticated storage path are unchanged from Rev08. Date-only markers are move-only until a genuine start/end range is established by the existing record editor. Completed/cancelled and partially clipped records remain non-draggable. Pointer cancellation, lost capture and returned-to-original gestures do not open a save proposal.
- Tests: npm test passes (60 embedded regression checks, 68-page UI integrity scan and standalone contracts). Rev09 checks obsolete conflicting selector removal, all 12 month headers positioned before their items in markup, borderless planner rules, rendered handles only for editable intervals, 7px bar extension/shortening/move, one-day minimum and cancellation semantics. Local browser executable remains unavailable; tests use code-level render and pointer simulation, not a full browser screenshot or production Firestore write. Visual and authenticated deployment acceptance remain pending.
- Apply this replacement-file delta over Rev08 at the repository root; no database change, no new CSS override layer or !important, and no unrelated files.

## 2026-12-31 — Rev10: Calendar Filters & Gantt Schedule Context (delta)
- Restored Calendar filters in the canonical page markup: ownership, journey scope, touch point, station, PIC, source record type, initiative, activity category, subcategory, program and planned date range; Reset clears non-ownership filters. Removed the obsolete runtime-created filter form and duplicate source-option injection. Station filter uses shared state across Calendar and Gantt, including station link entry. No changes to Year/Quarter card layout.
- Replaced nested Gantt edge hit targets with independent track-level start and end grips, offset vertically from the center bar to remain separately reachable on narrow ranges. Captured pointer drag changes only the chosen edge; central drag moves the whole interval. Minimum one day, cancellation and mandatory confirmation/reason retained.
- Right-click a Gantt bar, grip or row label (or press Shift+F10) to open View Details, Edit Schedule / Set Planned Period when authorized, and Plan History. Existing due-only project records remain date markers until the user explicitly defines a start/end period. The authenticated update path validates role, revision, parent bounds and reason, records account/time/old-new dates, and preserves a separate submission deadline even if it equals the planned end. No new collection or automatic historical data fabrication.
- Validation: complete local npm test regression suite, including direct start/end grip pointer handlers, rendered sibling grips, context action permissions, date-only conversion, preserved deadline, single Calendar filter markup and previous contracts. Browser executable remains unavailable in this environment; actual deployed appearance, live pointer hit-testing and authenticated Firestore save require Netlify preview acceptance. No production deployment or database writes performed.
- Apply the replacement-file delta over Rev09 at repository root. No additional CSS override layer, no important flags, no unrelated module changes; retain the single HISTORY.md.
