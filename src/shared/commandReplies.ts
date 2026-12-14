import { DEFAULT_PLATFORM_EMBED, cleanEmbed, discordEmbed, type PlatformEmbed } from "./platformServer";

export type ReplyTemplate = { content: string; embed: PlatformEmbed | null };

function define(
  label: string,
  body: string,
  variables: string,
  title = "",
  color = "#27272A",
  fields: [string, string, boolean?][] = [],
) {
  const template: ReplyTemplate = {
    content: title ? "" : body,
    embed: title
      ? {
          ...DEFAULT_PLATFORM_EMBED,
          title,
          description: body,
          color,
          fields: fields.map(([name, value, inline = false]) => ({ name, value, inline })),
          footer: { text: "Only visible to you", iconUrl: "" },
        }
      : null,
  };
  return { label, template, variables: variables.split(" ").filter(Boolean) };
}

export const replies = {
  help: define(
    "/help · Command guide",
    "Manage limited vehicle alerts for this server.",
    "channel roles cadence",
    "Everfall Limited Watcher",
    "#27272A",
    [
      ["Alert channel", "{channel}", true],
      ["Store checks", "{cadence}", true],
      ["Notification roles", "{roles}"],
      [
        "Set up alerts",
        "`/setup`  Choose a channel\n`/add-role`  Add a notification role\n`/remove-role`  Remove a notification role",
      ],
      [
        "Monitor the store",
        "`/check`  Post unsent active drops\n`/widget`  Preview a live stock board\n`/help`  Show this guide",
      ],
    ],
  ),
  addMissing: define("/add-role · Missing role", "Specify a role to add.", ""),
  addDenied: define(
    "/add-role · Permission",
    "You need **Manage Server** or **Administrator** permissions to run `/add-role`.",
    "",
  ),
  add: define(
    "/add-role · Success",
    "{role} will be notified about new drops.",
    "role roles",
    "Notification role added",
    "#10B981",
    [["Notification roles", "{roles}"]],
  ),
  checkPosted: define(
    "/check · Drops posted",
    "Posted **{count}** active vehicle drop(s) to {channel}.",
    "count channel",
  ),
  checkEmpty: define("/check · No drops", "No active limited vehicles were posted.{notice}", "notice"),
  checkDenied: define(
    "/check · Permission",
    "You need Manage Server or Administrator permissions to use `/check`.",
    "",
  ),
  checkWarning: define("/check · Posting failed", "Could not post to {channel}. {error}", "channel error"),
  required: define(
    "/check · Setup required",
    "Choose an alert channel below or use `/setup`. Add optional notification roles with `/add-role`.",
    "",
    "Set up alerts first",
    "#F59E0B",
    [],
  ),
  checkFailed: define("/check · Store check failed", "{error}", "error"),
  dmCancel: define("/help · DM cancelled", "Your pending setup DM request has been cancelled.", ""),
  dmDenied: define("/help · DM permission", "Use /help as a server manager.", ""),
  dmRequest: define(
    "/help · DM requested",
    "You requested one private setup DM within seven days if you are the installer or owner and no channel is configured. Cancel anytime in /help.",
    "",
  ),
  removeMissing: define("/remove-role · Missing role", "Specify a role to remove.", ""),
  removeDenied: define(
    "/remove-role · Permission",
    "You need **Manage Server** or **Administrator** permissions to run `/remove-role`.",
    "",
  ),
  remove: define(
    "/remove-role · Success",
    "{role} has been removed from drop alerts.",
    "role roles",
    "Notification role removed",
    "#10B981",
    [["Notification roles", "{roles}"]],
  ),
  invalidChannel: define("/setup · Invalid channel", "Please specify a valid channel.", ""),
  setupError: define(
    "/setup · Missing permissions",
    "{error}\n{missing}\nYour previous settings are unchanged.",
    "error missing",
    "Cannot save alert channel",
    "#EF4444",
    [],
  ),
  setupDenied: define(
    "/setup · Permission",
    "You need Manage Server or Administrator permissions to run `/setup`.",
    "",
  ),
  setup: define(
    "/setup · Success",
    "New drops will appear in {channel}. Use `/check` to post unsent drops.",
    "channel roles",
    "Alert channel saved",
    "#10B981",
    [["Notification roles", "{roles}"]],
  ),
  cancelled: define("/widget · Cancelled", "Widget deployment cancelled. No public message was posted.", ""),
  widgetConfirmDenied: define(
    "/widget · Confirmation permission",
    "You need Manage Server or Administrator permissions to deploy status widgets.",
    "",
  ),
  posted: define(
    "/widget · Deployed",
    "[Live status widget]({link}) posted in {channel}. Message ID `{message}`. It will update automatically.",
    "link channel message",
  ),
  deployFailed: define("/widget · Deployment error", "Widget deployment failed. {error}", "error"),
  expired: define(
    "/widget · Expired",
    "This widget preview confirmation has expired. Please run `/widget` again.",
    "",
  ),
  widgetChannel: define(
    "/widget · Invalid channel",
    "Run `/widget` inside the text channel where you want the live status widget posted.",
    "",
  ),
  noTarget: define(
    "/widget · Missing destination",
    "Could not determine target channel for widget deployment.",
    "",
  ),
  postDenied: define(
    "/widget · Missing post permissions",
    "Cannot post in {channel}. {error}",
    "channel error",
  ),
  previewDenied: define(
    "/widget · Missing preview permissions",
    "Cannot deploy in {channel}. {error}",
    "channel error",
  ),
  widgetDenied: define(
    "/widget · Permission",
    "You need Manage Server or Administrator permissions to deploy a live status widget.",
    "",
  ),
  postError: define("/widget · Posting failed", "Could not post in {channel}. {error}", "channel error"),
  previewFailed: define("/widget · Preview error", "Cannot generate a preview. {error}", "error"),
  preview: define(
    "/widget · Private preview",
    "**Live Status Widget Preview**\nConfirm to post this auto-updating widget publicly in {channel}. No roles will be mentioned.",
    "channel",
  ),
  widgetServer: define("/widget · Server only", "This action only works in a server.", ""),
  storage: define(
    "/widget · Storage unavailable",
    "Widget confirmation storage is unavailable. Please try `/widget` again later.",
    "",
  ),
  mismatch: define(
    "/widget · Wrong channel",
    "Confirmation does not match this server or channel. Run `/widget` again.",
    "",
  ),
  owner: define(
    "/widget · Wrong owner",
    "Only the administrator who initiated `/widget` can confirm or cancel this preview.",
    "",
  ),
  selectError: define(
    "Channel menu · Missing permissions",
    "{error}\n{missing}\nYour previous settings are unchanged.",
    "error missing",
    "Cannot save alert channel",
    "#EF4444",
    [],
  ),
  selectDenied: define(
    "Channel menu · Permission",
    "You need Manage Server or Administrator permissions to change the alert channel.",
    "",
  ),
  select: define(
    "Channel menu · Success",
    "New drops will appear in {channel}. Use `/check` to post unsent drops.",
    "channel roles",
    "Alert channel saved",
    "#10B981",
    [["Notification roles", "{roles}"]],
  ),
  toggleDenied: define(
    "Notifications · Invalid button",
    "Use this button on a listing posted by Everfall Limited Watcher inside your server.",
    "",
  ),
  toggle: define("Notifications · Role update", "{result}", "result"),
  toggleFailed: define("Notifications · Update failed", "{result}", "result"),
  action: define("Other · Action received", "Action received.", ""),
  server: define(
    "Other · Server only",
    "Run this command inside a Discord server.",
    "",
    "Server only",
    "#EF4444",
    [],
  ),
  unknown: define("Other · Unknown command", "Unknown command.", ""),
  scanPosted: define(
    "Scan button · Drops posted",
    "Posted **{count}** active vehicle drop(s) to {channel}.",
    "count channel",
    "Drops posted",
    "#10B981",
    [],
  ),
  scanEmpty: define(
    "Scan button · No drops",
    "No active limited vehicles were posted.{notice}",
    "notice",
    "No drops",
    "#F59E0B",
    [],
  ),
  scanDenied: define(
    "Scan button · Permission",
    "You need Manage Server or Administrator permissions to run this command.",
    "",
  ),
  scanWarning: define(
    "Scan button · Posting failed",
    "Could not post to {channel}. {error}",
    "channel error",
    "Posting failed",
    "#F59E0B",
    [],
  ),
  scanServer: define("Scan button · Server only", "This action only works in a server.", ""),
  scanFailed: define(
    "Scan button · Store check failed",
    "{error}",
    "error",
    "Store check failed",
    "#F59E0B",
    [],
  ),
};
export type ReplyId = keyof typeof replies;

export function validateReply(id: ReplyId, raw: ReplyTemplate): ReplyTemplate {
  if (typeof raw?.content !== "string" || raw.content.length > 2000)
    throw new Error("Message text must be at most 2,000 characters.");
  const content = raw.content.trim();
  const e = raw.embed;
  if (!content && !e) throw new Error("Add message text or an embed.");
  if (e && (!/^#[\da-f]{6}$/i.test(e.color) || !Array.isArray(e.fields) || e.fields.length > 25))
    throw new Error("Choose a valid color and use at most 25 fields.");
  if (
    e &&
    [e.url, e.thumbnailUrl, e.imageUrl, e.author?.url, e.author?.iconUrl, e.footer?.iconUrl].some((url) =>
      /\{\w+\}/.test(url),
    )
  ) {
    throw new Error("Use variables in text only. Links and images require fixed HTTPS URLs.");
  }
  const embed = e === null ? null : cleanEmbed(e, true);
  const texts = [
    content,
    ...(embed
      ? [
          embed.title,
          embed.description,
          embed.author.name,
          embed.footer.text,
          ...embed.fields.flatMap((f) => [f.name, f.value]),
        ]
      : []),
  ];
  for (const text of texts) {
    for (const match of text.matchAll(/\{(\w+)\}/g)) {
      if (!replies[id].variables.includes(match[1])) throw new Error("Unknown variable " + match[0]);
    }
  }
  return { content, embed };
}

export function renderReply(template: ReplyTemplate, values: Record<string, string>) {
  const expand = (text: string, max: number) =>
    text
      .replace(/\{(\w+)\}/g, (_, key) => values[key] ?? "")
      .trim()
      .slice(0, max);
  const content = expand(template.content, 2000);
  const e = template.embed;
  const embeds = [];
  if (e) {
    const fields = e.fields
      .map((f) => ({ name: expand(f.name, 256), value: expand(f.value, 1024), inline: f.inline }))
      .filter((f) => f.name && f.value);
    embeds.push(
      discordEmbed(
        cleanEmbed({
          ...e,
          fields,
          title: expand(e.title, 256),
          description: expand(e.description, 4096),
          author: { ...e.author, name: expand(e.author.name, 256) },
          footer: { ...e.footer, text: expand(e.footer.text, 2048) },
        }),
      ),
    );
  }
  if (!content && !embeds.length) throw new Error("The response would be empty.");
  return { content, embeds, allowed_mentions: { parse: [] } };
}
