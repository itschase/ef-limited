# Native Home: exact baseline and editor controls

This changes authoring on the preview branch only. No Cloudflare deployment or live page publication.

## What Studio edits

- **Hero:** existing badge treatment and text (only when that badge is already visible), heading size and weight, alignment, spacing, gradient, and highlight color. The renderer remains the existing AnimatedHero. Rotating messages, their timing, and CTA destinations still use the existing Home settings.
- **Monitoring:** existing layout, title, scheduled-check label, and status labels. Studio reads the same public heartbeat used by Home, so it shows the actual status and timestamps instead of filling the gap with simulated counters. A style or label change does not schedule checks or change their timing, status, or source.
- **Recent releases:** opt-in image fit, card spacing and surface, in addition to the existing count, section copy and field visibility controls. The same native cards, desktop grid, mobile swipe carousel, archive, gallery and inspection actions remain in place. The Home template cannot restyle cards on unrelated routes.

## Evidence

- Chromium at 1440px and 375px compared live and local native Home against the same public fixture: matching measured hero typography and geometry, monitoring copy and section position, and geometry of the first three release covers. The Studio native canvas also matched after accounting for the explicitly selected desktop viewport width. Remote imagery was substituted in the local fixture; this is not pixel-by-pixel artwork verification.
- The browser witness changed hero type size, a monitoring label, and card image fit; default copy was unchanged, and Undo restored the card appearance. No writes were sent.
- A publication fixture proved that these overrides stay private on save, apply only after activation, keep the underlying Home pages and hero configuration unchanged, and roll back.
- The opt-in experimental composition is not a live rendering. Its typography, missing monitoring copy, and stacked mobile cards are still different. Do not use that renderer for a cutover.
