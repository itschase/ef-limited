# Owner-only Pages Studio preview

The preview and live website must not share storage or session signing keys.
For the separately configured preview, bind its own D1 database and R2 bucket.
Use the approved Discord application and add only the named preview OAuth callback.
Set a freshly generated, separate 32-byte-or-stronger `EF_PREVIEW_SESSION_SECRET`
as a **preview secret**, never a Wrangler variable or repository file. It cannot
match the existing Discord OAuth client secret. Missing or invalid preview signing
configuration disables preview login/state signing and session verification.

Set `EF_OWNER_PREVIEW = "true"` and `PUBLIC_ORIGIN` to the exact HTTPS origin of
the named preview. Ensure Cloudflare Access protects that named origin, including
its OAuth callback, and confirm the owner can complete sign-in. The Worker rejects
all other request URL origins, including per-version preview URLs. That origin
check does not authenticate callers on the named hostname and does not replace
Access.

Keep `assets.run_worker_first = true` on the actual Preview deployment. Without it
Cloudflare can serve a matching static asset before executing the Worker origin
check. Do not release the Preview if the applied deployment cannot prove this
behavior. Verify unauthenticated requests are challenged on the named preview,
and that another preview hostname returns a non-cacheable 404 for an API path,
HTML, and a **real** static asset. Confirm production settings and status are
unchanged. No OAuth bot secrets, webhook destinations, or production data bindings
should be provisioned merely to run Pages Studio on a preview.
