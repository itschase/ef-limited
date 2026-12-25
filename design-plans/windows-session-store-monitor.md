# Windows session store monitoring plan

## Goal

Move the automated Everfall store check from the repeatedly challenged hosted Scrapling run to an optional scan performed by EF Limited Presence on the Windows PC. Keep the existing Worker release queue, listing history, validation, Discord announcements, and website status as the single ingestion and reporting path.

## User experience

- On the first launch of the updated app, show a one-time Windows prompt explaining that the app can check the selected store every five minutes while EF Limited Presence is running, and send the scan result to Everfall Limited Watcher.
- Ask: “Turn on store checks on this PC?” Buttons: **Turn on** and **Not now**. Turn on enables the local preference and opens/shows the monitoring status in the app. Not now leaves it off. Do not repeat this prompt after either answer; the user can change the preference later from Settings and the tray menu.
- Add a clear Settings/tray switch, a last-check time, and a human-readable result (verified, Cloudflare challenge, blocked/HTTP status, or network error). Include “Check now”. A scan failure must not be displayed as a successful check.
- Keep monitoring off on fresh installs and upgraded installs until the user opts in. The app's local choice is the only enable switch; the Worker validates the paired app key, selected domain, payload, and request interval.
- Domain is read from the existing admin-selected Scrapling store domain (`store.everfallcommunity.com` or `everfall.tebex.io`). The Windows app does not silently choose or override it.

## Scan flow

1. When enabled and paired, app obtains signed monitor configuration from the Worker, including whether Windows scans are accepted and the selected allowlisted domain.
2. Every five minutes while the app is running, fetch the selected category with a normal request from the user's PC. Parse category listings and each listing's available metadata and images using the same fields as the current Scrapling payload. Restrict requests and accepted URLs to the two configured Tebex domains.
3. Treat a result as authoritative only when the category and required listing requests succeed and parsing completes. A challenge page, 403/429, partial response, parse failure, or network error is diagnostic and non-authoritative. Never infer sellouts from these results.
4. Submit the result over a new HMAC-signed Windows app endpoint. Reuse the existing Worker normalization, release queue, listing history, and announcement flow. Add `windows-app` as an explicit source so status/history shows where a check came from.
5. Worker enforces the admin acceptance setting and minimum five-minute interval, validates payload limits and scan identity, and returns an explicit accepted/rejected result. The app reports the response and retries only transient delivery failures with bounded backoff.
6. Preserve the Scrapling workflow as-is for now. This app path is an additional monitoring source and must not quietly switch or remove the existing mechanism.

## Access and limits

- Use the app's existing paired HMAC key with a path-specific signature. Do not expose `CRON_SECRET` or the Discord bot token to the scan endpoint.
- App opt-in is required. The Worker enforces signed authentication, selected-domain validation, and a five-minute scheduled acceptance limit with a shorter manual-check limit.
- No Turnstile solver, stealth/fingerprint spoofing, proxy rotation, cookie/profile copying, or Cloudflare challenge bypass. Running from a user's PC may help when the normal store page is accessible there, but it cannot guarantee access or prevent a 403. Surface that outcome clearly and keep prior verified history.
- Use the selected public category and package pages; do not call Tebex private APIs or require storefront-owner access.

## Delivery and safety

- Build a new stable Windows version and publish its versioned ZIP/checksum through the repository's existing GitHub Releases auto-update channel. Do not copy files into or replace the app currently installed on the user's PC; its updater performs the installation and preserves its `Data` folder.
- Add focused coverage for first-run prompt persistence, opt-in/off behavior, domain selection, signature scoping, disabled Worker rejection, interval enforcement, challenge/non-authoritative preservation, successful queue ingestion, and scan status presentation.
- Update Windows app docs, privacy/terms disclosures, engineering changelog, and generated member release notes. Verify the complete ZIP contents and updater digest before publishing.

## Upstream Scrapling check

The latest upstream release checked for this plan was Scrapling v0.5.4. No version update identified a fix for the observed managed Turnstile challenge and 403 loop. Keep the current Scrapling version until upstream release notes or a reproducible repository issue show a concrete relevant fix.
