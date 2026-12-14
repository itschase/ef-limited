export interface PlatformEmbed {
  title: string;
  description: string;
  url: string;
  color: string;
  author: { name: string; url: string; iconUrl: string };
  thumbnailUrl: string;
  imageUrl: string;
  footer: { text: string; iconUrl: string };
  fields: { name: string; value: string; inline: boolean }[];
  timestamp: boolean;
  buttonLabel: string;
}

export interface PlatformServerConfig {
  guildId: string | null;
  channelId: string | null;
  joinUrl: string | null;
  messageId: string | null;
  inviteError?: string | null;
  embed: PlatformEmbed;
}

export const DEFAULT_PLATFORM_EMBED: PlatformEmbed = {
  title: "Everfall Limited Watcher",
  description: "Follow new limited vehicle releases and live stock updates here, or add Everfall Limited Watcher to your own Discord server.",
  url: "",
  color: "#18181B",
  author: { name: "", url: "", iconUrl: "" },
  thumbnailUrl: "",
  imageUrl: "",
  footer: { text: "", iconUrl: "" },
  fields: [],
  timestamp: false,
  buttonLabel: "Add to My Server",
};

export function normalizeCommunityInvite(value: unknown): string {
  if (typeof value !== "string") return "";
  const raw = value.trim();
  if (!/^https:\/\//i.test(raw) || /[\s\\]/.test(raw)) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && parsed.hostname && !parsed.username && !parsed.password ? raw : "";
  } catch {
    return "";
  }
}

export function homeCommunityInviteOverride(home: { communityCtaUrl?: string; primaryCtaUrl?: string }): string {
  // Existing revisions used the old primary field for some community links.
  // An explicit blank in the new field selects the generated fallback instead.
  if (home.communityCtaUrl !== undefined) return normalizeCommunityInvite(home.communityCtaUrl);
  // Only treat the legacy generic CTA as a community invite when recognizable
  // as one. The explicit community field itself allows any HTTPS hostname.
  const legacy = normalizeCommunityInvite(home.primaryCtaUrl);
  return /^https:\/\/(?:discord\.gg\/|(?:www\.)?discord(?:app)?\.com\/invite\/|dsc\.gg\/)[a-z0-9_-]{2,64}\/?$/i.test(legacy) ? legacy : "";
}
export function cleanEmbed(value: unknown, strict = false): PlatformEmbed {
  const input = value as PlatformEmbed;
  if (!input || typeof input !== "object") throw new Error("Provide an embed draft.");
  const text = (value: unknown, max: number) => {
    const result = typeof value === "string" ? value.trim() : "";
    if (strict && (typeof value !== "string" || result.length > max)) throw new Error("Check the embed text limit of " + max + " characters.");
    return result.slice(0, max);
  };
  const link = (value: unknown) => {
    const result = text(value, 2048);
    if (result && !/^https:\/\//i.test(result)) throw new Error("Embed links must use HTTPS.");
    if (result && !normalizeCommunityInvite(result)) throw new Error("Provide a valid HTTPS link.");
    return result;
  };
  const embed: PlatformEmbed = {
    title: text(input.title, 256), description: text(input.description, 4096), url: link(input.url),
    color: /^#[0-9a-f]{6}$/i.test(input.color) ? input.color : "#18181B",
    author: { name: text(input.author?.name, 256), url: link(input.author?.url), iconUrl: link(input.author?.iconUrl) },
    thumbnailUrl: link(input.thumbnailUrl), imageUrl: link(input.imageUrl),
    footer: { text: text(input.footer?.text, 2048), iconUrl: link(input.footer?.iconUrl) },
    fields: Array.isArray(input.fields) ? input.fields.slice(0, 25).map(field => ({ name: text(field.name, 256), value: text(field.value, 1024), inline: field.inline === true })) : [],
    timestamp: input.timestamp === true, buttonLabel: text(input.buttonLabel, 80) || "Add to My Server",
  };
  if (!embed.title && !embed.description) throw new Error("Provide an embed title or description.");
  if (embed.fields.some(field => !field.name || !field.value)) throw new Error("Every field needs a name and value.");
  const length = embed.title.length + embed.description.length + embed.author.name.length + embed.footer.text.length + embed.fields.reduce((sum, field) => sum + field.name.length + field.value.length, 0);
  if (length > 6000) throw new Error("Embed text must total at most 6,000 characters.");
  return embed;
}

export function discordEmbed(e: PlatformEmbed) {
  return {
    title: e.title || undefined, description: e.description || undefined, url: e.url || undefined,
    color: parseInt(e.color.slice(1), 16), fields: e.fields,
    author: e.author.name ? { name: e.author.name, url: e.author.url || undefined, icon_url: e.author.iconUrl || undefined } : undefined,
    footer: e.footer.text ? { text: e.footer.text, icon_url: e.footer.iconUrl || undefined } : undefined,
    thumbnail: e.thumbnailUrl ? { url: e.thumbnailUrl } : undefined,
    image: e.imageUrl ? { url: e.imageUrl } : undefined,
    timestamp: e.timestamp ? new Date().toISOString() : undefined,
  };
}
