# Pages Studio migration progress

## 2026-12-16, first handoff (R01 in progress)

- Codex Astra High turn 01a27d5d-0fee-7852-a267-acd3a6d23fb4 ended with a usage-limit error. No commit beyond 45ef0012b19c1988773d00738f71c0327f9bff07 was present in its checkout. The original checkout and all its uncommitted files were preserved.
- Isolated candidate: pages-studio-takeover-20261216, branch dot/pages-studio-takeover-20261216, same pinned baseline. Imported only an inspected snapshot of 11 tracked paths and 8 explicitly selected untracked files; tracked patch SHA-256 C07C6C05342F8663824B9C7A3F7CCC19314BC2983BE593658ED27751EBF95D4C. No branch push or production action.
- Code present but unverified: native Home order/visibility projection helpers and editor UI; schedule/status instance controls and display; vehicle badge/metadata slot controls shared with History. No whole-route migrated claim. Preserve published native defaults and prove real public renderer consumes the projection, including active-vs-draft and guest-vs-member state.
- Evidence present from Codex checkpoint: dependency/lock checks reported passed, a 240-case original card digest recorded. Independently check those on exact source; browser/public migration gates not done. R01 witness currently has a JS quoting error on the fixture description. Correct witness before executing; create baseline seal only from pristine source. Compare imported candidate separately, never regenerate a baseline from it.
- R01 started: inspected source/projection, created isolated candidate, began a clean Node 24 install and lint in that candidate. R02–R24 unverified; R25–R28 gated. No numbered run completed at handoff. Last verified preview SHA 45ef0012b19c1988773d00738f71c0327f9bff07.

## 2026-12-16, first engineering pass

- Fixed the missing section-layout command, mounted its inspector on Home, and connected the validated order/hide settings through isolated publication and native rendering. Added publish-impact classification and a save-before-publish witness. Fixed reset so authored vehicle count does not leave the generic collection at the old override.
- Lint passed after these source fixes. Focused tests: 11/11 covering order, preserve-copy, synthetic fail-closed, count reset, monitoring variants, and isolated publish. Earlier complete integrated build passed with 371 app + 4 lock tests; rerun on final candidate before integration.
- Home guest parity witness passed across graphless pristine vs unchanged migrated at 375/768/1280 CSS px. All three structural/text/font/geometry receipts matched exactly, with three cards and measured glyph width 622.0797729492188. Baseline/candidate receipts outside source: ef-home-baseline-45ef001.json / ef-home-candidate-r01.json at the planning-worktree parent. These are offline fixture results, not member or authenticated production proof.
- R01 partial: exact guest fixture verified; broader routes, member behavior, and session recovery not yet covered. Review concerns: telemetry visibility can suppress relocated cards, listings removal relocates adjacent placements to the end, unusual legacy order with omitted hero needs a parity fixture, History unknown status detail conflicts remain. Keep unpublished while outstanding.

### Verified since the initial handoff

- Studio browser witness passed: the Home layout inspector opens, hiding Recent releases removes cards from the native editor iframe, and Undo restores the cards. Existing hero, schedule-label, and media-fit controls also passed. No external requests or writes were issued by the witness.
- Local public browser accepted explicit projected edits: count 3 to 6 with six synthetic records, status badge moved outside images, and Scheduled Store Check moved independently after listings while Store Monitoring stayed at its original placement. No guest price request or write. Unchanged fixture still matched exact receipts at all three widths.
- These passes verify this Home slice only. Scope still partial for R01 and the overall plan. Next: preserve odd legacy Home ordering and missing states with additional fixtures; prove draft save/reopen/rollback together with browser acceptance, then continue the next route. Never count the local published projection as production deployment.

Final verification on checkpoint 3b7602e1137d453e3854788e75c245b6c711dda9: lint, 372 application tests, 4 lockfile tests, and production build all passed locally. Keep the candidate on its isolated branch while the remaining parity and recovery cases are unverified. Preview remains 45ef001 and production has not been touched.

## 2026-12-16, 01:28 EST scheduled continuation

- Verified saved Home order/visibility after an actual local state reopen, isolated publish, and rollback with a second draft still intact. State uses the real publication handlers and local in-memory storage.
- Preserved pre-migration telemetry arrangement for untouched graphs with omitted hero or disabled card wrappers. Browser receipts matched exactly for normal and omitted-hero Home at 375, 768, and 1280 CSS px. Three intentionally altered receipts fail (missing card, added curly punctuation, restored hidden invite). Member fixture showed one price; on same-context guest reload it disappeared with no fresh price fetch. Intentional six-card/badge/monitoring projection still passes.
- Added actual Worker HTML/HEAD and API authority tests: redirect canonical/alias, 401 vs 403 separation, private visibility, shell-only History and settings, exact History lookup/404, same local member price, and protected public projection. 14 focused tests and lint passed. Cold archive bootstrap attempted network in one empty fixture; network guard blocked every attempt, and final fixture seeds known existing records separately.
- Added route authority register and runnable source inventory: 27 routes, 305 document nodes, 7 shell nodes. Minimal shell has a missing footer root and a key/identity mismatch. This is a migration gap; do not assume a broken live footer or restore it inadvertently. No production or preview changes.
- R01 still partial. Next: candidate History card slot and missing gallery browser witness with guest/member, audited minimal error shell and complete semantic-instance ledger across remaining families.

Additional evidence from this checkpoint:
- Isolated candidate History browser passed at 375 and 1280 CSS px: graphless versus untouched migrated candidate matches guest sign-in gate, member price/list, exact detail without images, and a missing ID. Edited status badge moved on the member browse card and Back restored query, filter, and page. This compares both modes of the same candidate, not an independent deployed screenshot or authenticated production access.
- Real in-memory Home publication test now commits monitoring instance placement, six-card count and badge placement together, with normal legacy pages/hero unchanged; rollback restores the old public projection. Passed.
- Full application and lockfile tests plus production bundle exited successfully at 38fbab5. Post-checkpoint changes are test witnesses and ledger only. Next continue independent pre-takeover vs candidate History (including unknown stock/stale/archive) and then Features route coverage; the R01 per-component owner register still needs verification.

Replayed read-only Features live-to-loopback parity on 25c58f7 at 1440 and 375 CSS px. Thirty headings and ten sections, native tabs In Stock / Sold Out / Live Widget, gallery next-angle signatures, links and controls all matched; zero heading bound differences and no unexpected API reads. This is unchanged visitor parity, not proof of full Features editability. Final lint passed. No connected writes, push, or deploy.
