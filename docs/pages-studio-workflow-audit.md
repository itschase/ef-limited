# Pages Studio workflow audit

This pass reviewed authoring and preview behavior after the native-page rollout. It does not change the production site, publish page content, or change sign-in and release-note rules.

## Corrected in this preview batch

- **Experimental composition is not a visitor preview.** A persistent label marks it as a structural model. **Return to native preview** resets the model or simulated state where a native view exists. The publish prompt now distinguishes supported appearance fields from experimental composition.
- **The editor no longer loses the page on reload or when using Back to Studio.** The deep link contains only a known route key and, for a selected vehicle, a validated package identifier. An explicitly malformed saved vehicle link never substitutes the first real vehicle.
- **Home no longer uses the logged-in editor's navigation for a guest preview.** It uses the signed-out shell, selected graph presentation, and public creator profile. Actual permissions do not change.
- **Features comparison reuses the selected artwork query result.** It no longer looks it up under a second, potentially different publication version. Refreshed browser witnesses now test native About without the retired toggle.

## Next, in this order

| Priority | Finding | Suggested verification |
| --- | --- | --- |
| 1 | A generic graph edit can be saved on a built-in route even when the native site will ignore that field. A route-level warning helps, but the individual control still needs a clear result. | Label fields as **Publishes here**, **Preview only**, or **Manage elsewhere** at the point of editing. In publication review, list saved graph changes excluded from the public projection. Test with one real native edit and one unsupported structural edit in the same draft. |
| 2 | Native Home and Features now share the public read-state rules. Home uses only the canonical archive response, distinguishes fresh failure from failed refresh, and retains the saved-archive notice. Features preserves its existing no-data fallback. | The loopback read-state witness holds requests, supplies failures and saved archive data, and checks that Home Retry only reads the public archive. Local validation does not deploy a Worker or publish a draft. |
| 3 | The visitor route, Studio canvas, Compare and saved tab now use the same custom-page body and public/minimal shell rules. Real release bindings use guest-safe fields; disabled and restricted routes cannot reappear through legacy content. | Rehearse the live renderer locally at phone and desktop widths, including bound records, saved-only copy, untouched legacy pages and access boundaries. Explicit audience/state simulations remain separate. |
| 4 | Opening Studio prefetches Home, Features artwork and public profile data even when reviewing unrelated routes. | Measure requests by route before moving the nonessential reads behind route selection; retain cached results when moving between pages. |

The earlier local publish/rollback rehearsal confirmed that saving a draft leaves the live pages alone, and that restoring a prior revision preserves a newer draft. Neither that rehearsal nor this audit substitutes for a real signed-in production walkthrough or a deliberate visual check after publishing authored page changes.
