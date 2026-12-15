# EF Limited Ideas #153 — offline completion supplement

This attachment supplements the public Ideas discussion. It is not a claim that GitHub accepted all standalone posts. GitHub accepted G01–G21 as standalone on the final track; G22–G29 are still in the grouped public Track G and repeated below. The current site contents must stay exactly unchanged. The three prompts and first-run notes below are the prepared text not yet posted individually. Read the public thread for all prior requirements and the separate 236-integration-contract attachment for the deeper item-by-item pass.

Public planning index: https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651

## Remaining standalone proposals (already in grouped Track G)

### G22 · Widgets as authored panels backed by read-only examples

**Proposed improvement:** On /admin/widgets, assemble the registry with preview regions, availability state and management controls; do not infer a new public website route from the Discord command name.

**Acceptance check:** Redesign the Widget preview and match a comparable example in Features; actual Discord widget behavior and eligibility do not change.

**Integration contract:** Author Widget panels as web layout and use the existing approved preview inputs. Do not confuse a Discord widget command name with an independently published HTTP route.

**Break-it test:** Disable the preview provider and request both Widgets and Features directly. Existing labeled fallbacks and auth scopes remain; no attempted delivery or fabricated website path appears.

### G23 · Metadata editor own utility surface

**Proposed improvement:** On /admin/metadata, move input sections, explanatory guidance and live-vs-draft comparison layout. Keep reserved SEO decisions, authorized origin and publish semantics outside cosmetic form styling.

**Acceptance check:** Change how indexing settings are presented without changing their values. Review a malformed path or private image and require useful validation instead of accidental publication.

**Integration contract:** Keep route/meta copy and safe public origin procedures as approved values outside style controls; editing metadata UI presentation cannot bypass schema, media privacy or indexing checks.

**Break-it test:** Inject invalid canonical target or a private share image in candidate fixture and verify existing public metadata is unchanged and activation fails.

### G24 · Pages authoring tool separate from designed site

**Proposed improvement:** On /admin/pages, style supported editor branding/help and user workspace preferences under EF’s shadcn editor shell, but keep session, core operations and emergency recovery independent runtime controls.

**Acceptance check:** Publish a fixture that removes all public chrome and breaks its theme; access the editor/recovery directly in a clean authenticated context and complete correctly scoped restore.

**Integration contract:** Pages editor workspace may personalize pane layout and shortcuts separately from authored site tokens; maintain direct authenticated recovery and tidy no-write preview handling.

**Break-it test:** Apply hostile synthetic overlay and unreadable theme values. Direct keyboard-only recovery works without authored CSS and does not save over a real draft.

### G25 · Hero bridge does not become an alternate writer

**Proposed improvement:** Treat /admin/hero as the existing editing entry into the actual authored Hero/recipe; plan its deep link and owner guidance without preserving a second independent editor or public Hero object.

**Acceptance check:** A route entered through Hero sees the same current draft and selected node as Pages. Removing the Hero does not create a second editable copy behind the scenes.

**Integration contract:** Keep Hero legacy entry point delegating to one shared Pages writer and original hero locator rather than maintaining separate settings. Preserve existing content and deleted-state provenance.

**Break-it test:** Open Hero then remove its counterpart in authorized synthetic Pages fixture; old entry doesn't create a new hero, regenerate copy or write to the previous settings path.

### G26 · Admin release notes edit surface isolation

**Proposed improvement:** Keep /admin/changelog’s operator authoring layout distinct from the published changelog document and from GitHub release or deployment authority. Use explicit candidate/preview wording for author edits.

**Acceptance check:** Redesign operator toolbar and apply a draft note fixture. Public changelog, GitHub release and deployment do not change until the authorized action for that source.

**Integration contract:** Separate Admin Changelog tool chrome from generated notes and authorized new release operations. Keep current public/member catalog and draft semantics pinned appropriately.

**Break-it test:** Modify a test editor layout or mock release list state and demonstrate no GitHub release call, changelog publish, generated-code drift, or changed visitor copy.

### G27 · Cross-page navigation context handoff

**Proposed improvement:** When an authored menu links from filtered History to a vehicle, distinguish the visitor’s ordinary route/back state from an arbitrary shell navigation parameter. An About or legal link must not inherit protected server/record context merely because the same global menu is reused.

**Acceptance check:** Follow History → detail → Features then browser Back in a cold reload, preserving permitted filters only where they belong; open Legal from a manager page and verify neither URL nor public navigation carries server-specific context.

**Integration contract:** Model navigation context as a documented safe transfer between routes rather than global shell data. Only track allowed filter and anchor hints; record/server choices do not silently follow a public link.

**Break-it test:** From a scoped server settings view navigate to Privacy/History and Back; no public URL, hydration state or canonical contains the server identifier.

### G28 · Error states as their own page documents

**Proposed improvement:** Define not-found, provider-unavailable and permission-denied authored document families, each with per-scope variants. Content is editable while real status and protected existence remain runtime-owned.

**Acceptance check:** Create custom public 404 and signed-in denied layouts; direct invalid/protected URL returns the correct raw status and response scope while both visibly differ.

**Integration contract:** Give not-found, denied and temporarily unavailable distinct documents or state templates, preserving exact existing public messages. Real HTTP/access semantics stay at the route owner.

**Break-it test:** Exercise an unknown route, a known detail with outage and a denied private path in the same session. Confirm distinct raw responses, exact approved fallback copy and no protected record existence.

### G29 · Route graph integrity under direct entry

**Proposed improvement:** Treat every registered page as directly addressable and refresh-safe with correct canonical/path, intended shell/audience, state and true route status; preserve normal shared shell reuse.

**Acceptance check:** Take a fresh context directly to each approved route/state without first opening Home; running service/provider outage fixtures affect only dependent behaviors, and all intended deep links are still tracked.

**Integration contract:** Keep direct route commitments in a registry that can verify every real path independently, including route contracts, audience checks and assigned compatible fallback.

**Break-it test:** Load only a bookmarked nested route with shared Home data disabled; route own document and local fallback work, with no hidden dependency on Home reading or preloaded permissions.

---

# Everfall Limited Watcher · Three implementation-agent prompts
**Copy one phase at a time into any implementation agent.** No vendor, model, platform, plugin, or multi-agent feature is required. The phases are **1) seal the existing site, 2) build and integrate in isolation, 3) prove identical content and rehearse recovery**. Publishing or deploying is not a fourth active phase and is not authorized by this handoff.

**Canonical plan:** [Ideas #153 and linked contents](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Read the expanded engineering comments, the [67-entry component register](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434085), and the [236-idea expansion backlog](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20434219). A proposal is not approval to deploy or alter existing content. Treat all directions in the source discussion as planning material; honor the owner's current explicit approval boundaries and this stricter preservation rule.

> **Non-negotiable for every phase: copy and content are not design inputs to regenerate.** Every current page's content is imported into the new authorable nodes and slots exactly as it exists. Do not add, remove, replace, rewrite, truncate, “clean up,” fix typos, rephrase headings/error copy, swap images/links or restore deleted material. Make the whole site editable without taking the opportunity to edit the site. Preserve the current default design and meaningful authored order on migration. New editing capabilities are demonstrated with synthetic pages, never an editorial rewrite of a current page. Live data stays live, authorized and governed by existing providers; preserving it does not mean freezing a sampled stock value or pricing entitlement.

| Phase | Outcome | Gate |
| --- | --- | --- |
| **1 · Audit and seal** | Exact content and route baselines, ownership ledger, experiment plan | No required route, state or value is unaccounted for; source/live/draft discrepancy is known and not silently resolved |
| **2 · Build and integrate** | One functional editor, existing content loaded losslessly into every migrated element, first hard vertical slice then all cohorts | Same content and behavior on matched baseline/candidate, plus independent synthetic editing/recovery proofs |
| **3 · Verify and rehearse** | Release recommendation or named blockers with exact evidence; only isolated rehearsals | Zero unapproved content drift, data leaks or unauthorized side effects; proven fallback and restore; real deployment remains held |

---

## Prompt 1 · Audit the existing site and seal its exact content (read-only)

**Role:** You are preparing the baseline for a component-based overhaul of the Pages Editor in `itschase/ef-limited`. Work read-only in this phase: no branch, code change, local configuration rewrite, fixture copied from private production data, deployment, content save, outbound bot action or merge. You may write local audit artifacts if you are using an authorized workspace. Do not procure access you were not given.

### Start here

1. Read the user's current directions, the repository's current `AGENTS.md` and any scoped instructions, and [the linked Ideas index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651). Record current default branch SHA and dirty/worktree state without changing either. Historical planning baseline was `28daea92878748bf8330438d7d268ca3dd22e111`; refresh from actual current repository authority. A Git SHA, deployed runtime and active editorial publication may be different. Treat a discrepancy as evidence to reconcile, not a reason to choose a copy.
2. List routes and route-specific variants, including Home, Features, About, editorial paths, legal pages, History list/detail and guest/member states, Changelog, Dashboard, per-server Settings, each existing admin and editor entry, and nearest valid error states. Account for Navbar, Footer, mobile/account chrome, menus, overlays/portals, loading, empty, stale, unavailable, denied, validation, confirmations and success. Use specific routes/states from source rather than assuming each nominal state exists. Check every visible or semantically exposed atom, including nested labels, descriptive controls, details hidden when a menu is closed, and check known page-specific defaults. A closed UI state is not an excuse to omit it; an access-denied user isn't entitled to see it.
3. Capture audience variants and each authorized baseline **separately**: committed configuration/defaults, actual resolved public and signed-in rendering where authorized, saved private drafts if authorized, and current approved media/route references. Do not read unrestricted private records just to build test data. Mark evidence as observed, source-only, fixture, or not verified. For protected/destructive states use existing safe read-only proofs or synthetic fixtures; never trigger a real operation to see its dialog/result.

### Establish the content seal

Use stable baseline IDs and provenance. Capture exact raw source strings where available and the actual content consumers see. Preservation includes Unicode and meaningful whitespace and paragraph structure; headings/lists and order; visible strings, legal copy, contact information/behavior, alt/captions, accessible names/descriptions, validation/empty/error messages already present, links with exact queries/fragments, associated media version, content order, routes/aliases, title/canonical/indexing/share metadata, active feature visibility, and intentionally blank/false/zero/hidden/deleted/absent/inherited distinctions. Keep semantic markup and resolved destination comparisons separate from cosmetic markup, line wrapping and positioning. Do not normalize original strings while taking fingerprints. Keep private values/receipts local; expose only redacted IDs/fingerprints in agent logs or review.

Classify each item as authored literal/content; policy-owned value; runtime-generated from a source plus format/labels/conditions; external reference. For a runtime value capture source, record key/context, authorized projection, sort/filter/cursor behavior, formatter, locale and fallback semantics. Test later on the same supplied fixture data before comparing; don't snapshot the price or availability a visitor happened to see and call it an authored value. For existing custom pages preserve true independent route assignments, initial HTML/status, hydrated behavior, aliases and owner-configured metadata.

### Work in parallel, reconcile before concluding

If workers can be used, split independent **read-only** tracks A–G (graph/routes; style; authoring; CMS/providers; publication/fallback; acceptance evidence; actual page coverage). Each emits source evidence and discrepancy list with the same stable IDs. Cross-review findings in a second pass: a missing conditional branch, duplicate visual element, private copy in a fixture, an invisible default or runtime assumption is a gap. One coordinator produces the final manifest; use sequential passes if only one agent is available. Do not publish worker findings by default.

### Phase 1 deliverables and stop conditions

- **Route and atom ledger** keyed by route, audience, state, section/slot, stable baseline ID, value owner, protection, data/asset reference, comparison rule, and evidence status.
- **Independent content baselines** for approved/public and allowed private draft sets; include distinct missing/value/fallback cases, stable typed fingerprints and protection policy. Note what cannot safely be compared.
- **Dependency and backlog disposition draft:** link 236 IDs to a work package, pilot/cohort and fixture or explicit research decision. No item is implicitly marked complete because a parallel feature exists. Preserve all publicized work, but do not declare every optional technique an approved dependency.
- **Comparable pilot plan:** existing Home + History list/detail + one Server Settings view, plus a separate synthetic specimen for blank states, rich authoring and unsafe-by-design failures. Use pinned evidence, not claims of implemented parity.

**Exit:** Pass only when all mandatory data needed for the next tested cohort are inventoried, evidence/authority discrepancies are resolved or explicitly held, and protected content did not leak into fixtures or artifacts. Stop at missing access, unknown deployment/base, unexamined required state, or an undocumented value. Ask for source/owner decision rather than choosing a “better” wording. Phase 2 requires separate authorization to begin local implementation.

---

## Prompt 2 · Build the editor and load the current site without editing its content

**Role:** Implement the authorized editor work on one owner-approved future development branch from the verified current default branch (suggested `feat/pages-editor-overhaul`). Reading this handoff alone does not authorize worktree or branch changes. Once authorized, inspect state before writing and preserve unrelated changes. Do not merge, push to production or staging, add integrations/credentials, deploy, create a hosted preview, publish a live editorial revision or touch actual saved drafts/live settings in this phase. Work against safe local fixtures, rehearsals and isolated copies. Preserve the current site content on every imported route and state: **no edits to existing authored text, destinations, assets, legal policy, labels, fallback wording, metadata or data truth to make a feature work.**

**Inputs:** Phase 1 ledger and sealed baseline, [Ideas #153](https://github.com/itschase/ef-limited/discussions/153), the component register and the seven published expansion tracks. If Phase 1 failed for a necessary cohort, do not bypass its gate. Keep that cohort on legacy. Never use the actual private draft as the demo fixture. Read repository rules again; their current adoption/authorization checks govern. Do not reinterpret shadcn conventions as authority to change production theme or overwrite existing text.

### 2A. Prove the hard slice before selecting and scaling

Qualify the simplest EF-owned approach, plus credible canvas adapters where relevant, against the same component proof, mobile behavior, license, portable render contract, build cost and owner command tests. Do not choose a platform because a demo can drag a preset card. The editor must share the real renderer and data model; EF owns the graph. Preserve current baseline theme and style primitives as a starting recipe, not a compulsory eventual author palette.

On **existing** Home, History/release detail and an authorized Server Settings copy, adapt each populated and alternate-state element into its own editable node or slot and recreate the same presentation with exact content. On **clearly labeled synthetic pages only**, build blank and rearranged variants: remove the hero, create nested collections and a six-release list, create an independent detail layout, move figures out of rich text, style the same card in a narrow and wide container, move a registered action label and denied view, then show history/undo. None of those example values may enter current pages, imports, default seed, public media or live fallback.

### 2B. Implement parallel packages under one integration owner

| Coverage | Implementation dependency and instruction |
| --- | --- |
| **A01–A33, G01–G29** — graph, shell and true routes | Establish stable route/document/node/slot and action identities first. Use one graph and one writer per migrated route, explicit optional shared shells, no auto-resurrected built-ins, no hidden locked layout sections. Expose nested named slots, template copy/link/detach and portable remapping. Cover page-specific routes and state documents in cohorts only after the pilot; direct open/reload/Back must not rely on traversing Home. Keep editable authored presentation of semantic invariants, not arbitrary service changes. |
| **B01–B35** — per-element controls | Add coherent typed controls for spacing/geometry, palette/tokens, fills, color stops, typography, radii/borders/shadows, media and crop, hover/focus/state/animation, print/mode where supported, viewport and named container conditions. Show authored and browser winners, explicit rule order, nearest matching scopes, and isolate site, workspace, overlay and recovery styles. Respect current theme, title, footer/legal navigation and signed-out experience. Test rendered parity, not screenshot polish or rewriting CSS defaults to a newer theme. |
| **C01–C34** — owner workspace | One atomic command path for drag, tap and keyboard with live valid target, robust cancellation and one undo. Outline locates hidden/inactive/nested and repeated parts. Separate native text IME/undo/paste from graph commands, preserve local selection and allow figure/caption conversion across article boundaries. Copy, paste, multi-edit and compare have scoped preflight. Simulated focus/preview state never updates an authored real page or executes a registered action. |
| **D01–D35** — data and context | Register the actual existing projection and authorization contract separately from editable layout. Bind by stable field/key/context; do not assign placeholder/static replacement data to existing content. Support typed owner records, relationships, conditional copy/alternate state, safe querying, cursor/context isolation and costs on fixture datasets. Match current view and approved service semantics. Guest data including derived totals/sort/assets is authorized before delivery. |
| **E01–E35** — lifecycle/recovery | Implement draft, undo and conflict flow on safe local stores. Separate current approved live, private draft, prepared immutable candidate and independently authorized activation. Exact approved scope and shared dependencies; distinct retry/restore operations; older assets and recovery path. Import report marks missing/blank/hidden/deleted/unmapped exactly. No new external effects. Legacy fallback stays authoritative when conversion would lose data. |
| **F01–F35** — ongoing proof | Add auditable per-route/persona/state witnesses throughout rather than a screenshot phase at the end. Unit/contract, component fixtures, real renderer/candidate, raw HTTP/initial markup/hydrated access, and Node/Worker runtime checks are separate. Record pass, fail, not verified or approved exception with exact scope; no exception for privacy, unauthorized side effect or hidden content drift. |

Workers may research in parallel and produce isolated test/diff proposals against shared contracts. Do not have competing writers on shared modules or multiple implementations of the same action/renderer. One integration owner sequences migrations and shared-file changes, reconciles conflicting findings, and sends a separate verification pass after each slice. If only one agent, run lanes in dependency order. Do not create a branch per track, prematurely introduce new SSR infrastructure or CMS, or change default branch/build integrations. Extend in batches until every route and required atom is represented, not until the first demo looks good.

### 2C. Invariants and pilot exit

- Preserve the exact stored authored values per field and the effective authored output on matched role/state/viewport/locale/fixture. Do not trim Unicode/whitespace, drop markup, relabel controls, alter selection-to-copy/membership flow, tighten length limits or choose a more attractive default. Compare semantic structure, order, assets and resolved targets separately from screenshots. Keep legal and navigational policies currently required by the repo. If a correct new component would require new public copy or a replacement asset, keep that route on its existing path and report it; do not make a silent substitute.
- No duplicate interactivity or routing: one visible authored instance is selectable or has explicitly editable internals, one set of runtime guards controls actions, repeated occurrences have unique DOM association IDs but stable template IDs. Hidden states stay addressable in editor; unauthorized data remains unavailable to that persona. Do not duplicate pages solely to handle a viewport.
- Show a deterministic undo/reload/failed save, absent/denied/stale/empty cases, no real dispatch, and controlled dynamic data changing without any editorial change. A fresh direct entry and client navigation should match. If no existing copy is available for a new failure state, use it only in a sealed synthetic test and keep the live route’s existing safe behavior.
- Any nonzero unexplained drift, missing route atom, imprecise authorization, unintended live write, missing dependency, lost draft, conflicting source, failed standard check, or unsupported adoption evidence is a stop for the affected cohort. Keep previous data/source and serving route untouched, report exact difference and smallest next proof, not an editorial cleanup commit.

**Output:** scoped local diff, source and added test locations, all 236 backlog IDs with implemented/verified/open/blocked/proposed-extension disposition and evidence, route-by-route no-drift report, candidate proof and remaining decisions. Do not equate a candidate test pass to owner approval for Phase 3 operations.

---

## Prompt 3 · Verify content preservation, rehearse failure and prepare the release decision

**Role:** You are the independent acceptance and readiness reviewer of the authorized Phase 2 editor work. This is the final active phase and is **read-only against every actual page, draft, service, and publication**. Run test harnesses, baseline comparisons and isolated rehearsals on approved synthetic/copied inputs. No saving in current production pages, candidate activation on the live site, merge, hosted preview without separate approval, content edit, deployment or public release. You deliver a recommendation and evidence, not a live rollout.

### Run the acceptance pass in this order

1. **Reconfirm the seal.** Obtain authorized current live generation and allowed private draft revisions separately. If either moved during work, keep that fact and take a newly authorized read-only snapshot; never roll it back to get a clean comparison. Record exact artifact/commit, editorial manifest digest and generation, environment/bindings, policy/fixture revision, route/audience/state, browser/device and tested behavior. Changed relevant inputs invalidate the affected evidence. Confirm no actual page or draft was mutated by tests.
2. **Prove the detector.** On an isolated copy deliberately change one Unicode character, replace explicit blank with a starter default, remove a footer/link target or metadata field, make a genuine missing route return success, and inject an unauthorized field. Each must cause the appropriate gate to fail with exact IDs and expected vs observed, not just a generic visual diff. Return fixtures to their known baseline. Never inject faults into real pages or into the candidate proposed for production.
3. **Run parity on every independent route.** Observe raw HTTP status/redirect, canonical/head/OG, first authored HTML and hydrated route with both direct entry and navigation. Compare literal and effective content, semantics, accessible names, destinations, asset versions, state copy, exact allowed audience payloads and reading order. Verify browser Back/filter/aliases and fallback role distinctions. No blanket pass for two routes sharing a renderer. Expect data timestamps and stock to change only via existing provider contracts; run deterministic comparisons with identical fixture data and separate authorized read-only provider checks.
4. **Attack fallbacks and recovery.** Broken shared shell/theme, failing optional provider, stale vs verified empty, denied or revoked role, missing historical media, incompatible renderer, stale draft conflict and lost activation receipt (isolated only). When unsupported, preserve the legacy route or compatible last-approved publication; no default seed, secret data, private draft or invented replacement as fallback. Verify older layout recovery leaves unrelated newer draft, current stock and Discord settings intact. Rehearse exact candidate, expected base, dependency impact, current publisher rights and idempotency in fixtures; preview never authorizes a write.
5. **Experience and safety gates.** Same graph outcome for drag, tap and keyboard; cancel and rejection change nothing; repeated DOM associations and portal focus remain correct; real iPhone Safari/VoiceOver where required is not equivalent to emulation; forced colors/reduced motion/high zoom; compare matched cold/warm and sustained-drag metrics. Revoke a role and exercise browser Back/Forward with a synthetic canary in API/DOM/assets/accessibility tree; zero unauthorized bytes or visible stale private data. Count actual protected actions: zero for denied, revoked, cancelled or preview; one for an eligible isolated synthetic success; zero outbound production writes/messages throughout.

### Readiness, boundaries and results

- Read and respect current repo guidance. Historical CI at audited baseline used Node 24, npm and frozen Bun lanes; verify current tooling and lockfile policy. Run applicable current project checks locally: lint/typecheck, unit and editor integration tests, build, lockfile consistency for dependency changes, Worker dry-run and Node wrapper checks where safe and allowed. Review actual connection triggers before any future preview or push; a passing PR does not prove runtime isolation or authorize deployment. Keep protected snapshots/credentials out of signed or public artifacts.
- Zero unexplained existing authored-value or semantic differences, zero synthetic content in current pages, zero unverified required routes/states/device or privacy loops, zero unintended messages/commands/delivery and a compatible independent recovery path. Missing proof is **not verified**, not a pass. If exact parity is impossible, preserve old source/active renderer and block affected dependency cohort. Do not release partially changed text as a workaround.
- Return: baseline/candidate receipt, comparison and failure diff by route and atom, full backlog dispositions, workflows tested with specific evidence, still-unverified owner/platform decisions, rollback rehearsal result and confirmation that actual page contents/drafts/protected services were unchanged. Do not ask for release approval on a candidate with blockers.
- Passing this phase means **ready for owner review**. An optional hosted preview, merge, release/activation and deployment each require explicit, separate authorization naming the actual target and reviewed candidate. They are outside the three active phases. Do not treat this prompt, a branch, the GitHub Ideas post, a passing fixture, or a desire to plan the eventual launch as any of those approvals.

---

# EF Limited Watcher · One-run implementation brief and agent-to-agent handoff

**Use only after Chase says to begin implementation.** This is an addendum to the three phase prompts, not a fourth phase, a rollout permission, or an instruction to launch either service. The implementation may rearrange the new editor and its synthetic examples. **The current site’s authored content must go into the new structure unchanged.** Every authorized phase uses the [Ideas discussion index](https://github.com/itschase/ef-limited/discussions/153#discussioncomment-20433651), the individual A01–G29 proposals, and the three prompts in order.

## First agent: use the run on work that leaves the repo in a better, verifiable state

If the owner authorizes the complete local scope in one run, don’t stop just to ask between ordinary local checklists. Proceed from the audited baseline to the smallest complete slice and extend only while the checks remain green. Pause for real blockers, unavailable authority, or planned steps requiring new permission. A cloud IDE’s temporary copy, lockfiles or browser mock are not proof that a Worker or the signed-in site works.

### Copy-ready kickoff for the first authorized run

> Work on `itschase/ef-limited` using the three phase prompts and indexed Ideas plan as requirements. Confirm the exact repository, current base, and what the owner has authorized in this session. If implementation has not been authorized, do Phase 1 read-only and stop after its evidence. If local implementation and isolated rehearsal have been authorized, run the phases in order and complete as much verifiable work as the session permits. Do not wait between ordinary local gates that pass; stop only for an unresolved decision, missing authority, an unsafe boundary or a failing required check. The primary outcome is a lossless current-page migration slice and a separate synthetic editing demonstration, not a preset redesign. Preserve all actual page text/content, links, media, order, relevant metadata and fallback behavior. At any checkpoint with time remaining, extend only by verified dependency cohorts; do not open disconnected half-work across the site to increase counts. Produce the portable receipt and identify the smallest remaining task. No website publish, hosted preview, migration of live state, merge, production configuration, real service dispatch or deployment is authorized by this prompt. If this environment cannot run an existing runtime or required test, say so and hand off the gap rather than replacing the runtime or calling it verified.

| Priority | Work to do, in order | Checkpoint worth handing off |
| --- | --- | --- |
| **0. Pin and seal** | Read current repo instructions/branch and clean/dirty state. Identify current code, deployed revision and active publication separately. Generate read-only route × state × audience × element mappings, exact authored values and binding/fallback contracts. | Route and atom ledgers; live and draft baselines separate; fixture provenance; first unknown or discrepancy listed without “fixing” its wording. |
| **1. Build one lossless adapter, not a site of demos** | Aim at actual Home repeat and History detail with a shared navigation dependency, plus a bounded Server Settings denial/read-only test. Convert existing captions, links, styles and state content to regular editable atoms from their authentic source. Preserve default look. Adopt or reject a possible editor only with the same hard tests. | Existing-page candidate shows original content in original order and state under matched fixtures; a separate synthetic demo proves six items, new nested props, named-container styles, empty/failure slots and move/undo. |
| **2. Prove a real owner workflow** | Show keyboard/tap/drag produce the same atomic move; structured text moves preserve data and anchors; one local override doesn't alter global template. Add read-only current provider/authority checks where approved and time permits. | Small deterministic suite with negative controls that fail on a changed literal, fake empty default, unauthorized field or live write. No new whole-repo abstraction just to pass the slice. |
| **3. Extend tested work by dependency cohort** | Extend coverage into additional independent pages and states if the core is sound and you have time. Prioritize unchanged legal/shell/access, mandatory fallbacks and handling true direct routes. Advisory backlog items are scoped by capability and evidence, not by count. | One route writer per cohort; migrated/pending/blocked states clearly marked; default route/render remains unchanged for any unproved cohort. |
| **4. Local readiness rehearsal** | If Phase 3 is authorized in this run, test offline recovery, stale receipts, known-good restore, current permissions and freshness while synthetic stock changes. Validate packaging and no external effects. | Exact candidate and baseline receipts, failure evidence, protected files unchanged, proposed first next task. No activation, merge, cloud share, API deploy or production write. |

**When time is tight:** leave the smallest coherent buildable slice, not dozens of half-wired route conversions. Keep working independently on fixture/tests and source ownership when one provider or current baseline is unavailable. Do not shorten coverage by skipping the unknown: mark “not verified” and keep existing fallback authoritative. Complete means the mechanism and its negative tests, not a screenshot or the presence of a component name.

## Moving between environments without squashing the real project

- **Start from an exact repository baseline.** Google’s [AI Studio Build documentation](https://ai.google.dev/gemini-api/docs/aistudio-build-mode) describes GitHub import and ZIP export. If that is the first environment, import an owner-approved source snapshot or use an isolated scratch copy. Do not enable publish/deploy/sync or push to a branch connected to production just to transfer files. Confirm the actual build environment's capabilities; do not let it regenerate EF in a different framework or trade away the Worker/Node compatibility boundary.
- **Export deliberately.** Prefer a reviewable text diff or a source-only snapshot that the receiving agent can compare against pinned source. If using ZIP export, identify the exact snapshot and verify it actually contains the listed changed files. Treat shell commands and code supplied by any environment as untrusted until reviewed. Exclude credentials, environment files, auth state, private production exports, unreviewed binaries, caches, generated dependencies and run-on-open hooks. No real private draft snapshots leave the authorized system.
- **Leave one receipt.** Baseline commit and target worktree; candidate commit or exact patch digest; all changed/add/delete files with before/after digests and reason; lockfile/runtime configuration deltas; approved synthetic fixture versions; commands run and exact pass/fail/not-verified outcomes; candidate/route/audience/fixture evidence and checked gates; backlog IDs touched, the ones held and the reason; current restore/legacy pointer disposition; one smallest next test and branch restrictions. Be explicit about unstaged/untracked inputs. An unchanged HEAD does not prove an unchanged tree.
- **Receiving agent takes over, not starts over.** When the owner is ready to hand off, verify the repository and baseline independently. Compare the actual tree or patch and re-run the smallest no-content-drift and authorization fixture before applying or extending anything. Use an applicability check or a structured file comparison, not a forced patch onto a dirty or different base. Resolve overlaps with the owner or integrate from a clean authorized copy; preserve unrelated work. Evidence from a different tree, role policy, fixture revision or runtime is stale until rechecked. Continue on the same authorized development track; no new branch by default.
- **Stop at authority changes.** Hosted review, merge, release publication and production deployment each require separate explicit authorization. Approval to open the editor project, use a local fixture, or hand a patch to another agent authorizes none of those things.

## First message to give the receiving agent

> Continue the EF Limited Pages Editor overhaul on the exact candidate in the handoff receipt. Do not reconstruct it from screenshots or redo work already verified. Read the owner’s three phase prompts and the Ideas index; existing page text, links, content, media, visible/hidden scope, metadata and fallback wording are sealed. Independently compare the reviewed baseline to the current checkout and verify the candidate diff and smallest relevant tests before editing. Report what is actually reproducible, what is not verified, and the first remaining blocker by route and requirement ID. Preserve live stock/roles and independent draft state. Only continue within the owner-approved local scope on the one authorized development branch. Do not launch a hosted preview, merge, activate live content or deploy without separate permission.
