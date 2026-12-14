import { getD1Database, getMonitorStateValue, setMonitorStateValue } from "./d1";
import { fetchDiscordWithRetry } from "./discord";
import { buildGuildInstallUrl, SERVER_MANAGER_INVITE_PATH } from "./shared/discordInstall";
import { DEFAULT_PLATFORM_EMBED, type PlatformServerConfig, cleanEmbed, discordEmbed } from "./shared/platformServer";

const KEY = "platform-server";
type Environment = Parameters<typeof getD1Database>[0] & { DISCORD_BOT_TOKEN?: string; DISCORD_APPLICATION_ID?: string; DISCORD_CLIENT_ID?: string; PUBLIC_ORIGIN?: string };
export async function readPlatformServer(env: Environment): Promise<PlatformServerConfig> {
  const db = getD1Database(env);
  return (db && await getMonitorStateValue<PlatformServerConfig>(db, KEY)) || {
    guildId: null, channelId: null, joinUrl: null, messageId: null, embed: structuredClone(DEFAULT_PLATFORM_EMBED),
  };
}

// Invoked only after the shared administrator and mutation-origin checks.
export async function handlePlatformServer(request: Request, env: Environment, url: URL): Promise<Response> {
  const db = getD1Database(env);
  if (!db) return Response.json({ error: "Configuration storage is unavailable." }, { status: 503 });
  try {
    const config = await readPlatformServer(env);
    const discord = async (path: string, method = "GET", body?: unknown): Promise<any> => {
      if (!env.DISCORD_BOT_TOKEN) throw new Error("The bot token is not configured.");
      const response = await fetchDiscordWithRetry(`https://discord.com/api/v10${path}`, {
        method, headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`Discord rejected the request (${response.status}).`);
      return response.json();
    };
    const validId = (id: unknown): id is string => typeof id === "string" && /^\d{17,20}$/.test(id);
    const verify = async (guildId: string | null, channelId: string | null) => {
      if (!validId(guildId) || !validId(channelId)) throw new Error("Choose a server and channel.");
      const channel = await discord(`/channels/${channelId}`);
      if (channel.guild_id !== guildId || ![0, 5].includes(channel.type)) throw new Error("Choose a text channel in the selected server.");
    };
    const invite = async (draft: PlatformServerConfig) => {
      await verify(draft.guildId, draft.channelId);
      const result = await discord(`/channels/${draft.channelId}/invites`, "POST", { max_age: 0, max_uses: 0, unique: false });
      if (!/^[\w-]+$/.test(result.code) || result.guild?.id !== draft.guildId || result.channel?.id !== draft.channelId) throw new Error("Discord returned an invalid invite destination.");
      draft.joinUrl = `https://discord.gg/${result.code}`;
    };
    if (request.method === "GET" && url.pathname.endsWith("/channels")) {
      const guildId = url.searchParams.get("guildId");
      if (!validId(guildId)) throw new Error("Choose a valid server.");
      const channels = await discord(`/guilds/${guildId}/channels`);
      return Response.json({ channels: channels.filter((channel: any) => [0, 5].includes(channel.type)).map((channel: any) => ({ id: channel.id, name: channel.name })) });
    }
    if (request.method === "GET" && url.pathname === "/api/admin/platform-server") return Response.json(config);
    if (request.method === "PUT" && url.pathname === "/api/admin/platform-server") {
      const body = await request.json() as PlatformServerConfig;
      const draft = { ...config, guildId: body.guildId, channelId: body.channelId, embed: cleanEmbed(body.embed) };
      await verify(draft.guildId, draft.channelId);
      if (draft.guildId !== config.guildId || draft.channelId !== config.channelId) {
        draft.messageId = null;
        draft.joinUrl = null;
      }
      if (!draft.joinUrl) await invite(draft);
      await setMonitorStateValue(db, KEY, draft);
      return Response.json(draft);
    }
    if (request.method === "POST" && url.pathname.endsWith("/invite")) {
      await invite(config);
      await setMonitorStateValue(db, KEY, config);
      return Response.json(config);
    }
    if (request.method === "POST" && url.pathname.endsWith("/publish")) {
      await verify(config.guildId, config.channelId);
      const e = cleanEmbed(config.embed);
      const embed = discordEmbed(e);
      const site = env.PUBLIC_ORIGIN ? new URL(env.PUBLIC_ORIGIN) : null;
      const botInvite = site?.protocol === "https:"
        ? new URL(SERVER_MANAGER_INVITE_PATH, site).href
        : buildGuildInstallUrl(env.DISCORD_APPLICATION_ID || env.DISCORD_CLIENT_ID);
      const message = await discord(`/channels/${config.channelId}/messages${config.messageId ? `/${config.messageId}` : ""}`, config.messageId ? "PATCH" : "POST", {
        embeds: [embed], allowed_mentions: { parse: [] },
        components: [{ type: 1, components: [{ type: 2, style: 5, label: e.buttonLabel, url: botInvite }] }],
      });
      if (!validId(message.id) || message.channel_id !== config.channelId) throw new Error("Discord returned an unexpected message.");
      config.messageId = message.id;
      await setMonitorStateValue(db, KEY, config);
      return Response.json(config);
    }
    return Response.json({ error: "Not found" }, { status: 404 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The operation failed." }, { status: 400 });
  }
}
