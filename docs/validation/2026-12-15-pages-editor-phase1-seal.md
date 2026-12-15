# Phase 1 Seal & Backlog Disposition Ledger — Everfall Limited Watcher Pages Editor Overhaul

**Generated:** 2026-12-15
**Source authority:** Live GitHub Discussion `itschase/ef-limited#153` (`#discussioncomment-20433651`, `#discussioncomment-20434085`, `#discussioncomment-20434087`, `#discussioncomment-20434219`) and the four offline specification attachments in `public/assets/aistudio/`.

---

## 1. Baseline & Provenance Disclosure

- **Workspace runtime:** `/app/applet` (Node `v22.24.0`, Vite `8.3.8`, React `19.3.1`, TypeScript `^5.4.2`, Tailwind CSS v4, Radix UI, TanStack Router/Query).
- **Git commit SHA / worktree state:** **Not verified** — this workspace copy does not contain a `.git` directory. Last documented commit reference in `design-plans/2026-12-01-editor-implementation-status.md` is branch `feat/pages-control` based on `ecd58aa`, with subsequent Dec 2–14 workspace updates (`legalContent.ts` v4, `notificationRoles.ts`, `botBanner.ts`, `approvedSiteFallback.json` v180).
- **Pre-edit baseline checks:**
  - `npm run lint` (`check-lockfiles.mjs`, `build-release-notes.ts --check`, `tsc --noEmit`): **Passed**
  - `npm test` (`check-lockfiles.test.mjs` + `src/shared/__tests__/*.test.ts`): **Passed (194/194)**
- **Sealed content baseline artifacts:**
  - `src/shared/approvedSiteFallback.json`: `38,260` bytes, SHA-256 `1b21a77301b4ff46cf1b1fd7fc70a056e28a1ee5df13c6df132a586566f32a86` (captured Dec 1, 2026, version `180`).
  - `src/shared/legalContent.ts`: `LEGAL_CONTENT_VERSION = 4` (effective December 14, 2026).
  - `src/shared/publicCopy.ts` & `src/shared/publicSectionCopy.ts` & `src/shared/presentation.ts`: Legacy `DEFAULT_HERO_CONFIG` and `DEFAULT_SITE_PAGES_CONFIG` verbatim baselines.
  - `src/shared/publishedReleaseNotes.json`: Generated release catalog from `CHANGELOG.md` (read-only generated artifact).

---

## 2. Authority Boundary Separation

| Authority Tier | Current Owner & Store | Mutation / Fallback Rule |
| :--- | :--- | :--- |
| **1. Committed defaults** | `src/shared/presentation.ts`, `website.ts`, `siteContent.ts`, `publicCopy.ts` | Factory baseline constants; never overwritten on live site read failures and never resurrected over explicit blank sections/slots. |
| **2. Approved fallback & legal copy** | `approvedSiteFallback.json` + `legalContent.ts` (`LEGAL_CONTENT_VERSION = 4`) | Emergency fallback when KV/R2/D1 is unavailable (`E21`, `E29`). Policy text and effective dates are policy-owned (`G07`, `G08`) and supersede cosmetic shell/style rollbacks. |
| **3. Published public presentation** | R2 `website/editor-state-v1.json` (`published` + immutable `website/revisions/<id>.json`) or KV/D1 `getPresentationConfig` | Read-only for visitors via `/api/public/presentation`. Filtered strictly by audience projection (`anonymous` never sees draft content, server IDs, prices, or private pages). |
| **4. Private authored drafts & recovery** | R2 `draft` (`expectedRevision` CAS) + per-owner local crash recovery buffer (`E01`) | Never published until explicit candidate review/activation; isolated per owner session; preview transport denies all outbound writes (`E22`). |
| **5. Runtime service, access & live inventory** | `src/api.ts`, `src/admin.ts`, `src/scraper.ts`, `src/kv.ts`, `src/d1.ts`, `src/commands.ts` | Owns session auth, guild `MANAGE_GUILD` checks, `/api/listing-prices` gating, store monitoring intervals/truth, Discord widget/announcement dispatch, and raw HTTP status codes (`200`/`401`/`403`/`404`/`503`). |

---

## 3. Route × Shell × Audience × State × Atom Seal Ledger

All visible surfaces in the pre-overhaul application are inventoried below. Every atom is classified as **Authored** (presentation/copy under EF editor control), **Policy** (legal/safety/indexing/brand constraint), **Runtime** (live store/auth/server state), or **External Ref** (external Discord/Everfall/GitHub link or R2 media URL).

### 3.1 Shared Chrome & Portals
- **Header (`PublicLayout.tsx`, `WebsiteNavigation.tsx`)**: Brand lockup `"Everfall Limited Watcher"` + `/icon.webp` (**Policy brand** + **Authored placement**), header links (`Home`, `Features`, `Drop History`, `About`, plus custom `header` links — **Authored**), `UserAccountMenu` (**Runtime** session + **Authored** appearance toggles `showAccountBanner`/`showAccountTag`/`showAccountName` + `account` links + logout `action`), mobile menu trigger/panel (**Authored** navigation split `A13` + focus restoration). **Note:** Login `<a href="/login">` button is **Runtime** OAuth initiation.
- **Footer (`PublicLayout.tsx`, `CreatorProfileCard.tsx`)**: Brand title `"Everfall Limited Watcher"` (**Policy**), `site.footerText` (**Authored**), `footer` nav links with mandatory `/terms-of-service` & `/privacy-policy` (**Policy/Authored**), `CreatorProfileCard` (`Managed by`, creator avatar/banner/tag from **Runtime/External Ref** Discord profile, `"About"`, `"Creator of Everfall Limited Watcher and its platform."`, `"GitHub"`, `"Discord"` — currently monolithic, `A09`).
- **AppShell (`AppShell.tsx`, `sidebar.tsx`)**: Signed-in workspace shell used by `/history` (authenticated), `/changelog`, `/dashboard*`, `/admin*`. Contains collapsible sidebar groups (`Your workspace`, `Administrator`, `Discord & Servers`, `Listings & Media`, `Website & Content`, `Monitoring & Testing` from `site.navigation`), main sticky header, skip link, breadcrumbs, and page header/description. **Audit note:** `/admin/pages` needs an independent emergency recovery frame (`A26`/`G24`) immune to broken authored styles.
- **Overlays / Portals**: Radix `DropdownMenu` (`UserAccountMenu`), `Dialog` (Homepage promo/preview modals, Vehicle Gallery modal, `VehicleDetailCard` Lightbox/Metadata dialogs, `PublicationControls` confirm dialog, Dashboard widget dialogs), `Tooltip`, `Sonner` toast viewport. **Audit hazard (`B17`, `F05`, `F09`, `F13`):** Portals must inherit scoped token context safely, generate unique `useId()` bindings, return focus on trigger unmount, and eliminate nested clickable elements in `VehicleCard`.

### 3.2 Public Routes
1. **`/` (`HomePage.tsx` + `HomePageSections.tsx`)**
   - **Shell / Audience:** `PublicLayout` / `everyone`.
   - **Atoms:** `hero` (`AnimatedHero` rotating/static message, highlight, subtext, `secondaryDescription`), `primaryCtaLabel`/`Url` (fixed bot install or authored CTA), `communityCtaLabel`/`Url` (`"Join the Discord"`), `promoCtaLabel` + modal (`modalTitle`, `modalBody`, `modalNotice` + modal labels), `storeMonitoring` (`MonitoringDisplay`), `recentDrops` (`recentDropsHeading`, `recentDropsSubheading`, status tabs `"All"|"In Stock"|"Sold Out"`, `.slice(0, 3)` hardcoded list of `VehicleCard`, `"View All Vehicles"` button, stale/error/empty banners), `howItWorks` (4-step cards `step.badge`/`title`/`description`), plus `extraSections`.
   - **Discrepancies Found:**
     - `normalizeHomeSectionOrder()` (`presentation.ts:707`) and `HomePageSections.tsx:157` resurrect all 5 built-in sections whenever `sectionOrder` is empty (`A01`, `A06`).
     - `HomePageSections.tsx:138` hardcodes `.slice(0, 3)` instead of a bound configurable limit (`D06`/`G01`).
     - `HomePageSections.tsx:219, 235` hardcode `"Add to Discord"` fallback when label is removed; `HomePageSections.tsx:353–356, 362, 381` and `HomePage.tsx:88–89, 248–335` hardcode monitoring/archive/modal fallback strings.
2. **`/features` (`FeaturesPage.tsx` + `FeaturesPageSections.tsx`)**
   - **Shell / Audience:** `PublicLayout` / `everyone`.
   - **Atoms:** `hero` (heading, subtext, primary/secondary CTAs), `widgetShowcase` (illustrative Discord widget specimen with mock data, feature toggles, timestamps, buttons), `announcementsShowcase` (illustrative in-stock & sold-out announcement specimens + comparison columns), `slashCommands` (`SlashCommandsSection` command reference + previews), `serverControl` (`SERVER_CONTROL_FEATURES` 4-card grid), `extraSections`.
   - **Discrepancies Found:** `SERVER_CONTROL_FEATURES` (`FeaturesPageSections.tsx:76–101`) and numerous section sub-headings, `"Step 01"` badges, and demo copy lines (`143–1082`) are hardcoded JSX constants (`A07`, `G02`). Line `264` uses `window.location.assign(...)`.
3. **`/about` (`AboutPage.tsx` + `AboutPageSections.tsx` + `CreatorContactCard.tsx`)**
   - **Shell / Audience:** `PublicLayout` / `everyone`.
   - **Atoms:** `hero` (`heading`, `subheading`), `overviewCard` (`overviewTitle`, `overviewParagraphs`), `highlights` (`highlightsTitle`, 3 `highlightCards`), `creatorCredit` (`CreatorContactCard`), `extraSections`.
   - **Discrepancies Found:** Empty `sectionOrder` resurrects `DEFAULT_ABOUT_SECTION_ORDER` (`AboutPageSections.tsx:29–31`); `CreatorContactCard.tsx` couples credit avatar/badges/links into one indivisible block (`A08`, `A09`, `G03`).
4. **`/privacy-policy` & `/terms-of-service` (`PrivacyPage.tsx`, `TermsPage.tsx`, `LegalPageSections.tsx`, `legalContent.ts`)**
   - **Shell / Audience:** `PublicLayout` / `everyone`.
   - **Atoms:** `heading` (**Authored/Policy**), `operatorName`, `effectiveDate`, `sections` (`heading`, `body`, list clauses — **Policy**), conditional notices (`signInNotice`, `deliveryNotice`, `publicationNotice`), `contactEmail` select-all control (`A10`), `CreatorContactCard`.
   - **Discrepancies Found:** `LegalPageSections.tsx:108` couples select-all DOM selection inline; Terms & Privacy share nearly identical renderer without independent styling/policy separation (`G07`, `G08`, `E29`).
5. **`/pages/:slug` (`EditorialPage.tsx`)**
   - **Shell / Audience:** `PublicLayout` / `everyone` (only enabled pages).
   - **Atoms:** `h1` (`page.title`), `p` (`page.description`), `PublicExtraSections` (`sections`), `RouteState missing` on unknown/disabled slug.
   - **Discrepancies Found:** Cannot assign independent/blank shell or route-level aliases (`A02`, `A04`); `src/index.ts:358–372` returns SPA HTML with HTTP `200` for unknown paths instead of distinguishing unknown slugs/missing docs with raw HTTP `404` (`F19`, `G09`, `G28`).

### 3.3 Dynamic Archive, Changelog, Member & Admin Routes
6. **`/history` & `/history/:packageId` (`HistoryPage.tsx`, `VehicleCard.tsx`, `VehicleDetailCard.tsx`, `ListingPrice.tsx`, `SavedArchiveNotice.tsx`)**
   - **Shell / Audience:** `AppShell` when signed in (`members`), `PublicLayout` (including `archiveFallback` mode when DB unavailable) when guest (`everyone`).
   - **Atoms:** Browse controls (heading, subtitle, search input, status tabs `"All"|"In Stock"|"Sold Out"`, page controls, `VehicleCard` grid/list, `SavedArchiveNotice`, loading skeletons, error/retry panel, empty states) + Detail (`VehicleDetailCard` badge, name, ID, member-only `ListingPrice`, description, timestamps `"First Recorded:"`/`"Last Checked:"`/`"Confirmed Sold Out:"`, gallery thumbnails + modal lightbox, metadata specs modal, external store CTA, `"Invalid Package ID"` / `"Historical Listing Not Found"` / `"Return to Drop History"`).
   - **Discrepancies Found:**
     - `HistoryPage.tsx` combines browse & detail under sibling branches sharing filter state assumptions; filter/empty/detail error labels are hardcoded (`G04`, `G05`, `G06`).
     - `VehicleCard.tsx:236` & `<Card onClick>` with nested `<Button>`/`<a>` create nested interactive controls (`F13`).
     - `ListingPrice.tsx` correctly gates `/api/listing-prices` on `Boolean(session?.user)`, which must be enforced symmetrically at query/sort/filter capability layer (`D16`, `F04`).
7. **`/changelog` (`ChangelogPage.tsx`)**: Signed-in `AppShell` (`members`+); reads `/api/changelog` projection of `publishedReleaseNotes.json` + D1 overrides (`G10`).
8. **`/dashboard` & Server Settings (`DashboardPage.tsx`, `/dashboard/servers/:serverId/settings`)**: Signed-in `AppShell` (`members` with `MANAGE_GUILD` per guild ID); reads/writes alert channel, role mentions, reminder timing, widget deployments, onboarding setup invite, notification-role toggles. Must keep authorization, guild ID binding, and outbound Discord actions strictly outside authored page graphs (`A14`, `D17`, `D22`, `G11`, `G12`, `E31`, `E32`).
9. **`/admin/*` (`AdminOverviewPage`, `AdminServersPage`, `OnboardingPage`, `AdminWidgetsPage`, `AdminEmbedsPage`, `AdminMetadataPage`, `AdminImagesPage`, `AdminPagesPage`, `AdminHeroPage`, `AdminChangelogPage`, `AdminMonitorPage`, `AdminDispatchPage`, `AdminTestingPage`, `AdminBotPage`)**: Operator `AppShell` (`requireAdmin`). All capability routes covered by `G13–G26`, including single-writer delegation `/admin/hero -> AdminPagesPage` (`G25`).
10. **Error & Unavailable Surfaces (`RouteState.tsx`, `WebsiteBoundary.tsx`, `QueryState.tsx`, `api.ts`)**: Currently generic React error screens without distinct authored `not_found` (`404`), `unavailable` (`503`), and `denied` (`403`) document variants, and `index.ts` serves SPA fallback HTTP `200` for unmapped routes (`F19`, `F26`, `G28`).

---

## 4. 67-Entry Component Catalog Mapping (`L01–S09`)

| Group | IDs | Count | Target Adapter / Graph Primitives |
| :--- | :--- | :---: | :--- |
| **Layout & geometry** | `L01–L10` (`Section/landmark`, `Container`, `Stack`, `Cluster`, `Grid`, `Column region`, `Grid item`, `Overlay group`, `Sticky area`, `Divider/spacer/anchor`) | 10 | `pageGraph.ts` structural node kinds + `styleCompiler.ts` logical CSS / `@container` / grid-subgrid compiler + `SlotPrimitives.tsx` |
| **Text & status** | `T01–T08` (`Heading`, `Text/emphasis`, `Rich article`, `List`, `Quote/callout`, `Code snippet/copy`, `Metadata label/value`, `Badge/status chip/dot`) | 8 | Semantic level (`h1–h6`) decoupled from font scale (`B10`, `C18`), inline copy transport (`A10`), `LiveStatusDot`, typed formatters (`D12`) |
| **Media & assets** | `M01–M08` (`Image/figure`, `Gallery`, `Carousel slide`, `Lightbox`, `Icon/brand mark`, `Avatar/profile`, `Video/embedded`, `Asset placeholder`) | 8 | `alt`/decorative flags (`B21`), crop (`C22`), asset rights (`D31`), fallback placeholders (`M08`), Radix `Dialog` lightbox |
| **Interactive & navigation** | `A01–A12` (`Link`, `Button/operation`, `Button group`, `Popover`, `Menu`, `Disclosure`, `Tabs`, `Dialog/sheet/drawer`, `Tooltip`, `Pagination`, `Notification/toast`, `Skip link`) | 12 | Unique `useId()` portal triggers (`F05`, `B17`), registered action bindings (`D22`), modal focus restore (`F09`), zero nested controls (`F13`) |
| **Forms & controls** | `R01–R09` (`Form`, `Fieldset`, `Label/desc/error`, `Text/number/date/search`, `Textarea/editor`, `Select/combobox`, `Checkbox/radio/switch`, `File upload`, `Validation summary`) | 9 | Guarded service control adapters (`A14`, `D17`), accessible label-for / error linkage (`C33`), IME-safe editor inputs (`C02`) |
| **Collections & records** | `C01–C11` (`Collection/repeater`, `Record scope`, `Field binding`, `Conditional group`, `Filter/search/sort`, `Data table`, `Timeline`, `Counters`, `State panel`, `Release card`, `Vehicle detail`) | 11 | `dataBindings.ts` projection engine, `Pin+Fill` (`D06`), lexical row scopes (`D08`), calculated fields (`D10`), state branches (`C09`) |
| **Site shells & recipes** | `S01–S09` (`Navbar`, `Mobile menu/sidebar`, `Footer`, `Account affordances`, `Hero`, `Creator/contact/legal`, `Widget/Discord preview`, `Setup/admin`, `Authored error/unavailable shell`) | 9 | Composable `ShellTemplate` definitions (`A02`, `A03`, `A13`) + EF recipes (`GraphRenderer.tsx`) + Emergency Recovery Shell (`A26`, `G24`) |

---

## 5. 236-ID Backlog Disposition Map (`A01–G29`)

- **Phase 2 Cohort 1 — Core Graph, Style, Data & Migration Foundation (`src/shared/`)**:
  - **Track A (`A01–A33`)**: `A01`, `A02`, `A03`, `A04`, `A05`, `A06`, `A07`, `A08`, `A09`, `A10`, `A11`, `A12`, `A13`, `A14`, `A15`, `A16`, `A17`, `A18`, `A19`, `A20`, `A21`, `A22`, `A23`, `A24`, `A25`, `A26`, `A27`, `A28`, `A29`, `A30`, `A31`, `A32`, `A33` -> `pageGraph.ts`, `graphCommands.ts`, `graphMigration.ts`, `pageGraphValidation.ts`.
  - **Track B (`B01–B35`)**: `B01–B35` (paint stacks, gradient stops, logical spacing, fluid clamp, `@container` named queries, subgrid, layer/cascade order, portal variable bridge, forced-colors, reduced-motion, viewport units) -> `styleCompiler.ts` + scoped `.ef-authored-canvas` rules.
  - **Track D (`D01–D35`)**: `D01–D35` (typed collection schemas, inline promotion, curated annotations, pin-and-fill + continuation cursor check, lexical scopes, group aliases, calculated builder, condition trace, formatters, tri-state blank/zero/false, import dry-run, merge assistant, capability map, server context, fixture audience switcher, URL filter views, dynamic detail routes, authorized action params, query budget, asset rights) -> `dataBindings.ts` & server capability enforcement in `api.ts`.
  - **Track E (`E01–E35`)**: `E01–E35` (crash recovery inbox, conflict resolver, undo across autosave, offline queue quarantine, checkpoints, candidate digest/impact, atomic alias cutover, permission recheck, outage-resistant recovery entry, failover isolation) -> `graphCommands.ts`, `publicSitePublication.ts`, recovery shell, and admin workspace.
- **Phase 2 Cohort 2 — Shared Graph Renderer, Vertical Slice & Route Parity (`src/web/` + `src/index.ts`/`src/api.ts`)**:
  - Vertical slice & route parity (`G01–G29`): `Home` (`G01`), `History` browse/detail + guest/member parity (`G04`, `G05`, `G06`, `A11`, `A12`), `Dashboard` + guarded `Server Settings` (`G11`, `G12`, `A14`, `D17`), `Features` (`G02`, `A07`, `D30`), `About` (`G03`, `A08`, `A09`), `Terms` & `Privacy` (`G07`, `G08`, `A10`, `E29`), `/pages/:slug` & aliases (`G09`, `A04`, `A05`), `Changelog` (`G10`), `Admin` surfaces (`G13–G26`), cross-page context handoff (`G27`), authored Error Docs + raw HTTP status (`G28`, `G29`, `F19`, `F26`), plus labeled synthetic sandboxes (`syntheticFixtures.ts`).
- **Phase 2 Cohort 3 — Unified Authoring Studio (`src/web/features/admin/`)**:
  - **Track C (`C01–C34`)**: `C01–C34` (mode-safe shortcuts, IME-safe inputs, `⌘K` command finder, touch move picker, nested scroll, click-through ladder, locks, reveal-in-outline, selection restore, scope breadcrumb, palette aliases, mixed multi-edit, sibling grouping, bookmarks, dual-pane comparison, fit/reset, compound paste, heading assistant, link editor, snippets, find/replace, crop helper, remap preview, undo labels, workspace personalization, walkthrough, state notes, guidance checker, mobile inspect, revision compare, clock rehearsal, SR order repair, copy preview) inside `AdminPagesPage.tsx` + modular studio panels (`OutlineTree.tsx`, `StyleInspector.tsx`, `DataInspector.tsx`, `CommandPaletteModal.tsx`, `RouteManagerPanel.tsx`, `RecoveryWorkbench.tsx`) with `/admin/hero` single-writer bridge (`G25`).
- **Phase 3 — Verification, Negative Detectors & Handoff (`src/shared/__tests__/` & `docs/validation/`)**:
  - **Track F (`F01–F35`)**: Automated `tsx --test` suites verifying byte-exact seal preservation, fault-injected negative detectors (`1-char` Unicode drift, blank resurrection, missing link/alt, fake 200 on missing slug, guest price leak, preview-mode outbound block, broken-shell recovery, stale CAS, revoked role, Worker/Node parity). Physical iOS Safari/VoiceOver and live Cloudflare deploy remain explicitly flagged `not verified` in this offline workspace.
