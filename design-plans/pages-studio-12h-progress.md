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
