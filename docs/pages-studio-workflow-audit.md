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
| 2 | Home and Features were verified in loaded states. Studio still needs a dedicated slow or unavailable source rehearsal; Home can fall back to a different listing response and the frames do not consistently show the native loading/failure state. | Feed both from their canonical read models, hold requests to verify skeletons, inject failures and saved-archive fixtures, and exercise safe Retry without production mutations. |
| 3 | A saved custom-page preview is rendered through the generic graph path; live custom pages take their own shell path. The standalone reference does not receive the same collection records as the Studio canvas. | Use one authorized fixture with a bound collection, compare a normal custom page, saved tab and live renderer, then cover suppressed content for disabled or restricted routes. |
| 4 | Opening Studio prefetches Home, Features artwork and public profile data even when reviewing unrelated routes. | Measure requests by route before moving the nonessential reads behind route selection; retain cached results when moving between pages. |

The earlier local publish/rollback rehearsal confirmed that saving a draft leaves the live pages alone, and that restoring a prior revision preserves a newer draft. Neither that rehearsal nor this audit substitutes for a real signed-in production walkthrough or a deliberate visual check after publishing authored page changes.
