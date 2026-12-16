# EF Limited Pages Studio · 24-run engineering plan

**Baseline:** production commit `88818bd`; preview starts from `1d88974`. Read-only Brave inspection showed the Studio tab was in **Experimental composition / Loading**, while its separate saved preview used native layouts. Live and saved headings were both 48px at the same viewport, but the live page included the Google Fonts stylesheet and the isolated preview did not. A matching CSS family label does not establish that the same face loaded. The experimental canvas reported 36px, 40px line height at its narrower actual viewport. Treat these as separate bugs to measure. The Home reference includes two distinct monitoring cards (Scheduled Store Check and Store Monitoring), followed by community and release sections. Port them without changing live behavior or the current copy.

## Execution rules
- Run in order of dependency, with parallel independent lanes when useful. Use separate worktrees, one serial integrator and one browser witness at a time on Chase’s computer. Start from latest verified `preview`; code and tests go only there. Use no production authoring, secrets, rollout or draft changes. Signed-in Brave may be inspected read-only.
- Each brief is an implementation prompt. Check existing behavior first, deliver the fix and the acceptance evidence, and note a measured gap if a check cannot run. Never force patches around evidence. Preserve authored site copy, real public data, native shell, guest/member boundaries, existing legal language, older saved drafts and rollback compatibility.
- Append an item to `design-plans/pages-studio-12h-progress.md` with run ID, status, test/evidence, commit (if any), blocker and next work. A run is done only after its evidence passes. If a wake overlaps another batch, do not mutate the same worktree. Prefer unblocked independent work. Do not claim 24 completed merely because there were 24 wakes.
- Hard stop at **2026-12-16 12:15 PM EST (17:15 UTC)**. Pause any new implementation at the cutoff and send a short status with completed, pending, blocked and specific evidence. Deliver major findings or blockers only, not 24 repetitive notifications.

## Run briefs

### R01 · Use the same fonts in every preview

**Implement:** Trace the live font fetches and the isolated iframe CSP. Bundle the matching licensed Plus Jakarta Sans and JetBrains Mono faces locally with license notices; make one stylesheet the owner in live, canvas, Compare and saved preview. Do not relax external font CSP.

**Accept when:** At the same CSS viewport, prove loaded faces and matching computed typography plus actual text width; fail if the face silently falls back. Confirm no Google Fonts requests.

### R02 · Make native preview the honest default

**Implement:** Make the default canvas reflect the native page and visitor-facing layout; audit mode and scenario persistence. Treat compositions as a distinct editing or simulation surface, not an unmarked replacement for what publishes. Reset incompatible scenario state without dropping work.

**Accept when:** Open in a new session and restore a previous edit session. Visible mode, view state, viewport and scope agree; existing graph edits and recovery survive switching; no unsaved changes escape.

### R03 · Build a visual parity measurement suite

**Implement:** Capture public renderer, native canvas, published/draft Compare and saved preview on desktop/tablet/phone at identical CSS widths. Control fonts, animation, clock and listing fixtures. Compare shell, headings, card and section geometry; explicitly mask only viewer identity and dynamic time.

**Accept when:** Store reproducible metrics/screenshots and a readable difference report. Deliberately change a fixture font, wrapping or card gap and demonstrate a broken check.

### R04 · Share native shell layout and viewport behavior

**Implement:** Reconcile clipping, fit scaling, actual-width controls, sticky chrome, container queries and breakpoint reporting. Share native header/footer and legal links while keeping sign-in, outbound links and production actions disabled in private preview.

**Accept when:** Keyboard and pointer use at 375/768/1280; measured content widths, chrome gaps and sticky position agree for default guest views. No protected request or navigation from the canvas.

### R05 · Make monitoring portable without changing its feed

**Implement:** Extract the existing Home cadence and status cards into reusable native display modules with typed presentation inputs and the canonical read-only heartbeat. Give each an independent stable identity, preserve legacy fallback and never route module settings to operational schedule or status.

**Accept when:** Existing Home layout is preserved; isolated modules show real healthy/stale/pending data using the same fixture. Saving appearance makes no monitoring write.

### R06 · Add monitoring modules to the insert library

**Implement:** Expose Store Monitoring, Scheduled Store Check and any justified stat group as discoverable blocks. Enable drag into validated document containers plus keyboard/menu insertion. Replace only the applicable static owner when migrations or opt-in bindings request it; avoid duplicates.

**Accept when:** Insert into two legal pages, reorder with pointer and keyboard, inspect target slots, undo and save/reopen. No duplicate module in a migrated Home draft.

### R07 · Give each placed monitoring module its own controls

**Implement:** Add controls for icon, text, time format, density, alignment, status labels, optional supporting facts, and desktop/mobile appearance using the site's existing design primitives. Do not let style settings simulate health or change global check cadence.

**Accept when:** Two instances on one page can differ independently, persist after reopen and reset to inherited defaults; toggled fields are absent from DOM and keyboard order.

### R08 · Make monitoring states and history honest

**Implement:** Wire loading, verified, stale/archive, unknown and unavailable rendering through shared selectors. Control per-state templates without inventing timestamps, counts or healthy status. Link supported diagnostic readouts without exposing admin endpoints.

**Accept when:** Force timeouts and old heartbeat timestamps in loopback. Screens match live, old last-known values retain a label, retries are GET only, rows never show fake inventory.

### R09 · Compose Home's full hero without sacrificing the native look

**Implement:** Represent the real heading, line break, animation wrapper, copy, decorative background and CTA slots as authorable native components. Default migration maps current structure and removes any demo-only substitute from native mode.

**Accept when:** Match baseline word wrapping, mobile CTA spacing, focus order and reduced motion. Moving a CTA edits the real slot while legacy data still works.

### R10 · Make Home’s real section order and placements editable

**Implement:** Map community, highlights, release section and commands to the same native render plan used in preview and publish. Add safe move/duplicate/hide controls using explicit defaults, with clear disabled/unsupported destinations.

**Accept when:** Reorder permitted sections and move an eligible monitoring module; action updates outline and canvas once. Existing sites with no new graph overrides render unchanged.

### R11 · Make native release-card sections flexible

**Implement:** Support count limits, grid/carousel behavior, empty/loading/stale, media ratio and bound fields through real collection settings; make obvious which choices apply to card vs whole collection. Keep guest-safe projection and no invented releases.

**Accept when:** Three-current-card baseline is identical. Compare 1/3/6 display counts on desktop/mobile and no member price in anonymous HTML, DOM or API state.

### R12 · Improve reusable vehicle-card templates and gallery behavior

**Implement:** Expose native card header, ID, availability, carousel, thumbnail strip, metadata and store/link affordances with validated slots. Preserve meaningful alt text, keyboard gallery controls and correct stock when the archive is stale.

**Accept when:** Change two card variants, compare desktop and phone, exhaust gallery next/previous paths and verify fallback media without route/publish mutations.

### R13 · Make Features panels fully native and reorderable

**Implement:** Map metadata, gallery, widget and archive panes to editable native regions with true tab selection and existing copy. Remove mismatched fake controls from native mode and reflect all artwork placeholders correctly.

**Accept when:** Live versus authorable tab content, order, keyboard behavior and initial media are equal; draft settings don't alter Discord or widget output until intentionally published.

### R14 · Unify widget and Discord embed appearance previews

**Implement:** Separate artwork, public status, templates and preview-only decoration. Share the same asset/stock/media rules among Features, Studio and server-manager widget setup surfaces where safe.

**Accept when:** In-stock, sold-out and no-artwork cases match the current public semantics. No Discord sends, real server settings writes, or external tracking in preview.

### R15 · Bring History search/filter/list handling into native editor parity

**Implement:** Preserve filters, pagination, result counts, access messaging and async states with authorable placements over shared runtime behavior. Simulate authorized roles with synthetic data only when needed.

**Accept when:** Compare ready, empty, failed and access-denied cases; keyboard retains focus after filters change; never request protected listings for guests.

### R16 · Make vehicle-detail page parts portable

**Implement:** Give gallery, specs and metadata, availability, chronology and external link sections responsive containers and per-section controls that preserve real loading and missing states.

**Accept when:** Verify one public fixture and one permitted detail fixture at 375 and 1280, with accessible gallery, stable IDs and no restricted price leakage.

### R17 · Unify About, policies and native error pages without editing the copy

**Implement:** Make wrappers and anchors authorable while preserving protected legal wording, creator contact selection behavior, 403/404/503 semantics and safe links. Lock content mutations only where legally required, not layout.

**Accept when:** Compare exact approved copy plus same-width contact layouts, click-to-select, keyboard focus and status codes; local rehearsal only for legal publication.

### R18 · Close custom-page layout, binding and fallback gaps

**Implement:** Extend coverage of public/minimal/blank chrome, route identity, preview-only actions, legacy fallback and authored collection templates. Avoid resurrecting content through aliases or mismatched revisions.

**Accept when:** Exercise custom graphs with bound records, graphless real sections, private/disabled aliases, protected fields, absent media and unsaved vs saved copies.

### R19 · Make Changelog and user landing states predictable

**Implement:** Preserve the native member-only Changelog, loading/retry/empty and permitted rendering; align editable layout without allowing the public preview to request or cache membership-only data.

**Accept when:** Render Guest and authorized fixtures before and after logout; inspect no private fetch or leaked entries in guest DOM and prove Retry stays read-only.

### R20 · Make drag, selection and undo precise

**Implement:** Fix canvas and outline hit-testing around nested slots, auto-scroll, invalid targets, reorder feedback, selection synchronization and keyboard command discoverability. Maintain atomic move/undo semantics.

**Accept when:** Reorder a real monitoring module and a nested CTA with touch/pointer/keyboard, no orphaned nodes, focus jumps, or surprise writes; confirm redo and reload.

### R21 · Make style and breakpoint ownership obvious

**Implement:** Improve token/override controls, inheritance reset, reusable variants and comparison across breakpoints. Limit custom overrides to supported native controls and annotate any composition-only styling instead of silently accepting it.

**Accept when:** Demonstrate inherited vs instance settings, responsive reset, contrast and focus at desktop/phone. Preview review and publication behavior agree.

### R22 · Give save and publish a truthful impact report

**Implement:** Show native changes, draft-only differences, missing/unsupported fields, active-vs-saved provenance and last save conflicts. Cover interrupted saves, recovery and a normal rollback with fixture data only.

**Accept when:** Run local save, reload, compare, test publication, and restore previous revision while retaining a newer draft. Zero production writes and no content values in diagnostic metadata.

### R23 · Reduce request and rendering cost without hiding differences

**Implement:** Measure unrelated route prefetch, repeated asset loads, font loading, resize/drag loops, and Compare frame churn. Add scoped caching/lazy reads or cleaner observers only where measured.

**Accept when:** Compare before/after request count and timings under slow loads. Native layout, isolation, freshness and accessible drag still pass; no background private reads.

### R24 · Run full visual, accessibility and release rehearsal

**Implement:** Check cross-route desktop/tablet/phone evidence, exact default copy, screenshots, actual loaded fonts, portable modules, read-only guards, browser regressions and rollback readiness. Gather known limitations and an honest handoff.

**Accept when:** Publish a final scorecard with completed versus blocked run IDs, diffs, tests and rollback path. Do not deploy production or publish drafts as part of this run.
