import { serverSettingsPath } from "./serverLinks";

export const defaultMessage = {
  accentColor: "#71717A",
  titlePrefix: "Choose an alert channel for {server_name}",
  customDescription:
    "Thanks for adding Everfall Limited Watcher! We need a channel before we can post vehicle alerts.",
  customSections: [
    {
      title: "Set up alerts",
      content:
        "Open the dashboard or run `/setup channel:#alerts` in {server_name}. Choose your preferred channel.",
    },
    {
      title: "Optional mentions",
      content: "Run `/add-role` if you want a role pinged for new drops.",
    },
  ],
  footerText: "You requested this one-time setup message.",
  storeButtonLabel: "Open dashboard",
};
export type Message = typeof defaultMessage;
export type Contact = { id: string; name: string; source: string };
export type Attempt = {
  guild: string;
  recipient: string;
  name: string;
  at: number;
  status: string;
  test: number;
};
export type Server = {
  id: string;
  name: string;
  status: string;
  requested?: boolean;
  installer?: Contact;
  owner?: Contact;
  grants: Record<string, string>;
};
export type Overview = {
  applicationId: string;
  servers: Server[];
  testServers: { id: string; name: string }[];
  history: Attempt[];
  admin: Contact;
  settings: { enabled: boolean; message: Message };
  origin: string;
};

export function buildSetupMessage(
  template: Message,
  guild: string,
  origin: string,
  test: boolean,
  serverId?: string,
) {
  const name = guild.replace(/[\\*_~|`<>@\[\]]/g, "").replace(/https?:/gi, "");
  function render(input: string, limit: number) {
    if (
      typeof input !== "string" ||
      /[{}]/.test(input.replaceAll("{server_name}", ""))
    )
      throw Error("Only {server_name} is supported.");
    const value = input.replaceAll("{server_name}", () => name).trim();
    if (!value || value.length > limit)
      throw Error(
        "Fill all fields and keep each within its character limit (" +
          limit +
          ").",
      );
    return value;
  }
  if (
    !/^#[0-9a-f]{6}$/i.test(template.accentColor) ||
    !Array.isArray(template.customSections) ||
    template.customSections.length > 8
  )
    throw Error("Use a six-digit hex color and up to eight sections.");
  const embed = {
    title: render(template.titlePrefix, 256),
    description: render(template.customDescription, 4096),
    color: parseInt(template.accentColor.slice(1), 16),
    fields: template.customSections.map((section) => ({
      name: render(section.title, 256),
      value: render(section.content, 1024),
    })),
    footer: { text: render(template.footerText, 2048) },
  };
  if (
    embed.title.length +
      embed.description.length +
      embed.footer.text.length +
      embed.fields.reduce((n, f) => n + f.name.length + f.value.length, 0) >
    6000
  )
    throw Error("Embed exceeds 6,000 characters.");
  return {
    ...(test
      ? { content: "Administrator test • No server contact was messaged." }
      : {}),
    embeds: [embed],
    allowed_mentions: { parse: [] },
    components: [
      {
        type: 1,
        components: [
          {
            type: 2,
            style: 5,
            label: render(template.storeButtonLabel, 80),
            url: new URL(serverId ? serverSettingsPath(serverId) : "/dashboard", origin).href,
          },
        ],
      },
    ],
  };
}
