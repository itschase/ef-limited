<p align="center"><img src="docs/media/presence-mark.png" width="72" height="72" alt=""></p>

<h1 align="center">Everfall Limited Watcher</h1>

<p align="center"><strong>Follow limited vehicle drops. Keep the history.</strong></p>

<p align="center">
  <a href="https://everfall-limited-watcher.itschase.workers.dev/">Live site</a> ·
  <a href="https://everfall-limited-watcher.itschase.workers.dev/features">Features</a> ·
  <a href="https://everfall-limited-watcher.itschase.workers.dev/history">Drop History</a> ·
  <a href="https://github.com/itschase/ef-limited/releases">Windows downloads</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://everfall-limited-watcher.itschase.workers.dev/"><img alt="Live site: Latest drops" src="https://img.shields.io/badge/Live%20site-Latest%20drops-176B70?style=for-the-badge&amp;labelColor=24283B"></a>
  <a href="https://everfall-limited-watcher.itschase.workers.dev/dashboard"><img alt="Discord: Server setup" src="https://img.shields.io/badge/Discord-Server%20setup-4653A9?style=for-the-badge&amp;labelColor=24283B&amp;logo=discord&amp;logoColor=white"></a>
  <a href="#develop-and-deploy"><img alt="CI: Node.js 24" src="https://img.shields.io/badge/CI-Node.js%2024-347E4C?style=for-the-badge&amp;labelColor=24283B&amp;logo=nodedotjs&amp;logoColor=white"></a>
  <a href="#set-up-your-own-environment"><img alt="Deploy: Cloudflare Workers" src="https://img.shields.io/badge/Deploy-Cloudflare%20Workers-9A4C17?style=for-the-badge&amp;labelColor=24283B&amp;logo=cloudflare&amp;logoColor=white"></a>
  <a href="LICENSE.md"><img alt="Source license: PolyForm Noncommercial 1.0.0" src="https://img.shields.io/badge/Source%20license-PolyForm%20Noncommercial%201.0.0-654B94?style=for-the-badge&amp;labelColor=24283B"></a>
  <a href="https://ko-fi.com/itschase"><img alt="kofi: buy me a coffee" src="https://img.shields.io/badge/kofi-buy%20me%20a%20coffee-blue?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://everfall-limited-watcher.itschase.workers.dev/terms-of-service">Terms of Service</a> ·
  <a href="https://everfall-limited-watcher.itschase.workers.dev/privacy-policy">Privacy Policy</a> ·
  <a href="https://everfall-limited-watcher.itschase.workers.dev/about">About the project</a>
</p>

Everfall Limited Watcher (EF Limited) monitors the Limited Cars category on the [Everfall store](https://store.everfallcommunity.com/category/limited-cars). It turns verified stock changes into Discord alerts, a searchable archive, and optional Windows presence. A listing stays in the archive after it sells out, including the details and photos recorded at release.

> [!NOTE]
> **Independent community project.** Maintained by [itschase](https://github.com/itschase). This is not an official [Everfall](https://everfall.net/) service or a Tebex product. The Watcher does not sell vehicles, reserve stock, or process checkout.

## On this page

[Live screenshots](#a-look-at-the-live-site) · [Quick start](#start-here) · [Using the archive](#using-the-archive) · [Stock and badges](#from-the-store-to-the-archive) · [Discord](#discord-setup) · [Windows](#ef-limited-presence-for-windows) · [Design and admin](#website-design-and-admin-tools) · [Self-hosting](#set-up-your-own-environment) · [Technical workflows](#advanced-workflows-and-implementation) · [Development](#develop-and-deploy) · [Contribute](#contributing) · [License](#license) · [Help and policies](#support-and-policies)

## A look at the live site

<p align="center">
  <a href="https://everfall-limited-watcher.itschase.workers.dev/"><img src="docs/media/watcher-public-home.jpg" width="940" alt="Public homepage showing three archived vehicle cards with photos, feature badges, and saved stock status"></a>
</p>

*Signed-out homepage capture. Listings and stock labels reflect the time of capture.*

<details>
<summary><strong>See the Discord output preview from the public Features page</strong></summary>

<p align="center">
  <a href="https://everfall-limited-watcher.itschase.workers.dev/features"><img src="docs/media/watcher-public-discord-preview.jpg" width="940" alt="Features page with an interactive Discord announcement preview and its role, timing, and gallery settings"></a>
</p>

*A preview on the live website, not a message sent to a Discord server.*

</details>

## Start here

> [!TIP]
> **Need one specific answer?** The [36 answered Q&A threads](https://github.com/itschase/ef-limited/discussions/categories/q-a) cover stock and photos, Discord setup, artwork, Windows Presence, and self-hosting. Start with [what the Watcher tracks](https://github.com/itschase/ef-limited/discussions/110), [server setup](https://github.com/itschase/ef-limited/discussions/119), or [self-hosting and Node.js](https://github.com/itschase/ef-limited/discussions/142).

| If you want to… | Your first step |
| --- | --- |
| **Browse drops and past releases** | [Browse public releases](https://everfall-limited-watcher.itschase.workers.dev/). Sign in with Discord for the full searchable history and saved prices where available. |
| **Set up alerts for a Discord server** | Open [Server Manager](https://everfall-limited-watcher.itschase.workers.dev/dashboard), select a server you manage, then follow [Discord setup](#discord-setup). |
| **Run your own copy** | Follow [self-hosting](#set-up-your-own-environment). Start with a separate Discord application, test guild, and Cloudflare resources. |

<details>
<summary><strong>What can I see without signing in?</strong></summary>

The homepage shows recent releases. A direct `/history/{packageId}` URL can be shared without revealing member prices. Sign in for the full archive and eligible server settings. Windows personal activity is separate from website sign-in and Discord channel alerts.

</details>

### One release, four ways to follow it

| Surface | What changes | What stays put |
| --- | --- | --- |
| **[Vehicle page](https://everfall-limited-watcher.itschase.workers.dev/history)** | The availability status can change after another verified check. | The package ID, direct archive link, and recorded photos. |
| **Discord announcement** | A tracked in-stock post can be edited to Sold Out. | The existing message; a normal sell-out edit does not ping the role again. |
| **Live Status widget** | One posted message reflects active stock and recent releases. | Its identity as a separate deployment from announcements. |
| **[Windows Presence](desktop/windows/README.md)** | Personal Discord activity can switch layouts after a verified sell-out. | Your saved settings and any separate bot relay configuration. |

> [!TIP]
> **Public link, private price.** Share the vehicle’s detail URL, not a signed-in screenshot. Visitors can open the archived listing directly; recorded prices are shown only where available to signed-in viewers.

<details>
<summary><strong>Example: two cars drop, then one sells out</strong></summary>

1. A verified check finds two distinct package IDs. Each receives its own archive page and eligible Discord announcement.
2. A later verified check confirms one sold out. Its tracked announcement can be edited in place, while the Live Status widget continues to show the remaining active car.
3. The sold-out car’s archive page and recorded gallery remain available. If a later check is blocked or incomplete, the Watcher keeps the last verified state rather than treating the interruption as another sell-out.

</details>

---

## Using the archive

### Find, inspect, and share a vehicle

<details>
<summary><strong>Screenshot: a sold-out vehicle’s archive page</strong></summary>

<img src="docs/media/watcher-public-archive-detail.jpg" width="820" alt="Signed-out Monalisa archive detail showing package ID, a large vehicle photo, gallery thumbnails, and recorded status and dates">

*The direct archive page keeps the gallery and package ID visible even after the car sells out.*

</details>

1. Open [Drop History](https://everfall-limited-watcher.itschase.workers.dev/history) and sign in with Discord if you want to search the full archive.
2. Search by the vehicle name or the package number from an alert. If the name changed or a filter hides the result, search the number and start with **All**.
3. Open the vehicle. The detail page keeps its gallery and metadata together even after it sells out. For comparison, see [the Monalisa archive record](https://everfall-limited-watcher.itschase.workers.dev/history/7872442).
4. Share the vehicle’s direct link. Use the official store for buying decisions; a recorded price or stock label is not a checkout quote.

| What you see | How to read it |
| --- | --- |
| **First Recorded** on a card / **First Detected** in a Discord preview | When the Watcher first saw that package. It may be later than the original release time. |
| **Last Checked** on a card / **Last Verified** in a preview | A recorded timestamp for the item. The homepage may also show a separate, site-wide check time. Don’t read that newer clock as a change to every listing. |
| **In Stock** | The latest recorded stock state for that item; stock can change before purchase. |
| **Sold Out** | The item is not recorded as available. Its pictures and archive link can still be useful. |
| **Showing the saved archive** | You’re viewing saved data because live history is unavailable. Newer releases may be missing. Retry when the control is available or check the store directly. |
| **No price shown** | The viewer may not have access to a recorded price, or no verified price is available. A blank value is not zero. |

> [!TIP]
> A package ID is more reliable than a display name when reporting a mismatch. Include the number, the screen, and the time you saw it. Leave out order details, logins, and private messages.

[How to read stock and prices](https://github.com/itschase/ef-limited/discussions/110) · [What the timestamps mean](https://github.com/itschase/ef-limited/discussions/114) · [Recovered and saved history](https://github.com/itschase/ef-limited/discussions/117)

---

## From the store to the archive

1. **Verify the storefront.** A monitoring run checks the Limited Cars category and resolves listing details where available. The scheduled Python/Scrapling runner sends results to the Worker. The Worker-minute trigger handles background work, not storefront scraping.
2. **Normalize what the store actually says.** The package ID identifies a vehicle even if its title changes. Structured price data and the full listing body take precedence where available. Listing copy is reduced to a readable summary, while delivery notes and trading restrictions are shown separately. The parser does not guess a price from unrelated numbers or infer a feature just because a marketing phrase resembles it.
3. **Record a verified change.** A new verified package becomes a new listing. A verified checkout/availability change can move an existing listing to Sold Out. A blocked, partial, or otherwise inconclusive scan is not evidence of a sellout; the last confirmed status and check time are preserved.
4. **Archive and deliver.** Photos are archived separately from listing metadata. Eligible servers receive new-drop announcements; later verified scans edit tracked messages and widgets in place instead of creating another alert. Failed deliveries and uncertain stock observations are handled separately.
5. **Keep the history.** Sold-out entries remain browsable. The active store link can give way to the permanent archive record; the last recorded price is history, not a checkout quote.

### How descriptions and badges are normalized

Automatic badges come from source evidence, not from the package name or a generic list of selling points. The leading badge order is **Quantity Limited → Custom Sound → Customizations → Livery Options**, when each applies. Quantity Limited has its own prominent style. Counts carry their qualifiers (for example, **45+ Customizations**); the app does not substitute one model's livery count for another's. A negated feature, ambiguous count, or missing price should not turn into a positive claim.

For example, **Monalisa** and **LSR** can both show Quantity Limited, Custom Sound, and 45+ Customizations, while showing **6 Livery Options** and **5 Livery Options** respectively. The short description remains separate from instructions about garage delivery or trading. Admin metadata overrides take priority over automatic extraction. A later scrape that omits a confirmed price does not erase it.

Signed-in members can see explicit recorded prices on in-stock cards and, where recorded, in archived vehicle details. Anonymous/shared responses omit structured prices; sold-out summary cards do not advertise them. A blank price means no verified price is available.

### What counts as a new release?

The same store package may be renamed, repriced, or edited. As long as its package ID stays the same, it remains the same archived listing. **First detected** records when EF Limited saw it; it is not a guarantee of the exact time the store published it. **Last verified** is the last successful evidence, not a promise that checkout stock is unchanged right now.

> [!NOTE]
> An unavailable check and a verified empty category are different outcomes. Only verified evidence moves recorded stock forward.

### What happens in common situations?

| Situation | Expected behavior |
| --- | --- |
| Two or three cars arrive in a single verified check | Each vehicle retains its own page and announcement. The release artwork can represent up to three vehicles from that batch. |
| One of several active cars sells out | Its tracked announcement changes to Sold Out without pinging roles again. The live widget reflects the remaining stock; Windows presence reduces its count. |
| The last active vehicle sells out | The archive stays available. The live widget shows no active stock, and personal presence can switch to its separate sold-out layout for the configured duration. |
| The store is blocked or times out | Preserve last verified stock and don't send false sold-out edits. A stale monitoring indicator is not a new stock result. |
| A Discord message was deleted or the bot lost permission | Check the dashboard and destination permissions before redeploying. Retrying a tracked automation is not a new release or a new store scrape. |
| A new photo should appear on widgets but not reorder the gallery | Choose **Set Widget**, then refresh the tracked messages that should use it. Primary and gallery order remain independent. |

---

## Discord setup

1. Sign in to [Server Manager](https://everfall-limited-watcher.itschase.workers.dev/dashboard) with **Manage Server** or **Administrator** access. Select the server you manage, click **Invite Bot**, and review Discord’s requested permissions.
2. In **Channel & Roles**, choose where release announcements should go. Add mention roles only if you want pings. Use **Check Permissions** to verify the destination without posting.
3. Under **Widgets**, preview and explicitly deploy a live status widget. You can preview, refresh, move, or remove a tracked deployment.
4. Under **Customizations**, optionally enable listing pins, widget pins, sticky placement, or Discord events. Saving settings does not send announcements, move widgets, or create events; enabled automation runs against verified state. Check permissions without sending anything.

> [!IMPORTANT]
> **Setup DMs are not release alerts.** When the on-screen notice is shown, continuing with **Invite Bot** authorizes the bot to DM the inviter for limited setup help. When enabled, this can include a welcome message and a delayed reminder if no alert channel has been configured. A direct Discord invite does not by itself authorize those DMs. Release alerts still go to the Discord channel you configure. See the [Terms of Service](https://everfall-limited-watcher.itschase.workers.dev/terms-of-service) and [Privacy Policy](https://everfall-limited-watcher.itschase.workers.dev/privacy-policy).

The [guild invite](src/shared/discordInstall.ts) requests guild-install permissions for the complete feature set, including roles, events, threads and pins. What the bot can actually do depends on the destination channel, per-channel overrides, and role hierarchy. You do not need to grant Administrator to test a normal alert.

| Feature | Additional access to check |
| --- | --- |
| Text, artwork, and links in an announcement | View Channel, Send Messages, Embed Links; Attach Files for uploads. |
| Updating or moving a live widget | Read Message History and ability to post in the destination; thread permissions when applicable. |
| Listing and widget pins | Pin Messages; the destination must support pinning. |
| Active-listing events | Create Events or Manage Events, depending on the action. |
| Member role toggling | Manage Roles and the bot's highest role above the selected role. Mentioning an existing role is a separate permission. |

Pick **Use existing mention roles** to name roles your server already owns, or **Create and manage EF Limited** for a watcher-managed role. Existing roles can still be mention targets where Discord permits them even if the bot cannot assign them. Member toggles should only be exposed for roles the bot can actually manage. Start without role pings when testing. Optional pins, sticky mode, and event automation start disabled. Sticky placement checks during monitoring and has a 15-minute movement cooldown; it is not an instant message listener.

| Command | What it does |
| --- | --- |
| `/setup <#channel>` | Select the notification channel. |
| `/widget` | Preview and confirm a live status widget privately. |
| `/add-role <@role>` / `/remove-role <@role>` | Change alert mention roles. |
| `/check` | Request a store check, subject to safeguards. |
| `/help` | Show configuration and available controls. |

### Before you send anything

<details>
<summary><strong>Screenshot: the Live Widget tab on the Features page</strong></summary>

<img src="docs/media/watcher-public-widget-tab.jpg" width="900" alt="Public Features page with the Live Widget tab selected, showing a sample Discord stock summary and recent releases">

*The public preview shows layout and sample rendering. It does not deploy a Discord message or prove current availability.*

</details>

Use this order when setting up a new server. The most common mix-up is expecting permission checks, previews, or saved settings to post a message.

| Action | What it does | Does it send something? |
| --- | --- | --- |
| **Check Permissions** | Checks the selected server and destination for supported actions. | No release alert. |
| **Preview** | Renders an example with the selected template or listing. | No Discord message. |
| **Save channel and roles** | Stores the destination and the roles for eligible future alerts. | Does not send a test alert or move older posts. |
| **Deploy a live widget** | Creates a tracked summary message in the selected destination. | Yes; review the target before confirming. |
| **Update Deployed Messages** | Updates the selected tracked posts with saved presentation settings. | Edits existing messages; it isn’t another storefront event. |
| **Deploy Test Event** | Creates a labeled event in the selected Test server for the configured lifetime. | Yes, in that Test server only. |

<details>
<summary><strong>Worked setup: alerts in one channel, a widget in another</strong></summary>

Choose an announcement channel in **Channel & Roles**, leaving mentions blank until you’ve verified it. Then open **Widgets**, choose the separate channel for your live summary, review its preview, and deploy it. If you later move the announcement channel, existing notices and the widget don’t follow it automatically. Move or replace the widget using its own controls. If one destination stops working, check that channel and its tracked post before rerunning anything elsewhere.

</details>

[Step-by-step setup Q&A](https://github.com/itschase/ef-limited/discussions/119) · [Permissions without Administrator](https://github.com/itschase/ef-limited/discussions/121) · [Announcement or widget?](https://github.com/itschase/ef-limited/discussions/128)

### Change or remove a setup

- **Move alerts:** select a new announcement channel. This changes where future alerts go; it does not move existing posts.
- **Move a widget:** use its explicit deployment controls. A live widget is tracked separately from the announcement channel.
- **Remove and reinstall:** configure the channel, roles, and widgets again. Verified removal clears the old setup; it does not delete already-posted Discord messages.

### Templates, widgets, and artwork

Edit **In Stock**, **Sold Out**, and **Live Status** independently. Use the previews to check text, conditional sections, variables, colors, emoji, buttons, and gallery choice before saving. Announcement templates use Discord Components V2. Use **Update Deployed Messages** when you want saved design changes reflected on existing tracked messages now; it is an in-place, separately initiated action, not another announcement. Refreshed announcement footers show the edit date and time rather than an “Embed Refreshed” label.

| Gallery mode | What gets shown |
| --- | --- |
| **All Gallery Images** | The listing's archived gallery, within Discord's image limits. A live widget uses the featured listing's gallery. |
| **Primary Image** | The actual primary archive slot (slot 0), not another slot re-labelled as primary. |
| **Widget Slot** | One widget image. **Set Widget** makes an independent selection; the dedicated 960×540 rendition uses a centered **40% zoom** and leaves the original and gallery order untouched. |
| **Custom Slot Only** | The explicitly selected archive slot. |
| **Generated Banner** | The composed artwork for a release batch, not an alias for the widget photo. |
| **Text Only (No Images)** | No gallery image. |

A gallery mode can be set separately for in-stock, sold-out, and live status templates. Sold-out output defaults to a single widget image rather than repeating the whole gallery; All Gallery Images is still an explicit choice. Administrators can choose which incoming media slot becomes the default Widget Slot for future listings without changing the Primary Image setting.

Discord event covers and the optional bot profile banner use the release artwork renderer. A simultaneous verified batch can contain up to three vehicles. The bot banner is retained until the next release replaces it, rather than being cleared when stock sells out. Discord acceptance depends on configuration and successful upload; a generated preview is not proof the remote banner changed. The configured artwork source can be previewed before an administrator refreshes existing placements.

### Example: one drop, three different messages

An **In Stock announcement** describes one vehicle and sends a configured role ping only on its first eligible delivery. Its **Sold Out** update changes the tracked message, switches artwork or button destinations according to the template, and does not repeat the ping. A separately deployed **Live Status** widget summarizes the active catalog in one persistent message. You can use a detailed gallery in the announcement and a single Widget Slot image in the widget without changing the archived photos.

### Test without alerting production servers

In **Admin → Testing**, designate a Test server and open **Listing Event Simulator**. Choose up to three vehicles and a lifetime from 1–60 minutes, then generate a preview. Archived samples are labelled; they can be repeated to check three-column layout. **Deploy Test Event** creates a real, labelled, time-limited event only in the selected test server. It does not alter stock, production event tracking, or role mentions. You can check its state or end it early. Changed settings and expired previews require a new preview. Test notification permissions and Discord delivery are still checked.

---

<details>
<summary><strong>Which Discord surface should I use?</strong></summary>

| I want… | Use | What to verify |
| :--- | :--- | :--- |
| A message when a new limited is detected | **Channel & Roles** | Choose the announcement destination; verify that mentions are intentional before an enabled alert goes out. |
| One running summary of current stock | **Widgets** | Preview and deploy the widget to its own destination. Changing the announcement channel does not move it. |
| To see the card or embed without posting | The public **Features** preview or the relevant editor preview | Preview shows the layout, not channel permissions or a successful Discord post. |
| To quickly share one vehicle | Its archive listing | Copy the listing link, rather than forwarding an old In Stock announcement whose status may have changed. |
| To tell whether a drop sold out | The tracked listing and most recent verified check | A failed store check does not mean an item sold out; wait for a verified change. |

</details>

## EF Limited Presence for Windows

[Download EF Limited Presence 1.3.12](https://github.com/itschase/ef-limited/releases/tag/windows-presence-v1.3.12) · [Installation, pairing, and build guide](desktop/windows/README.md)

There are two separate functions:

- **Personal Discord activity** shows a fire-marked count such as **1 NEW LIMITED** or **3 NEW LIMITEDS** on the account signed into Discord Desktop on that PC. **Check now** refreshes verified stock from the main window. This does not replace a custom Discord status or use a personal user token. Personal activity is enabled for new installations and can be turned off without changing bot presence.
- **Bot relay** keeps the bot's own activity in sync with the website using authenticated pairing. It does not power store checks or channel alerts. In 1.3.12, the personal and bot cards are separate. They share a relay process, but changing the personal setting no longer restarts the bot connection. On a fresh PC, that process does not start until the bot operator has configured this installation. The site also has a Cloudflare Gateway path for bot presence; bot profile activity and the optional richer channel card are not the same thing.

The Activity editor has independent **In stock** and **Sold out** layouts, including each layout's text and two optional HTTPS buttons. Use quantity, bare-domain website/store variables, the singular/plural label, and verified timestamps. The elapsed timer can start at first detection or last verified check; live previews can be reset to defaults without publishing fake stock. After the last verified sellout, the configurable sold-out notice stays for **five hours by default** and remembers its expiry across app restarts. A new drop replaces it; a monitoring outage is not a sellout.

### Overview and editing

<table><tr><th>Overview</th><th>Activity editor</th></tr><tr>
<td valign="top"><img src="docs/media/presence-1.3.12-overview.png" width="292" alt="Windows overview with connection and stock timestamps, personal activity controls, update status, and recent history"></td>
<td valign="top"><img src="docs/media/presence-1.3.12-editor.png" width="440" alt="Activity editor with In Stock layout, template fields, card preview, link controls, and sold-out duration"></td>
</tr></table>

*Screenshots from the offline 1.3.12 verification build. The displayed counts are sample data.*

**Overview** owns Personal activity, **Check now**, and **Check for updates**. **Settings** handles the bot connection, pairing, and update information. **Activity editor** previews independent In Stock and Sold Out layouts before applying either. The bot can be connected while Discord Desktop is closed or a new stock check is still unverified.

### Updating and keeping your settings

Version 1.3.12 checks for updates on launch, including after the normal three-hour app restart, and on its daily timer. **Check for updates** runs the same verification immediately. The updater uses the permanent GitHub repository ID and verifies the official ZIP and SHA-256 digest before staging. The app waits for open dialogs to finish before applying. If verification fails, it leaves the installed app and local `Data` untouched.

> [!IMPORTANT]
> **Upgrading from 1.3.11 after the GitHub rename?** Its updater rejects the old URL’s redirect. Download 1.3.12 from the release above, quit the old app from its tray menu, and replace the EXE, `Runtime` folder, and bundled guide. Keep `Data`. After opening 1.3.12, use **Check for updates** to verify the new route.

---

## Website design and admin tools

- **Public experience:** dark React interface built with shadcn/ui primitives, Tailwind, Radix, Lucide, and TanStack Router/Query. The desktop navbar is text-led; mobile uses labelled icons, with the logo and Discord sign-in at opposite edges. Vehicle cards keep the New Limited Drop badge for the first 24 hours from detection, independent of whether an item sells out.
- **Archive experience:** searchable, paginated history with shareable filters and direct listing links. Keep the homepage compact and use the archive for filtering the full catalog. Administrative screens are loaded on demand.
- **Pages:** structured Shared, Home, Features, About, Privacy, and Terms editing with responsive previews, movable sections, icon choices, buttons, and optional content. Non-legal edits autosave per page and can be retried or discarded; Privacy and Terms require explicit **Review & publish**. Previewing does not publish a legal draft. The displayed check cadence is not a scheduler.
- **Operations:** monitoring/dispatch status, permission checks, metadata overrides, gallery and widget media selection, template previews, retries, bot controls, and Test-server tools. The latest saved widget choice is separate from archive slot ordering.
- **Member changelog:** members can read published releases after sign-in. Admins can review, edit, draft, publish, or withdraw a version. Saved website versions override the bundled version with the same ID, including withdrawals.

### Where changes take effect

| Change you made | Where users will see it | What to verify |
| --- | --- | --- |
| Edited a page draft | In the editor until it is published. | Preview at phone and desktop widths; review the intended page, then re-open the live route signed out. |
| Saved an alert template | In previews and new output for that template. | Test the saved copy; use a scoped in-place update for existing messages when needed. |
| Changed one listing’s metadata | In the views that use the effective listing record. | Compare the public card with the intended Discord presentation. Do not change a verified stock state to rewrite display copy. |
| Used **Set Widget** | In layouts that use **Widget Slot**. | Check the selected artwork and preview, then refresh the tracked output where needed. The primary slot stays independent. |
| Changed the expected scan cadence | In the site’s displayed timing and status context. | Update the actual store runner separately if you want a new schedule. |

> [!NOTE]
> **Preview, save, publish, and dispatch are different steps.** A valid preview shows how the content can look. It does not confirm that a site draft was published, a Discord message was delivered, or a vehicle is available.

## How it fits together

| Layer | Where to look |
| --- | --- |
| Store monitor, full listing fetch, normalization | [Scrapling runner](scripts/scrapling_monitor.py), [listing content parser](scripts/listing_content.py), [price parser](scripts/listing_price.py), and [feature normalization](src/shared/features.ts). |
| Public and admin API, sign-in, app shell | [Worker entrypoint](src/worker.ts), [shared handlers](src/index.ts), [JSON APIs](src/api.ts), [OAuth and sessions](src/admin.ts), and [React UI](src/web/). |
| Verified catalog and continuity | [Scraper and dispatcher](src/scraper.ts), [durable release queue](src/releaseQueue.ts), and [R2 public archive snapshot](src/publicArchiveSnapshot.ts). |
| Discord output | [Presentation builders](src/shared/presentation.ts), [server automation](src/serverAutomation.ts), [slash commands](src/commands.ts), and [Discord transport](src/discord.ts). |
| Images and presence | [Event renderer](src/eventImage.ts), [widget artwork](src/widgetArtwork.ts), [bot banner](src/botBanner.ts), [bot Gateway](src/richPresenceGateway.ts), and [Windows app](desktop/windows/). |

**Storage:** D1 holds structured production data such as configuration and listing history. R2 stores media and supports the public archive fallback; selected widget artwork is rendered separately and served through versioned image URLs so previews and Discord can use the same revision. Durable Objects coordinate queued delivery, role rollout and the bot Gateway. KV remains a compatibility binding rather than the primary structured store. Fallback data is not treated as fresh storefront verification.

**Security and boundaries:** Discord OAuth gates account and server tools; the server checks permissions before privileged actions and validates interaction signatures. GitHub Releases contain only distributable app files, never paired credentials. Automated CI uses offline fixtures and mocked Discord; real server permissions, clipboard/setup, and Discord profile rendering still need a deployed smoke test.

---

## Set up your own environment

The hosted Watcher is ready to use as a member or server manager. The steps below are for an operator deploying a separate copy. Start with a test Discord server and separate Cloudflare resources; do not reuse the production IDs or seed data from this checkout.

### Runtime requirements

| Where | Use |
| --- | --- |
| **Web development, builds, and CI** | Use **Node.js 24** with npm to match [GitHub Actions](.github/workflows/deploy.yml). Node.js 26 is **not** required by the workflow. |
| **Cloudflare production** | Runs on **Cloudflare Workers**, not on a Node.js server. Use the checked-in [Bun version](.bun-version) for frozen-lockfile build parity. |
| **Store runner** | Python and Chromium; use the versions and setup in the [store monitor workflow](.github/workflows/store-monitor.yml). |
| **Windows Presence** | Its own installer requirements: x64 **Node.js 22 or later** and **.NET Framework 4.x**. See the [Windows guide](desktop/windows/README.md). |

### 1. Run the site locally

```sh
git clone https://github.com/itschase/ef-limited.git
cd ef-limited
node --version
npm ci
npm run dev
```

Open `http://localhost:3000`. The Node/Vite preview uses a local SQLite adapter and local compatibility bindings. Use it to browse and test fixtures. It is not a production store monitor or a substitute for the Workers runtime.

> [!CAUTION]
> Do not point a local or staging project at production bindings or Discord destinations. A passing build is not evidence that Discord permissions, OAuth callbacks, or real alerts are configured.

### 2. Register your Discord application

In the Discord Developer Portal, create an application and bot. Copy the application/client ID and interaction public key, and identify the intended operator's Discord user ID. Under OAuth2, register the exact callback URL `<PUBLIC_ORIGIN>/auth/callback`; on a deployed HTTPS worker, register `<PUBLIC_ORIGIN>/interactions` for slash commands. The callback must exactly match the environment you are testing. Website sign-in requests `identify` and `guilds`; the separate guild install uses `bot` and `applications.commands`. Being signed into the website does not install the bot, and being a guild admin does not grant the website's master admin role. Give each test application its own token. Do not paste tokens into screenshots, issues, or README examples.

| Configuration | Purpose |
| --- | --- |
| `PUBLIC_ORIGIN` | Canonical app origin, used in callbacks, archive links, and media URLs. |
| `DISCORD_CLIENT_ID` / `DISCORD_APPLICATION_ID` | Discord application identity. For a new install these refer to the same app. |
| `DISCORD_PUBLIC_KEY` | Verifies incoming Discord interaction signatures. |
| `DISCORD_PRIMARY_ADMINISTRATOR` | Discord user ID for the master's admin workspace. It is not a bot ID or server ID. |
| `DISCORD_CLIENT_SECRET` | OAuth credential and session-signing secret, stored as a secret. |
| `DISCORD_BOT_TOKEN` | Bot authentication for Discord API and optional presence. |
| `CRON_SECRET` | Shared between the approved storefront runner and its corresponding Worker. Use a different secret for each environment. |
| `GATEWAY_TOKEN` | Separate optional Windows bot-relay pairing secret. Not a personal Discord token. |
| `DISCORD_STATUS_WEBHOOK_URL` | Optional secret for the bot's single-channel rich status card. Not needed for profile presence. |
| `DISCORD_PROFILE_ACTIVITY_PAUSED` | Leave at `true` when using the Windows bot relay or when bot profile activity is not required. The Cloudflare Gateway is gated off unless explicitly configured to run. Personal Windows activity is independent. |
| `EF_BOT_BANNER_ENABLED` | Optional bot-banner automation; enable after verifying your Discord app identity and generated artwork. This does not turn on drop announcements. |

Use the configuration names in [.env.example](.env.example) and [the Worker](wrangler.toml). Set local values in your process environment. Keep the actual OAuth secret, bot token, runner secret, relay keys, and webhook URL out of Git and frontend code.

### 3. Provision and deploy a Worker

1. In Cloudflare, provision a **D1 database**, **R2 bucket**, and the **compatibility KV namespace**. Set their own IDs/names in your Wrangler environment. Use the binding names `DB`, `MEDIA_BUCKET`, and `DISCORD_BOT`.
2. Keep the SQLite-backed Durable Object exports/bindings for `RELEASE_QUEUE`, `NOTIFICATION_ROLES`, and `RICH_PRESENCE_GATEWAY` when deploying those features. The D1 adapter initializes its supported schema through the application; do not point a preview at a live database just to test setup.
3. Replace environment-specific names, origins, Discord IDs, and seeded bot-banner variables. Do not copy the production banner seed into a fork. Set real secrets using the Worker dashboard or Wrangler's secret mechanism, not `[vars]`.
4. Build with `npm run build`, dry-run with `npm run check:worker`, and deploy to your designated environment. The Worker entrypoint and asset binding must include the Vite output under `dist/client`. Register slash commands from **Admin → Bot Control** after interactions are reachable.
5. Sign in as the configured operator, install the bot in a test guild, set a test announcement channel, run **Check Permissions**, then test an alert and deploy/refresh a widget. A locally successful build does not verify callback settings, Discord role hierarchy, or event permissions.

For a local-only build, use `npm run dev`; for a Cloudflare dry run, use `npm run check:worker`. Do not confuse either with an authorized deploy. For a self-hosted production rollout, make sure connected Workers Builds watches only the intended branch. Use a separately configured staging worker and a test guild for first-time previews.

### 4. Configure the store runner and verify the first check

The [Scrapling workflow](.github/workflows/store-monitor.yml) shows the Python/Chromium dependencies and how it supplies the Worker URL and matching `CRON_SECRET`. For a fork, point its runner at your own origin rather than the checked-in production URL. Start with one manual run in the test environment. Verify the monitor result, the last successful check, and a listing in the archive before enabling recurring checks. Keep only one authoritative runner per environment.

Use **Admin → Store Monitoring → Scrapling Store Domain** to switch between `store.everfallcommunity.com` and `everfall.tebex.io`. The selection is saved in the Watcher and applies to the next scheduled run. A manual GitHub Actions run can override it for that run only by enabling the override option. Scheduled and external dispatches use the dashboard selection by default. Category, package-detail and sold-out checks use the selected domain. The former `EVERFALL_STORE_DOMAIN` repository variable is no longer used.

For a manual Worker check, send an authenticated POST to `/cron` with `X-Cron-Secret` and optionally `X-Store-Domain` set to `store.everfallcommunity.com` or `everfall.tebex.io`. The domain applies to that check only. The existing one-minute HTTP check cooldown still applies. Invalid domains return HTTP 400. Do not include the domain header when uploading a verified scan.

This endpoint runs the Worker’s HTTP check. To select the domain for a Scrapling run, use Store Monitoring or the explicit manual workflow override described above.

The external scheduler dispatches the workflow. The website's expected cadence is a presentation and status input, not a control over the external schedule. The Cloudflare minute trigger wakes delivery/role/presence jobs and performs no additional storefront scan. Never use old availability to simulate a real sellout.

If the browser crashes or times out before an access restriction is observed, the workflow makes one plain HTTP recovery attempt using the same selected domain and validation. A challenge, HTTP 403 or rate limit stops recovery. HTTP recovery cannot render JavaScript and may also fail. The workflow reports failure when it cannot verify the category.

### First-run acceptance checklist

Use a test deployment and a test guild. These are success signals, not instructions to exercise production:

| Surface | Verify before announcing readiness |
| --- | --- |
| Worker and SPA | Sign-out screens and direct route reloads serve the real app. `GET /health` shows expected bindings; this alone does not prove a successful store scan. |
| Store state | Public status distinguishes the last attempt from the last successful verification. After a verified check, the current-vehicle-ID API reports `verified: true`. Do not interpret an unavailable or unverified result as zero stock. |
| Discord delivery | A test alert lands once without role pings; an in-place widget refresh keeps the same tracked message. Check event creation only when enabled. |
| Artifact parity | Preview and sent message resolve the same template and artwork. Check Widget Slot and Primary separately, and confirm old raw gallery order still works. |
| Windows | With Discord Desktop open, test **Check now**, count changes, the separate sold-out layout, and expiry over an app restart. Test updating with the exact signed-off ZIP before declaring an updater change released. |
| Error recovery | Check a stale or rejected fixture. Verify existing archive state remains and a retry does not produce an unrelated post. |

### 5. Install Windows Presence separately

For a standard install, use the official Windows x64 ZIP, install 64-bit Node.js 22+ under Program Files, extract the whole ZIP to a writable directory, and keep the EXE beside `Runtime`. Open Discord Desktop and allow activity sharing. Use the main-window **Check now** to distinguish a verified stock result from an unavailable Discord connection. You do not need a personal Discord token. If **Setup needed** remains on a fresh install, ask the operator who owns the bot to configure the installation. The current tray does not have an unpaired personal-only startup mode. Do not share a bot token or pairing secret as a workaround.

Only the bot operator should follow the [pairing and key-rotation guide](desktop/windows/README.md#pair-this-website). Verify the relay from a test scope before opting an installation in. Keep local `Data` when replacing files, and do not copy Windows-protected credentials from one account or PC as a way to transfer pairing.

---

## Advanced workflows and implementation

<details>
<summary><strong>From storefront verification to Discord delivery</strong></summary>

### Verification, delivery, and recovery

```mermaid
flowchart LR
    Store["Everfall Limited Cars"] --> Runner["Scheduled runner: category + listing details"]
    Runner --> V{"Snapshot safe to apply?"}
    V -- "No" --> Keep["Keep verified stock and record the failed check"]
    V -- "Yes" --> Q["Durable release queue"]
    Q --> DB["D1 catalog, settings, and delivery history"]
    Q --> R2["R2 media and archive snapshot"]
    DB --> Web["Homepage, archive and verified presence snapshot"]
    R2 --> Web
    Q --> Discord["New announcements or in-place edits"]
```

- **Identity before availability.** The store's package ID is the join key for observations, archive images, announcements, and admin overrides. Publication state, active stock, and historical detection/sellout timestamps are separate concerns. A page omission, empty response, or transport error is not equivalent to a verified status transition.
- **Presentation precedence.** Store facts are parsed and normalized, then the saved operator overrides determine effective display. The exact copies rendered to the web and Discord can differ by template without changing the underlying observation. The price path is authenticated and is not part of shared catalog JSON.
- **Dispatch continuity.** The release queue retains work through transient processing/storage trouble. Known destinations and tracked Discord receipts support in-place updates without sending another mention. D1 outages can leave the latest R2 archive readable; the fallback is explicitly last-known data and does not claim fresh stock. Discord transport handles rate limits; avoid repeatedly forcing full dispatch to work around a delivery error.
- **Artwork revisions.** The media archive and gallery ordering do not depend on widget selection. An explicit widget selection records a source slot/revision; one output URL identifies a crop revision so a cached Discord image cannot silently become a different image. Re-rendered gallery attachments, event artwork, the bot banner, and a single-image widget are separate placements. Preview a changed selection, then explicitly update tracked messages when required.
- **Scoped Discord rendering.** Announcement templates can use tokens such as `{vehicle_name}`, `{short_description}`, `{features}`, and `{last_verified}`; widgets use values such as `{active_count}`, `{recent_releases}`, and `{last_successful_check}`. The [template variable catalog](src/shared/variables.ts) records supported scopes. Do not assume a Windows activity token works in the website template editor. Text is normalized, mentions are controlled, and payloads are checked against Discord limits.
- **Recovery without reposting.** Use a scoped automation retry after resolving permissions, or refresh an existing deployment after adjusting presentation. A manual edit is not a fresh store observation. A Discord event test is separately published into the designated Test server and cannot confirm live store behavior.

</details>

### Read-only signals versus actions

| Endpoint or control | What it tells you or does |
| --- | --- |
| `GET /health` | Worker and binding check with monitor timing where available. It does not run a store scan. |
| `GET /api/public/heartbeat` | Lightweight monitor heartbeat. Useful when diagnosing public status without loading all listing data. |
| `GET /api/public/current-vehicle-ids?dropTiming=1` | Current verified stock signal for presence, with verification time and verified drop timing when available. A transport error is not sold out. |
| `GET /api/public/bot-banner` | Last publication receipt/image when known. A missing confirmation is not proof that a composite couldn't be generated. |
| **Check Permissions** | Inspects Discord readiness for a selected server without posting a test. |
| **Update Deployed Messages** | Edits selected existing tracked Discord messages using saved configuration. Review scope before running; this is a write action. |
| Protected `/cron` | Maintainer-managed runner entry point, not a health probe. Leave invocation to the configured runner or a deliberate test in an isolated environment. |

### Troubleshoot one part at a time

1. **Could the store be verified?** Check monitoring status and the last successful check. Keep last-known history intact if the storefront response was inconclusive.
2. **Does the website show the same record?** Check the package ID and compare the homepage with the archive detail. A saved archive can stay available while live data is unhealthy.
3. **Can Discord accept the action?** Check the destination, required permissions, and whether the tracked message still exists. Preview formatting separately from delivery.
4. **What are you trying to fix?** Refresh one stale widget or announcement before retrying catalog-wide work. If only Windows presence is wrong, check the desktop connection and the verified public status first.
5. **What evidence should you keep?** Note the time, affected surface, package ID, and expected versus actual output. For a repeatable bug, use [Issues](https://github.com/itschase/ef-limited/issues); for help interpreting a screen, use [Q&A](https://github.com/itschase/ef-limited/discussions/categories/q-a).

### Operations and usage

<details>
<summary><strong>Troubleshooting by symptom</strong></summary>

| Symptom | What to check first |
| --- | --- |
| Sign-in loop or Discord callback error | Compare public origin and redirect URI, including scheme and path. Verify that app ID and client secret belong to the same environment. |
| The monitor says “awaiting verification” | Check the latest runner logs, origin and shared secret. Leave verified archive records alone while investigating the store response. |
| Archive works but server controls or live data do not | Check D1 availability and the monitor health indicator. A delivered archive page may be a fallback, not evidence that database writes succeeded. |
| Discord widget is stale | Confirm destination permission and the tracked message. Check the last successful authoritative scan. If design changed, preview first, then update deployed messages. |
| Only one target fails to refresh | Use that destination's logs or recovery controls. Do not repost the full catalog or mention everybody again to fix a single target. |
| Windows says it cannot verify/stage a release | Confirm you used the official ZIP. Install manually if the installed version still uses the old GitHub URL; quit first and leave `Data` in place. Never disable the digest check. |
| Personal Discord card is absent | Open Discord Desktop, enable its activity sharing and the personal-activity toggle, then use **Check now**. Check whether verified stock is active or the sold-out window has expired. |
| Bot profile changes but channel widget does not (or vice versa) | They use distinct delivery paths. Check the bot relay/Gateway separately from the channel deployment and its message permissions. |

Monitor Workers invocations, D1 rows read/written, Durable Object request counts and R2 operations separately in Cloudflare. Rows read measure database work, not visitors. A Worker resource error is not evidence that a D1 daily quota was exhausted. For a spike, group by Worker and time window before attributing it to monitoring or caching. Old logs and older usage windows should not be mistaken for a current outage.

</details>

---

## Develop and deploy

Use **Node.js 24** to reproduce the web CI environment. Run these checks before proposing code changes.

```sh
npm run lint
npm test
python3 -m unittest discover -s scripts -p 'test_scraper_pricing.py'
node --test desktop/windows/presence.test.mjs
npm run build
npm run check:worker
```

- GitHub Actions runs independent npm and frozen Bun verification; pushes to `staging` can deploy staging after checks. Production uses connected Cloudflare Workers Builds on `master`. The GitHub repo is `itschase/ef-limited`; the existing production Worker and public hostname **were not renamed**. See [deployment configuration](wrangler.toml) and [CI](.github/workflows/deploy.yml).
- Keep `package-lock.json` and `bun.lock` aligned with `package.json`. Use the version in [.bun-version](.bun-version) and run `npm run check:lockfiles` before pushing dependency changes.
- Configure a separate Discord application and resource bindings for staging. Supply `DISCORD_CLIENT_ID` / `DISCORD_APPLICATION_ID`, `DISCORD_PUBLIC_KEY`, `DISCORD_PRIMARY_ADMINISTRATOR`, and `PUBLIC_ORIGIN` as appropriate. Set `DISCORD_CLIENT_SECRET`, `DISCORD_BOT_TOKEN`, `CRON_SECRET`, and optional relay or webhook secrets only in approved secret storage. Discord OAuth callback: `<PUBLIC_ORIGIN>/auth/callback`; interactions: `<PUBLIC_ORIGIN>/interactions`.
- The [store monitor workflow](.github/workflows/store-monitor.yml) accepts external and manual dispatches and skips without its secret. Configure the external scheduler separately. The public expected cadence is adjustable through Shared content, with a source fallback of 15 minutes; changing that display does not reschedule a runner. Avoid overlapping authoritative runners.
- For bundled member release notes, edit the marked website section of [CHANGELOG.md](CHANGELOG.md) and run `npm run changelog:generate`. Commit both the source and its generated catalog. Use the next version rather than overwriting member release history.

Read the [validation notes directory](docs/validation/) for scoped test evidence and operational follow-ups. Use a visible source change and an exact release tag to distinguish fixes in source from fixes shipped to Windows. A GitHub repository rename does not rename storage buckets, Discord app IDs, Worker routes, or the installed Windows executable. UI foundations are adapted from [shadcn-admin](https://github.com/satnaing/shadcn-admin) (MIT); upstream attribution is separate from the EF Limited maintainer identity.


## Contributing

A useful first pull request can be small: improve setup instructions, add a fixture for a storefront parsing edge case, fix an accessibility issue, or make a Discord preview match the delivered message. If you are proposing a new integration, changing what gets collected, or changing live Discord behavior, open an issue first so we can agree on the scope.

1. **Start with a fork and a branch.** Use local fixtures or a test Discord server and isolated Cloudflare resources. Do not aim your runner, previews, or tests at production.
2. **Open a focused pull request.** Explain the problem, what changed, and how you verified it. Include before/after screenshots for visual work, or a small sanitized fixture for parsing or data changes.
3. **Run the relevant checks.** Start with [Develop and deploy](#develop-and-deploy). Keep tokens, server or user data, and personal messages out of commits, screenshots, and logs.

> [!NOTE]
> I’m [itschase](https://github.com/itschase). I built Everfall Limited Watcher for my own use and maintain it around that workflow. You’re welcome to use the hosted tool, fork the repository on GitHub, and send fixes or improvements. It’s a personal project rather than a managed service: outside setups are not guaranteed support, compatibility, or ongoing availability.

## License

Everfall Limited Watcher is **source-available**. The original software that the maintainers have the right to license is offered under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). You may use, modify, self-host, and share covered code for purposes permitted by that license. Commercial use outside those terms requires separate written permission from [itschase](https://github.com/itschase). The license text controls, including its provisions for certain organizations and its notice requirements.

**Why a noncommercial license?** I built the Watcher so people could follow limited drops and explore the archive without paying. I don't intend to put features behind a paywall, require a subscription or donation, or limit access because someone hasn't paid. Ko-fi support is optional and doesn't unlock features. The license keeps reuse of the source code noncommercial unless separately permitted. It doesn't put a payment requirement on using the official hosted Watcher.

Required Notice: Copyright itschase (https://github.com/itschase)

The software license does not grant rights to the project’s branding, Everfall’s names or marks, store listings or media, Discord assets, or any other third-party material. Third-party code keeps its applicable licenses and notices; see [Third-party notices](THIRD_PARTY_NOTICES.md). The official hosted service is governed separately by its [Terms of Service](https://everfall-limited-watcher.itschase.workers.dev/terms-of-service) and [Privacy Policy](https://everfall-limited-watcher.itschase.workers.dev/privacy-policy).

## Support and policies

| What do you need? | Where to go |
| --- | --- |
| Understand a feature, get setup help, or compare workflows | [GitHub Discussions, Q&A](https://github.com/itschase/ef-limited/discussions/categories/q-a) |
| Report a reproducible bug or suggest a specific change | [GitHub Issues](https://github.com/itschase/ef-limited/issues) |
| Ask about your data or make a private request | [Privacy Policy and contact](https://everfall-limited-watcher.itschase.workers.dev/privacy-policy) |

- **Bug reports:** [Open a GitHub issue](https://github.com/itschase/ef-limited/issues) with the affected page or Discord action, the expected result, what happened, and the approximate time. Remove tokens, private messages, and anything else sensitive before attaching logs or screenshots.
- **Privacy requests:** Follow the contact instructions on the [Privacy Policy](https://everfall-limited-watcher.itschase.workers.dev/privacy-policy). Do not post personal details in a public issue.
- **Service terms:** Read the [Terms of Service](https://everfall-limited-watcher.itschase.workers.dev/terms-of-service) for service availability, Discord messaging, and purchase boundaries.
