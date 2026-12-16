# Studio publication impact

Studio distinguishes three kinds of controls: **Applies on publish** for supported native fields, draft-only composition controls on built-in pages, and controls managed outside Studio (such as release notes). Custom pages use their own published graph, subject to visibility and access rules.

**Review & publish** shows a separate read-only impact summary for saved Studio edits. It compares the active graph (or a migrated baseline) and the saved graph against the actual public projection and known native presentation adapters. It lists:

- **Live fields:** differences that reach the checked public projection. This is not a screenshot diff.
- **Draft only:** differences the checked native page does not consume or which the public projection removes.
- **Not verified:** structural, shared, state or route-level changes whose effect cannot be attributed confidently. Do not read this as “nothing changes.”

The summary is bounded, can be partial, and does not replace previewing the native pages. Legacy page and site settings are still in the saved field-diff review. No publish, restore, visibility or authorization rules changed. Only the authenticated editor response includes this review; it does not enter public presentation data.

Use `docs/ideas153/publication-impact-studio.cjs` for an offline browser witness. Server fixture tests exercise a mixed saved draft with both supported and ignored edits.
