# Native About, Terms and Privacy parity

Studio's default About, Terms and Privacy views use the public site shell and existing page components rather than the experimental document rendering. Compare uses the active publication or saved draft on one side and the working draft on the other. The editor-only saved preview opens the same native page in its own tab using saved content.

- The existing text, policy dates, links, contact cards, footer and configured visibility are preserved; the layout inspector is not a content rewrite.
- The isolated frame shows the public creator profile from the anonymous session response. Only the configured public site and creator data enter the read-only preview. The existing official Discord profile images load anonymously without a referrer; other remote images are blocked. Link actions and sign-in are disabled; selecting contact email remains a local browser action.
- The optional experimental composition remains available to test document structure; it is not the public layout.
- `docs/ideas153/editorial-live-preview-parity.cjs` compares current public output against local replay at 1440px and 375px. The Studio lane uses local fixtures; it does not sign in to production, publish pages, or modify production data.
