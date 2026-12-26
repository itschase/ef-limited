# EF Limited Presence for Windows

![Use: Run the Discord activity companion](https://img.shields.io/badge/Use-Run%20the%20Discord%20activity%20companion-176B70?style=for-the-badge&labelColor=24283B)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-6D4292?style=for-the-badge&labelColor=24283B)
![Discord: Presence companion](https://img.shields.io/badge/Discord-Presence%20companion-176B70?style=for-the-badge&labelColor=24283B&logo=discord&logoColor=white)
[![Windows: Downloads](https://img.shields.io/badge/Windows-Downloads-315CA8?style=for-the-badge&labelColor=24283B)](https://github.com/itschase/ef-limited/releases)

[Download a Windows release](https://github.com/itschase/ef-limited/releases) · [Project overview](../../README.md)

EF Limited Presence can show verified limited drops on your personal Discord profile. An optional, separate relay can also keep the EF Limited bot's profile activity in sync for the bot operator. Store checks use the selected domain configured in Store Monitoring; fresh installations enable them by default, while existing choices are preserved. The optional relay checks for activity changes every two minutes and does not need the Cloudflare Gateway Durable Object.

## Store checks on this PC

Fresh installations check the selected public store every five minutes while EF Limited Presence is open; an existing preference is kept when upgrading. The Overview has a dedicated **Store checks** box with separate on/off and **Check store now** controls. The tray menu has the same options. Scans use the domain selected on the Watcher website's Store Monitoring page and report through the existing Worker store history and release queue. A Cloudflare challenge, HTTP error, or incomplete package response is reported as blocked and does not replace verified history. Local PC scans can still be challenged.

When Cloudflare blocks a store check, the Worker checks both allowed storefront domains up to ten additional times, with a short pause between retry rounds. If neither verifies, EF Limited Presence opens the selected category in a hidden WebView2 session and scans automatically. The hidden browser closes after verified results are submitted; there is no success popup. If Cloudflare still requires human input or the automatic scan fails, a branded desktop notification offers **Review in app** to show the same browser session or **Retry background** to try again. The app does not automate CAPTCHA input or bypass challenges. Its dedicated WebView2 profile keeps store cookies and site data in this PC's local app data; they are sent only to the store or Cloudflare and never uploaded to the Watcher. Choose **Clear store browser data** in the in-app browser to remove cookies, cache, and site storage. Right-click the tray icon for the matching dark-styled app menu.

## Desktop notifications

Open **Settings → Desktop notifications** to independently enable or disable notices for the first successful Watcher website read after startup or recovery, changed store check results, Discord activity sends (personal and bot relay), and ready application updates. Repeated identical results are grouped to avoid repeated popups. Set the branded popup's display time from 3 to 60 seconds and its background transparency from 0 to 80 percent. Background store checks stay quiet on success and notify only when automatic verification needs review.

## Personal Discord drop activity

Personal Discord drop activity is on for fresh installations. **Current setup requirement:** the 1.3.12 tray starts its shared relay process only after bot setup is present, even when you only want personal activity. The two activities are separate in Discord, but a new unpaired PC cannot start personal-only mode yet. The bot operator should configure the installation privately; never share an operator token or use a personal Discord token to work around this. Updates preserve existing settings. You can switch it off from the Overview without restarting the bot connection. Select **Check now** to fetch stock immediately and see whether Discord confirmed the activity. The tray menu also offers both controls. With Discord Desktop open and activity sharing enabled, the account signed into Discord on this PC will see an activity with the fire emoji and current verified count, for example **2 NEW LIMITEDS**. The card displays the store domain and links to EF Limited Watcher and Everfall Store. The count stays visible while those drops are in stock, decreases as the store confirms sellouts, and switches to a sold-out notice for five hours by default (set **Sold-out hours** in the Activity editor) after the last verified sellout. A new drop replaces that notice. An unverified scan is not treated as a sellout. A prolonged outage hides the activity instead of displaying stale stock indefinitely.

This is a separate Discord activity, not a change to the user's custom status. Disabling the feature or quitting removes only this app's activity. No personal account token, new OAuth connection, or Developer Portal change is needed. The bot's existing activity is unaffected.

## Activity editor

Open **Activity editor** from the main window. Choose **In stock** or **Sold out** to edit, preview, or reset that layout independently. The sold-out duration persists across app restarts. Each layout saves its own buttons. Pick a type, edit Details and State, or start from a preset. The preview changes as you type; its sample count never goes to Discord. Use `{quantity}` (or `{count}`), `{store}`, `{website}`, `{fire}`, and `{watcher}`. `{limited_word}` switches between `LIMITED` and `LIMITEDS`. Store and website variables show bare domains. You can configure up to two buttons with an HTTPS URL and a label.

Use **Elapsed timer** to start the Discord clock at the oldest still-in-stock drop’s first detection or at the most recent verified check. No timer is the default. For the card text, use `{first_detected}` or `{last_checked}` for a local date and time, add `_time` for time only, or use `_utc` for a UTC date and time. Missing verified times are never replaced with sample values on Discord.

**Save and apply** stores the layout on this PC and refreshes personal Discord activity using verified stock. With no drops, it saves without showing an activity. **Reset to default** loads the original layout; save it to apply. The bot is unaffected.

## Build and open

Requires Windows with .NET Framework 4.x, Node.js 22+ under Program Files, and the Microsoft Edge WebView2 Runtime. If the runtime is missing, the in-app browser links to Microsoft's official download page. From this repository, run:

```powershell
.\desktop\windows\Build-PresenceTray.ps1 -OutputDirectory 'D:\Platforms\Windows Applications\EF Limited Presence'
```

Quit the running tray app before upgrading. Open `EF Limited Presence.exe` from the top-level directory. Its supporting files go under `Runtime`; Windows-encrypted credentials and local status go under `Data`. Keep the `Data` directory across upgrades. Do not add it, credentials, executables, or status files to Git. Windows login startup is optional: add a shortcut to the executable with the `--tray` argument to your Startup folder, or use your normal Windows startup manager. The startup argument hides the window without opening the setup prompt. Closing/minimizing hides the window; **Quit** in the tray stops only presence. While the app is open it asks Windows not to idle-sleep without keeping the display on; manual sleep, system policies and shutdown can still interrupt it.

## Package a standalone release

Run `.\desktop\windows\Package-PresenceTray.ps1 -OutputDirectory <directory>` from the checkout. The script uses a fresh staging folder, audits the expected ZIP entries (including the exact WebView2 runtime files), verifies the one-time manual-upgrade note, and writes a SHA-256 checksum file beside the archive. Upload only the ZIP and checksum to GitHub Releases; do not upload the staging folder or an already configured installation.

## Using the tray app

The main window shows Discord connection status, website activity, hands-on controls, and recent changes. The application draws its own title bars; drag the title to move a window. Closing the main window still hides it to the tray. The history view retains the latest 60 changes on this PC. It stores timestamps and a fixed event label, not credentials, activity text, IDs, or duplicate website polls.

On first launch, an unconfigured installation opens guided setup. Existing legacy installs can keep working while you choose **Finish setup**. After successful pairing, use **Settings** for connection checks, rotation, and reset. Settings never displays saved keys or bot tokens.

The relay resumes its Discord session after a temporary drop. If the child process stops unexpectedly, the tray app makes at most three local restart attempts at 5, 15 and 45 seconds. While the tray stays open, it restarts itself quietly every three hours to refresh the app. It waits if you are using a dialog or an update is in progress. History is kept on disk and saved off the window thread. A definite credential rejection or sustained outage reveals the main window once, without stealing focus or reopening setup. After retries stop, use **Restart relay** from the tray. No Cloudflare schedule or extra health requests are required.

## Windows update checks

The app automatically checks at launch, including when it reopens after the three-hour restart, and after its daily check. It applies verified updates when no dialog or other installation is in progress. **Check for updates** on the main window does the same immediately. If another dialog is busy, the app waits until you finish. No tray action is required; the updated app reopens automatically.

Only newer stable Windows releases from the official GitHub repository are eligible. The updater verifies the ZIP against its GitHub SHA-256 digest, checks the archive, and keeps a rollback copy. It does not change your credentials or history. If verification fails, the current version keeps running. Because 1.3.21 adds WebView2 files to the verified package, users upgrading from 1.3.20 must install the official ZIP manually once; later releases update automatically. Keep the existing `Data` directory. Installed binaries that still use the old repository API URL may reject GitHub's rename redirect; download the official ZIP manually in that case as well. The published 1.3.12 build uses the permanent GitHub repository ID without relaxing download checks.

## Pair this website

1. Open **Setup** in the app or tray menu. In a new installation, provide the existing EF Limited **Discord bot token** from your secure store. In an upgraded installation, leave the field blank to reuse the saved bot token. The bot token is only sent to Discord.
2. Choose **Generate Gateway token** to make a random 256-bit pairing key. In [Cloudflare Workers & Pages](https://dash.cloudflare.com/), open the **Everfall Limited Watcher** Worker → **Settings** → **Variables and Secrets**, and add it as a **Secret** named `GATEWAY_TOKEN`. Do not use a plain variable or reuse the Discord bot token or an Intendant key. Apply the Worker setting before pairing; never paste the key into GitHub or chat.
3. Choose **Verify and save**. The app proves control of the new key to the Watcher endpoint (no database access), and verifies the bot identity at Discord, before replacing the Windows-encrypted settings. A failed check leaves the prior local credentials intact. On startup it checks the website proof again; every activity read is authenticated. If a paired key is denied, the app never retries with the Discord bot token.
4. After verifying the app shows the website was read, set `EF_PRESENCE_RELAY_LEGACY=false` on the Worker (a non-secret setting). This disables compatibility for older installations that sign with the bot token. Deploying the code alone does not disable existing applications.

To rotate, reopen **Setup**, generate a replacement, update the Worker Secret, and verify/save. To avoid an interruption between the Worker update and the local switch, stage the current (old) key from your secure store as `GATEWAY_TOKEN_PREVIOUS` while changing the current primary secret, then remove the previous secret immediately after the new app confirms a read. If the old key is compromised, skip the overlap and rotate immediately.

Use **Settings → Reset pairing** to remove only this PC’s encrypted website key. The app preserves the Discord bot token, stops the relay, and requires another verified pairing rather than falling back to legacy authentication. Reset does not revoke the Worker Secret; rotate or remove it in Cloudflare if necessary. Losing a website key does not require resetting the Discord bot token.
