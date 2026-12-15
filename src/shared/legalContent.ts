import type { LegalPageContentConfig } from "./presentation";
import { LEGACY_LEGAL_CONTENT } from "./legacyLegalContent";
import { safePageDestination } from "./pageSections";

export const LEGAL_CONTENT_VERSION = 4;
export const LEGAL_SECTION_LIMIT = 24;
export const LEGAL_BODY_LIMIT = 12000;

const clause = (id: string, heading: string, body: string) => ({ id, heading, body, enabled: true, locked: false });
const metadata = {
  contentVersion: LEGAL_CONTENT_VERSION,
  showHeader: true, showSections: true, showContact: true,
  badgeText: "", subheading: "", effectiveDate: "December 14, 2026",
  operatorName: "Chase", operatorCountry: "United States",
  contactEmail: "privacy@itschase.net",
  contactUrl: "https://github.com/itschase",
  contactHeading: "Contact",
  contactText: "For legal or privacy requests, use the address below. If you cannot reach us by email, contact Chase through Discord or use GitHub to ask for a private channel. Do not post personal information in public issues.",
  spacingPreset: "standard" as const, sectionAlignment: "left" as const,
};
export const LEGAL_ADDITIONAL_COPY = {
  privacy: {
    notificationSourceHeading: "Notification role source", notificationSourceNotice: "Effective December 3, 2026: operators and the service administrator may choose existing mention roles or a managed EF Limited role. We save this choice in existing server configuration and read role names for its preview. Selection alone does not change membership or role appearance. This setting adds no sign-in scopes, cookies or data categories.",
    notificationHeading: "Personal listing notifications", notificationNotice: "Effective December 2, 2026: when enabled by a server operator or the service administrator, a listing button reads your current Discord role membership and adds or removes the configured notification roles for your account in that server. Discord stores the membership; we do not keep a separate subscriber list. We store server role settings, managed role identifiers, the server identifiers included in one-time setup, role-creation recovery data, and up to 100 recent interaction identifiers and results per server to prevent duplicate changes. Those interaction records do not include member identifiers and are replaced as later interactions are recorded. Existing servers without a mention role receive a one-time opt-in to a silver EF Limited role; later servers must opt in manually. Existing role names and colors are read for management previews and changed only after operator confirmation. Turning the feature off hides the button and stops self-service assignment; it does not delete existing roles or remove their members. No additional sign-in scopes or cookies are required.",
    signInHeading: "Sign-in security", signInNotice: "Popup sign-in handoffs are sent only to this application's origin. The application checks the sending origin and login window before accepting a handoff. These checks do not add OAuth permissions, collected data, or cookies.",
    deliveryHeading: "Alert delivery during interruptions", deliveryNotice: "We keep a separate copy of configured Discord server, channel, and role IDs so verified release alerts can continue during an archive interruption. The delivery queue holds sent message IDs and timestamps until they are saved to the regular delivery history.",
    publicationHeading: "Website content and revisions", publicationNotice: "Website editing stores a private draft and published revisions of website content. Published website content is copied separately from the main database so it can remain available during interruptions. The editor offers the latest 30 published revisions for restoration; older copies are removed on a best-effort basis. An interrupted publication can leave a saved copy pending cleanup. These copies do not include sign-in sessions, private server configuration or member-only vehicle prices. Website content copies may remain available while live monitoring information is unavailable.",
  },
  terms: {
    notificationSourceHeading: "Choosing existing or managed roles", notificationSourceNotice: "Effective December 3, 2026: existing roles may be used for ordinary announcements even above the bot when Discord permits mentioning them. Member toggles remain separate and require assignment eligibility; styling still requires confirmation and valid hierarchy. Selecting existing roles creates or changes no roles. Managed EF Limited setup requires clearing custom mention selections first. Neither choice bypasses Discord permissions or repeats the one-time rollout.",
    notificationHeading: "Notification role controls", notificationNotice: "Effective December 2, 2026: server operators and the service administrator may enable personal notification toggles. If no mention role is selected, the bot creates a silver EF Limited role. Existing mention roles are reused without creating another role and require explicit enablement. Members may subscribe or unsubscribe through the listing button; confirmation is visible only to that member. The bot needs Manage Roles and can manage only assignable roles below its highest role. Self-service roles must not grant server permissions. Renaming existing roles to EF Limited and setting their color to silver requires a separate confirmation and preserves permissions and membership. Disabling the feature preserves existing roles and memberships. Existing roleless servers receive the one-time opt-in; future servers default to off.",
    signInHeading: "Sign-in security", signInNotice: "Complete Discord sign-in through the application. Messages from unrelated sites or windows are rejected. Browser requests to change settings must pass origin checks, and test notifications are restricted to servers designated Test.",
    deliveryHeading: "Alert delivery during interruptions", deliveryNotice: "Verified release alerts may be delivered to the configured Discord channel while the website history is catching up. Store checks and Discord delivery depend on those services being reachable and on the bot retaining permission to post.",
    publicationHeading: "Website availability", publicationNotice: "During an interruption, the website may display a previously published copy of its content. Its publication date does not establish that stock, store verification or Discord connectivity is current. Live information can be unavailable or delayed independently of website content.",
  },
};

const DELIVERY_DISCLOSURES: Record<string, string> = {
  "priv-2": "Signed-in server managers can view delivery times, Discord message links and update status for the servers they manage. The service administrator can view tracked deliveries across configured servers.",
  "priv-3": "Smaller copies of archived images may be stored for vehicle cards.",
  "terms-3": "The service may retry a sold-out edit on an existing tracked announcement. Server managers may also request that edit for a server they manage.",
};

const BUILT_IN_LEGAL_CONTENT: Record<"privacy" | "terms", LegalPageContentConfig> = {
  privacy: { ...metadata, heading: "Privacy Policy", sections: [
    clause("priv-1", "Information we collect", "Chase, based in the United States, operates Everfall Limited Watcher. This policy covers the website, Discord bot, and related monitoring tools. Discord sign-in requests the identify and guilds OAuth2 scopes. Discord provides account identifiers, username and available profile appearance, and basic information about your servers. We use management permissions to determine which servers you may configure. Bot installation uses the bot and applications.commands scopes; channel, role, message and event access also depends on Discord permissions. These permissions are distinct from your sign-in scopes."),
    clause("priv-2", "How information is used", "We use account and server information to authenticate users, verify access, display account appearance, save configuration, and deliver requested Discord features. Stored server information includes server, channel and role identifiers, notification preferences, message and event identifiers, widget settings, synchronization results and automation errors. Optional pinning, sticky widgets and scheduled events use these records and relevant channel permissions. Sticky positioning inspects recent channel message identifiers and types; the service does not maintain an archive of member chat content. Administrator-selected message recovery may inspect a specified message to verify authorship and reconnect updates."),
    clause("priv-3", "Public information and media", "Public storefront listing details and images are collected and archived to display vehicle history and generate listing galleries and event covers. Configured announcements, widgets, events, role mentions, bot activity and status cards are visible to people who can access their Discord destinations. The operator's public Discord profile appearance may be cached and displayed on the website with a GitHub profile link. Signed-in account appearance is also displayed in account and dashboard views."),
    clause("priv-4", "Cookies and temporary information", "A signed HTTP-only session cookie maintains sign-in for up to 24 hours. The cookie may contain Discord account and profile appearance information; signing protects integrity and does not make its contents secret from the device holder. OAuth state, sign-in handoffs, server-access caches, widget confirmations and cooldown records support authentication and operation. Personal workspace spacing and width preferences remain in browser memory and reset on a full reload. Navigation search filters available links locally. We do not use these appearance controls to create a separate persistent user profile."),
    clause("priv-5", "Service providers and external services", "Cloudflare hosts application processing and storage, including D1 for structured records, R2 for archived images, and Durable Object storage for bot Gateway connection state. Legacy Workers KV records may be read during compatibility migrations. Discord supplies account/server information, hosts profile images and receives configured bot actions. Google Fonts receives the network requests needed to load website fonts. External links, including storefront and GitHub links, lead to services with their own policies. Network requests expose connection information to the receiving service; hosting and network providers may process technical request and security data under their own practices. Processing may occur in the United States and other locations used by these providers."),
    clause("priv-6", "Retention", "We retain server settings, tracked delivery records and public listing history as needed to operate the selected features and maintain the archive. Monitor logs are pruned using a seven-day window and an additional record limit; delivery logs use a separate record limit. Those limits do not define the retention of all other operational records. Temporary records have individual expiry rules; becoming unusable at expiry does not necessarily mean immediate physical deletion. Test-event previews expire after ten minutes and are cleaned during later preview generation. Generated cover images may remain in server memory for up to fifteen minutes. Gateway sessions, synchronization errors and cooldown timestamps are retained for connection and operation recovery. Removing the bot or signing out does not, by itself, erase all stored server or operational records."),
    clause("priv-7", "Your choices and requests", "You can sign out, revoke the application's authorization in Discord, remove bot access, and change available server settings. These actions have different effects and do not replace a data-deletion request. Contact the operator using the contact details below to request access, correction or deletion of information relating to you or a server you are authorized to manage. We may need to verify identity or authority through a private channel. Requests are handled according to applicable law and Discord's developer requirements; information that must be retained under applicable law is treated accordingly. Do not include credentials or personal information in public GitHub issues."),
    clause("priv-8", "Security and eligibility", "We use access controls and other safeguards appropriate to the service, but no online service or storage system is completely secure. Use of the service requires meeting Discord's applicable minimum age and any additional requirements under local law. The service is not directed to children below the applicable minimum age. Contact the operator about information believed to have been provided by an ineligible child."),
    clause("priv-9", "Applicable rights and policy changes", "Depending on where you live and the laws that apply, you may have additional rights concerning your personal information, including access, correction, deletion, objection or restriction, portability, and complaints to a competent authority. Contact the operator to exercise an applicable right. Material changes to this policy will be reflected in its effective date and communicated as required by applicable law."),
  ] },
  terms: { ...metadata, heading: "Terms of Service", sections: [
    clause("terms-1", "Service and operator", "Everfall Limited Watcher is operated by Chase in the United States. It is an independent community utility for viewing public vehicle listings and configuring related Discord notifications and automation. It is not affiliated with or endorsed by Everfall Roleplay, Tebex, Discord, FiveM or Rockstar Games. These Terms govern use of the website, bot and related tools, subject to rights and obligations that applicable law does not permit us to exclude."),
    clause("terms-2", "Eligibility and authorized use", "You must meet Discord's applicable age requirements and have authority to use and configure the service. You may manage only servers for which you hold the required permissions. Keep account access secure and promptly report suspected unauthorized use. You must not circumvent access controls, misuse credentials, disrupt the service, or use its tools to violate applicable law or third-party rights. Discord's own terms and policies apply separately to Discord use."),
    clause("terms-3", "Server configuration and automation", "Server managers are responsible for their selected channels, role mentions, destinations, links and enabled features. Permission checks reflect information available at the time and do not guarantee future access or delivery. Saving settings does not itself broadcast notifications. Explicit deployment, recovery and retry actions may create, edit, move or remove the selected Discord messages or events. Enabled automation may act during subsequent monitoring. Test features are restricted to designated test servers and simulated vehicles do not represent real availability."),
    clause("terms-4", "Availability and purchasing decisions", "Listings, images, specifications, prices, timestamps and availability are informational and may be incomplete, inaccurate or delayed. Monitoring and Discord delivery depend on external systems; alerts may be late, missed, duplicated or interrupted. A displayed listing or notification does not reserve stock or guarantee an opportunity to purchase. Confirm current information and purchase terms with the storefront before acting. Purchases made through an external store are governed by that store's terms and are not transactions supplied by this monitoring service."),
    clause("terms-5", "Third-party services and content", "We do not control Discord, storefronts, external websites or their availability and policies. Trademarks, screenshots and third-party media remain subject to their owners' rights. Displaying or archiving material does not transfer ownership or grant a license beyond rights otherwise available. Contact the operator with a specific rights concern and enough information to identify the material. You are responsible for having authority to supply configuration text, links or other material you submit."),
    clause("terms-6", "Service changes and termination", "Features and access may change, be suspended or end, including because of abuse, security issues, external service changes or operational limitations. We will provide notice where required by applicable law. Disabling a feature, revoking authorization or removing the bot may stop future actions without erasing all stored records or previously published Discord content. Information handling and deletion requests are described in the Privacy Policy."),
    clause("terms-7", "Warranties and responsibility", "To the extent permitted by applicable law, the service is provided as available and as is, without warranties of uninterrupted operation, error-free information, fitness for a particular purpose or guaranteed delivery. You are responsible for evaluating information before relying on it and for reviewing the effects of your configuration. Nothing in these Terms excludes a warranty, remedy or consumer right that applicable law does not allow to be excluded."),
    clause("terms-8", "Limitations of liability", "To the extent permitted by applicable law, the operator is not liable for indirect or consequential losses arising from use of or inability to use the service, including lost purchase opportunities, lost profits or interruption caused by third-party services. This provision does not exclude or limit liability for fraud, willful misconduct, gross negligence where it cannot lawfully be limited, or any other liability that applicable law does not permit to be excluded or limited."),
    clause("terms-9", "Updates, privacy and contact", "The Privacy Policy explains information collection and handling. Changes to these Terms will be identified by an updated effective date, with notice or renewed agreement where applicable law requires it. Questions, complaints and rights concerns may be raised using the operator contact below. Any dispute remains subject to applicable law and mandatory rights; these Terms do not select a particular US state, court or arbitration forum."),
  ] },
};

function addDeliveryDisclosure(section: LegalPageContentConfig["sections"][number]) {
  const disclosure = DELIVERY_DISCLOSURES[section.id];
  return disclosure ? { ...section, body: `${section.body} ${disclosure}` } : section;
}

const PRIOR_LEGAL_CONTENT: typeof BUILT_IN_LEGAL_CONTENT = {
  privacy: { ...BUILT_IN_LEGAL_CONTENT.privacy, sections: BUILT_IN_LEGAL_CONTENT.privacy.sections.map(addDeliveryDisclosure) },
  terms: { ...BUILT_IN_LEGAL_CONTENT.terms, sections: BUILT_IN_LEGAL_CONTENT.terms.sections.map(addDeliveryDisclosure) },
};

export const DEFAULT_LEGAL_CONTENT: typeof BUILT_IN_LEGAL_CONTENT = {
  terms: { ...metadata, heading: "Terms of Service", sections: [
    clause("terms-1", "Scope and eligibility", "These Terms cover the Everfall Limited Watcher website, Discord bot, and related services. Everfall Limited Watcher is independently operated by Chase. It is not owned, operated, sponsored, or endorsed by [Everfall](https://everfall.net/), and it is not an official Everfall service. By using the service, you agree to these Terms. If you do not agree, do not use the service. You must meet Discord’s minimum age requirement for your location and any applicable legal requirements. If you use the service on behalf of a Discord server or organization, you must have authority to do so."),
    clause("terms-2", "Authorized use", "Use the service lawfully and only with the permissions you are entitled to exercise. Do not impersonate others, access accounts or servers without authorization, evade access controls, interfere with the service, send spam or harassment, or infringe anyone’s rights. Keep your account secure and notify us if you suspect unauthorized use. Use of Discord remains subject to [Discord’s Terms of Service](https://discord.com/terms), [Community Guidelines](https://discord.com/guidelines), and any applicable server rules."),
    clause("terms-3", "Discord messages and permissions", "Server managers are responsible for the channels, audiences, role mentions, and automated messages they authorize. The bot may post and update messages in authorized channels. If a server offers optional role-based alerts, members can opt in or out through Discord. The bot’s ability to post messages or manage roles depends on the permissions Discord grants.\n\nSetup DMs are limited to welcome messages and reminders about incomplete setup, when enabled and expressly authorized by the recipient. If you invite the bot through a flow that shows the setup-DM notice, choosing to proceed authorizes only the messages described in that notice. A reminder is sent only if setup is still incomplete after the stated delay. A one-time manual setup DM also requires the recipient’s express permission. Installing the bot by another route does not, by itself, authorize DMs. We do not send promotional DMs."),
    clause("terms-4", "Listings, alerts, and purchases", "Listings, prices, images, dates, and stock information are provided for reference. They may be inaccurate, incomplete, or out of date. Alerts may be delayed, missed, duplicated, or interrupted. A listing or alert does not reserve an item or guarantee that you can buy it. Confirm availability, price, and purchase terms directly with the storefront. We do not sell the listed items, process those purchases, or handle refunds or disputes with the seller."),
    clause("terms-5", "Third parties and content rights", "We do not speak or act on behalf of Everfall, its storefront, or its staff. We are not affiliated with or endorsed by Tebex, Discord, FiveM, or Rockstar Games. Third-party services have their own terms and policies, and we do not control their availability or decisions. Third-party names, images, and other materials remain subject to their owners’ rights. If you submit text, links, or media for use with the service, you must have permission to use and share them. To report a rights concern, identify the material and contact us privately."),
    clause("terms-6", "Changes to the service and ending use", "We may change, suspend, or permanently discontinue all or any part of the service at any time, with or without advance notice, except where applicable law requires notice. This includes the website, archive, Discord bot, and alerts. We may also restrict access for misuse, security concerns, or operational reasons. You can stop using the service, revoke its authorization through Discord, or remove the bot if you manage the server. Removing the bot does not delete messages already posted or automatically erase all records. The [Privacy Policy](https://everfall-limited-watcher.itschase.workers.dev/privacy-policy) explains how we handle information and deletion requests."),
    clause("terms-7", "Warranties and limits of liability", "To the extent permitted by applicable law, the service is provided “as is” and “as available,” without express or implied warranties. We do not guarantee that the service or any feature will continue, that the archive will remain accessible, that information will be accurate or current, or that an alert will reach you. To the extent permitted by applicable law, the operator is not liable for indirect, incidental, special, or consequential losses, including lost profits or missed purchase opportunities, arising from use of, reliance on, or inability to use the service. Nothing in these Terms excludes liability for fraud or willful misconduct, limits any liability that cannot lawfully be limited, or affects mandatory consumer rights or remedies."),
    clause("terms-8", "Changes to these Terms", "The rules above about service availability are separate from changes to these Terms. We may revise these Terms from time to time. We will post the revised Terms and their effective date, and give reasonable notice of material changes before they take effect. To the extent permitted by law, if you continue using the service after an update takes effect and any required notice has been given, you agree to the revised Terms. If the law requires separate acceptance, we will ask for it. If you do not agree, stop using the service."),
  ] },
  privacy: { ...metadata, heading: "Privacy Policy", sections: [
    clause("priv-1", "Scope", "This policy applies to the Everfall Limited Watcher website, Discord bot, and related services, which Chase operates independently of [Everfall](https://everfall.net/). It does not cover Everfall’s website, game servers, official Discord services, or storefront. Those services and Discord itself have their own privacy policies."),
    clause("priv-2", "Information we collect and why", "- **Discord sign-in.** Discord provides your account ID, username, available profile details, and basic information about the servers you belong to. We use this information to sign you in, display your account, and check which servers you may manage. Sign-in does not give us access to your private Discord conversations.\n- **Server settings and bot activity.** We use server, channel, role, message, and event identifiers, along with settings and activity records, to provide requested features, manage delivery, prevent duplicate actions, and troubleshoot. We may check role membership when you opt into or out of alerts. We do not maintain a separate subscriber list. Some features check recent message identifiers and types or inspect a message selected for recovery. We do not maintain an archive of member chat.\n- **Setup messages and support.** To respect your choices and avoid repeat messages, we may keep the server and recipient identifiers, Discord name, authorization or cancellation, and delivery outcome and time. We may verify who owns, manages, or installed the bot in a server. If you give permission directly for a one-time setup message, we record that permission was confirmed without keeping the conversation as evidence. If you contact us for support, we use what you provide to respond.\n- **Public information.** We archive public storefront listings and images. The website may display the operator’s public Discord profile and a public community invite. Bot posts and events are visible to people who have access to the Discord destination where they appear.\n\nWhere data protection law requires a legal basis, we use account and server information as necessary to provide the service you request. We rely on our legitimate interests in securing the service, preventing abuse and duplicate sends, and diagnosing delivery problems where those interests do not override your rights. We use consent for optional setup DMs where consent is the applicable legal basis, and process information as needed to comply with legal obligations. You can browse public pages without signing in. Discord account information is required for sign-in and server-management features; permission to receive setup DMs is separate and is not required to browse public pages."),
    clause("priv-3", "Cookies and service providers", "We use cookies and temporary sign-in records to maintain and protect Discord sign-in. The sign-in cookie lasts up to 24 hours. Embedded sign-in may use a cookie partitioned by the site you are visiting, where your browser supports it. You can restrict cookies through your browser, but sign-in may not work.\n\nCloudflare hosts and stores service data. Discord provides account and server information, hosts profile media, and delivers messages and other bot actions. Your browser may connect to Google Fonts to load typefaces. These providers may process technical information, such as your IP address and request details. Purchases take place outside our service. We do not receive your payment details or order information from the storefront. If you follow a link to Everfall, GitHub, Discord, or the storefront, the destination’s own privacy policy applies. Information may be processed in the United States and other locations where the providers operate. We may also disclose information when legally required."),
    clause("priv-4", "Retention and security", "We retain information as needed to provide the service, maintain public listing history, resolve delivery and support issues, prevent duplicate actions, and meet legal obligations. Sign-in and temporary records have their own expiration periods. Store-monitoring logs are subject to a seven-day cleanup window and a record limit; delivery logs have a separate record limit. Verified bot removal or reinstallation clears prior setup but does not automatically erase delivery history or messages already posted to Discord. If we discontinue the service, we will delete Discord API data as required by Discord’s developer terms, except where applicable law requires us to retain it. Other personal information will be deleted when it is no longer needed for the purposes stated in this policy, subject to applicable legal obligations. This does not remove copies already posted to Discord. We use access controls and other safeguards to protect information, but no service can guarantee complete security."),
    clause("priv-5", "Your choices and rights", "You can sign out, revoke authorization in Discord, change available settings, and, if you manage a server, remove the bot. You can withdraw permission for setup DMs by contacting us. These actions do not replace a request to delete information already held.\n\nDepending on where you live, you may have rights to access, correct, delete, or receive a copy of your information, object to or restrict its use, withdraw consent, or complain to your privacy regulator. Use the contact details below to send requests. Where the EU or UK GDPR applies, we respond without undue delay and ordinarily within one month. If a lawful extension is needed, we will tell you why within that first month. You may also complain to your local data protection authority, or to the Information Commissioner’s Office in the United Kingdom. We may need to verify your identity or your authority to act for a server. We handle requests under applicable law and Discord’s developer requirements. The service is not directed to children below Discord’s applicable minimum age. Please contact us if you believe we have received information from a child below that age."),
    clause("priv-6", "Changes to this policy", "We may update this policy as our practices or legal obligations change. We will post the revised policy and its effective date and give reasonable notice of material changes, including advance notice where required by law. If a change requires your consent, we will ask for it before applying the change to your information. Continuing to use the service is not a substitute for that consent."),
  ] },
};

const sameClauses = (sections: LegalPageContentConfig["sections"] | undefined, reference: LegalPageContentConfig["sections"]) =>
  Boolean(Array.isArray(sections) && sections.length === reference.length && sections.every((section, i) =>
    section && section.id === reference[i].id && section.heading === reference[i].heading && section.body === reference[i].body && section.enabled !== false
  ));

/** Refresh known prior policies. Preserve custom copy and only carry forward edited notices. */
export function migrateLegalContent(input: Partial<LegalPageContentConfig> | undefined, kind: "privacy" | "terms"): Partial<LegalPageContentConfig> | undefined {
  if (!input || input.contentVersion === LEGAL_CONTENT_VERSION) return input;
  const defaults = DEFAULT_LEGAL_CONTENT[kind];
  const previous = LEGAL_ADDITIONAL_COPY[kind];
  const extra = (["notification", "notificationSource", "signIn", "delivery", "publication"] as const).flatMap(key => {
    const title = `${key}Heading` as const;
    const notice = `${key}Notice` as const;
    const body = input[notice];
    return body?.trim() && body !== previous[notice] ? [clause(`custom-${key}`, input[title] || previous[title], body)] : [];
  });
  const known = !input.sections || sameClauses(input.sections, LEGACY_LEGAL_CONTENT[kind].sections)
    || sameClauses(input.sections, BUILT_IN_LEGAL_CONTENT[kind].sections) || sameClauses(input.sections, PRIOR_LEGAL_CONTENT[kind].sections);
  const knownContact = !input.contactEmail || input.contactEmail === LEGACY_LEGAL_CONTENT[kind].contactEmail || input.contactEmail.endsWith("@users.noreply.github.com");
  return {
    ...input,
    contentVersion: LEGAL_CONTENT_VERSION,
    sections: [...(known ? defaults.sections : input.sections || []), ...extra],
    ...(known ? { effectiveDate: defaults.effectiveDate } : {}),
    ...(!input.operatorName || input.operatorName === LEGACY_LEGAL_CONTENT[kind].operatorName ? { operatorName: defaults.operatorName, operatorCountry: input.operatorCountry || defaults.operatorCountry } : {}),
    ...(knownContact ? { contactEmail: defaults.contactEmail, contactText: defaults.contactText } : {}),
  };
}

const text = (value: unknown, fallback: string, limit: number) => typeof value === "string" ? value.replace(/<[^>]*>/g, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, limit) : fallback;

export function normalizeLegalPageContent(input: Partial<LegalPageContentConfig> | undefined, fallback: LegalPageContentConfig, kind: "privacy" | "terms"): LegalPageContentConfig {
  const source = migrateLegalContent(input, kind) || {};
  const defaults = DEFAULT_LEGAL_CONTENT[kind];
  const seen = new Set<string>();
  return {
    contentVersion: LEGAL_CONTENT_VERSION,
    showHeader: true,
    showSections: true,
    showContact: true,
    badgeText: text(source.badgeText, fallback.badgeText, 80),
    heading: text(source.heading, fallback.heading, 120),
    subheading: text(source.subheading, fallback.subheading, 400),
    operatorName: text(source.operatorName, fallback.operatorName, 120),
    operatorCountry: text(source.operatorCountry, fallback.operatorCountry ?? defaults.operatorCountry!, 120),
    effectiveDate: text(source.effectiveDate, fallback.effectiveDate, 60),
    contactEmail: text(source.contactEmail, fallback.contactEmail, 120),
    contactUrl: safePageDestination(source.contactUrl ?? fallback.contactUrl ?? defaults.contactUrl),
    contactText: text(source.contactText, fallback.contactText ?? defaults.contactText!, 1200),
    contactHeading: text(source.contactHeading, fallback.contactHeading ?? "Contact", 160),
    spacingPreset: source.spacingPreset === "compact" || source.spacingPreset === "spacious" ? source.spacingPreset : source.spacingPreset === "standard" ? "standard" : fallback.spacingPreset,
    sectionAlignment: source.sectionAlignment === "center" ? "center" : "left",
    sections: (Array.isArray(source.sections) ? source.sections : fallback.sections).slice(0, LEGAL_SECTION_LIMIT).filter(section => {
      if (!section || typeof section !== "object" || seen.has(section.id)) return false;
      seen.add(section.id); return true;
    }).map((section, index) => ({
      id: text(section.id, `${kind}-${index + 1}`, 48),
      heading: text(section.heading, "", 160), body: text(section.body, "", LEGAL_BODY_LIMIT),
      enabled: section.enabled !== false, locked: false,
    })),
  };
}

export function legalContentErrors(pages: unknown): string[] {
  if (!pages || typeof pages !== "object") return [];
  const errors: string[] = [];
  const nonempty = (value: unknown) => typeof value === "string" && Boolean(value.trim());
  for (const kind of ["privacy", "terms"] as const) {
    const page = (pages as Record<string, unknown>)[kind];
    if (page === undefined) continue;
    const label = kind === "privacy" ? "Privacy Policy" : "Terms of Service";
    if (!page || typeof page !== "object" || Array.isArray(page)) { errors.push(`${label}: invalid document.`); continue; }
    const value = page as Record<string, any>;
    if (value.showHeader === false || value.showSections === false || value.showContact === false) errors.push(`${label}: keep the document heading, clauses and contact visible.`);
    if (!nonempty(value.heading) || !nonempty(value.operatorName) || !nonempty(value.effectiveDate)) errors.push(`${label}: heading, operator and effective date are required.`);
    const address = nonempty(value.contactEmail) ? value.contactEmail.trim() : "";
    const usableEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) && !address.endsWith("@users.noreply.github.com");
    if (!safePageDestination(value.contactUrl) && !usableEmail) errors.push(`${label}: provide a contact URL or a deliverable email address. GitHub noreply addresses cannot receive requests.`);
    if (!Array.isArray(value.sections)) { errors.push(`${label}: clauses must be a list.`); continue; }
    if (!value.sections.some((section: any) => section && typeof section === "object" && section.enabled !== false)) errors.push(`${label}: at least one visible clause is required.`);
    if (value.sections.length > LEGAL_SECTION_LIMIT) errors.push(`${label}: use at most ${LEGAL_SECTION_LIMIT} clauses.`);
    const ids = new Set<string>();
    for (const section of value.sections) {
      if (!section || typeof section !== "object" || !nonempty(section.id) || ids.has(section.id) || section.id.length > 48) { errors.push(`${label}: clauses need unique valid identifiers.`); continue; }
      ids.add(section.id);
      if (typeof section.body !== "string" || typeof section.heading !== "string") { errors.push(`${label}: clause headings and bodies must be text.`); continue; }
      if (section.body.length > LEGAL_BODY_LIMIT || section.heading.length > 160) errors.push(`${label}: a clause exceeds the supported length.`);
      if (section.enabled !== false && (!nonempty(section.heading) || !nonempty(section.body))) errors.push(`${label}: visible clauses need a heading and body.`);
    }
  }
  return errors;
}
