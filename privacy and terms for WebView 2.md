# EF Limited Presence for Windows — Privacy and Terms

**Applies to:** the optional Windows application and its in-app storefront browser. The Everfall Limited Watcher website and Discord bot are covered by their own policies.

## Privacy

The app checks the two supported Everfall/Tebex storefronts directly from this PC. Verified listing IDs, check times, and the last confirmed stock state are saved locally in the application's `Data` folder. They are not uploaded to Everfall Limited Watcher or a Cloudflare Worker.

When a storefront blocks an automatic check, EF Limited Presence can open that storefront in Microsoft Edge WebView2 for background verification or your review. WebView2 may store storefront cookies, site storage, and cached files in the application's local `Data\StoreBrowser` profile. The app does not upload browser cookies, site storage, challenge-page HTML, or verified scan results to Everfall Limited Watcher. Store requests and WebView2 traffic go directly to the storefront and Cloudflare.

The Discord bot token is encrypted for your Windows account with DPAPI and sent directly to Discord to connect the bot. When enabled, personal Discord activity is sent to Discord using its desktop IPC interface; bot activity is sent over the Discord Gateway. The app also checks public GitHub Releases for Windows updates and downloads verified release assets directly from GitHub. Notification preferences and custom activity layouts are stored locally.

Use **Clear store browser data** in the in-app browser to clear WebView2 site data, cookies, and disk cache. Removing the application's `Data` folder also removes the local stock snapshot, preferences, and encrypted credentials.

## Terms

The app checks public storefront pages and may open them in WebView2 so you can complete a challenge. It does not bypass or guarantee completion of Cloudflare or other storefront access controls. Use of the storefront and Cloudflare through the app remains subject to their applicable terms and policies.

Verified scan results are informational. They do not reserve stock or guarantee that a listing is current or available for purchase. Confirm availability and purchase terms directly with the storefront.
