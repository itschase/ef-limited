# EF Limited Pages Studio: 24-run engineering plan + four independent audits
## Review revision: exact migration first, evidence after implementation

> **The migration acceptance rule:** If Chase switches from the current site to Studio without editing anything, every page still looks and behaves exactly the same for the same visitor, data and browser. The same structure must then be fully authorable. Any visible change after migration must come from a deliberate edit, never from a new default, renderer, widget, fake record, missing font or a renamed setting.

This is a **migration, not a redesign**. The existing site is the starting document. Its visible content, structure, styling, data, destinations, authentication, responsive behavior, fallbacks and interactions are the baseline. Invisible/disabled sections remain absent; their editable definitions do not disappear from the editor. A native screenshot that matches but does not expose working controls is not enough. A flexible graph that changes the site merely by being adopted is not enough either. Each route needs evidence of both.

## What was reviewed

- [Chase’s Ideas discussion #153](https://github.com/itschase/ef-limited/discussions/153) is the specification: [original acceptance criteria](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433707), [component register draft](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434085), [236-proposal backlog index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434219), and [what the earlier implementation review would reject](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20436039). All 254 comments were retrieved and indexed. The indexed backlog stays authoritative. The links under each run point to the underlying proposal or track; assignment is not approval, implementation or proof.
- Original directions used here: preserve current text and content; every authored atom on every route gets a real editable owner; shared navigation/footer count; live-data widgets must be drop-in modules with real per-instance settings; customize beyond predefined toggles; allow drag, keyboard and click/tap; preserve each independent page when a dependency is down; use one continuing preview branch, not a new live design.
- Compared the existing project’s route inventory and evidence, current renderer/Studio code, CI configuration, prior fixture outcomes, and the actual live/saved/Studio Brave observations and screenshots from this session. Independent reviewers checked the design system, authoring/migration, data and route contracts, and acceptance workflows. Do not infer that every route has already been visually verified: authenticated production, full viewport/browser/AT coverage, and an unchanged production graph cutover are still unproven.
- Reviewed code baselines: [production release #157](https://github.com/itschase/ef-limited/pull/157) at `88818bd`; [preview checkpoint](https://github.com/itschase/ef-limited/commit/40ddeda58cc56b7ec427736d81569bd5737ea595) includes local fonts, mode separation and monitoring-card extraction. No pending overnight run or implementation was restarted for this draft.

## Why the existing test results did not settle your concern

| Evidence | What it establishes | What it does not establish |
|---|---|---|
| Live Home and native saved preview showed the same 48px heading at the same measured Brave viewport. Native saved lacked the live Google Fonts stylesheet; experimental Studio showed a 36px heading at a different width plus synthetic counters and a clock. | Two separate causes: real font asset behavior and incomparable preview mode/viewport. The user’s mismatch was real. | Same declared CSS family is not proof of a loaded font; experimental composition is not what publishes. |
| Preview now uses local fonts, passed actual glyph widths and a blocked-font negative control at 375px; the mode fix passed route/recovery checks. | Useful fixes worth keeping. | Exact desktop/tablet and shared-shell parity, identical Compare viewports, or control of every native element. |
| No usable community invite produced a section in native Studio that public Home omits, shifting mobile layout by about 225px in a test fixture. | A real rendering-condition mismatch, independent of fonts. | That the user currently has no invite. Test both cases and keep editor access to the hidden component. |
| Monitoring cards match old render output in 288 server-rendered cases after extraction. | The existing look and operational inputs can be preserved in reusable components. | Draggable modules, placement and instance settings, persisted structure or actual published renderer ownership. Those are the rest of one major run. |
| Native layout adapters across Home, Features, History/detail, About/legal, Changelog, shared chrome and custom pages improved preview. Normal publication, however, still activates the saved draft as a bundle; impact labels only explain it. Some graph examples are preview-only; not all outline nodes are visitor-owned. | Progress on parity and safer feedback. | A full editable migration, selected-scope publication or proof of the changed route in production. |
| Local isolated tests and public smoke passed. CI verifies install/build/test/Worker, but Studio browser fixtures are not themselves a portable required CI job. | Good scoped evidence and an actual code-release check. | Whole-site browser parity on the migrated candidate, physical assistive tech or lawful authenticated role coverage. |


## Current migration authority audit and Codex entry gate

**Audit date: 2026-12-16.** Compared source at production [release #157](https://github.com/itschase/ef-limited/pull/157) / `88818bd` and preview `518f9ee`, the existing witness scripts, and current read-only production responses. This section supersedes any assumption that a visible canvas or editor control proves the page has migrated. It is a checkpoint before the first engineering half, not a new run or a production cutover.

### Measured current state

- The production presentation API returned **published** revision `1797288627812`, **no published graph**, and **no enabled custom pages in that response**. The improved code is deployed; it has not made a graph the authority of existing live pages. Do not press Publish simply to test migration.
- Anonymous document GETs returned 200 for Home, Features, History, one real vehicle detail, About, Terms, Privacy, Changelog and Dashboard; registered admin document GETs returned 403. Explicit error documents returned 403/404/503 respectively. The protected Changelog data API returned 401 to the same signed-out check. A 200 HTML boot document is **not** a successful signed-in render, never evidence of access to its data, and not evidence that Studio owns it.
- Both public listing feeds returned six real release rows at the time of the check, with no top-level price properties in that guest response. Native Home currently presents its own limited collection. This is evidence that the source and displayed count are different concerns, not that the card or collection is already fully authorable or that every nested/private field has passed the audience matrix.
- Existing saved/Compare/read-state tests are useful local witnesses. There is no dedicated Studio browser job in the production workflow and no whole-site authored graph cutover, current authenticated production walkthrough, or physical Safari/assistive-tech approval. Home and native error Compare still render directly in their outer Studio panels in source; desktop “mobile” selection is not proof of equal actual CSS viewport for those panes. Compare measured document widths, not toolbar labels.
- The earlier preview-only font, view-mode and extracted-monitoring work remains useful. Do not mark portable monitoring, graph-based Home, or independent module publication complete on the strength of those commits.

### Route coverage and actual editor authority

Use four explicit labels in the route ledger: **legacy-native** (the real page owns composition), **scoped native adapter** (a finite set of graph attributes affects the original renderer), **graph-driven** (published safe graph composes that piece), or **editor/fixture only** (no known live consumer). They describe individual regions, not blanket route completion. Test render and real edits separately.

| Route family | What owns the real output today | What must be demonstrated before changing authority |
| --- | --- | --- |
| Home hero, community, highlights and commands | `HomePage` mounts `HomePageSections`; native hero/monitor settings consume bounded values. Legacy section order/conditions still govern core placement. | Import actual active layout into stable native slots and preserve untouched copy, links, missing-invite behavior, conditional regions, exact typography and mobile controls. A real move/hide/undo must save and show in an isolated public candidate. |
| Home monitoring | Preview has separate visual Scheduled Store Check and Store Monitoring cards, yet migration still records one generic `home-telemetry` counters node, not two fully placeable modules. Native still composes the pair. | One canonical heartbeat, two true named module instances, independently editable styles/display options/placements, exact default pair/no duplicates, true hide/resume/empty and zero operational writes or extra per-instance health polling. |
| Home vehicle collections | `homeReleasePresentation` gives an allowlisted surface for release heading, count, visibility and style. Generic graph has an item-template renderer; mounting it in Studio does not make it the native public card owner. | Push one real item’s existing gallery/thumbnails, badge, title, metadata/times, price projection and actions through native slots; in the editor move badge, change count 3→6, save, compare and render candidate with the actual read model. Unknown stock is neither sold out nor fake empty. |
| Features | `FeaturesPage` and Studio share native body components for the supported view. Some graph adapters change presentation and visibility; legacy fields and native sections still determine copy/order and some example content is Studio-only. | Wire actual module ownership across native tabs, metadata, artwork, galleries, widget, archive, help and setup. Preserve exact original disabled sections/defaults; prove a published edit and that it does not change live Discord/Widget settings. |
| History list, vehicle detail, member Archive | Native `HistoryPage` owns list/detail and authorized archive reads. Selected adapters cover fields/appearance, not free graph composition. Real public detail and member fixture tests are scoped. | Retain query/history/URL and access contracts; native filter/cards/gallery and record-backed fields become authorable without data access broadening. Rehearse real role transitions, stale/outage and exact deep links. |
| About / Terms / Privacy | Native renderers with narrow layout adapters; official copy and contact behavior intentionally remain on approved source. | Keep legal/editorial wording byte-sensitive; allow native sections/creator/contact styling/placement while preserving content authority, policy links, one-click text selection, and validated public media. |
| Custom editorial routes | `EditorialPage` has a real guest-public GraphRenderer path plus graphless legacy fallback. Studio uses the same renderer but can supply the owner graph; public API supplies a sanitized projection. | Add a public-projection candidate view based on the same server projection, separate from raw authoring. Replay safe bound cards, disabled/restricted/legacy selection, discarded/unsupported nodes and isolated publish/restore. No actual enabled production custom page was present to certify. |
| Changelog | Native release-note page and authorized data source. Studio member cue does not bypass actual API auth. | Prove list/item/metadata and layout controls with authentic isolated access and native interactions, retaining original source, access, ordering, status and copy. No copy of restricted entries in public graph. |
| Shared header/footer and errors | Public shell consumes scoped native chrome controls, and route states consume a limited native graph layout. Generic shell and fallback composition are not independently verified native ownership. | Normalize native shell/region/action and viewport behavior without inventing navigation or changing real HTTP/error/permission policy. Verify header/footer in anonymous, authorized, mobile and minimal shell cases. |
| Dashboard, scoped server settings and admin | Native app routes keep real forms, role and server identity. Graph recipes and synthetic editor references mostly describe presentation; route registration is not editable native authority. Full audit includes admin overview, servers, onboarding, embeds, widgets, monitor, dispatch, testing, images, metadata, bot, pages/Hero and Changelog admin. | Inventory each real visible region under authorized local fixtures; guarded controls and tenant/Discord operations stay in their original authority. Prove exact read-only native preview, separate composed presentation and supported isolated mutation boundaries. No claims from guest HTML responses about actual authorized admin screens. |

**Primary source anchors:** [router](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/src/web/router.tsx), [native Home entry](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/src/web/features/homepage/HomePage.tsx), [Home adapter](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/src/shared/homeReleasePresentation.ts), [editor workspace](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/src/web/features/admin/StudioWorkspace.tsx), [publication projector](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/src/publicSitePublication.ts), [fixture witnesses](https://github.com/itschase/ef-limited/tree/518f9ee5236543fed28b2c5db42153b8c8871332/docs/ideas153), [CI workflow](https://github.com/itschase/ef-limited/blob/518f9ee5236543fed28b2c5db42153b8c8871332/.github/workflows/deploy.yml).

### Entry sequence for the EF Watcher Codex session

1. **R01 before product changes:** map every route and original element to HTML/interaction owner, editable authoring owner, real provider/projection, persistence path and actual publishing owner, plus explicit evidence status. Treat missing/auth-only production proof as unverified, not unavailable UI to recreate. Freeze the active guest baseline and a separately authorized saved fixture; do not export private or real member/server records. Check existing dirty files and run staged read-only orientation in a dedicated clean worktree.
2. **First integrated vertical slice:** prove R02/R07/R08 with the minimum real native authoring insertion contract and R09/R11 on the Home surfaces above. Reuse existing native JSX and public display styles; use a typed portable module/slot and a single safe render agreement rather than bringing generic React builder shapes live. Preserve untouched native page and snapshot; demonstrate at least one real move plus save/reopen plus isolated public rendering that changes only the selected region. Read-only independent lanes may audit other route families; do not widen rollout to get a demo working.
3. **Evidence before marking a run:** preserve exact content/copy/links/order/real data with matched viewport and real fonts, and demonstrate the saved owner now renders the native public candidate. Use local scratch/isolated storage and synthetic approved personas for writes. Test no invite, hidden/deleted elements, independent monitoring placements and settings, dynamic 3→6 release records, badge slot movement, protected fields, network fallbacks, Undo/Redo/reopen and recovery. Label each checkpoint fully verified, scoped, partial, blocked or unverified.
4. **Make handoff robust to a usage stop:** checkpoint after each coherent tested unit with commit or patch path, baseline SHA, run ID and exact separated test results; include dirty diff, failed and unrun tests and next executable command. Keep root and Codex worktrees separate. No pushes to master, Worker deploys, site draft publication, real Discord writes or production storage changes. A stopped terminal or passing narrow test is not a complete run. Review actual Codex diff/receipts, salvage the verified pieces and revise the remaining order before continuing. Keep the same R01–R28 identifiers rather than starting an additional 28-run plan.

## A route has two independent gates

1. **Untouched migration:** freeze the same authorized active editorial snapshot (and separately the saved draft), runtime facts/clock/locale, viewer/permissions, approved assets, actual CSS viewport, zoom, motion and renderer. Compare original, migrated candidate, Studio native, each Compare pane and saved tab. Check exact copy including whitespace that affects meaning and structure, order, links, headings/semantics, selected data, assets/crops, actual loaded typography/wrapping, colors, region/card geometry, responsiveness, focus, motion, controls, state transitions and initial GET/HEAD/status/title/canonical before hydration. Mask only named non-deterministic facts or deliberately inert preview behavior. No tolerance for unexplained drift. A rescaled canvas with a different CSS viewport cannot be scored against a same-looking screenshot.
2. **Real customization:** select a real existing element, move or restyle it, edit its supported content/data settings, and exercise the affected interaction. Save, reload, Compare, Undo, redo, and prove the intended output on the isolated public candidate. Test new insertion from blank, intentional deletion, reusable/linked and per-instance variants where relevant. Check other pages and inherited elements remain unchanged; require an explicit receipt of which edits actually publish. Do not let an optional source failure, a current lack of authorization, or a temporarily hidden element cause fallback copy to reappear.

### Hard lines
- No arbitrary authored scripts, access grants, guild/auth source changes, scheduling or stock rewrites as part of layout edits. Every **visual** protection surface can still be composed where safe. Server policy decides which data/actions/routes are available. Preview actions are inert or read-only, with safe isolated fixtures for all writes.
- Preserve native layouts until **both** gates pass for that exact candidate. A missing critical state, unbound visual part or untested device/role is marked open; it is not a pass. Later candidates inherit proof only when the relevant inputs truly have not changed.
- The run is a full outcome (analysis → authorable implementation → unchanged-migration proof → deliberate edit and recovery proof → independent review). Coordination wakes, probes, small commits, registry entries, components and tests are steps, never counted as completed major runs. Parallelize independent lanes; retain one integrator and one desktop browser witness at a time, given prior instability. The 12-hour window would be a work window, not a promise all 24 capabilities can pass in 12 hours. **Schedule and implementation remain paused for Chase’s review.**
- **When approved:** branch/preview work uses one integration line, isolated disposable worker fixtures and versioned receipts; no live site content changes, preview deployment changes, or production rollout without a separate decision. No wholesale merge of preview-only environment configuration into production.

## Route-level baseline inventory (minimum; R01 records each concrete instance)

| Family | Preserve on untouched migration | Primary capability runs |
|---|---|---|
| Home | Hero line breaks/animation/background, CTA destinations, both monitoring cards and their initial placement, conditional Discord community, recent-release section and native cards/gallery/metadata, existing highlights/commands, stock/error state and phone carousel. | R03, R06, R09–R11 |
| Features | Current visible sections and disabled headings, native metadata/demo/widget/archive/galleries/setup/commands, artwork, 3-tab semantics, placeholders. | R12, R17, R18 |
| History list, vehicle detail, Member Archive | Exact paths/access, URL/history/search/filter/pager, gallery/modal/thumbs, live/archive availability, dated facts, optional metadata/pricing and appropriate fallbacks. | R11, R13, R16, R18 |
| About, Terms and Privacy | Approved wording, section order/visibility, legal dates/links, creator/contact card and selectable e-mail, original native shell and same-width layout. | R06, R14, R17 |
| Custom pages, Changelog and error documents | Current route/content IDs, aliases, independent blank/minimal/public shells, saved vs active text, real release record bindings, member release notes gate, 403/404/503 actual statuses and fallback copy/actions. | R06, R15, R16, R18 |
| Shared navigation and footer | Header/logo/nav/account control, skip-link/mobile drawer and focus, public/member/admin nav policies, creator/footer/contact/media/links and responsive behavior. | R06, R19 |
| Dashboard, Server Settings and admin tools | Exact authorized workspace and field layouts, trusted setup/preview interactions, empty/loading/permission views, live-versus-draft actions for every actual service page, independent maintenance routes. | R04, R19–R22 |
| Direct entry and outages | Legacy graphless and scoped graph pages; correct first HTTP/head, aliases and fallback when a provider, data source, asset, or editor is unavailable. | R02, R15, R18, R21–R24 |

## Index

- [R01 · Seal the original site and account for every element](#r01)
- [R02 · Build one visitor and editor rendering contract](#r02)
- [R03 · Make visual comparison truthful and fix measured drift](#r03)
- [R04 · Turn Studio into a reliable route-level authoring workspace](#r04)
- [R05 · Make every authored component’s styling real and inspectable](#r05)
- [R06 · Migrate shared header, navigation and footer as real editable regions](#r06)
- [R07 · Make the complete component catalog insertable, inspectable and buildable from blank](#r07)
- [R08 · Ship real nested drag-and-drop, portable fragments and reusable components](#r08)
- [R09 · Ship Scheduled Store Check and Store Monitoring as independent live-data modules](#r09)
- [R10 · Migrate the entire Home editorial structure and native interactions](#r10)
- [R11 · Author native release collections, real cards and their internal templates](#r11)
- [R12 · Make Features and its real demonstrations authorable without changing Discord](#r12)
- [R13 · Migrate the full History, Member Archive and vehicle-detail journey](#r13)
- [R14 · Migrate About, Terms and Privacy exactly, with real editable structure](#r14)
- [R15 · Finish custom, Changelog, error and independent route semantics](#r15)
- [R16 · Ship the typed collection, binding, projection and authoring data system](#r16)
- [R17 · Make media, gallery and art direction fully reusable and safe](#r17)
- [R18 · Make degraded data and alternate layouts honest across every surface](#r18)
- [R19 · Prove accessible authoring and visitor interaction by completing real tasks](#r19)
- [R20 · Migrate guarded dashboard, Server Manager and admin surfaces without moving authority](#r20)
- [R21 · Make migration, import and cross-version compatibility deterministic and reversible](#r21)
- [R22 · Ship trustworthy drafts, scoped publish, conflict recovery and separate rollback](#r22)
- [R23 · Meet measured performance budgets without sacrificing parity or reliability](#r23)
- [R24 · Run independent route-by-route acceptance and prepare a reversible release](#r24)

- [R25 - Independent migration scrutiny](#r25)
- [R26 - Authoring and reliability audit](#r26)
- [R27 - Measured refactor](#r27)
- [R28 - Final success review](#r28)

## Implementation prompts

**Copy with any run:** “Treat the approved existing route as the exact blueprint. Start read-only and record the verified gap, expected content/layout/data and dependencies; use an isolated fixture to implement the whole capability. Compare original, untouched migration and deliberately changed output at identical inputs; prove the edit in Studio and the same candidate renderer, including reload, fallback, negative controls, and safe rollback. Attach exact changed files, relevant source proposals, test commands, results and limitations. Stop for unapproved copy, operations, privilege changes or production effects.”


<a id="r01"></a>
### R01 · Seal the original site and account for every element

**Original proposal anchors:** A25, F01, F16, G01–G29. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [F01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434624).

**Depends on:** None. This baseline gates every other run.

**Evidence / gap to investigate first:** The Ideas annex maps 67 component families, not every rendered instance. The published site still has no active graph. Previous route tests proved narrow fixtures, not that all originals are represented. Brave showed live Home’s hero, two status cards, community band and real release cards while Studio’s experimental Loading model showed an archive count and clock instead. Use the original live page as authority, not either preview by itself.

**Implementation prompt:**

1. Inventory route families from router.tsx, server routePolicy and registered custom URLs; record canonical routes, alias/reserved cases, audience, states, shared chrome, responsive branches, hidden regions, lazy content, overlays and reachable alternate states. Start with published Home and one signed-in and one guarded fixture, then inventory every surface in the route annex. Keep originals and zero-state/disabled items in separate lists so they are not accidentally restored.

2. Seal active vs saved as different inputs. Read only authorized production UI and published resources; use isolated fixtures for embargoed data and private roles. Generate masked screenshots, exact copy/link/media manifests and expected component→slot mappings tied to the publication hash, source SHA, fixture revision, role and CSS viewport. Keep old approved screenshots and later observed production values with their own dates.

3. Make the element register buildable: one stable ID per visual/authored atom, component and editable properties, data/permission owner, inherited vs local, expected fallback, control/UI entry point and coverage witness. Report unexplained or deliberately absent entries, never invent defaults to make totals line up.

**Acceptance proof:**

- Desktop/tablet/phone and each applicable role/state have an explicit inventory disposition. One known missing card, changed curly quote and an accidentally resurrected hidden section each fail the audit. The audit distinguishes a genuine baseline from a graphless or private fixture.

- Deliver the route manifest, content seals, per-element parity ledger and labeled gaps. No production writes or private material in the review artifact. Any P0 marked unknown blocks migration of that route, not independent evidence work.


<a id="r02"></a>
### R02 · Build one visitor and editor rendering contract

**Original proposal anchors:** A01–A03, A25–A27, D28–D30, E13, F02, F21. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [D30](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434548).

**Depends on:** R01; first vertical slice on the real Home release/monitoring structure. Keep existing deployment and schema compatible.

**Evidence / gap to investigate first:** StudioWorkspace still switches among native wrappers, generic graph nodes and a legacy reference; the latter may legitimately use a different design. Native field adapters do not make a built-in page fully graph-authored. The goal is the existing visitor experience rendered from a migrated, authorable tree.

**Implementation prompt:**

1. Resolve one immutable page input with route identity, valid audience, authority of current source, semantic components and slots, environment, runtime snapshots, assets and effective style. Separate release of an editorial revision from live data freshness. Use adapter interfaces and an upgrade capability marker so older snapshots, built-in native fallbacks and custom/legacy pages remain readable.

2. Use the same semantic view and exact native primitives for public and isolated Studio interactions. Wrap actions in mode-specific policy, not a second painting implementation. Explicitly distinguish published, working, saved candidate, fixture and historical/reference. For route-specific overrides associate graph fields with their real native consumers; fail if an accepted control only saves to an unused node.

3. Carry existing copy, links, sections and hidden dispositions in forward migration, reuse existing IDs where present, show unknowns, and retain safe native fallback if a graph, its renderer version or a dependency is unavailable. Replace duplicate visual owners only after parity on the same snapshots and one-route cutover review.

**Acceptance proof:**

- From an untouched migrated Home draft, prove visible order, style and behavior match the visitor page. Move a real section to a valid slot, save/reopen, exercise isolated candidate activation, and see only that change reflected. Wrong role, invalid/old schema, missing slot and no-invite alternatives have equivalent safe fallbacks.

- Native, saved, Compare and public projections refer to the intended revision; no new admin/API activity from rendering. A ledger maps each previously separate renderer and owner to retained, adapted, or retired.


Candidate (04:28 EST continuation), first native component placement: Home's original availability badge keeps its node ID and public release-stock binding. Its actual destination slot drives the native visitor card; older snapshots still decode their existing placement property without rewriting on load. Outline moves, Undo and the compatibility setter share one transaction; invalid destinations and blank/deleted behavior remain bounded. Untouched default Home compared exactly with the independently sealed original at 375/768/1280 CSS px. The isolated publication rehearsal moved the badge through Save, reopened draft and activated snapshot, then restored the original visitor revision without overwriting a newer private hidden-badge draft. This is a single Home component, not completion of R02.

<a id="r03"></a>
### R03 · Make visual comparison truthful and fix measured drift

**Original proposal anchors:** B08–B10, B28–B29, B34, C15–C16, F16–F17, F21. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [B08](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434405), [B09](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434407), [B10](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434408), [B28](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434435).

**Depends on:** R01–R02 for coverage and render identity. The pinned-font fix on preview is an input, not completion.

**Evidence / gap to investigate first:** Brave measured native saved and live Home headings as 48px at 2116 CSS px but only live included the font stylesheet; matching CSS family strings can mask fallback. Experimental Loading was 36px at 1020 CSS px. Preview fonts subsequently passed a real-face test at 375px, but Home Compare still uses outer document panels, not independent same-width viewports. No-invite fixture revealed ~225px downstream Home drift.
Candidate evidence update (2026-12-16): the earlier outer-document Compare observation is superseded for native Home and native error states by two isolated, equal-width frames. In the isolated candidate Home's real local WOFF2 faces, glyph advances and settled heading bounds match the unchanged public fixture at 375/768/1280 in Working, Published Compare and standalone Saved. The missing local font negative differs despite the same CSS family. Fluid desktop stage changes its actual viewport with available space (2120 to 968 in the fixture). R03 remains partial: custom/nested breakpoints, narrow zoom, full-route visual witness and an operator-facing scrollable diff are not yet verified.

- Additional R03 witness: native 403/404/503 now share visitor projection with publication. Error card copy/actions, loaded font and geometry match public at equal CSS width, height and DPR over Working, both Compare selections, and Saved. Saved remeasures its own toolbar and CSS viewport when resized without reload. This does not stand in for physical-device results or full cross-route diff tooling.

**Implementation prompt:**

1. Feed all four views the same source, width, height, scroll origin, device scale, locale, page theme and motion state. For Compare, pin its real CSS viewport independently of scaling each half. Surface shown width, content source, audience and readiness; preserve chosen camera through save/reopen without accidentally persisting simulation or iFrame state into content.

2. Preserve shipped font selection and glyph coverage, local asset loading and isolation. Measure loaded face, glyph advance, wrapping, baseline/size/weights, container gutters, content bounds, row order, toolbar/focus geometry and media crop. Add a scrollable diff with exact before/after evidence, documented tolerances and explicit exceptions; don't crop away missing modules or mask large vertical differences.

3. Run a first real-site matrix on Home and Features then every adopted route as a gate. Implement verified divergences: inherited CSS in frames, native versus artificial button sizing/visibility, sticky or fixed clipping, and live condition differences. Distinguish real bugs from intentional guest/admin identity or inert actions.

**Acceptance proof:**

- Real font and layout metrics match at 320/375/768/1280 plus one wide supported size, with equal measured viewport even side by side. Include nested container −1/at/+1 and narrow content zoom. Deliberately abort a font file and nudge a card gap; both failures must be detected.

- On the no-invite variant no community section appears in the native visitor reference, but its owner still remains editable in Studio. Capture after-fix evidence; platform checks not run stay unverified.


- Home vehicle-card replay now supplies three real renderer records rather than only the empty archive. At 375/768/1280 CSS px, Working, both native Compare frames and standalone Saved match the unchanged public carousel geometry and title typography. Public versus fluid Saved also matches at 767/768/769: the carousel changes from a 16 px snap gap to a 24 px grid gap at the original 768 px media breakpoint. Intentionally removing only the Saved frame's mobile gap moves the second card by 16 px while keeping labels, widths and font unchanged; the witness detects it. The public title is an interactive button and the read-only preview uses a heading at the same measured position; these are not reported as identical interactive DOM. Container-local breakpoints, zoom and remaining route families still need separate evidence.

<a id="r04"></a>
### R04 · Turn Studio into a reliable route-level authoring workspace

**Original proposal anchors:** C01–C03, C06–C10, C14–C16, C25–C30, G24–G25, G27. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [C03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434449), [C06](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434452), [C07](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434454), [C08](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434455).

**Depends on:** R02 render context; concurrency with R03 only on different files.

**Evidence / gap to investigate first:** Existing preview mode labeling and route recovery passed a local test after the preview-only patch, not a complete workspace. Production Studio was in Experimental / Loading and separate saved tab was native. Current state came from a deliberate simulator rather than a slow request. The workspace also carries a broad mix of route selection, tree, inspect, direct preview and draft recovery concerns.

Candidate evidence update: real keyboard witness at 1850 and 375 CSS px separates Studio Quick Finder from app-wide page search and protects native text/IME/Undo. Escape returns focus to the opener; editor Undo/Redo preserves recovered history. Account-local route, viewport, and selected-element bookmarks now survive reloads with stable ID fallback. Fit/Actual share a true CSS viewport, Saved and sandbox never write the active preferences, and Deliberate Studio route changes now add browser history entries; cosmetic changes and canonical link correction do not. Back and Forward restore the route and its remembered editor selection and viewport without writing the saved draft. Desktop outline and inspector now have distinct labeled scroll areas sized from the actual grid position and viewport; mobile and very short windows keep ordinary document scrolling. In native Features Compare, the preview iframe is the only vertical scroller in each revision card. Keyboard Page Down moves only the active rail, and Escape returns to a clipped Finder opener with that control visible. Inspector-group persistence and Home/Features/About browser Back and Forward passed locally. Follow-up Chromium coverage restored explicit existing and unavailable vehicle IDs, proved no arbitrary fallback, and verified keyboard/pointer rail resizing and collapse, persistence, and narrow stacked collapse without horizontal overflow. Physical-device touch, the full narrow workflow and assistive technology still need independent evidence.

**Implementation prompt:**

1. Make authoritative native edit/preview/Compare and standalone saved view explicit; private testing stays distinct from historical and experimental views. Keep the whole-width shell, resizable/collapsible side regions, clear selected-path breadcrumbs, filter/reveal, per-document zoom and fit/actual mode, panel pinning and inspector jump targets. Preserve public page layout without putting workspace chrome inside it.

2. Scope selection restoration and mode-safe keyboard commands to the focused editor; separate local preferences, stable route/deep-link IDs and server draft. Define full behavior for URL reload/back, tab switching, exiting a dialog, deleted or hidden selected node, missing vehicle/detail record, and restored draft. Keep one underlying authoring API; legacy separate Hero entry cannot become a conflicting writer.

3. Organize inspector groups with search, progressive disclosure, several selected nodes, simple labels for inherited/overridden/publication scope, and precise unsupported markers. Make essential editing possible on narrow screens with panel drawers and complete alternate input paths.

**Acceptance proof:**

- Complete the same change from wide editor and phone/narrow layout, including Select→Reveal→Change→Compare→Saved tab→Back→Undo→Recover. Exact route, intended state, selection and focus return; unrelated edits stay private.

- Test keyboard finder and shortcut focus in text input, nested outline and dialog, Escape/no-save path, damaged local state/stale selections, and explicit return from simulation. Deliver recorded interaction traces and before/after editor geometry.


<a id="r05"></a>
### R05 · Make every authored component’s styling real and inspectable

**Original proposal anchors:** B01–B19, B23–B27, B31–B35, F10–F11, F14, F17. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [B01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434393), [B02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434395), [B03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434397), [B04](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434400).

**Depends on:** R01–R03. Design contract comes from current shipped primitives, not a library upgrade.

**Evidence / gap to investigate first:** Existing shadcn/Radix/CVA-backed controls, semantic CSS variables and preset controls are useful but a literal utility, variant, named container or portal can win against saved inspector values. This is a correctness gap, not a reason to redesign the site or let arbitrary styles escape into the admin shell.

Candidate evidence update: existing native Home release cards now accept an allowlisted, independently resettable mobile padding override. A native Studio edit changed only that property; the isolated visitor projection changed at 639 CSS px but not 640 CSS px, and clearing inherited unchanged base spacing. The inspector now identifies authored base, authored mobile override and inherited defaults alongside measured padding; image fit and surface origins use the same validated native options. This is evidence for one repeated-card family, not generic Graph style authority or R05 acceptance.

**Implementation prompt:**

1. Map the existing semantic colors, fonts, scales, radii, surfaces, states and reusable part slots; implement a typed style/cascade with real provenance, resets/inherit, per-instance/local/shared controls, breakpoint and named-container overrides, and compatible revisioned variants. Expose why a property won and which view it affects. Keep controls in the visual editor, not bare CSS editing as the only option.

2. Support layout geometry, fill/paint layers and gradients, independent corners and borders, elevation, logical edges/gutters/offsets, responsive grids, text semantics vs visual sizing, contrast, focus/hover/disabled/loading and opt-in effect phases. Provide bounded preview for motion, theme, zoom, forced colors, print and narrow containers; isolate decorative filters from usable foreground.

3. Use scoped classes/variables within native components and explicit portal context. Migrate originals with inherited values and approved copy. Build/verify at least three different component families (e.g. hero, repeated card, dialog/action) before widening scope.

**Acceptance proof:**

- Create two card instances and a linked variant: one adjusts local mobile styles while another inherits. Change a shared token, review impacted routes, reset one local field, reopen and compare actual styles and focus in canvas and public. Root and nested widths differ without cross-pane leakage.

- Prove keyboard focus and reduced-motion behavior, foreground survives layered contrast, scoped modal inherits intended style, and stable anchors/semantic tags survive. A saved but visually overridden control fails acceptance.


<a id="r06"></a>
### R06 · Migrate shared header, navigation and footer as real editable regions

**Original proposal anchors:** A02–A03, A13, A25–A26, B16, B31, G27, F09, F19. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434325), [A03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434326), [A13](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434348).

**Depends on:** R01–R03; shared dependents and route policies must be inventoried before changes.

**Evidence / gap to investigate first:** Native public shell adapters already apply selected markers and stable link-label edits. A shell recipe, public header/footer and signed-in/admin layouts are not automatically one editable owner. Blank/minimal/custom differ intentionally; a fixed duplicate navbar would be a regression.

Candidate slice: eligible public links can be hidden in the native footer without modifying the source link or its header/mobile placements. Required legal links and protected actions cannot be hidden; stale destination markers are not applied. Publish review now attributes one footer effect per certified native consumer (Home, Features, About), with an explicit unverified aggregate for other potential public consumers. Whole-region authority and authenticated/blank/mobile-drawer edge cases still need separate evidence.

**Implementation prompt:**

1. Snapshot current logo, navbar order/link IDs/hrefs, guest and authorized controls, mobile drawer, skip-link and focus behavior, creator/contact/footer/legal regions. Create versioned editable shell regions with slots and explicit per-route shell assignment; allow hide/rearrange/independent layouts only where capability rules permit. Default matches the active native shell by viewport and role.

2. Share the real navigation and footer consumers across legacy/public candidate, in-canvas and saved preview. Keep roles and links server-authorized and project different action implementations in editor. Protect the operator login/recovery entrance from a hidden or corrupted authored shell and keep route alias/metadata fences separate.

3. Give each shell edit a dependency/impact list and preserve path, source nav and link IDs through import/removal. Maintain mobile menu focus return, high zoom wrapping, fixed/sticky choices and reachable legal content. Test no duplicate body chrome.

**Acceptance proof:**

- Move one valid footer region and relabel one existing navigation link in a private fixture. Compare on Home, History, legal, custom minimal/public and authored 404; verify only intended dependents change and view source contains no protected links for guests.

- Guest, member, manager, admin and no-hover keyboard/touch tests preserve expected menu, order, overlays, focus, direct recovery and approved text. Wrong or stale node identity and protected action attempts refuse without writes.


<a id="r07"></a>
### R07 · Make the complete component catalog insertable, inspectable and buildable from blank

**Original proposal anchors:** A01, A08–A10, A24–A25, C11, G09, G24, catalog #20434085. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434323), [C11](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434463).

**Depends on:** R01 inventory and R02 semantic renderer. Use unfinished work on preview as reference only.

**Evidence / gap to investigate first:** The original 67-family register is a starting map. The editor’s insertable primitives and renderer switch are separate lists. A migrated heading, nested CTA, restrictive data-backed field, or hidden region can exist in the outline and still lack a real insertion/inspection path. An empty authored page must not silently inherit unrelated factory sections.

**Implementation prompt:**

1. Reconcile each catalog/instance row against actual semantic output, palette, visual preview, slot acceptance, inspector fields/styles/data/state controls, inherited settings, renderer ownership and persist/publish applicability. Establish a typed registry as the source for available primitives, native modules, templates and custom author definitions rather than multiple divergent allowlists.

2. Build searchable categories and contextual insertion UI with discoverable labels/aliases, click/tap/keyboard and drag options, helpful invalid-target reasons, pointer-free placement, starter recipes and a true blank document. Distinguish data connection from presentation and add manageable units rather than locking internals into stock widgets. Preserve all meaningful defaults for the existing site.

3. Allow open/edit internals and replace/move/remove within valid constraints. Have route and visibility ownership follow stable IDs. Keep unported entries visibly unavailable without claiming full support; enforce a test that a declared editable registry element actually renders through the approved route consumer.

**Acceptance proof:**

- From blank, build a normal page containing an authored header, sections, rich text, image, button/link and a real bound collection; save, reload, compare and read isolated output. In a migrated fixture remove the last body child, save and reopen blank; insert one new child and verify no fallback returns.

- At least one verified pointer/keyboard/touch insertion and inspector witness per implemented family. Coverage report lists all published UI atoms, migrated/insertable state and concrete reasons for unapproved service controls.


<a id="r08"></a>
### R08 · Ship real nested drag-and-drop, portable fragments and reusable components

**Original proposal anchors:** A16–A24, A29–A32, C04–C07, C12–C14, C17, C20–C24, F07–F08, F23. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A16](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434357), [A17](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434359), [A18](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434361), [A19](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434362).

**Depends on:** R07 registry, with one valid native collection or monitoring fixture. Reuse existing graph command validation.

**Evidence / gap to investigate first:** Outline and move commands already handle some validated slots and revisions. Ideas #153 explicitly rejects confusing optional empty with inherit, failing to distinguish instance parents, and losing authored children when definitions are upgraded. A draggable opaque template with no internal authoring is not sufficient.

**Implementation prompt:**

1. Use one atomic placement contract for canvas drag, outline, accessible move menu, touch and keyboard. Support drop hints and accepted targets, nested edge scroll and side-by-side swaps, stable index prediction, pointer interruption, invalid cycle/lock/incompatible/stale rejection, no-op cancellation, selection and scroll preservation. Define group/unwrap, copy/paste, cross-document move and internal link remapping instead of cloning IDs or references blindly.

2. Support named slots and inherited/replace/blank per instance; linked definitions reference a pinned version and exact named parent, not first matching slot. Detach preserves visible shape, props and style, not just identity. Before upgrading report changed descendants, impact, orphaned slots and salvage; offer branch/instance options and never overwrite another route silently.

3. Make wrappers/repeated item slots inspectable. Pose at least two siblings with identically named slots but different parents, plus a reusable instance on a shared shell. Confirm undo after save creates a new draft change without rewriting history.

**Acceptance proof:**

- Run the same nested move by mouse, touch/no-drag and keyboard; final parent, slot, index and rendered layout agree. Cancel midway, attempt parent-child cycle and stale revision; graph remains byte-equivalent. Save/reload/redo actual valid version.

- Move a fragment cross-document, prove links/asset refs and authored order survive. Reuse then detach one instance, revise the other, and verify mismatch detection, pinned old renderer reading and recoverable salvaged content.


<a id="r09"></a>
### R09 · Ship Scheduled Store Check and Store Monitoring as independent live-data modules

**Original proposal anchors:** A06, A19, A25, D28, D30, E23, E26, F15, G01, G17. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [G17](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434710).

**Depends on:** R02, R05, R07, placement contract from R08. This is one end-to-end run, not three cleanup commits.

**Evidence / gap to investigate first:** The original Home visually pairs two cards under the hero: Scheduled Store Check (interval and last check) and Store Monitoring (status indicator/text). Preview commit 40ddeda extracted reusable visual cards and passed 288 old/new SSR cases. The graph still represents old Home telemetry as a generic counters node. A reusable React function is not a placed, editable module.

**Implementation prompt:**

1. Define distinct stable native module identities and real slots/insertion entries, plus optional paired layout using existing visuals. Migrate the combined Home wrapper in place, retaining current card ordering, typography/spacing, top border, authored labels and hide/remove dispositions. Under untouched migration render neither a duplicate pair nor a synthetic clock/count. Preserve older drafts via deterministic/idempotent upgrades and keep safe fallback until accepted.

2. Consume the same read-only heartbeat, last verification and freshness state as live. Share cached/parent data so three instances do not produce three heartbeats. Each instance gets its own inspector (label/icon, alignment/density, width, color/contrast, displayed facts, timestamp formatting, per-breakpoint variants, aria status), inherited/default reset, supported state layout. Distinguish styling/card labels from operational cadence, verification and bot settings.

3. Enable dragging/moving/removing/reinserting in appropriate Home and alternate route slots, with click/tap/keyboard equivalent. Save, reopen and render same positions/settings publicly in isolated candidate. Clearly communicate unavailable/pending/stale/authentic healthy states; never invent timestamp, stock, success or live system writes.

**Acceptance proof:**

- Move both modules out of hero into different containers at desktop and phone; keep a differently styled second instance, Undo, save/reopen and confirm isolated public parity. Show/hide facts removes them from DOM and accessibility traversal without changing sourced facts. Exact untouched Home baseline still passes.

- Simulate healthy, verifying, blocked, stale, missing timestamps and archive fallback. Check requests and persisted settings: same safe read source, no new per-instance request fan-out, no change to scheduler, delivery, actual health or live inventory.


<a id="r10"></a>
### R10 · Migrate the entire Home editorial structure and native interactions

**Original proposal anchors:** A06, A15, A25, A33, B08, B22–B24, C17–C19, D30, E26, G01, G25. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A06](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434330), [G01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434687).

**Depends on:** R02–R06 and R09. Coordinate R11 around native release boundary.

**Evidence / gap to investigate first:** Original Home is not the experimental clock/counter composition. It includes the current hero two-line heading and subtitle, Add to Discord/Explore Features, attached monitoring when configured, conditional See it in Action, release area and configured highlights/commands. The no-invite gap proved that matching screenshots in a single state missed a native rendering condition.

**Implementation prompt:**

1. Map hero background layers, text wrap/emphasis/rotation, CTA slots, monitoring placement, community band and join action, highlights and slash-command body, badges/dividers/empty space, responsive breaking and hidden variants. Preserve literal content, present order, animation defaults/controls and visual component appearance on migration. Do not force a hero header or resurrect invisible sections; preserve existing Hero editing as a route-aware entry, not a second writer.

2. Expose controls within each native component, and shared move/hide/duplicate/reset options for permitted Home regions. Make zone placement independent from collection internals. For live-derived links preserve actual invite resolution and permissions. In a native reference, absent public invite must omit the community band exactly as public does; show its editable configuration separately rather than drawing a pretend band.

3. Maintain official CTA destinations and enabled/access conditions, existing modal/gallery triggers, reduced motion, visitor-safe dates. Pass inherited home section settings through bootstrap and export; support an intentional split or blank without affecting other routes.

**Acceptance proof:**

- Rearrange hero action slots and one non-release section, save/reopen and prove only intended placement changes. Compare pristine active with exact source under invite present/absent, ready/stale feed, hidden hero/extra sections and mobile CTA wrap.

- Text/link/hero motion evidence and public rendering align before/after. All actual Home elements are independently selectable and known unsupported or server-protected abilities are labeled, not silently dropped.


<a id="r11"></a>
### R11 · Author native release collections, real cards and their internal templates

**Original proposal anchors:** A11–A12, A16–A17, B12, B15, B20, D06, D08–D13, D20–D25, F04–F05, G01, G04–G06. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [D06](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434509), [D25](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434539).

**Depends on:** R07/R08; work with R13/R16 for typed projection and query continuity.

**Evidence / gap to investigate first:** The earlier three-card Home is a display choice, not a data-source limit. Home has native card and presentation controls, but generic structural edits do not necessarily affect the original card or gallery. Ideas #153 calls for a reusable repeated item template, distinct History display and selection of fields, not a hard-coded larger row.

**Implementation prompt:**

1. Separate authorized provider and query contract, continuation and pagination policy, collection wrapper, and reusable release item slots. Migrate current visible grid/carousel and card anatomy (cover, status, ID, title, chips, times, metadata/spec details, thumb strip, gallery controls, outbound/detail affordance) with verified responsive behavior. Reuse current stock/record truth and viewer redaction, not placeholder lists.

2. Allow inline authoring/template picker, variants and per-placement settings for row/card dimensions, count and ordering, responsive layout, labels and fields, CTA and accessibility. Preserve member/admin-only fields at the server boundary and never infer unknown stock or order/filter/count by protected fields for guests.

3. Give older releases a configurable continuation mechanism that preserves navigation, cursor/query contracts, scroll position and visible state, with a clear stale/empty/loading fallback. Validate slot scope in repeated/nested collection and honor existing native/gallery interactions.

**Acceptance proof:**

- Start with the untouched original 3-card Home, then use real fixture data to show 6 on Home and a distinct History card design. Move status inside template, reset local override, verify keyboard and touch gallery/metadata, context and Back behavior. Saved/Compare/published fixture agree.

- Test duplicate records, deterministic sort/continuation, unavailable media, stale archive, protected price/tags and null availability. Distinguish records and data-derived outputs across roles; no extra provider writes and no protected fields in anonymous transport.


<a id="r12"></a>
### R12 · Make Features and its real demonstrations authorable without changing Discord

**Original proposal anchors:** A07, A15, A25, B18–B22, D30, E30, G02, G16, G22. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A07](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434331), [G02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434688).

**Depends on:** R02, R05, R07–R08, R16–R18 where they govern media/data/state.

**Evidence / gap to investigate first:** Native Features has its current previews, tabs, galleries, metadata, widget, archive, setup and commands, with originally disabled areas. Native wrappers exist and some fields publish. Source shows graph example bodies returned in preview only; that is not production ownership of their internal content.

**Implementation prompt:**

1. Inventory current Features live sections/tabs, each component’s inner labels/controls/fields, active and sold-out preview artwork, device geometry and current visible order. Move them onto understood native modules with reusable builder slots and safe placement/style controls. Preserve container width, exact copies, hide rules, visual state, internal tabs and card/asset layout.

2. Normalize the widget demonstration between Features and the approved Server Manager preview so matching inputs give the same output without applying configuration. Split preview dataset/art direction from real embed/widget configuration and operational deliveries. Where preview media is restricted, use validated local/public display sources without widening permissions.

3. Wire working/saved/published variant settings with typed real read data, intentional states and keyboard/tab interaction. Treat unported visual atoms as explicit inventory gaps. Do not switch on the generic model to achieve superficial component coverage.

**Acceptance proof:**

- Make one existing demo reorder plus a targeted widget/card edit, save/reopen and see same before/after across original baseline and isolated public candidate. Test In Stock/Sold Out/Live Widget, hidden tab, degraded/no-artwork, mobile gallery, exact copy and accessibility.

- Cross-check the actual Server Manager demo with equivalent settings and native rendering. Offline recording shows no Discord send, widget deployment, server setting write or unapproved remote media request.


<a id="r13"></a>
### R13 · Migrate the full History, Member Archive and vehicle-detail journey

**Original proposal anchors:** A11–A12, B15, B20, B32, D07–D08, D20–D21, D25, D27, E27–E28, G04–G06. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A11](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434346), [A12](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434347), [D20](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434532), [D27](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434542).

**Depends on:** R02, R06, R08, R11. Bind through R16’s projections without widening access.

**Evidence / gap to investigate first:** Graph import and Studio data helper already distinguish History list and detail, selected record and stale input. Public History still owns query/action behavior and limited native layout adapters. Local fixtures do not establish authenticated production/device experience. A selected record or list fixture is not permission to read member pricing.

**Implementation prompt:**

1. Inventory native guest gate, authorized filters/search/pagination, URL state and restoration, archived responsiveness, Empty/Denied and network/freshness states. Decompose list toolbar, count, chips, native gallery/card, mobile results, loading placeholders and pagination into editable sections without changing established inputs, copy, scrolling or actions.

2. Import detail exact route/package matching, media/thumbnail, overview/details, metadata/specs, status and first/last checks, timeline, gallery modal, store/return controls with independent layouts per projection. Save view in native and saved previews under correct guest/member fixture; no first-record fallback for missing/invalid IDs, no fake fields when source is unavailable.

3. Build typed layouts around existing authoritative reads, provider query bindings and guarded views. Keep image/alias semantics, canonical deep links, stock and price projections. Be explicit about data unavailable versus empty/does-not-exist, and make account changes invalidate privileged views safely without losing unrelated drafts.

**Acceptance proof:**

- Complete guest denied, authorized search→filter→page→detail→Back, bookmark/deep-link lookup, keyboard/touch gallery, missing/invalid detail and stale/error cases at narrow and wide widths. Compare native Studio/saved and isolated public or allowed member fixture.

- Preserve URL, selection, filter/pagination, initial status/head and hydrated semantics. Audit response bytes and cache under audience change; read/write receipts show no protected appearances/queries in guest context.


<a id="r14"></a>
### R14 · Migrate About, Terms and Privacy exactly, with real editable structure

**Original proposal anchors:** A08–A10, A25–A27, B10, C17–C19, E29, F05–F06, G03, G07–G08. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A08](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434335), [A09](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434338), [A10](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434342), [G03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434690).

**Depends on:** R01–R06. Obtain authorized source for approved policy text; do not re-draft it.

**Evidence / gap to investigate first:** Native About/policy adapters preserve selected layout controls and exact content, but a layout option is not editable ownership of the article, cards, contact block and related layout. The source of legal copy is separate from decorative controls; still give visual authoring without introducing copy mistakes.

**Implementation prompt:**

1. Map About’s exact currently visible article and creator/workflow sections, original title visibility, rich copy, assets/order and any footer/contact variants. Create real shared topic/header/body/media/contact block components which retain text and blank/hidden semantics. Keep creator media projection and Discord contact behavior, not a replacement fake profile.

2. Represent Terms and Privacy separately with each exact heading, effective date, clauses/anchors/links/line breaks; preserve approved public wording and source ownership through migration. Enable ordering/styles/layout of legal cards, data-aware contact and copy/select actions where allowed. No rewritten legal meanings, new headings or ad-lib default content.

3. Keep same-width main and Discord contact cards, keyboard-selectable e-mail with the established behavior, correct canonical and metadata, desktop/mobile clipping and fallback route. Keep protected approvals separate from editor and rehearse selected-scope changes without altering other policies.

**Acceptance proof:**

- Same active snapshot shows byte-stable copy, labels, structured order, dates, link targets and approved asset references on public and appropriate previews. Hidden heading remains hidden. Demonstrate author changing layout only, reopen and only the intended structural/style diff exists.

- Tap and Enter select the existing address without extra destinations, contact/links behave in live and appropriately inert in preview. A corrupted policy or absent required approved content falls back safely; no live policy/delivery write.


<a id="r15"></a>
### R15 · Finish custom, Changelog, error and independent route semantics

**Original proposal anchors:** A01–A05, A28, D21, D29, E08, E21, E33, F18–F21, F26–F29, G09–G10, G26–G29. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A04](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434328), [A05](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434329), [A28](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434380), [D21](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434534).

**Depends on:** R02–R06; no assumptions that client hydration proves correct HTTP access.

**Evidence / gap to investigate first:** Local custom tests proved standard/minimal shells, bound listings, hidden legacy filtering and exact fallback cases. Changelog is still a native member surface. Client route rendering, worker route policy, initial HTTP/head and graph registration can diverge without affecting a screenshot.

**Implementation prompt:**

1. Reconcile route manifest, canonical/aliases, reserved collisions and public/minimal/blank chrome across Node, Worker and client; preserve title, slugs, canonical and old links on valid migrations. Selected custom page revisions and graphless native fallback must render same copy/data; disabled/restricted canonical routes may never resurface from legacy fallback. Authored 404/403/503 stay independent with correct standardized status and real fallback actions.

2. Make allowlisted error layouts and routes authorable (text, hierarchy, components, region placements) without making error codes or access editable. Keep startup/error recovery independently available without active graph. Protect direct /admin paths. Render native Changelog cards, approved data/history link, guest gate and loading/retry/empty state; separate authored public shell from admin release-note writing.

3. Support file-like deep links, draft-only preview, current vs saved route labels and aliases, localized metadata when defined. Prove warm/cold first response, asset requests, hydration and browser Back separately.

**Acceptance proof:**

- Test known/unknown/disabled/alias/restricted for GET/HEAD and client navigation with initial title/canonical/share data and exact hydrated content; malformed path or route ambiguity renders missing, never a different document. Custom bound records retain public-safe fields and current layouts.

- Before/after Changelog as guest and member, no unauthorized fetch/receipt and same date/assets/order; three error documents work even with malformed graph, assets absent or preview gateway unavailable.


<a id="r16"></a>
### R16 · Ship the typed collection, binding, projection and authoring data system

**Original proposal anchors:** D01–D35, F02–F04, F24, F30–F33, E23. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [D01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434498), [D02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434499), [D03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434501), [D04](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434505).

**Depends on:** R02, R07–R08; coordinate R09/R11/R13/R20. No ingestion or operational migration without its own approval.

**Evidence / gap to investigate first:** The code has provider capabilities and safe projection helpers, and isolated/synthetic records for restricted examples. Those are not a full authorable data contract. A guest can learn restricted information through a derived sort, count, filter, related row, cache or social asset without ever seeing the raw field. Original thread plans owner collections separately from service truth.

**Implementation prompt:**

1. Expose typed schema and stable field IDs, row relations/cardinality, validation, author-owned collections/curation/worklists, import preview/remapping and field evolution. Separate authored, snapshot and live values; map alternate arrays and legacy references without truncation/duplicating records. Provide discoverable strongly typed selection, defaults/empty/formatting, scoped row context, conditions and valid computed group/timeline/facet use.

2. Normalize and server-validate query capabilities, scoped filters, sort, pagination/cursors and bounded returns. Use current verified Watcher values for live releases/stock; use separately approved owner labels and assets without corrupting source facts. Respect field/operation/asset audience before request, derived view and cache; allow translated fields and intentional fallback only where supported.

3. Build real binding inspector and data preview with source/authority, revision, schema, projected fields, authorized fixtures, effective query and cache/request budget; differentiate empty/missing/denied/stale/unavailable. Make it possible to replace rendering while keeping the binding and to reuse template without accessing other scopes.

**Acceptance proof:**

- Build an Owner’s Picks dataset and one History filtering workflow with stable IDs, real pagination, typed errors and permission-gated derived outputs. Rename a field/slug, rehearse invalid import and cache downgrade, prove no orphaned relationships or overflow, and verify migrated user values remain exact.

- Use anonymous/member/manager/admin in controlled under/over cases. Check sources, JSON, first markup, assets, accessibility/cache, sort/facets/grouped counts and active user transitions for restrictions. Confirm authoring and simulated data cannot reach actual Watcher or server-side operations.


<a id="r17"></a>
### R17 · Make media, gallery and art direction fully reusable and safe

**Original proposal anchors:** B01–B02, B20–B24, B33, C22, D31, E18–E20, F20, G20, G22. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [B20](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434422), [B21](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434426), [B22](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434427), [B33](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434442).

**Depends on:** R05–R08 and R16 asset/data classification. Media operation owners remain outside Studio.

**Evidence / gap to investigate first:** Existing migration and preview fixtures already protect some images and preserve exact sections. Current readable native media and graph placeholder can differ by private origin, crop or rendition. A visual editor cannot claim parity if its gallery uses different artwork, if moving an image changes the source record, or if an owner-only original appears in a public candidate.

**Implementation prompt:**

1. Inventory originals, derived crops, thumbs, CDN images, alt/decorative declarations, responsive variants, hero artwork/video, gallery ordering and Native Discord/widget example media. Expose author controls for insertion, crop/focal point, fit, ratio, position, independent radius/border, fallback/poster, breakpoints and effects. Preserve current assets/gallery and approved copy for untouched migration.

2. Keep asset identity and rights separate from placement; distinguish mutable private library references and immutable published variants. Derive and validate media through authorized local workflow, sandbox previews to known acceptable assets and preserve referrer policy. Enforce error/unknown rights/expired links, bounded dimension/size/type validation, sanitized text and operator control separation.

3. Track retained graph/default/draft/publication references so an older rollback stays renderable without republishing revoked/private assets. Show orphan/blocked references and replacement choices; no public release, broad CDN policy change, or automated asset cleanup for this run.

**Acceptance proof:**

- Place the same approved media in a native card, hero and narrow gallery with different styling; keyboard/touch gallery, alt/focus and missing media fallback all work. Compare exact current gallery/thumb load/read assets. Source data and Discord images remain unchanged.

- Under corrupt/oversize/expired/private and excluded CDN case, no unauthorized read or made-public URL; authorized preview and anonymous output match expected variants. Local restore verifies reachable current rights before activation.


<a id="r18"></a>
### R18 · Make degraded data and alternate layouts honest across every surface

**Original proposal anchors:** A01, A27, E21–E24, E26–E35, F12, F15, F26, F28, F33, F35, G28. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [E21](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434596), [E26](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434605), [E27](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434607), [E28](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434610).

**Depends on:** R01–R03 for source and state contract, work with each route package. Maintain independent service degradation.

**Evidence / gap to investigate first:** Home/Features loading parity was improved but different roles/pages can still have service, fixture and absent states. Graph renderer now honors explicit empty state branches; that must remain true in the actual native consumers. Stale saved records are not no results, and a broken optional module should not take down an independent page or display fake confidence.

**Implementation prompt:**

1. Define typed source-specific transitions: pending first read, background refresh, stale saved archive/last verified, actual empty/no matches, known expiry, not found, deny/no data, unconfigured, external outage, partial media and browser/network errors. Document when native rendering uses prior state, explicit blank or safe fallback, and don't let generic graph replace a native role branch merely due to stale data.

2. Make alternative visual regions and state-specific elements authorable using same components without editing the underlying state or permission rule. Preserve existing state copy/statuses and per-route independent page/HTTP semantics. Bind retries to the correct read-only query, maintain responsive and assistive handling, handle delayed/out-of-order results and clip no state recovery affordances.

3. Provide offline controlled faults for catalog/monitor, History item, share asset, presentation, Features/manager widget preview, Discord partial service, admin route and global boot. Ensure official approved legal copy and editor recovery are independently available. Capture sanitized outcome and don't add generic labels to the live baseline.

**Acceptance proof:**

- Deterministic scenario row per surface shows stale, true empty, denied, unavailable and explicit blank are distinguishable and retained across navigation/reload. Reordered response and retry cannot show stale older data as new or synthesize sold-out/healthy states.

- Fail a single source and verify other routes remain usable, keyboard can reach safe retry, and no private data/retries impact real service sends. Intentional empty root survives author editing and local candidate activation.


<a id="r19"></a>
### R19 · Prove accessible authoring and visitor interaction by completing real tasks

**Original proposal anchors:** B04–B05, B10, C01–C06, C17–C19, C33–C34, F05–F14, F22, F34. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [C01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434447), [C02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434448), [C17](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434475), [C18](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434476).

**Depends on:** R04/R07–R08; repeat after each native route adoption, not a one-off checker report.

**Evidence / gap to investigate first:** Outline already supports Up/Down, Home/End, activation and some move shortcuts, but review found no Left/Right expand/parent/child handling in the described handler. Existing Chromium rehearsals check some keyboard flows, not physical iOS/TalkBack/VoiceOver or screen-reader completion of editor tasks. Editable appearance cannot erase semantic and focus defaults.

**Implementation prompt:**

1. Define keyboard/touch/no-drag patterns for outline, inspector, Canvas, toolbars, commands, links, native targets, dialogs and nested media. Standardize tree focus navigation, spelling/IME focus, intentional 2D touch moves, valid/invalid announcements, robust focus return when a node/dialog vanishes and accessible named controls throughout.

2. Ensure the actual rendering preserves DOM/reading order, landmarks, headings, identifiers for repeated cards, dividers/aria relations, gesture/role expectation and contrast across states, themes, zoom and forced colors. Use shadcn/Radix behaviors already present, preserve visible labels/copy, allow meaningful decorative alternatives and essential interactions with reduced motion.

3. Run direct end-to-end journeys with pointer/no-hover/coarse touch, keyboard, screen reader and zoom. Perform physical iPhone Safari/VoiceOver and supported desktop AT when reachable; record exact environment and limitations. Automated a11y scan and Chromium are useful but not replacements for inaccessible real interactions.

**Acceptance proof:**

- At 320/375/768/1280, 200% and applicable 400% zoom, use non-drag equivalents to insert, move a monitoring card, edit component props, compare and undo. Validate stable focus/Tab order, menu cancellation, repeated labels, accessible state and no clipped actionable control.

- Visitor tests cover gallery/carousel, card disclosures, legal contact selection, navigation and representative guarded form. Record manual evidence; any missing required device/AT row is unverified, not passed.


<a id="r20"></a>
### R20 · Migrate guarded dashboard, Server Manager and admin surfaces without moving authority

**Original proposal anchors:** A14–A15, A33, D16–D18, D22, D28, E22–E24, E31–E32, F02–F04, F13, F30–F32, G11–G26. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A14](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434352), [A15](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434355), [A33](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434392), [C32](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434495).

**Depends on:** R02/R04/R06–R08/R16/R18/R19. Break down by route family and connected operational owners inside the run; do not call production services.

**Evidence / gap to investigate first:** Routes and recipes exist for admin, Dashboard and Server Manager, but most operations still live in native guarded pages; the Studio server context is intentionally synthetic. No blanket live role or dialog parity proof. The scope is every display surface in these routes, with service state and side effects preserved.

**Implementation prompt:**

1. Map each native guarded route individually: Dashboard/server settings, Admin Overview/servers/onboarding, Embeds/Widgets, Monitor, Dispatch, Testing, Images/Metadata, Bot, Changelog-admin, and editor/Hero utilities. Inventory every visible and conditional card, table, filter, input, empty state, dialog and output rest point. Keep safe direct entrances to administration and recovery independent of authored content.

2. Separate editable display and placement from identity/routing/permission/service contracts. Expose safe action presentation and guarded action registry with capability, required context, read vs write and effect, immutable target association, and real live confirmation for side effects. Atomic form boundaries and native service controls remain functional after moving parts; restricted actions are unavailable in preview regardless of role simulation.

3. Create representative least-privilege fixture per action and every surface plus hostile conditions from the existing QA plan: role loss, out-of-order reads, deep links to an inaccessible scope, switching accounts or guilds, browser navigation and cached state. Verify publicly visible placeholders exactly match intended denied/setup behavior, not draft content.

**Acceptance proof:**

- Build and locally rehearse a real permissioned settings trip: select an authorized server, rearrange the visible section and exercise its native form in isolated fixture only. Compare another guild’s output/unchanged settings; verify present account and route boundaries before every persisted effect.

- Action×mode×persona matrix with zero real Discord, scrubbed row receipts, no preview form sends, no cross-account caches or stale privileges. For every native admin surface, document exact UI owner, supported structural controls, remaining blockers and fallback.


<a id="r21"></a>
### R21 · Make migration, import and cross-version compatibility deterministic and reversible

**Original proposal anchors:** A21–A28, D14–D15, E13–E21, F25–F28, G29, #20436039, #20436042. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [A25](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434374), [A26](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434376), [A27](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434378), [E13](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434580).

**Depends on:** R01/R02/R07–R08/R16/R17. Route owners supply exact baseline and legacy fixtures.

**Evidence / gap to investigate first:** Published presentation still uses a graphless content snapshot; preview and saved candidate can have different representations. The original rejected AI export claimed features from types and counts, while tests did not prove route ownership. Existing compatibility code, backups and receipts are useful, but mixed source authority and unknown legacy fields must be demonstrated safe.

**Implementation prompt:**

1. Inventory active, saved and older/partial legacy shapes separately. Write reproducible per-route adoption manifest with compatibility table, source and candidate digest, IDs/placements/aliases/text/assets, exact old/new/disposition report, unknown/lossy mapping warnings and rerun behavior. Don't use factory defaults where the owner selected empty/hidden/deleted/blank or shorten text.

2. Allow owner-reviewed import/export and portable graph fragments with dry run, references, schema/version checks, transport and asset classifications, map/conflict preview and partial adoption only where a self-contained cohort. Current readers must still render approved fallbacks when route graph unavailable; defined old/new writer rule prevents divergent edits from independent routes or Hero/legacy entry.

3. Rehearse backwards/forwards reader compatibility, repeated imports, interrupted imports, crash recovery, old revision and side-by-side active and saved migration. Isolate and quarantine unapproved assets/screenshots/private drafts. Set explicit cutover and rollback semantics separate from actual production.

**Acceptance proof:**

- Same baseline migrated twice yields same IDs/effective output; byte-sensitive real fixtures retain content, deliberate hidden/empty and native behavior. Inject one bad reference and one unexpected default to demonstrate gates; no partial activation nor private content leakage.

- Owner can inspect and abandon dry run while active remains untouched. Existing legacy reader plus new candidate read enough for rollback, and conflicting legacy/Studio editors cannot both become authoritative without a reviewed scope.


<a id="r22"></a>
### R22 · Ship trustworthy drafts, scoped publish, conflict recovery and separate rollback

**Original proposal anchors:** C09, C24, C30–C31, E01–E13, E17–E25, F25–F27, #20433703. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [C31](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434493), [E01](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434556), [E02](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434559), [E03](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434560).

**Depends on:** R02/R05–R06/R17/R21. Experiments run only against isolated storage.

**Evidence / gap to investigate first:** Existing offline tests show save/reopen and rollback preserving a newer unrelated draft. The impact report identifies native changes and preview-only styling, but source review found normal publication still activates the saved draft as a whole. Impact labels are not a scoped publish operation or exact generation receipt.

**Implementation prompt:**

1. Separate working, recoverable offline edits, server saved revisions, prepared candidate, immutable content and asset manifest, active pointer, delivered status, runtime data and Worker code. Preserve local undo semantics and role-scoped draft access. Build save and conflict UX for same-path and independent subtrees, stale parent/refs, missing session, alternate recovery entries and explicit discard.

2. Prepare exact authorized scope and dependency closure with existing shared routes/tokens/assets and active/live retained values. Show what changes and what stays private, read-only candidate at same digest, honest cause of unsupported changes, traceable approval. Recheck active revision/permission/current rights and use atomic activation; treat lost response as receipt lookup, not another publish.

3. Restore previous viable content while preserving newer drafts, current service truth and currently valid rights; separate content restore, code rollback, asset rescue and operational recovery, with direct entry outside a corrupted authored graph. Preview authoring and review should not dispatch across staging or production.

**Acceptance proof:**

- Two tabs/two roles rehearse independent and conflicting changes, stale activation, asset/external failure, lost response and recovery with exact readbacks. Home-only publish leaves unsent About, media/settings/stock and old tabs unchanged unless intentionally included. Verify all writes in isolated test ledger.

- Restore with a newer saved draft, current stock, revoked access and currently invalid/revoked asset. A legitimate rollback succeeds under compatible inputs; unsafe attempts refuse before active change. Old/cold/edge snapshots and separate rollback receipts are documented.


<a id="r23"></a>
### R23 · Meet measured performance budgets without sacrificing parity or reliability

**Original proposal anchors:** B12–B17, B34, C05, D23–D25, D35, E35, F23–F26, F32–F35. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [D23](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434536), [D24](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434538), [D35](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434554), [E35](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434622).

**Depends on:** R03 baseline plus representative migrations R09–R20. Keep functional output and data availability in tests.

**Evidence / gap to investigate first:** Workspace source indicated unrelated route prefetch for Home/catalog, Features artwork and creator/heartbeat. Timed counts and exact gate evidence are not established. Font parity witness proved local asset correctness at 375, not complete performance, and existing fixtures are generally local and narrow. Fix real measured bottlenecks rather than optimize by showing less content.

**Implementation prompt:**

1. Measure pinned before/after across warmed and fresh browser, network/CPU slow, small real-ish and stress fixture, screenshots and layout shift. Capture start/content time, cache hit/requests fan-out/bytes, reads per route and collection, style/resize cost, memory/CPU, continuous drag responsiveness, save call counts and noisy live announcements with minimized evidence.

2. Route-scope and coalesce safe reads, delay optional artwork, keep cached usable projections and stale display while refreshing. Reuse same local font and media assets and efficient lazy/scroll loading without wrong dimensions or broken tab order. Optimize render scopes/selection, avoid cross-frame unnecessary remount, consider virtualization only if focus/semantics and editing identity are preserved.

3. Set explicit measured budgets tied to fixture/environment and document reason for unavoidable work or remaining bottleneck. Validate fallback under quota/large draft/slow catalog/fast navigation; avoid hiding optional component failures or thinning copy to hit a chart.

**Acceptance proof:**

- Report measured request and latency baselines and post-change traces with normal versus stress (e.g. nested 200-node drag and large collection); same original text/layout/state, no new hidden data use, focus retained and every edit saved once.

- Independent checks enforce no peak request burst or write regression, no native-render/authority regression; try capped data, browser offline, fast state switches and asset failure. Make evidence reproducible, mark any unprofiled hardware or route.


<a id="r24"></a>
### R24 · Run independent route-by-route acceptance and prepare a reversible release

**Original proposal anchors:** F01–F35, G01–G29, E06–E13, E19–E25, #20436042, #20436045. See the [complete Ideas #153 index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Selected original details: [F25](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434670).

**Depends on:** All route packages and blocker closure. Approval comes after evidence, not first.

**Evidence / gap to investigate first:** Historical production code release retained the content version and was signed-out smoke-tested; that is not evidence of signed-in editor, exact original layout after an authored publish, explicit graph migration, mobile touch/device, or every field. CI currently lacks a portable Studio browser gate despite local Windows witness scripts.

**Implementation prompt:**

1. Build reproducible route×mode×role×state×input matrix from actual routes and original ledger. Compare native originals and unchanged migrated candidate, then prove deliberate visual edits publish correctly; test exact browser geometry, field applicability, actual interactions and change receipts. Borrow original Ideas acceptance references and record each enabled component/control with measured evidence, exact exclusions/reasons and an owner.

2. Run clean production-like Node and pinned Bun builds, frozen locks, type/app tests and Worker dry run, plus portable browser fixture job with clear versioned evidence. Separate rendered browser state, raw Worker/Node HTTP/heads, projection/auth/data boundaries and local publishing/rollback. Verify desktop and phone; physical Safari/AT or signed-in evidence missing cannot be called complete.

3. Bundle known limitations, rollback and recovery runbook, safety/permissions, public fingerprint, dependency scope, immutable artifacts and an independent reviewer cutover checklist. Rehearse isolated per-route promotion and rollback only. Plan a later separately authorized production rollout, including asset cache convergence and signed-out and authorized smoke verification.

**Acceptance proof:**

- Show pass, intentional permitted exception, blocked or unverified for every original element and each of the 236 proposals. Unresolved copy drift, unowned visualization, access/writes, fake content, broken rollback, missing required evidence or unknown source stops the applicable route, not standalone fixes elsewhere.

- Deliver one reviewable package with exact revision, before/after/on-purpose differences, genuine browser/AT evidence, test counters, scope and rollback target. No branch merge, schedule or production/content activation until Chase approves a specific next step.


## Review decisions before scheduling

1. Confirm the unchanged-migration rule and what counts as an intentional view-only exception (e.g. an inert purchase/action link in editor, never a visual placeholder).
2. Confirm first vertical slice: original Home, real monitoring modules and one native release-template edit; pair it with representative signed-in and protected reference routes so permission and data discipline are proven early.
3. Confirm which real-device and authenticated comparisons Chase wants to witness before any broader cutover. The plan does not assume real production admin access in a future execution environment.
4. Review the 24 grouped implementation outcomes, four subsequent audits, and the linked legacy backlog. A proposal judged redundant, superseded, out of scope or too risky needs a written disposition, not disappearance. Review before any wake is re-enabled; full customer-visible changes need separate authorization.
## Contract for the four after-action runs

R01–R24 are the engineering backlog. R25–R28 are a separate qualification phase, not extra implementation tickets presented as audits. An untouched migration is evaluated against the site that exists, never against a newer Studio screenshot. A successful change is evaluated against the intended edit and the approved preserved behavior, not against a hand-built harness that bypasses the real editor. Every critical finding reopens its owning run and follows the affected-candidate tests through closure; the assurance phase does not silently fix, mask, or waive it.

### Roles, sequencing and checkpoint outputs

| Checkpoint | Start condition | Owner and independent check | Resume packet or stop condition |
| --- | --- | --- | --- |
| Freeze `F0` | First 24 pass against their documented candidate. Original active snapshot and any fixture saved draft are captured separately. | Integrator assembles; another reviewer validates counts, fingerprints and where the truth came from. | Pin original HTML/content/render inputs and candidate source, assets, draft/schema and runner versions. Pin route + role + state rows. If any required original evidence is unavailable, do not infer it from the candidate. |
| R25 visual baseline `F1` | `F0` signed and fixtures exercise old and new user-facing paths. | Route auditors cover independent families; one unowned reviewer repeats representative and seeded-negative rows. | Raw/audited comparisons and defects, pass/blocked/unverified by required row. If a defect changes a definition of the baseline, show why and get approval; never update goldens just to pass. |
| R26 workflow baseline `F2` | R25 dispositions are known; route behavior defects are either closed or carry an explicit affected-case block. | Workflow evaluators test the editor like an owner; no assessing only the tools or code they wrote. | Authoring task receipt, fidelity defects, service-owner receipts, recovery evidence, and actual capability gaps. Full R26 closure requires all relevant R25 defects closed or an approved narrow exception. |
| R27 reviewed candidate `F3` | R25 and R26 findings sorted and verifiably reproduced; refactor tickets specify what will stay unchanged. | Separate refactor author and equivalence reviewer; measurement runs use the same fixture in both revisions. | Small movable commits, metrics, rollback marker and changed-route evidence. Rejected or reverted experiments remain in the log; no promotion for unverifiable work. |
| R28 decision candidate `F4` | Final source revision stable and all required impacted R25/R26 checks rerun after R27. | Reviewer validates original and candidate identity, numbers and red flags; route maintainers challenge assumptions. | Frozen private recommendation, verified evidence and explicit decision gates. A technical GO proposes a migration; it never executes one. |

**Between checkpoints:** update the ledger with candidate and baseline tags, work stage, affected prerequisite, discrepancy ID, latest command/evidence, next concrete action and whether an independent lane can safely progress. At most two continuation checks in an hour if the scheduler supports it. Avoid duplicate starts, abandon speculative passes once evidence identifies the next useful action, and keep browser sessions serial on the author’s workstation. A long witness may span checks. If a 12-hour window is selected later, do not count unfinished work, run gates early or claim a schedule fits more starts than it does. Wait for the owner's review before implementation or enabling any schedule. Publish this document without activating a site, preview deployment, production storage change or content revision.

### Required, safe evidence structure

Keep evidence local/private unless separately approved to share. In the public repository, commit only synthetic fixtures, non-sensitive measurements and sanitized summaries. Never attach cookies, OAuth secrets, personal claims, protected server/vehicle values, confidential drafts or raw captured browser storage. Browser screenshots of server fixtures must have clearly fake identity; mask an identity only if it is irrelevant to geometry and explicitly record the exception. Production is read-only; no logins on someone’s behalf, session manipulation, artificial external deliveries, production R2/D1 changes, rollback execution or triggering app actions. Use first-party approved, isolated mocks to validate all intentional writes.

For every scenario, keep a normalized receipt with these fields, not a bare green check:

| Field | Why it matters |
| --- | --- |
| `case_id`, `route_id`, `layout_id`, original proposal IDs | Enables route-matrix lookups and links to real requirement coverage. |
| `original_revision`, `candidate_commit`, `editorial_digest`, `fixture_digest`, `release_generation` where applicable | Separates different state owners. Reruns with changed input are a new observation. |
| `viewer_role`, `access_case`, `data_state`, `mode`, `entry_method` | Distinguishes public/candidate/saved/Compare, authenticated location, first request and browser navigation. |
| `browser/device/version`, `CSS width/height`, `frame width`, `DPR`, `zoom`, `locale/timezone`, `motion/contrast` | Makes samples comparable. Scaling a different-width frame is not a matching viewport. |
| `expected`, `observed`, `pass_rule`, `network_outcome`, `external_writes_expected/observed`, `baseline_and_candidate_artifacts` | Allows a reviewer to reconstruct both substantive and safety checks. |
| `owner_run`, `status`, `exception_id`, `retest_commit`, `independent_reviewer` | Rules out sweeping missing fixes into broad qualifiers. |

Not-run, unverified, blocked, fail, pass and approved exception must be distinct. Do not count exceptions as passes: tightly scope whether they remain permissible in final evaluation. A mandatory negative control with no failed result invalidates a witness. Numeric deltas belong beside source and sample size, not just a percentage. Existing policy and authority/zero-write outcomes are exact gates; rendering tolerances apply solely to proven non-semantic browser noise. Never approve hiding a missing element, wrong asset, wrapping change, overflow, or role discrepancy within a pixel budget.

### Cross-run failure and remediation protocol

1. **Reproduce** on a pinned pair without modifying the site, isolate one variable, and preserve the original failing trace. Stop and route ambiguous or inaccessible cases instead of substituting the easiest public screenshot.
2. **Classify** as parity, unusable/editor, safety/authority, stale/delivery, performance or evidence defect. For safety or wrong-revision findings, do not enable a preview/public publish path, and do not put raw protected data in notes. Severity is based on risk and user impact, not how easy a code change is.
3. **Trace** native route, source owner, graph/document, adapter, persistence and public rendering boundaries. File the issue against the first divergence, not against the nearest screenshot. Assign owner, reviewable smallest result and a regression test that fails before changes.
4. **Repair on preview** only when directed to implement, and preserve proof of unaffected original page behavior. Split mechanical refactor from product correction. If baseline or state intentionally changes, get explicit scope/approval and preserve original evidence rather than overwriting it.
5. **Re-run** the exact failing case on the fix and the intersection of all changed dependencies. Shared shell/styles/query/authorization updates invalidate impacted route evidence. A clean screenshot does not close storage, authorization, recovery or data freshness problems. Verify old warm state and new cold state where it matters.
6. **Close** only with independently reviewed evidence, a candidate identifier, and an intentional change/exclusion where needed. Critical misses reopen the original engineering run; progress in unrelated safe lanes continues. Report what is known, untested and thought plausible separately.


<a id="r25"></a>
### R25 · Independent audit of the unchanged migration

**Entry gate.** R01–R24 have accepted receipts for one named candidate, and Chase has approved which original active revision is the reference. The original saved draft is sealed separately; never make candidate public output match by comparing it to a private draft. A new finding reopens its owning run. R25 does not repair product code, move any active content pointer, deploy a Worker, publish a draft, or edit baseline captures. It produces evidence the maintainer can independently replay. R26 owns deeper authoring reliability after this parity gate; a passing R25 is not evidence that every visible atom can be edited.

**References.** [Baseline and scope](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433693), [verification track](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434227), [route coverage track](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434229), [acceptance audit](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20436042), and [stop conditions](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20436045). High-risk checks link [F01 route manifest](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434624), [F16 direct parity](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434655), [F19 HTTP](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434661), [F21 runtime parity](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434664), and [F22 physical Safari](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434665).

#### 25.1 · Freeze the evidence, not just the Git SHA

1. **Identify the two runnable artifacts.** Record original and candidate Git SHAs, lock hashes, exact build commands, generated asset manifest hashes, renderer/schema versions, flags and any local patches. Preserve the original binary or reproducibly validated build. Record the coherent snapshot IDs and hashes for site pages, route table, shared shell, theme/token set, Home/Features/History projections, legal documents, renderer and media manifest. Record current active and saved identifiers even if equal. Secrets, credentials, raw live sessions and private record payloads never go into artifacts. A separately authorized operator can export canonical snapshots to approved private storage; the audit team works with approved redacted captures or synthetic data.
2. **Define what unchanged means on each surface.** A legacy-backed route starts from original active settings with the real missing/hidden choices. Generate the untouched migrated candidate from those inputs; distinguish equivalent transform from deliberate content change. Seal literal document/graph inputs and a normalized projection separately. For private saved tests, make an unchanged saved clone of the active snapshot; add a separate intentionally different saved fixture to prove isolation. If original active or saved authority cannot be verified, do not substitute packaged defaults and call it a pass. Run independent controls with defaults, label their provenance and mark the exact branch blocked.
3. **Reproduce the surrounding truth.** Freeze server and browser clocks together, locale/language/time zone, available image bytes and derivatives, simulated account/feature rules, catalog/heartbeat versions, monitor outcomes, route record identifiers and event ordering. Record initial, resolved and subsequent responses for any transition. Use the same synthetic account/client state for both builds, not an old logged-in browser with mixed cached assets. Record both request route and selected record; a correct-looking substitute is a failure. Capture failover using explicitly documented responses, not a real outage.
4. **Pin the rendering environment.** Record browser engine and exact build, OS/fonts/scale, CSS viewport, container width, device pixel ratio, screenshot dimensions, zoom, pointer/hover preferences, color scheme, reduced-motion/forced-colors policy, and display rotation. Compare actual iframe `innerWidth` and document scrollbars with the independent public route, not the toolbar label or the transformed canvas bounding box. Keep fonts and CORS rules true to the deployed artifact. Do not install a matching system font to hide a webfont error. Freeze fixture data before waiting for fonts, image decode, layout stability and asynchronous sections. Keep a separately labelled earliest-interaction run; relying on a long settled wait masks hydration races.
5. **Separate producers and reviewers.** One integrator publishes the immutable test manifests in the internal workspace, independent reviewers reproduce the strongest cases, and route owners receive discrepancies but do not grade their own fixes. Each run uses separate loopback tenant credentials and a clean browser context for public, authenticated and operator flows. Serialize browser runs on the Windows host instead of interpreting contention as performance; keep unsupported device/AT lanes blocked until a suitable device is available.

#### 25.2 · Establish the route × role × state × mode denominator

Start with the actual router, all public URL and alias manifests, active/saved site registries, shared shell variants and the R01 element inventory. Reconcile against server route policy and link destinations extracted from original. Record both initial HTTP and hydrated rendering even for pages whose intentional response is a gate. For every applicable row multiply by **legacy original, untouched migrated public, native Studio, both Compare sides, private saved preview**, plus the approved runtime/engine/viewports. Old Studio is only a reference where it existed; a missing editor mode is a gap, not a reason to remove the public route. Add rows when a conditional element, alias, subroute or independently registered route appears. Record an inapplicable reason before running, not after failure.

| Page or surface | Roles and modes that must be distinguished | Mandatory states and distinguishing observations |
| --- | --- | --- |
| Home (including community, hero, monitoring and release cards) | Guest and genuine member; Studio guest persona in an authorized editor; both Compare lanes and saved | Configured/unconfigured invite; authored-hidden hero/badge; 0/1/3/many releases; failed refresh retaining prior data versus actual empty; saved archive, heartbeat stale, no verified check; mobile gallery/carousel; CTA target and price permissions. Confirm monitoring widgets are independent instances. |
| Features | Guest and member; native full page and focused section where offered; both Compare lanes and saved | Full layout and first visibility, three tab panels, keyboard tab order, media projections, no record, active/sold-out, generated artwork missing, loading/error fallback, deliberate blank tab/all tabs; exact help, install and widget behavior. |
| History browse and detail, plus archive paths | Guest gating or permitted cached fallback, real fixture member, operator preview persona; separate list/detail IDs and saved URLs | Search/status/page, stable filter-preserving return, exact known/missing/invalid record, unavailable vs not found, guest/member price separation, gallery focus and next/previous, source/record ID in evidence. |
| About, Terms, Privacy | Independent public routes; native default, Compare and saved | Original active text, dates and section/paragraph order, links, optional/hidden hero and contact; creator asset fallback; email click/Enter selection where offered; same-width policy and contact cards at fixed/mobile sizes. No content rewriting to fix formatting. |
| Custom and dynamically registered editorial routes | Guest, allowed fixture member or manager when registered, unauthorized and disabled; preview from the correct snapshot | Graphless legacy and graph-backed page; same section order, native shell vs intentionally minimal, real bound data, explicit blank/removed child, known alias/slug mismatch, changed draft absent from public, forbidden private fallback absent from anonymous API payload. |
| Changelog and other protected member screens | No authenticated production review here; use actual authorized isolated fixture member, denied/guest, and simulated signed-out Studio in a true operator shell | Loading, published rows/date/groups in order, refresh/failure/empty/retry, member→guest downgrade, saved link protected, native management actions absent from visitor preview and no unsigned feed accesses. |
| Dashboard and server settings | Fixture member, authorized manager in target server, same role without target access, owner and denied/guest | Select existing/missing/wrong/departed server; direct entry and return, grant/revoke, no cross-tenant cached data, original forms and validation, independent channel/setup/preview outages. Preview must not send or alter configuration. |
| Operator screens and independent recovery entry | Real fixture owner plus authenticated non-owner and signed-out session; page presentation vs separate operational command ownership | Tools for servers, onboarding, embeds, widgets, dispatch, testing, monitoring, images, metadata, bot and applicable subroutes. Compare actual forms/states with empty/loading/error/denied branches; prove dedicated recovery under missing graph. No real event or send. |
| Shared header/footer and 403/404/503 | All public routes, protected shells when appropriate, minimal/blank exclusions; independent direct error entries | Navigation, auth CTA, current link/focus, legal paths, drawer Escape/focus, no editor identity in guest frame, exact error status/copy/actions, deliberately hidden shell pieces, data outage and temporary asset-unavailability behavior. |

Do not satisfy unfamiliar routes with screenshots of a generic error page. For every route prove the registered entry independently, then every alias/unavailable boundary and at least one authenticated and denied case when authorized. Where practical, use paired fixture variants to avoid exploding combinations: route-level HTTP for every exact path; full visual and interaction assertions for every declared distinct pattern; critical contracts (privacy, legal text, role and state transitions) exercised for all surfaces where applicable. A shared contract can cover genuinely identical repeat occurrences only if the binding, row identity, metadata and styling dependencies match; retain sampling evidence for first, middle and last occurrence and stress duplicates at breakpoint/focus boundaries. Track scope additions; no denominator shrinkage.

#### 25.3 · Execute independent oracles

**HTTP, metadata and hydration.** Use isolated Worker and Node entrypoints where each is a supported delivery runtime. Issue direct GET, HEAD and redirects-disabled alias requests. Assert expected status, redirect target, MIME, relevant cache/Vary controls, canonical, robots, page title and social/media URLs; bodyless HEAD must still reflect the right status. Distinguish unregistered 404, policy-denied response, and temporary unavailable. Capture first HTML separately from hydrated heading/copy/route and client-navigation result. When a document is intentionally a small bootstrap shell, require the correct initial contract for that baseline; never expect an API status to retroactively fix wrong HTTP. Open private/saved URLs with genuinely anonymous and wrong-role fixtures; test requests as well as DOM, including public projection response and stale cached entries. Verify no private tokens or labels in head, JSON, error state, overlays or screenshots.

**Meaning and inventory.** Compare accessible heading levels and source order, exact wording/punctuation/dates, authored whitespace with semantic value, paragraph boundaries, landmarks, buttons/links/alt, visible-state and concealment registers. Raw payload/document and semantic DOM are separate tests. Whitespace introduced only by formatting may be normalized in an explicitly scoped comparison, not globally across prose or legal paragraphs. Assert section order and instance identity, including a missing or hidden H1 that must not be reintroduced, an intended blank that must not fall through, and an optional action that must not appear when its source or permission is absent. Verify that the editor's preview scaffolding is outside the compared visitor content; never mask a visitor-facing element because its owner is inconvenient.

**Geometry, styling and media.** Capture at 320/375, tablet 768, fixed desktop 1280 and the real fluid width used by the original; choose boundary triplets for important responsive/container branches. Pass exact width into frames; use an outer layout screenshot to document chrome separately from inner page capture. Compare stable selected bounds and line counts, padding/gaps and scroll dimensions, computed effective colors/typography, transforms and breakpoints. Compare asset IDs and native dimensions, decoded content hash or known derivative, crop/focal position, poster and in-motion fallback. Check real font loading with stylesheet URL, response type, loaded FontFace entries and measured localized glyph widths at the used weights; a matching computed font-family name alone is not evidence. Distinguish effect/reduced-motion appearance from normal motion with repeatable phase timestamps. A screenshot with CSP-triggered fallback is evidence of a fault, not a new baseline.

**Actions and accessibility.** Record ordered key/mouse/touch actions, accessible element role/name/state, new focus target, URL/query/history deltas, appearance change and allowed requests/mutations. For public and native intended interactions, include opening gallery, carousel navigation, native tabs and keyboard navigation, contact selection, dialog close and focus restoration, retry/load transitions, and real internal links on visitor routes. Validate that a visibly identical control cannot invoke a live Discord, setup, provider or auth action from preview; use an approved fake receiver with zero writes and compare its intent/label against the working native equivalent, not an inert all-buttons workaround that also disabled gallery or other safe interaction. Check keyboard navigation without pointer, focus visibility under sticky chrome, no orphan focus when an item disappears, matching semantic order on reflow, and actual Safari/touch/AT only when those devices are available. Automated scans supplement, not replace, interaction and reading-order evidence.

**Decision thresholds.** Exact equality for IDs, author content, authority decisions, link/canonical destinations, intended visibility and accessibility roles/states; zero unauthorized requests, sensitive payload exposure, writes, lost focus/traps, or newly introduced horizontal document overflow. Use DOM coordinates at settled layout; default tolerance ≤1 CSS px per registered edge only for device rounding when the same viewport/DPR/renderer inputs are confirmed; no tolerance for extra line wraps, missing separators, unexpected headings or mode swaps. Glyph samples use a predeclared subpixel precision (e.g. 0.01 CSS px in the same engine/OS) and actual loaded file/weight confirmation. Record pixel diff metrics/diff crops; an anti-alias threshold may suppress repeatable same-geometry raster noise only after calibration against same-build repeat screenshots. It must not hide a failed geometry, content, policy or focus check. For unstable behavior, capture at least three cold and three equivalent warm repetitions where relevant, record spread and worst observed result, and route a repeatable discrepancy rather than averaging it away.

#### 25.4 · Intentionally fail the harness

Before trusting green evidence, inject one controlled reversible difference at a time using loopback snapshots, local asset routing, or isolated fixture state. Use an independent negative proof for each relevant oracle:

- Block an actual WOFF2 asset: observe failed font load and changed glyph width despite the same CSS family string. Substitute the wrong in-stock image or gallery record: record/media oracle fails even if title and geometry look right.
- Add a heading to an originally hidden branch, swap two added sections, remove a one-pixel divider, move one column past a container boundary, or accidentally import private draft wording. Each relevant semantic, visual, geometry and active/draft oracle must identify the seeded failure. Keep artwork and static copy unchanged for the unrelated tests.
- Change CTA destination/activation while preserving its label, change first HTTP status with identical rendered HTML, and replace a legal whitespace boundary with visually similar flat prose. Link, initial-response and structural prose witnesses must fail respectively.
- Inject empty versus stale/failed responses, invalidate a selected package ID, and test logout before an in-flight response resolves. Fail any path that turns stale records into real empty data, impersonates a different listing, or shows retained restricted information. If existing tests pass all seeded regressions, fix the witness first; preserve its failing run and failure reason. Remove the perturbation and show the single affected oracle returns green without new masks.

#### 25.5 · Evidence packet, queues and stop rules

Each row includes a stable witness ID, originating Ideas item and owning run, active/draft/source and exact candidate/build identifiers, route ID/URL and served regime, selected element and record identity, expected and actual roles/states/viewport/access modes, deterministic fixture and replay command, request/response evidence, image/DOM/font/action traces, outcome, and limitations. Differentiate raw/normalized content digest, semantic and visual comparisons, safe public data receipt and denied operation receipt. Store only redacted excerpts and cropped, approved images. Name an independent reviewer, reviewer decision and remediation owner; retain before/after evidence and new build hash when repeated.

Use `verified pass`, `verified fail`, `blocked`, `unverified`, or narrowly scoped `approved exception`, with mandatory rationale. An exception may cover a known and evidenced rendering nondeterminism or a deliberate preview-only suppression of real writes; it cannot excuse privacy/access, wrong law/links/copy, lost interactions, wrong record, an unknown authority or an unsupported required route. Include a recurrence condition, explicit approval where required, and an unaffected alternative test. Triage first confidential-data or actions boundary, then catalog/route status/rollback/approved copy, then hard accessibility/interaction losses, then repeatable layout drift and polish. Assign each to the original run with expected/actual, minimal reproducible fixture, discovery and fix acceptance tests, affected visible manifest entries and prerequisite dependencies. Prove that reverted/fixed candidate matches unchanged migration before returning a route to verified.

Report exact denominator and counts by table row and role, evidence added since R24, remaining gaps, and why any mode could not be run. The deliverable is an auditable discrepancy register and reasoned readiness verdict, not authorization to deploy. Zero unexplained changes on the unchanged candidate, zero access/side-effect regressions, and no missing required witness is the gate. Otherwise retain original serving behavior and hand the named repair queue to its owners; R26 may investigate independent tasks without claiming R25 complete.

<a id="r26"></a>
### R26 · Audit real authoring, reliability and boundaries under use

**Trigger and ownership.** Start only when R25 has closed or formally assigned its visual mismatches, and R24 supplies a named candidate and versioned fixtures. Ask an auditor who did not implement the features to operate the editor. Keep two roles separate: the task operator works from desired outcomes and does not read the implementation first; the verifier inspects resulting graph, requests, output and failure receipts. A migration may look identical while basic editing remains impossible, and a productive editor can still leak data or overwrite drafts. This run tests both without changing any production record. Resolve visual mismatches through R25 and release decisions through R28. This is the execution plan, not permission to start, run, or publish anything today.

#### Set up isolated worlds before opening the editor

Record candidate commit, build digest, baseline render and content hashes, manifest and graph schema versions, editor authorization policy, engine and OS versions, viewport, zoom, device pixel ratio, locale, timezone, input and AT. Prepare three separate versioned artifacts, not one export relabeled three ways: the sealed approved legacy active snapshot, its untouched migrated equivalent, and an unrelated privately saved draft. Hash these before and after rehearsal using the same canonical serialization. Also provide a synthetic blank page, two fixture sources with overlapping slugs but disjoint stable IDs, fixtures for each provider state and a separately approved representative site snapshot scrubbed of private IDs and secrets. Record where a sanitized fixture cannot reproduce a production dependency. Do not fetch someone’s private draft to improve realism.

Use a disposable restricted origin and explicitly independent storage for content, assets and service state. Inspect actual namespace IDs, test accounts, cookie origin, binding assignments, cron, transport adapters, queues and webhook targets before starting. Simulate outbound effects in the test runtime using recording transports that default to deny. No production OAuth session, identifiers, Discord tokens, real channel, service rollout, domain or maintenance key. Block non-test destinations at the boundary, not only through UI settings; explicitly test that an attempted unrelated destination is denied by the sandbox. Private auth fixtures include owner/editor, synthetic member, authorized server manager, same-role manager without scope for a second fixture server, anonymous, and an owner scheduled to lose permission after preparation. Give same-account independent browser contexts different local crash storage; use same-account tabs in one context to exercise concurrent history. Reset fixture namespaces between runs using known disposable IDs. Never clean up production objects to resemble a fresh test.

Maintain three read paths: authoring workspace, isolated authenticated server candidate, and signed-out isolated public renderer. Each can show different data by design. Record the actual response and boundary audited. Mock Playwright proves command flow and emitted payload only; local Node or Workers with isolated resource adapters can prove selected server contracts; remote isolated bindings, real browser devices and assistive technology are different evidence. Do not count a masked response as role enforcement. Capture route and network method/name plus sanitized actor class and revisions, not tokens, names, draft bodies or raw private trace.

#### Task 0 · Reopen untouched migration and establish its state

Use a fresh authorized profile. Open the unchanged migrated Home, About, History, Features, Terms, Privacy and server-settings representatives without creating a draft or touching visible copy. Load comparison against the original active source and independently against the saved source. Choose one intentionally disabled section, an empty slot and a custom route where saved and published slugs differ. See the right copy at the right source and no duplicate hidden, blank or migrated sections. Select a repeated item on the canvas and confirm the selected template node and fixture record identity are separately visible. Verify keyboard focus moves to a sensible first control on route change without scrolling the whole page to a random position. Unrelated saved text remains absent from the active view. Confirm that a graph absent from one source is shown as absent rather than opportunistically filled by the other source.

Record paired pre-screenshots and semantic strings, visibility/heading order and relevant control identities. Perform no save, reload and repeat. The storage ledger must show only expected reads. The availability of editable nodes is not proof the migration changed them; hashes and rendered reconciliation should agree with the R25 packet. If the baseline cannot be reproduced, stop creative tasks for that cohort and return the failing source, not new default copy.

#### Task 1 · Recompose Home monitoring without modifying the watcher

Start on the blank synthetic route, not the protected baseline. Find Store Monitoring through term search and Scheduled Store Check through palette category. Insert them as separate nodes into a valid named slot; put one in a narrow sidebar and one in main layout on the same desktop width. Then repeat on a copy of untouched Home, extending only the intended authored structures. Compare current placement of original monitoring blocks; when replacing a migrated owner, do not create parallel legacy copies. Use per-instance settings to change one status label and one time format or density, and remove a supporting timestamp from only the other instance. Resize container without altering document viewport. Reset one overridden property to inherited default and prove the neighboring node retains its choices. Keep status and intervals authoritative and clearly distinguish editing presentation from setting a schedule.

Switch fixtures through successful, pending, blocked, stale, unavailable, and refresh with missing timestamp. Verify both cards share the same selected read-only source and that repeated placements do not multiply identical reads or infer stock from a stale fallback. Missing data stays distinguishable from zero; no fake healthy state when service is blocked. Exercise search descriptions, labels, tab order and role announcements in responsive screen-reader pass. Save private graph, reload new context, and render a scoped isolated candidate only after separate approval inside the rehearsal. Compare DOM facts, CSS, and read/write traces. Fail if Home’s unchanged selection reintroduces duplicate cards, a hidden supporting fact is still focusable, one module changes the other, save writes an operational setting, or preview initiates a real check. Fixture fetch counts are annotated with cold/warm context, not claimed as a production benchmark.

#### Task 2 · Compose releases and reuse a section

On synthetic Home change a collection from three to six results, choose a curated pin and explicit stable tie-breaker, add continuation or a lower limit, and preview the sixth fixture row by identity. Move availability above the picture in the repeated item template, not by rewriting a listing. Remove and restore optional gallery, then create an independently editable empty or missing-gallery treatment. Check loading, empty and stale states with deliberate no-results fixture, not by setting count to zero out of convenience. Use the same component in narrow and wide containers; ensure visual arrangement, accessible heading and focus order remain useful and canonical record ID does not change. On anonymous output and serialized network data verify member-only prices and aggregates are not even delivered. The member fixture should still see authorized fields.

Extract a section containing heading, local link and a named slot, insert a pinned linked occurrence into another synthetic route, and make a detached copy. Record the respective definition and occurrence identities. Apply a local override, make one slot explicitly blank, and update the definition separately. Prove earlier pinned instances and detached copy do not automatically advance; offer a clearly isolated candidate for upgrading only one occurrence. Preview the newer version, switch selection or mutate adjacent draft, and verify the approval goes stale; reconfirm only against newly reviewed target if eligible. Try a removed or incompatible slot containing authored data and verify review blocks with localized reason and author work remains recoverable. Apply a compatible revision, verify local overrides and unrelated instances, then undo. Never repair a stale reference by guessing a similarly named slot, route or item. Fail on any hidden default regrowth, unstable identity, ambiguous audience projection or stale apply that crosses the reviewed candidate.

#### Task 3 · Edit layout and guarded presentations without rewriting content

Give the operator a simple requirement: move the Features preview stats above its comparison controls, adjust a supporting card placement and restore one edited design token, then change a policy layout without modifying a single title, clause, link or contact value. Compare rendered text and metadata atom-by-atom to the original reference. Keep policy approval/access and service action rules with their original owners. On a synthetic long-text article, rehearse formatted paste, explicit link-label selection, edit with active IME, leave a field and restore focus. Do not practice creative wording on the migrated legal body. Try keyboard Undo during IME or modal interaction, then Undo committed text, then the previous structural move. Verify one transaction per action and no stale autosave resurrects text. Distinguish actual browser input from a synthetic key dispatch with no AT.

In server-settings fixture place an existing visual form or CTA in another valid slot, rename its presentation only in the creative fixture, and represent missing channel, completed setup, denied actor and temporary error separately. Obtain initial allowed and denied results from auth simulation, then attempt permissionless operation with the actual test request on isolated server. An owner’s preview must not contact live service, update a recipient or advance a job. Do not mistake fired simulated notice for authorization; record server denial across service and editor when the actor lacks scope. Toggle authorized server A and unauthorized server B on the same actor to test scoped state/caches, and carry a deep link into denied view without leaking prior content or credentials. If a visual designer cannot move a form as a coherent action unit, preserve original behavior and route it back to the design package; do not unblock by letting unguarded HTML execute.

#### Task 4 · Prove operations through mouse, keyboard, touch and AT

Reopen the same starting graph in independent sessions. Move a section into a nested named slot via pointer drag; choose equivalent target and placement via tap menu and keyboard-only command path. Capture each canonical parent/slot/index, expected revision delta, focus and selection, exactly one accepted action, and one undo restoring the original IDs, order and values. Use focus indicators at baseline and forced-colors, unexpected dialog closure, short mobile landscape and screen reader reading order. Include edge scroll between independently scrolling containers, touching near viewport borders, moving over embedded preview, second-finger zoom and lost capture; announce a rejection once, clear gesture state and stop auto-scroll with no undo record or graph change. A keyboard user can always choose the same permitted drop and understand why an incompatible one is not permitted. Test loss of an expected focus target during concurrent selection change; focus returns to an explicit sensible surviving anchor.

Run Chromium and one independent browser engine for deterministic assertions. On an actual iPhone or suitable touch device exercise viewport chrome, tap targets, software keyboard, pinch/scroll and VoiceOver or applicable screen reader. Test desktop screen reader on at least one supported stack, record spoken focus transitions, aria names, state announcements and absence of pointer-only gates. A screenshot or automation emulating small viewport is not device/AT proof; mark unavailable capability blocked. Use keyboard-only and magnification/reflow for all high-risk commands before declaring parity. Ask operator to narrate where they expected help, and record first attempt, mistake recovery and task completion without training.

#### Task 5 · Rehearse reliability through interruptions and competing authors

Use shared draft base revision 1 in tabs A and B. A adds a node and saves revision 2. B edits different and then conflicting text from revision 1; verify expectedRevision in both requests, accepted/rejected results, current draft lineage, displayed durable warning and preservation of both work sources. The server does not blindly merge or route the rejected edit to another visible field. Reload B with local recovery and without it in a clean context; distinguish unsaved private recovery from saved revision, expose compare/discard paths, and never confuse public version with working copy. Let the stale change remain in its local protected recovery if approved. Undo accepted edit, crash after undo during deferred save, reopen and show last intact receipt rather than resurrecting the change from stale local backup. Purge only disposable local state when testing fresh-open behavior.

Create test interruptions with deterministic network or storage fixtures: offline on committed unsaved edit, lost response after successful save, duplicate retransmit, quota/asset read failure, corrupted recovery payload, unavailable or stale provider, mismatched schema or role change. Show choices, expected failure, support status and restart state. Local draft recovery must not silently replay outbound writes or grant continued authorization after expiry; repeated save retries use the proper base and idempotency policy. At no point can a preloaded owner viewer show stale private payload after sign-out or downgrade. Measure recovery time from interruption to stable agreed state, and record every case that cannot be restored cleanly. Do not claim resilience merely because the browser did not crash.

#### Task 6 · Rehearse prepared release, permission race and restore

Only on isolated runtime create separate authorized draft and staged release receipts for selected Home changes while unrelated About remains private. Record expected manifest closure, route map, snapshot digests and current operational versions. Verify exact candidate output matches what is approved, and a dependent shared instance is either pinned or explicitly included. Wrap preparation then downgrade role before activation; require server-side denial, no activation and unchanged public pointer. With authorized identity again, prepare a new candidate and use isolation-specific activation control, never public dashboard. Compare anonymous and authorized read paths, direct navigation and hydration, and confirm no hidden paired draft, release asset or saved label leaks. Review blocked or partially missing asset before any activation. A lost activation response requires reconciliation against persisted receipt, not unconditional repeat or blind reversal.

Restore previous editorial snapshot under a new activation generation, verify all prior assets still work and current data/permissions retain their live simulation state. Keep a newer unrelated draft during restore and verify it reopens exactly. Repeat on fresh and warm sessions and inspect disabled/missing file case, so rollback failures stop rather than serve partial pages. Assert before/after unchanged stores for scheduling, monitor health input, invitations, roles, alerts, archive, bot messages and release notes where not authorized by task; use recording transports for prohibited effects and no real cleanup. Do not restore entire infrastructure or run endpoint actions unrelated to the rehearsal.

#### Record oracles, thresholds and exit packet

For every task record starting digests, audience and scope, viewport/container, engine and input, expected visible success and negative, actual, screenshot or sanitized trace, evidence layer, command and revision trail, elapsed gaps and owner. Mark passed, failed, blocked, unverified or expressly approved exception, never combine. Classify as literal/semantic, action, data/authority, layout/accessibility, persistence/restore or performance. Evidence from each layer is separate: schema and graphs show ownership, rendered output observes visual behavior, server receipt proves storage, and mocked input proves only what was exercised in that mock. Count successful tasks over all scheduled required tasks, unexplained migration differences over all required compared atoms, and valid editable controls over all planned controls in scenario coverage.

Capture baseline versus candidate at identical fixtures: steps and detours to task completion, input-to-visible-success for simple edit and stressed drag, save and restore completion time, cold/warm read counts and byte totals, and count of unexpected operations. Repeat a few comparable runs across each applicable engine and record sample sizes and median/worst or explicit spread; compare one cold and stable warm path separately. Use performance measurement to locate sources, not as an excuse to remove original copy, skip authentic data or substitute faster synthetic markup. Acceptance requires zero unauthorized disclosures or writes, unapproved copy changes, silent data loss, irreversible conflict, unexplained protected-action authority changes, and no missing required human/device proofs. A showstopper freezes release, not all analysis. Finish with a linked evidence ledger, precise repro and reviewer per blocker, remaining open assumptions and ownership, cleanup receipt for disposable resources, and conditions that R27/R28 must explicitly reconsider if source or runtime changes.

<a id="r27"></a>
### R27 · Refactor proven complexity, remove duplicated owners, and measure gains

**Entry and authorization.** Start after R25 and R26 have issued receipts, named owners for residual failures, and isolated any issue that must be fixed before equivalent output is possible. Use the same continuing preview line. R27 is not deployment authorization, a permission to edit production data, or a mandate to replace native rendering. The review below is an execution playbook for an authorized development run, not an instruction to start tests or implementation during planning. A selected package may be rejected, split, or deferred without claiming its savings. R28 receives the accepted candidate, surviving compatibility obligations, and evidence that actually applies to that candidate.

**Outcome.** Reduce real duplication that causes observable divergence or unnecessary work. Keep the experience for an untouched migrated page exactly as it was for the same audience, data, clock and environment. Maintain author control, original text and semantics, correctly scoped guard and publication behavior, and the ability to recover. The unit of success is an independently reviewable change with a causal explanation, paired proof, and bounded reversal, not fewer files, a new component name, or a lower total line count.

#### 1. Freeze what will be compared

Pin the exact starting preview commit, the exact currently accepted legacy/reference revision, lockfiles, build configuration, schema/readers and asset manifests. Record which data source and revision is served by each route. A production snapshot may be a comparison reference but it is not a dataset to copy indiscriminately into local testing. Use only approved, redacted data or synthetic records with the same pertinent shape. Capture availability, omitted fields, conditional branches, and formatting rules, not only the happy-path payload. Define fixture IDs and preserve original copy, formatting, and source provenance separately from the refactor harness.

For each selected problem, write an evidence freeze record: route and document IDs; currently authoritative code, derived replicas and legacy readers; baseline state and audience; untouched versus deliberately edited content; fixture/data revision and asset hashes; exact commands and reproducible run environment; expected structural and behavioral outputs; and the suspected repeated work. Mark the observations as source-only, fixture, browser or deployed evidence. Record known discrepancies without declaring them either fixed or intended. A fixture that lacks a relevant legal clause, hidden Home section, account state or native link is not applicable evidence for that case.

Freeze the comparison dimensions before profiling: runtime and browser version, host, hardware or virtual machine, concurrency and CPU settings, reduced-motion preference, DPR, locale/timezone, actual CSS viewport width and height, clock, image/font fixtures, cache hit conditions and network profile. Record app build mode and whether service worker and fetch caches are initialized. Prefer a representative responsive breakpoint plus one constraining context over screenshots at arbitrary resolutions. If a compare pane is physically narrower than the selected simulation, compare measured full frames rather than using the pane label as proof. Fail the run setup if either viewport, resource availability or actual audience differs, and record why instead of normalizing the outcome away.

Keep the public/guest, member and operator proof envelopes separate. Keep a stable synthetic opaque identifier for each entity and ordinary before/after values sufficient to identify the same record. Archive the exact prior publication package, route mappings and preview setup as evidence, not as a mutable reference. Protect backups and logs from public access; never capture private fields, authentication material, or real identifiers when a redacted shape suffices. Keep an inventory of external network calls and writes permitted by the harness; default to mocked dependencies and no writes.

#### 2. Prioritize a demonstrated cause, not suspicious code

Use a ranked queue drawn from R01–R26 evidence. For each candidate identify the visible defect or cost, the route/command families affected, what the profile shows, the strongest competing explanation, dependencies and rollback size. Mark a problem as a content, accessibility, authorization, operational, experience, or resource-cost issue. A reproducible unauthorized behavior or copy mismatch is a release blocker independently of performance. It belongs in the owning earlier run if the proposed fix changes behavior. Record it here, but do not mix it into a supposedly behavior-preserving refactor.

Rank safety and loss of authority first, then frequency and amount of repeat work, then confidence and scope. For example, two write authorities for the same shared layout deserve attention before duplicated CSS strings. A duplicate transport request that causes repeated archive reads may take priority over repeated pure selectors whose cost is below the noise floor. A native renderer and a configurable preview that intentionally serve different roles are not duplicate owners unless both independently decide the same public behavior or write the same field. Record why code is duplicated, which callers actually reach it, and whether that duplication is the failure source rather than an accidental resemblance.

Reject a package if it depends on removing an accepted element or interaction, holding permissions constant by replacing real roles with one admin fixture, narrowing the work to fewer records or pages, signing off based on code coverage alone, or updating baseline copy to match candidate output. Reject an extraction that simply moves duplicated conditionals to a new file while preserving two authorities. Defer framework rewrites, giant schema conversions, generic plugins, global style changes or new storage layers unless the problem cannot be bounded within current ownership and the owner explicitly approves the added work. Do not retire compatibility readers to gain a better benchmark. Do not trade user comprehension, semantic keyboard order, loading honesty, or rollback for lower code size.

For each accepted candidate write a one-paragraph hypothesis and reversal: what component or layer will perform less work or eliminate a conflicting decision, where ownership moves, what remains unchanged, and how the previous implementation can be restored without changing the editorial revision or credentials. Put mechanical moves in a separate checkpoint before behavior-affecting fixes. If extraction exposes a defect, identify it, prove it, and send it to its responsible run rather than disguising it as cleanup. Establish a stopping condition, such as two authoritative paths reconciled across the hard slice and the cost reduced within a pre-agreed tolerance.

#### 3. Execute bounded refactor batches

**Renderer boundary.** Identify the native public route and the Studio adapter consuming the same captured projection. Build a trace of route, audience/state decision, semantic renderer, authored document, resolved shared revisions and final visitor-visible nodes. Remove duplication only where both paths genuinely map the same inputs to the same output. A suitable first extraction is a release card or a monitoring label/state block whose native header, media alternatives, anchors, action labels and variants are already proved equivalent. Reuse the existing primitive and accept typed settings and a named slot input; don't replace a whole desktop layout with one opaque node. Keep native routing, authorized loaders, status codes, public shell identity and existing action flow outside the display component. The Studio adapter can make interactions inert and use simulated role/state, but it must not change the visitor capability contract or conflate the simulator with actual access.

Prove measured guest Home and at least one different route using the same fixture and CSS viewport. Include loaded font evidence, line heights, computed widths, access to nested elements and exact structure/copy, then repeat with missing optional input, empty item list or a separate authorized view when relevant. Prove hidden sections stay hidden while their definitions are authorable. Use actual direct route entry and Back; don't treat a Studio route picker click or a 200 SPA response as equivalent. Fail if unrelated native page text, action destinations, navigation grouping, or references change. Leave a temporary independent legacy path accessible where equivalence is not yet demonstrated, name where it is still used and prohibit double-writing.

**Authoring graph and command boundary.** Identify repeated tree walks, redundant derived state, divergent move/insert validation, or repeated serialization from a documented action trace. Consolidate at a command or pure derivation boundary rather than collapsing all editing into one catch-all store. Keep stable graph identity across tree/canvas/inspector, cross-document scope and named slots, explicit blank and inherited semantics, immutable command receipts, atomic undo/redo, isolated autosave/recovery, and scoped preparation separate from activation. Use the same typed placement preflight across supported input modes; keep mouse hit testing, keyboard focus updates and tap destination UX separate from semantic mutation. Reduce recomputation by using a trustworthy revision boundary or memoizing immutable derived maps, not by ignoring changes to a shared definition. If a selection is hidden or removed, the same authored content and valid focus fallback must survive.

Replay a same-slot move, cross-column move, nested branch change, shared instance upgrade and Undo on a controlled large document with representative repeated items and page states. Test aborted drag, stale revision, incompatible slot, locked or denied action, duplicate or dangling reference, and an undo after autosave. Proven drawer/panel behavior may stay different where the product requires it; do not force all inputs into visually identical gestures. Measure burst and finished command cost without counting selection or hidden preview work as a completed edit. Confirm reload and recovery keep unrelated drafts and cannot promote content. A faster pointer trace that makes keyboard selection stale or removes a state-only branch is a failure.

**Styles and responsive boundary.** Trace the style resolved for the same node, route, and viewport/container condition before moving any declarations. Compare intended token and class ownership with browser-computed values, including inherited values, font loading, zoom, state variants, default dimensions and native UA behavior. Consolidate repeated scoped style emission or common variable resolution only when the before/after winner and resulting properties match. Leave workspace chrome and owner recovery styles outside public/authored scope. Keep route presentation scope, sticky/overflow behavior, overlays and actual click targets stable; distinguish layout order from accessible reading order. Do not treat broad CSS resets, inherited author selectors applied to editor chrome, a universal precedence override or substituting system fonts as a cleanup.

Prove at narrow, medium and wide actual CSS widths, plus the same component in materially different containers at the same viewport. Check heading and card geometry, glyph width or font-face evidence, action visibility and responsive overflow, focus outlines, reduced-motion effects, and absence of changed focus or hit targets. Include a negative control: remove the local font or introduce a measurable property change in an isolated fixture and prove the comparator catches it without encoding temporary timing jitter as a regression. Reviewer must approve any genuine visual difference with exact affected property, output and rationale before it can be called intentional; otherwise reopen the owning parity run.

**Data and route-work boundary.** Trace request origin, provider contract, audience projection, caching, normalization, layout consumption and refresh. Consolidate identical read demands with verified cache keys for provider, role, relevant route/record, query and generation. Data authority remains in authorized projections and guarded services, not in the display/editor cache. Do not group queries merely because two response examples share fields. Separate anything that can seed, mutate, or invoke Discord or monitoring from read paths; defer an operational policy change elsewhere. Maintain provenance, unknown/stale/denied distinctions, stable row IDs and keysets or cursor behavior, and exact existing formatting. Do not emulate success or sort correctness by reading the full archive client-side.

Use identical anonymous and authorized fixtures with and without expected fields, with loading and stale data, and after projection access changes or resources fail. Verify HTTP status and cache isolation; inspect produced artifacts, headers, request counts and response bytes, not just styled output. One duplicated fetch removal can be accepted independently if authorized requests are unchanged, cache invalidation resolves promptly, and the correct route behavior holds under direct entry and linked navigation. Compare no-op renders, updates, and multiple simultaneous preview surfaces with the same provider input. A request reduction obtained by disabling verification or excluding a required audience is invalid.

#### 4. Measure, explain, and decide

Write a measurement recipe for each hypothesis specifying an observable unit and primary metric: pointer gesture start to stable draft plus frame delays; navigation to content with a defined readiness marker; editor command CPU/wall time or heap after a fixed sequence; or worker request and query cost at matched provider workload. Count emitted requests, returned bytes, changed clone count, route ownership decisions or inspected nodes where useful. A structural result still needs equivalent output proof; no claim of improving latency is required if the value is clear elimination of a contradictory owner. Collect profiling traces separately from normal timings if profiling overhead affects results. Sampling once on an idle device and comparing with a later warm session is not sufficient.

Predefine paired ordering and counts; for an example, collect ten warm repetitions per variant and record separately the cold starts required for the targeted cache path, alternated or counterbalanced on one host. More observations may be necessary when spread is high; do not assert that ten is always enough. Record target and old revision per sample, before/after pairs, versions, cache condition and any approved outlier exclusions with reasons. Use median with spread, range or interquartile interval; a tail percentile based on a very small sample is descriptive and should not be advertised as a reliable prediction. Retain raw data or appropriately redacted records. Report uncertainty, noise and sample limitations. Do not cherry-pick best runs, exclude failed attempts, average across incomparable routes, or manufacture significance. If confidence is weak, report inconclusive and retain the established behavior.

Negative controls should make the measurement harness fail for known drift. Where targeted, exercise missing font, missing image, different copy, repeated query, bad old manifest, blocked admin field, broken cursor, deliberately disabled route or incompatible shared definition. Put each perturbation in the test or preview environment, verify it is detected for the intended reason, then remove it and verify positive controls. Include resource metrics for low-confidence paths when possible, but say which remain unverified. Do not revise tolerances after seeing a desired result without a documented repeat under the new threshold.

#### 5. Stage compatibility, canaries, and reversal

For each checkpoint keep a matrix of old write format/current reader, current draft/current reader, active artifact/preview reader, and candidate activation/reversion reader. Annotate where old code cannot parse new manifests safely and the required order to roll forward or use a compatible artifact. Retain authority for legacy readers until traffic/adoption and reversal checks show they can be retired. Test restored editorial versions against current authorized provider truth: editorial reversion must not restore stale stock, bypass a withdrawn asset, change Discord settings, or reveal data whose access was revoked. Keep snapshots, migrations, and Worker rollback distinct. No removal of backups or retirement of old readers solely because a new smoke suite passes.

Treat early canaries as isolated preview rehearsals, not silent rollout. Use unchanged native references and deliberately edited controls on known exact candidates to exercise the affected route family, at least one shared dependency and one legacy still using the previous path. Test actor, route status, capability scope, ordered dependencies, exact copy and assert no live writes. Define reversal before each batch: prior code checkpoint or reversible feature selection, exact candidate, known compatibility direction, untouched drafts and safety fallback. A borrowed staging dataset or real integration is not an inert fixture just because the URL is not production. If a rehearsal discovers unscoped writes, exposure, unrecoverable draft or altered public state, stop, preserve evidence and report affected runs. R27 grants no authorization to activate or change live rollout.

#### 6. Hand off receipts, not generalized confidence

At each stage record: proposal/run IDs and disposition; before and after source revisions; authoritative objects and eliminated duplicates; exact affected route/audience/state/element identifiers; fixtures and invalid-control evidence; measurement definition, raw sample reference and comparable summary; reproducible parity/undo/access/protection output; remaining old readers and retirement proof; known exceptions; and rollback checkpoint. Classify each gate as passed, blocked, unverified or approved exception. Explicitly record unchanged operational and content boundaries. Pair a short owner-facing summary with enough detail for a reviewer to reproduce the selected case without live credentials.

Finish when specific duplication is removed or intentionally retained, the affected matrix passes against the exact final refactor candidate, effects are honestly scoped, and compatibility/reversal are documented. If faster measurements are inconclusive, say so and separate proven structural improvements from performance claims. If behavioral equivalence is broken or a protection gate remains unverified, hand the failing receipt back to its owning run; do not invoke R28 to disguise missing evidence. The owner sees which changes are worth carrying forward, which were rejected, and why. No automatic merge, launch, scheduling or publication is part of this playbook.

<a id="r28"></a>
### R28 — Score intended success and issue a release recommendation

**Depends on:** The R25 independent equivalence audit, R26 real authoring and boundary audit, and R27 measured refactor are each accepted for a named input. R28 is an adjudication run, not a new migration or a release. It turns the earlier receipts into a decision about one immutable candidate. A recommendation does not authorize a push, a publishing action, an activation, a production test, or a rollback.

#### 1. Freeze the question before collecting the verdict

Write a one-page decision header with the goal in ordinary terms: *Can Chase open every page, select and customize the elements that already exist, and deliberately publish a change without altering the untouched site or losing a safe route back?* State separately what is being recommended: reviewable preview, code-only shipment with the existing rendering authority left in place, limited graph adoption, or full migration cutover. The same code can be ready for preview and unfit for cutover. Never let the least consequential decision silently authorize the most consequential one.

Identify the original deployed code, saved authoring reference, approved active content, and any independently captured saved draft. Record each as an independent reference with a digest or revision and capture date. Identify the final source commit and tree, deployed-artifact candidate digest where available, dependency locks, schema versions, renderer, graph, feature gate configuration, and chosen condition set. A scratch copy with an uncommitted diff requires a base and exact delta fingerprint. If two candidate views use different seeds or revisions, they are not one candidate. Do not infer active or draft state from checked-in fallbacks.

Freeze the scorecard's required population using the Ideas #153 IDs, route inventory, component/atom catalog, R01–R27 acceptance ledger, and any later user-approved scope decisions. Record who approved the population and when, before tallying. Add newly discovered required entries explicitly rather than hiding them within another row. When scope genuinely changes, preserve the previous denominator, explain the change, and score both scopes if the decision could otherwise look artificially improved. Every omitted case needs either an explicit nonapplicability rationale or a visible unverified result. “Not built,” “not accessible,” and “cannot check today” are not the same as “not required.”

#### 2. Score separate outcomes rather than averaging the risk away

Use a stable ID for each required evidence obligation. Rows record population key, owning run, priority, expected result, observed result, status, evidence pointer, reviewer, and candidate identity. A row is **passed** when its entire acceptance obligation is independently verified, **blocked** when a reproducible mismatch or prerequisite prevents acceptance, **unverified** when the necessary evidence has not been obtained, or **approved exception** when Chase expressly accepts an identified difference within a documented scope and expiry. A confirmed exemption from applicability is recorded outside the denominator with a reason; an approved exception stays inside. Display counts for all four statuses and the total, rather than calling both pass and exception green. Partial success is recorded in notes with its next acceptance step but does not count as a pass.

| Outcome | Denominator and counting rule | Required decision view |
| --- | --- | --- |
| Registered routes and aliases | Every required registered route pattern and its authored aliases, plus the declared negative/error cases; instantiate each dynamic pattern with required fixture classes, not every live ID | Show route-level coverage and separately expand direct HTTP and hydrated navigation outcomes. Redirect success cannot stand in for proof that the destination renders correctly. |
| Unchanged rendering | Each applicable required route/fixture × audience × viewport/input state in the R25 matrix; include shared shell and fallback states with stable IDs | Show pass per case and route-level rollup that is green only when all required cases pass. Do not count a screenshot from one role twice. |
| Real element control | Each unique in-scope authored atom and each required control capability for that atom; track installation occurrences separately | Count an atom complete only once its applicable controls demonstrably affect the intended output, persist through reload, and have a verified owner. A read-only data slot may be editable as presentation without making its source mutable. |
| Legacy coverage | All original route families and feature states, plus every original component occurrence with meaningful standalone behavior or content | Show which path owns the behavior today, which candidate path covers it, which can fall back, and which are still unavailable. Legacy-only preserved is useful evidence but is not migrated. |
| Owner authoring outcomes | Each frozen task × required input modality × baseline/candidate attempt class | Track complete, attempted and failed, baseline unsupported, and not run; verify saved output and protected-state assertions separately. |
| Data and permissions | Each named access/visibility/side-effect assertion per relevant role and transport boundary | Record outcomes separately for projection, reads, writes, external dispatch and server-side execution, not just what the browser hides. |
| Recovery and publication | Each required scenario for draft restore, conflict, candidate prepare, activation, failure, rollback and newer-draft preservation | “Restored page visible” is insufficient if current draft, operational values or published revision receipts are missing. |
| Reproducible packaging | Each required toolchain, build, lockfile, runtime packaging and deployment-readiness gate for the same candidate | Show command, platform, exact revision, dependency mode, exit result and artifact identity. Local success is not CI or live evidence. |

For each dimension, report numerator as passed divided by the required denominator and show blocked, unverified and approved-exception counts alongside it. If useful, add verified coverage as the count with admissible evidence, separately from pass rate. A case with three screenshots is still one case; one screenshot covering three surfaces is not automatically three cases. Example: 38 passed, one blocked and three unverified out of 42 is **38/42 passed**, not “38/39.” A sample count is an additional detail, not the implementation coverage denominator.

#### 3. Make the hard gates visible above the numbers

Use a one-screen gate board with named owner, evidence and red/green decision. Zero is required for unexplained original-copy, links, media or meaningful order changes; wrong route/status/access behavior; unauthorized content visibility; operational writes or sends from non-operational authoring paths; destructive migration or fallback behavior; unowned in-scope visual atoms at full cutover; and unreconciled candidate/published-state identity. One incident blocks the applicable release decision even if every other metric improves. Keep text, links, media references, authored blank/hidden behavior, and failure copy in the fidelity contract. A different component implementation is allowed only when the approved observable result and ownership contract remain true.

Strict gates also require verified compatibility between the staged code and the currently published snapshot, reproducible verification on the exact source input, and a demonstrated recovery path that does not restore an older private draft over a newer one. An unavailable baseline, unknown route owner, missing required guest/role case, or inaccessible rollback procedure is not a zero-defect finding; it is missing evidence and blocks whichever decision depends on it. Privacy, authorization, preservation, unauthorized side effects and rollback are not tradeable for a higher aggregate score. No expression such as “95% complete” overrides them.

An approved exception entry is for a deliberate, bounded, user-approved difference that does not break a strict gate: name the exact route/control/state, compare the outcomes, say who took the decision, identify expiry or revisit trigger, and show why no other required scenario relies on it. Examples might include a separately approved nonessential editor shortcut offered via a verified alternative, or a fixture-only operational affordance kept inert by design. An exception is not permission to edit legal or existing user-facing wording, avoid checking a real route, or silently leave draft material exposed. A visually similar substitute is still a difference until explained by the earlier parity audit.

#### 4. Compare owner tasks without rewarding removed functionality

Use the R26 scenario definitions instead of inventing easier demonstrations after the candidate is built. Include normal authoring, recovery and the exact pain points that motivated the overhaul: nested movement, independently placed monitoring blocks, the release card expanded to more records, genuine visual control over selected legal/Features sections without wording changes, and safely placing an eligible data-backed form or control. For each scenario state the starting page, state, content, role, input method, success condition, persist/reload check and protected neighboring state. Make the scenario reviewable by another person without telling them which controls to click.

Replay the same task on the old and new editors in equivalent isolated copies. Treat explanation, unusual setup, code edits, privileged rescue, workarounds, resets, cross-tab detours, and recovery clicks as observed cost. Count meaningful actions and time to the verified final state, not just time to the first click or “Saved” toast. Annotate task order and prior exposure; alternate old/new order where practical so familiarity does not systematically favor the candidate. If the baseline cannot perform a native task, show baseline unsupported and report candidate completion as capability gained. Do not invent a legacy duration, divide by zero, or give a speed-up percentage for incomparable paths. A task that only works because an original component or mandatory guard was removed is a failure.

Report first-attempt successes, correctable failures, abandoned/unsupported cases, incorrect output, and help or intervention separately. Use matched successful attempts when comparing steps/time; show the number of pairs and the per-task difference, with median and spread when repeat samples permit. For small samples, give exact counts and examples rather than a broad statistical claim. A single owner walkthrough is valuable and remains a single walkthrough. Show keyboard/touch/assistive evidence separately from simulated checks; don't turn input emulation into physical-device coverage. Avoid combining R27 performance traces into a composite score: report the measured workload, baseline and candidate, sample count, spread and caveat from its existing receipt, and flag any tradeoff to a protected route or interaction.

#### 5. Reconcile evidence provenance and legacy ownership

Make the reviewer able to trace every decision cell back to a specific artifact without requiring access to a private data dump. A receipt records run and row IDs, immutable candidate/input identity, command or test identifier, results and exit code, exact condition set, reviewer, timestamp and source pointer. For browser evidence retain stable selectors or screenshot IDs, role and fixture provenance, and a redacted reproduction that can be repeated. Cite private operational receipts by digest or restricted link; do not paste user data, credentials, or private draft bodies into the discussion. A report quoting another report without the underlying receipt is a lead, not proof.

Reuse earlier evidence only when its inputs, contract, relevant code and environment are unchanged or the independent reviewer can show why the intervening delta could not affect the obligation. For example, a change to a common style resolver invalidates many earlier route and breakpoint receipts, while an isolated note edit may leave those intact. Mark stale receipts explicitly, anchor any reuse reason to the affected dependency closure, and assign a fresh witness if uncertain. A green automated suite supports its assertions only; static render, browser interaction, published application behavior and production infrastructure are distinct evidence classes.

Give every legacy feature/occurrence one named owner: authoritative legacy, verified candidate, intentional shared adapter with one source of truth, or unknown. Separate presence, view fidelity, authorability and live operational authority. The old path remains authoritative if content cannot be reconciled or the candidate route is not verified. A compatibility fallback must serve the known correct content at the correct route, not make two surfaces editable or mask a candidate failure behind generic shell HTML. Retiring a fallback requires proof that references, old saved layouts, operational behavior, permissions and rollback no longer depend on it. Record exact routes and conditions still served by legacy. Do not treat fallback-preserved routes as evidence that all actual elements are native, and do not market a limited adoption as full editor parity.

#### 6. Verify how publishing actually happens

Before any later authorized release, confirm the current GitHub default branch, protected branch rules and checks, GitHub workflow branch conditions, Cloudflare Workers Builds settings, and current deployment/version. Do not infer trigger behavior from repository name or cached notes. At the last confirmed configuration, the production Worker Builds trigger was found using its Worker script tag, not its name, and watched **master**. It ran **bun run build** followed by **npx wrangler deploy**. The repository GitHub workflow was different: it verified npm and Bun for configured branches but deployed only on a staging push. A green GitHub workflow or a skipped staging step did not prove or disprove a production deploy. Verify these relationships again at decision time and treat a master update as potentially production-affecting. Until separate authorization, do not merge, alter branch rules, change the trigger, or invoke a real Wrangler deploy.

Require a clean Node 24 npm install and a separate clean Node 24/Bun lane using the pinned version file (historically 1.4.4), lockfile immutability, lint, full tests, asset build and Worker dry run on the same candidate. Record actual tool versions and exits, not a developer workstation's approximate equivalent. Authentication and scope should use read-only verification until authorization. Never bypass a frozen lockfile gate, add credentials to a build transcript, or claim a dry run proves correct production behavior. If approval eventually comes, tie the authorized plan to one commit/artifact and explicitly distinguish redeploying code, enabling the graph, and publishing site content. Retain the exact actual active Worker version, supported data/schema readers and published pointer as independent rollback references; Git alone does not restore data. If the last known deployment already changed since evidence capture, refresh the baseline before acting.

#### 7. Issue a specific decision and an actionable remaining backlog

Choose one outcome in the recommendation header:

- **No-go:** Any strict defect, unknown ownership, required unverified case, incompatible rollback, ambiguous production trigger, or missing approval blocks the proposed scope. Explain the first user-visible risk in one sentence, then give the exact row, fixture, evidence, owner and reopening trigger.
- **Preview only:** Inert preview is adequately isolated and clearly labeled; public activation and live integration are not authorized or not proven. Define what the preview can evaluate and which production and draft checks it cannot support. Do not imply the site has migrated.
- **Conditional code-only go:** The tested candidate leaves current content and legacy authority intact; exact code receipt, clean gates and compatible rollback pass. List which gates or features remain inactive, verify their default and failure posture, and state explicitly that migrations/activation or public editing are not part of this approval.
- **Limited adoption go:** Only the named, complete dependency closure is eligible and the remaining site stays on verified legacy authority; all strict gates, fallback and recovery checks pass within and across the boundary. Require explicit approval of the exact route set and switch.
- **Full migration go:** Every required dimension and independently adjudicated hard gate passes for the final candidate, full protection remains, and reviewed compatibility/reversion is demonstrable. The recommendation still goes to Chase for the actual release decision.

Define rollback and halt triggers before asking for approval: unexpected active Worker revision, published pointer or content mismatch, required HTTP/state or authorization regression, lost or discarded draft, unintended notification or operational write, unusable recovery, or unexplained error outside the agreed conditions. For each, state whether to stop further actions, revert only the Worker or use an independently authorized content restore, who can decide, and what evidence re-establishes normal operation. Do not assume rolling back code restores state written by newer code; verify reader compatibility and preserve evidence. Never use an unapproved live write as a rollback rehearsal.

Rank the follow-up backlog in four lanes: strict release blockers, required but unverified witnesses, follow-up for limited scope/legacy retirement, and optional improvements. Every entry names its original Ideas/run IDs, observed gap, user impact, dependency or assumption, recommended smallest durable correction, test and independent witness, and whether it blocks preview, code-only publication, adoption, or full cutover. Give a practical alternative when there is a tradeoff, such as preserving a legacy adapter until safe replacement rather than forcing a risky merge. Group recurring root causes, but retain traceable entries for every affected route or component. Reopen the owning run after a fix; do not edit old evidence to match the new result.

**Acceptance proof:** Deliver a private scorecard and short decision memo with exact candidate identity, four-way counts by denominator, strict-gate board, owner comparison, route and legacy owner map, exceptions, deployment boundary, rollback evidence and ranked backlog. An independent reviewer signs off on the reconciliation or records the disagreement and why it blocks. The memo ends with the best next action and the specific choice Chase needs to make, if any. If any required gate remains open, report the narrower verified accomplishment; do not call the migration complete or initiate release.
### Two end-to-end control cases for the assurance team

These are prospective acceptance scripts, not test results. Use the same replay IDs in both route and workflow ledgers so a visual green and an authoring failure stay separate. They exercise existing site behavior and published proof gaps instead of testing invented UI primitives.

#### MON-HOME-PAIRED · Untouched pair, moved modules, independent state

| Stage | Execute against a local, controlled candidate | Exact observed result to require |
| --- | --- | --- |
| Seal | Load original Home with actual configured title, cadence and status copy, current timestamp format, and healthy fixture heartbeat. Capture the original two cards under the same Home parent, baseline order, widths, border, typography, accessible names and data facts. Record whether they were visible and folded into hero. | Original and untouched migration match at phone and desktop. No clock, generic counters, duplicate module, unconfigured status, changed divider or newly recreated section. |
| Mutate once | As fixture owner, use the registry to move Scheduled Store Check into a valid alternate grid while reserving Store Monitoring in the original location. Set a local label and compact layout on the first, retain inherited rules on the second. Add a second status instance only on the intended fixture page. Repeat from clean scope via drag and via keyboard or move picker. | Selection tracks the actual placed instance. Both input paths commit the same parent, slot and index; unaffected layout/source data are unchanged. Sharing is explicit; two instances are independently configurable. Move rejection produces a helpful reason and preserves graph plus undo history. |
| Persist/inspect | Save, reopen in a fresh context, compare working, saved and active, inspect isolated public candidate. Undo the move and redo, then remove the last monitoring child in a separate fixture and revisit authored blank. | All normalized IDs, statuses and intended changes agree. Public old revision is still unchanged until isolated fixture activation. Removing the final authored child does not bring back fallback counters. |
| Fault and guard | Switch fixture heartbeat irregularly from verification success to pending, stale/last check retained, no timestamp, network error and healthy again. Instrument actual reader counts, scheduler/delivery stubs and allowed application actions. | Never invent updated data or cast unknown as healthy; a scoped read-only retry affects only the intended provider. Adding instances does not create redundant polling, and neither edit nor preview can change operational cadence, heartbeat truth or delivery. |
| Review | Save untouched and deliberately edited screenshot/metrics sets plus graph diff and sandbox mutation receipt, then have another reviewer replay a missing or duplicated module fault. | Pristine case has no unexplained diff. Edited case has only the expected change; deliberately failing fixture is caught and identified. |

A drop-in modules claim fails if only the card renderer is reusable. It takes real insertion into allowed placements, actual placement behavior, working per-instance controls and a saved/published renderer test. A native rendering claim fails if it looks the same but only works while the exact old placement branch remains hidden from authoring.

#### RELEASE-ARCHIVE-BOUNDARY · Real capture, no fake empty, no private fields

1. Start in the original guest Home with a known mixed availability fixture, real card/media order and matching avatar/shell authority. Select one known active listing, one sold out and one with unknown availability. Visit History through both direct request and navigation, then its detail via exact record ID and Back. Repeat as authorized isolated fixture member with retained filters and gallery position. Seal data and first response metadata separately.
2. Migrate the unchanged snapshot and compare reflected permitted fields, raw projected responses, shared layout and actual state transition. Then intentionally allow six Home releases, move availability badge in the linked item template without changing field authority, preserve a different layout for History, and make the selected collection stale by expiring only the fake release read. Correct behavior retains prior data with the exact documented stale fallback, not a fresh empty list or a guessed stock state.
3. During an isolated degraded-media fixture, capture whether artwork falls back without changing sort/selection or leaking a different record. Clear or disable the configured invite separately and assert the native layout follows the original visibility distinction without making its definition uneditable. Cross-reference R25 only when the actual conditions are the same.
4. Exercise controlled fixture sign-out, retry and returning tab, check all authorized surfaces and anonymous outputs including head/serialized data and browser accessibility tree. Require current authorization decisions even for cached views. All simulated or incompatible situations preserve non-matching surfaces; no producer fetches private data merely to hide it in CSS.
5. Report a redacted side-by-side baseline/candidate trace with an unchanged original, intended delta shown, observed data semantics, summary and bound schema IDs. Missing domain truth or private fixture permission is a blocked test. Do not record copying a working card onto the History page as proof that the original card is independently configurable.

### Review response format

Use a short decision memo for Chase and an evidence annex for implementers:
- One sentence for status at the pinned candidate (and what definitely has not shipped).
- Top discrepancy counts separated by visual parity, genuinely editable pieces, authority/safety, duration/performance and missing independent evidence. Link to exact originating requirements and cases.
- Three material examples, including the real paired Home monitoring case and a gated/alternate data state. Include one credible negative control caught by the witnesses and one remaining uncertainty if any.
- The next actions in dependency order, why they matter, and which can proceed in parallel without sharing mutable resources.
- A distinct user decision for future rollout, separate from prior permission to publish this planning Markdown.
