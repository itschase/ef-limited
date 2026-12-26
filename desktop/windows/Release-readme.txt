EF LIMITED PRESENCE FOR WINDOWS
Version 1.3.23

Fresh installations check the selected public storefront every five minutes
while the app is open. Existing store-check preferences are preserved, and
you can change the choice from the tray menu. No second administrator switch
is required; the app uses the domain selected in Store Monitoring.
When Cloudflare blocks a check, the app retries both storefront domains up to
ten additional times before trying the same category in a hidden in-app
WebView2 session. That session scans automatically and closes after verified
results are submitted. If Cloudflare still needs your input, a desktop
notification offers to open that same browser session for review. The app
does not automate CAPTCHA input or bypass challenges. Incomplete responses
never replace verified store history.
The Overview has its own Store checks box with On/Off and Check store now
controls. A manual check uses the selected storefront and reports its result
in that box. When Cloudflare blocks a check, **Review in app** opens the selected
storefront directly in the app's in-app browser so Cloudflare can present a
fresh challenge to this PC. Complete any challenge yourself, then choose
**Scan in this browser** to verify the selected storefront using that same
browser session. If needed, **Load selected store** makes a fresh storefront
request in the same browser. The app does not bypass Cloudflare challenges.
Browser cookies and site storage stay in this PC's WebView2 profile and are
sent only to the storefront or Cloudflare, not uploaded to the Watcher.
**Clear store browser data** removes site storage, cookies, and cache. Only
verified public listing and availability results are sent to update shared
history.
The separate **Privacy and terms for WebView 2.md** document applies only to
the Windows app and its in-app storefront browser; it is available as a
separate attachment on the official release.

Open Settings > Desktop notifications to choose whether successful website
reads, store check results, Discord activity sends, and ready updates appear
on this PC. Background recovery is quiet on success and notifies you only if
it cannot complete automatically. Set popup display time from 3 to 60 seconds
and background transparency from 0 to 80 percent. The taskbar menu and desktop
popups use the app's dark style.

The in-app storefront browser uses Microsoft Edge WebView2 and keeps its
storefront cookies and site storage in this PC's local app data. They are sent
only to the storefront or Cloudflare as needed, not uploaded to the Watcher.
Use **Clear store browser data** in the in-app browser to remove site storage,
cookies, and cache.

PERSONAL DISCORD ACTIVITY
Personal Discord drop activity is on for fresh installations. Existing settings
carry over. It shows the current verified count and links to EF Limited Watcher
and Everfall Store with Discord Desktop open and activity sharing enabled.
The count decreases as vehicles sell out.
After the final verified sellout, the sold-out layout stays for five hours
by default. Change Sold-out hours in the Activity editor. At expiry only
this app's activity clears. No personal Discord token is required.
Check now on the main window refreshes stock and reports whether Discord accepted it.

Use Activity editor to preview templates and button links, then Save and
apply to refresh with real stock. Reset to default restores the original
layout when saved. Sample counts never go to Discord.

INSTALL
1. Install Node.js 22 or later (64-bit) in Program Files.
2. Install the Microsoft Edge WebView2 Runtime if it is not already present.
   If the in-app browser cannot start, use its link to Microsoft's official
   WebView2 Runtime download page.
3. Extract the complete ZIP to a normal writable folder on your PC.
   Keep EF Limited Presence.exe beside the Runtime folder. Do not run from
   inside the ZIP.
4. Open EF Limited Presence.exe. For an upgrade, quit the old app and
   preserve its Data folder. Only the EXE, Runtime and this readme need
   replacing.

SETUP
1. On first launch, guided setup opens. If upgrading from a legacy config,
   choose Finish setup. Enter the existing EF Limited Discord bot token, or leave the
   field blank if this PC already has the correct one stored. The token only
   goes to Discord.
2. Generate a Gateway token. In Cloudflare, open the everfall-limited-watcher
   Worker > Settings > Variables and Secrets. Add GATEWAY_TOKEN as a
   Secret (not a plain variable). Apply the setting. Do not reuse the bot token
   or a key from another app. Do not paste either credential into chat or GitHub.
3. Click Verify and save. The app saves the verified pairing encrypted for
   your Windows account. Check that Website read shows a valid timestamp.
4. After moving every older EF presence app to the new pairing, set the
   non-secret EF_PRESENCE_RELAY_LEGACY=false on the Worker.

After pairing, use Settings to check the connection, rotate the gateway key,
or reset local pairing. The main window shows connection, website activity
and recent history. History saves the latest 60 changes without raw data.
For rotation, choose Rotate gateway key and generate a replacement. To avoid a gap,
temporarily set GATEWAY_TOKEN_PREVIOUS (Secret) to the old key while
applying the new key. Remove the previous key after verification. For a
compromised key, skip overlap and rotate immediately. Reset pairing removes
only the website key on this PC, stops the relay, and keeps the encrypted
Discord token. Pair again to resume. Reset does not change Cloudflare.

The app can launch hidden at sign-in via a Windows startup shortcut with
--tray. Closing the window hides the app. Quit from its tray menu to stop
presence only. It restarts quietly after three hours, waiting if a dialog
or update is open. While the executable is open it asks Windows not to idle
sleep. The display can still sleep; shutdown and manual sleep still work.

UPDATES
Check for updates on the main window verifies, installs and reopens automatically.
Launch and daily checks do the same, including after the three-hour restart.
Because 1.3.21 adds WebView2 runtime files to the verified package, users
upgrading from 1.3.20 must install this official ZIP manually once. Keep Data
and replace the EXE, Runtime, and this guide. If 1.3.11 still rejects the
repository rename redirect, install this official ZIP manually as well. Later
verified releases update automatically. Installation waits for open dialogs
to finish and does not change credentials or history.

Source: https://github.com/itschase/ef-limited

The Activity editor has separate In stock and Sold out layouts. Save independent text and up to two HTTPS buttons for each state. The sold-out duration and existing in-stock layout are preserved.
