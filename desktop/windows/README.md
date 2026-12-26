# EF Limited Presence for Windows

![Use: Run the Discord activity companion](https://img.shields.io/badge/Use-Run%20the%20Discord%20activity%20companion-176B70?style=for-the-badge&labelColor=24283B)
![Platform: Windows](https://img.shields.io/badge/Platform-Windows-6D4292?style=for-the-badge&labelColor=24283B)
![Discord: Presence companion](https://img.shields.io/badge/Discord-Presence%20companion-176B70?style=for-the-badge&labelColor=24283B&logo=discord&logoColor=white)
[![Windows: Downloads](https://img.shields.io/badge/Windows-Downloads-315CA8?style=for-the-badge&labelColor=24283B)](https://github.com/itschase/ef-limited/releases)

[Download a Windows release](https://github.com/itschase/ef-limited/releases) · [Project overview](../../README.md)

EF Limited Presence can show verified limited drops on your personal Discord profile and keep the EF Limited bot's profile activity in sync. Store pages are checked directly from this PC, and verified IDs and check times are saved locally. Successful scans are sent to the Watcher website to update its history and current stock. The app retrieves the bot activity configured on the website and sends it directly to Discord.

## Store checks on this PC

Fresh installations check both supported storefront domains every five minutes while EF Limited Presence is open; an existing preference is kept when upgrading. The Overview has a dedicated **Store checks** box with separate on/off and **Check store now** controls. The tray menu has the same options. The app reads category and package pages directly, then saves verified IDs and check times in `Data\windows-store-state.json`. A challenge, HTTP error, incomplete response, or unrecognized empty page never replaces the last verified stock state.

When Cloudflare blocks a store check, the app checks both domains up to ten additional times, with a short pause between retry rounds. If verification still fails, EF Limited Presence opens a hidden WebView2 session and scans automatically. It closes after verified local results are saved; there is no success popup. If the challenge needs human input or recovery fails, a branded desktop notification offers **Review in app** or **Retry background**. The app does not automate CAPTCHA input or bypass challenges. WebView2 cookies, site data, and verified results stay on this PC. Choose **Clear store browser data** in the in-app browser to remove cookies, cache, and site storage. Right-click the tray icon for the matching dark-styled app menu.

## Desktop notifications

Open **Settings → Desktop notifications** to independently enable or disable notices for store check results, Discord activity sends (personal and bot), and ready application updates. Repeated identical results are grouped to avoid repeated popups. Set the branded popup's display time from 3 to 60 seconds and its background transparency from 0 to 80 percent. Background store checks stay quiet on success and notify only when automatic verification needs review.

## Personal Discord drop activity

Personal Discord drop activity is on for fresh installations. Setup requires the EF Limited bot token; it is verified directly with Discord and encrypted on this PC. The bot token is also used for the bot's direct Discord Gateway connection. Updates preserve existing settings. You can switch personal activity off from the Overview without restarting the bot connection. Select **Check now** to use the latest local verified stock and see whether Discord confirmed the activity. With Discord Desktop open and activity sharing enabled, the account signed into Discord on this PC will see an activity with the fire emoji and current verified count, for example **2 NEW LIMITEDS**. The card displays the store domain and links to the project and Everfall Store. The count stays visible while those drops are in stock, decreases as the store confirms sellouts, and switches to a sold-out notice for five hours by default (set **Sold-out hours** in the Activity editor) after the last verified sellout. A new drop replaces that notice. An unverified scan is not treated as a sellout. A prolonged outage hides the activity instead of displaying stale stock indefinitely.

This is a separate Discord activity, not a change to the user's custom status. Disabling the feature or quitting removes only this app's activity. No personal account token, new OAuth connection, or Developer Portal change is needed. The bot's existing activity is unaffected.

## Activity editor

Open **Activity editor** from the main window. Choose **In stock** or **Sold out** to edit, preview, or reset that layout independently. The sold-out duration persists across app restarts. Each layout saves its own buttons. Pick a type, edit Details and State, or start from a preset. The preview changes as you type; its sample count never goes to Discord. Use `{quantity}` (or `{count}`), `{store}`, `{website}`, `{fire}`, and `{watcher}`. `{limited_word}` switches between `LIMITED` and `LIMITEDS`. `{store}` shows the storefront domain; `{website}` shows the GitHub project. You can configure up to two buttons with an HTTPS URL and a label.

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

The main window shows Discord connection status, the last locally saved store snapshot, hands-on controls, and recent changes. The application draws its own title bars; drag the title to move a window. Closing the main window still hides it to the tray. The history view retains the latest 60 changes on this PC. It stores timestamps and a fixed event label, not credentials, activity text, IDs, or duplicate polls.

On first launch, an unconfigured installation opens guided setup. Existing installations are migrated locally: the obsolete gateway key is discarded and the encrypted Discord token is retained. Use **Settings** to check the Discord connection, update the bot token, clear saved credentials, manage notifications, or check for updates. Settings never displays saved tokens.

The relay resumes its Discord session after a temporary drop. If the child process stops unexpectedly, the tray app makes at most three local restart attempts at 5, 15 and 45 seconds. While the tray stays open, it restarts itself quietly every three hours to refresh the app. It waits if you are using a dialog or an update is in progress. History is kept on disk and saved off the window thread. A definite credential rejection or sustained outage reveals the main window once, without stealing focus or reopening setup. After retries stop, use **Restart relay** from the tray.

## Windows update checks

The app automatically checks at launch, including when it reopens after the three-hour restart, and after its daily check. It applies verified updates when no dialog or other installation is in progress. **Check for updates** on the main window does the same immediately. If another dialog is busy, the app waits until you finish. No tray action is required; the updated app reopens automatically.

Only newer stable Windows releases from the official GitHub repository are eligible. The updater verifies the ZIP against its GitHub SHA-256 digest, checks the archive, and keeps a rollback copy. It does not change your credentials or history. If verification fails, the current version keeps running. Because 1.3.21 adds WebView2 files to the verified package, users upgrading from 1.3.20 must install the official ZIP manually once; later releases update automatically. Keep the existing `Data` directory. Installed binaries that still use the old repository API URL may reject GitHub's rename redirect; download the official ZIP manually in that case as well. The published 1.3.12 build uses the permanent GitHub repository ID without relaxing download checks.

## Local Discord setup

Open **Setup** and enter the EF Limited bot token, or leave it blank on an upgraded installation to reuse the saved token. The app verifies the bot directly with Discord before replacing the encrypted local credential. No gateway key, Worker setting, website pairing, or Watcher account is required. Existing gateway keys are removed automatically during migration. Use **Settings → Clear saved token** to remove local credentials.
