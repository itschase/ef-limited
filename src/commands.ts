import { commandReply } from "./commandReply";
import type { ReplyId } from "./shared/commandReplies";
// commands.ts – Discord interaction handler with Deferred Responses, Permission Checks, and Rich Embeds

import { setupPermission, setupOptions, requestAutomatic } from "./onboarding";
import { InteractionResponseType, InteractionType, verifyKey } from "discord-interactions";
import {
  getGuildConfig,
  setGuildConfig,
  addGuildRole,
  removeGuildRole,
  createPendingWidgetConfirmation,
  getPendingWidgetConfirmation,
  deletePendingWidgetConfirmation,
  GuildConfig,
  getPresentationConfig,
} from "./kv";
import {
  buildWidgetMessagePayload,
  deployStatusWidgetToChannel,
  getCarPackage,
  postAllListingsToGuild,
  resolvePublicOrigin,
} from "./scraper";
import { fetchDiscordWithRetry, validateBotChannelPermissions } from "./discord";
import { formatScheduledCadence, getStoreCheckIntervalMs } from "./shared/appConfig";
import { getD1Database } from "./d1";
import { notificationRoleRequest, NOTIFICATION_TOGGLE_ID } from "./notificationRoleClient";

const EPHEMERAL_FLAG = 64;

function jsonResponse(data: any, type = InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE) {
  return new Response(JSON.stringify({ type, data }), {
    headers: { "Content-Type": "application/json" },
  });
}

function deferredResponse(ephemeral = true, isComponentUpdate = false) {
  const type = isComponentUpdate
    ? InteractionResponseType.DEFERRED_UPDATE_MESSAGE || 6
    : InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE || 5;
  const payload: any = { type };
  if (!isComponentUpdate && ephemeral) {
    payload.data = { flags: EPHEMERAL_FLAG };
  }
  return new Response(JSON.stringify(payload), {
    headers: { "Content-Type": "application/json" },
  });
}

async function editOriginalInteractionResponse(
  appId: string,
  interactionToken: string,
  data: any
): Promise<void> {
  if (!appId || !interactionToken) return;
  const url = `https://discord.com/api/v10/webhooks/${appId}/${interactionToken}/messages/@original`;
  try {
    const res = await fetchDiscordWithRetry(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      console.error("Failed to patch deferred Discord interaction:", res.status, await res.text());
    }
  } catch (err) {
    console.error("Network error patching deferred Discord interaction:", err);
  }
}

export function hasManageServerPermission(member: any): boolean {
  if (!member?.permissions) return false;
  try {
    const perms = BigInt(member.permissions);
    return (perms & 0x8n) === 0x8n || (perms & 0x20n) === 0x20n;
  } catch {
    return false;
  }
}

function roleList(cfg: GuildConfig | null) {
  return cfg?.roleIds?.map(id => `<@&${id}>`).join(" ") || "None";
}

function buildActionComponents(portalOrigin: string) {
  const row1: any[] = [
    {
      type: 2,
      style: 2,
      custom_id: "action_check",
      label: "Check store",
    },
    {
      type: 2,
      style: 2,
      custom_id: "action_config",
      label: "Server settings",
    },
    {
      type: 2,
      style: 5,
      url: "https://store.everfallcommunity.com/category/limited-cars",
      label: "Everfall Store",
    },
  ];

  if (portalOrigin && /^https?:\/\//i.test(portalOrigin)) {
    row1.push({
      type: 2,
      style: 5,
      url: portalOrigin,
      label: "Web Portal",
    });
  }

  return [
    { type: 1, components: row1 },
    {
      type: 1,
      components: [
        {
          type: 8,
          custom_id: "select_channel",
          placeholder: "Choose an alert channel",
          channel_types: [0, 5],
        },
      ],
    },
  ];
}

export async function handleInteraction(
  req: Request,
  env: any,
  ctx?: ExecutionContext,
  originHint?: string
): Promise<Response> {
  const signature = req.headers.get("x-signature-ed25519");
  const timestamp = req.headers.get("x-signature-timestamp");
  const rawBody = await req.text();

  const publicKey = env.DISCORD_PUBLIC_KEY;
  if (!signature || !timestamp || !publicKey) {
    return new Response("Missing signature or public key", { status: 401 });
  }

  const isValid = await verifyKey(rawBody, signature, timestamp, publicKey);
  if (!isValid) {
    return new Response("Bad request signature", { status: 401 });
  }

  const body = JSON.parse(rawBody);
  const { type, data, guild_id, member, token: interactionToken } = body as any;
  const appId =
    body.application_id || env.DISCORD_APPLICATION_ID || env.DISCORD_CLIENT_ID || "";
  const portalOrigin =
    resolvePublicOrigin(env, originHint) ||
    "https://everfall-limited-watcher.itschase.workers.dev";
  const actionComponents = buildActionComponents(portalOrigin);
  const reply = (id: ReplyId, values: Record<string, string> = {}, embeds?: any[]) => commandReply(env, id, values, embeds);
  const help = async (cfg: GuildConfig | null) => reply("help", {
    channel: cfg?.channelId ? `<#${cfg.channelId}>` : "Choose a channel below",
    roles: roleList(cfg),
    cadence: formatScheduledCadence(getStoreCheckIntervalMs((await getPresentationConfig(env)).pages?.site), false),
  });

  const runAsync = (task: Promise<void>) => {
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(task);
    } else {
      task.catch((err) => console.error("Background interaction error:", err));
    }
  };

  // 1. Handle Ping
  if (type === InteractionType.PING) {
    return new Response(JSON.stringify({ type: InteractionResponseType.PONG }), {
      headers: { "Content-Type": "application/json" },
    });
  }

  // 2. Handle Interactive Component Clicks (Buttons & Select Menus)
  if (type === (InteractionType.MESSAGE_COMPONENT || 3)) {
    const customId = data?.custom_id as string;
    const auto = /^setup_auto:(welcome|reminder):(\d+)$/.exec(customId);
    if (auto || customId === "setup_dm_request" || customId === "setup_dm_cancel") {
      const allow = customId !== "setup_dm_cancel";
      if (!guild_id || !member?.user?.id || member.user.bot || body.message?.author?.id !== appId ||
          !/^\d+$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp) * 1000) > 300000 ||
          !body.id || (allow && !hasManageServerPermission(member))) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("dmDenied") });
      }
      if (auto) {
        const content = await requestAutomatic(env.DB,guild_id,member.user.id,auto[1] as "welcome"|"reminder",Number(auto[2]),false,body.id);
        return jsonResponse({flags:EPHEMERAL_FLAG,content});
      }
      await setupPermission(env.DB, guild_id, member.user.id, allow, body.id);
      return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply(allow ? "dmRequest" : "dmCancel") });
    }
    if (customId === NOTIFICATION_TOGGLE_ID) {
      if (!guild_id || !member?.user?.id || member.user.bot || body.message?.author?.id !== appId) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("toggleDenied") });
      }
      runAsync((async () => {
        let content: string;
        let failed = false;
        try {
          const result = await notificationRoleRequest<{ content: string }>(env, guild_id, "toggle", { userId: member.user.id, interactionId: body.id });
          content = result.content;
        } catch (error) { failed = true; content = error instanceof Error ? error.message : "Your notification preference could not be updated. Try again."; }
        await editOriginalInteractionResponse(appId, interactionToken, await reply(failed ? "toggleFailed" : "toggle", { result: content }));
      })());
      return deferredResponse(true);
    }

    // A. Handle Image Gallery Pagination
    if (customId?.startsWith("img_prev:") || customId?.startsWith("img_next:")) {
      const parts = customId.split(":");
      const action = parts[0];
      const carId = parts[1];
      const currentIdx = parseInt(parts[2], 10);
      const newIdx = action === "img_next" ? currentIdx + 1 : currentIdx - 1;

      const car = await getCarPackage(env, carId);
      if (car && car.images.length > 0) {
        const messageEmbeds = body.message?.embeds || [];
        const messageComponents = body.message?.components || [];
        const safeIdx = Math.max(0, Math.min(newIdx, car.images.length - 1));

        for (const emb of messageEmbeds) {
          if (emb.title?.includes(car.name)) {
            emb.image = { url: car.images[safeIdx] };
            if (emb.fields?.[0]) {
              emb.fields[0].value = `Image **${safeIdx + 1}** of **${car.images.length}** *(use buttons below to view)*`;
            }
          }
        }

        for (const row of messageComponents) {
          const hasThisCar = row.components?.some((c: any) => c.custom_id?.includes(carId));
          if (hasThisCar) {
            for (const btn of row.components) {
              if (btn.custom_id?.startsWith("img_prev:")) {
                btn.custom_id = `img_prev:${carId}:${safeIdx}`;
                btn.disabled = safeIdx === 0;
              } else if (btn.custom_id?.startsWith("img_counter:")) {
                btn.label = `${safeIdx + 1} / ${car.images.length}`;
              } else if (btn.custom_id?.startsWith("img_next:")) {
                btn.custom_id = `img_next:${carId}:${safeIdx}`;
                btn.disabled = safeIdx === car.images.length - 1;
              }
            }
          }
        }

        return jsonResponse(
          { embeds: messageEmbeds, components: messageComponents },
          InteractionResponseType.UPDATE_MESSAGE || 7
        );
      }
    }

    // B. Handle Scan Store Button (requires Manage Server / Admin + deferred to avoid 3s timeout)
    if (customId === "action_check") {
      if (!guild_id) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("scanServer") });
      }
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("scanDenied"),
        });
      }
      const cfg = await getGuildConfig(env, guild_id);
      if (!cfg || !cfg.channelId) {
        return jsonResponse(
          {
            flags: EPHEMERAL_FLAG,
            ...await reply("required"),
            components: actionComponents,
          },
          7
        );
      }

      runAsync(
        (async () => {
          try {
            const result = await postAllListingsToGuild(env, guild_id, portalOrigin);
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply(result.error ? "scanWarning" : result.count ? "scanPosted" : "scanEmpty", {
                channel: `<#${cfg.channelId}>`, count: String(result.count), error: result.error || "",
                notice: result.notice ? " " + result.notice : "",
              }),
              components: actionComponents,
            });
          } catch (err: any) {
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("scanFailed", { error: err?.message || "Unexpected error." }),
              components: actionComponents,
            });
          }
        })()
      );
      return deferredResponse(true, true);
    }

    // C. Handle View Config Button
    if (customId === "action_config") {
      const cfg = guild_id ? await getGuildConfig(env, guild_id) : null;
      return jsonResponse(
        {
          flags: EPHEMERAL_FLAG,
          ...await help(cfg),
          components: actionComponents,
        },
        7
      );
    }

    // D. Handle Interactive Channel Select Menu (requires Manage Server / Admin)
    if (customId === "select_channel") {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("selectDenied"),
        });
      }
      const selectedChannel = data?.values?.[0];
      if (guild_id && selectedChannel) {
        if (env.DISCORD_BOT_TOKEN) {
          const perm = await validateBotChannelPermissions(
            env.DISCORD_BOT_TOKEN,
            guild_id,
            selectedChannel,
            {
              requireView: true,
              requireSend: true,
              requireEmbed: true,
              botUserId: appId,
            }
          );
          if (!perm.valid) {
            return jsonResponse({
              flags: EPHEMERAL_FLAG,
              ...await reply("selectError", { error: perm.remediation || perm.error || "Missing permissions.", missing: perm.missingPermissions.join(", ") }),
              components: actionComponents,
            });
          }
        }

        const existing = (await getGuildConfig(env, guild_id)) ?? { channelId: "", roleIds: [] };
        await setGuildConfig(env, guild_id, { ...existing, channelId: selectedChannel });



        return jsonResponse(
          {
            flags: EPHEMERAL_FLAG,
            ...await reply("select", { channel: `<#${selectedChannel}>`, roles: roleList(existing) }),
            components: actionComponents,
          },
          7
        );
      }
    }

    // E. Handle Widget Deployment Confirmation / Cancellation
    if (customId?.startsWith("widget_confirm:") || customId?.startsWith("widget_cancel:")) {
      if (!guild_id) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("widgetServer") });
      }
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("widgetConfirmDenied"),
        });
      }
      if (!getD1Database(env)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("storage"),
        });
      }
      const actorId = String(member?.user?.id || body?.user?.id || "").trim();
      const actorName = String(member?.user?.username || body?.user?.username || "").trim();
      const parts = customId.split(":");
      const confirmToken = parts[1] || "";
      const expectedChannelId = parts[2] || body.channel_id || "";
      const expectedUserId = parts[3] || "";

      const pending = confirmToken ? await getPendingWidgetConfirmation(env, confirmToken) : null;
      if (pending) {
        if (pending.guildId !== guild_id || pending.channelId !== expectedChannelId) {
          return jsonResponse({
            flags: EPHEMERAL_FLAG,
            ...await reply("mismatch"),
          });
        }
        if (pending.userId && actorId && pending.userId !== actorId) {
          return jsonResponse({
            flags: EPHEMERAL_FLAG,
            ...await reply("owner"),
          });
        }
      } else if (expectedUserId && actorId && expectedUserId !== actorId) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("owner"),
        });
      } else {
        return jsonResponse(
          {
            flags: EPHEMERAL_FLAG,
            ...await reply("expired"),
            components: [],
          },
          7
        );
      }

      if (confirmToken) {
        await deletePendingWidgetConfirmation(env, confirmToken);
      }

      if (customId.startsWith("widget_cancel:")) {
        return jsonResponse(
          {
            flags: EPHEMERAL_FLAG,
            ...await reply("cancelled"),
            components: [],
          },
          7
        );
      }

      const targetChannelId = pending?.channelId || expectedChannelId;
      if (!targetChannelId) {
        return jsonResponse(
          {
            flags: EPHEMERAL_FLAG,
            ...await reply("noTarget"),
            components: [],
          },
          7
        );
      }

      runAsync(
        (async () => {
          try {
            if (env.DISCORD_BOT_TOKEN) {
              const perm = await validateBotChannelPermissions(
                env.DISCORD_BOT_TOKEN,
                guild_id,
                targetChannelId,
                {
                  requireView: true,
                  requireSend: true,
                  requireEmbed: true,
                  botUserId: appId,
                }
              );
              if (!perm.valid) {
                await editOriginalInteractionResponse(appId, interactionToken, {
                  ...await reply("postDenied", { channel: `<#${targetChannelId}>`, error: perm.remediation || perm.error || "Missing permissions." }),
                  components: [],
                });
                return;
              }
            }
            const res = await deployStatusWidgetToChannel(
              env,
              guild_id,
              targetChannelId,
              portalOrigin,
              {
                deployedBy: actorId || undefined,
                deployedByUsername: actorName || undefined,
                templateId: pending?.templateId,
              }
            );
            if (!res.ok) {
              await editOriginalInteractionResponse(appId, interactionToken, {
                ...await reply("postError", { channel: `<#${targetChannelId}>`, error: res.error || "Unknown error" }),
                components: [],
              });
              return;
            }
            const jumpUrl = `https://discord.com/channels/${guild_id}/${targetChannelId}/${res.messageId}`;
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("posted", { channel: `<#${targetChannelId}>`, link: jumpUrl, message: String(res.messageId) }),
              components: [],
            });
          } catch (err: any) {
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("deployFailed", { error: err?.message || "Unexpected error." }),
              components: [],
            });
          }
        })()
      );
      return deferredResponse(true, true);
    }

    return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("action") });
  }

  // 3. Handle Slash Commands
  if (!guild_id) {
    return jsonResponse({
      flags: EPHEMERAL_FLAG,
      ...await reply("server"),
    });
  }

  switch (data?.name) {
    case "help": {
      const cfg = await getGuildConfig(env, guild_id);
      if (hasManageServerPermission(member)) {
        const buttons = [{ type: 2, style: 2, custom_id: "setup_dm_cancel", label: "Cancel setup DM" }];
        if (!cfg?.channelId && cfg?.environment !== "test") {
          const options = env.DB ? await setupOptions(env.DB) : null;
          if (!options?.welcome) buttons.unshift({ type: 2, style: 2, custom_id: "setup_dm_request", label: "Request one setup DM within 7 days" });
          if (options?.reminder) buttons.unshift({type:2,style:2,custom_id:"setup_auto:reminder:"+options.delayMinutes,label:"Remind me in "+options.delayMinutes+" min if no channel"});
          if (options?.welcome) buttons.unshift({type:2,style:2,custom_id:"setup_auto:welcome:0",label:"DM me setup instructions now"});
        }
        actionComponents.push({ type: 1, components: buttons } as any);
      }
      return jsonResponse({
        flags: EPHEMERAL_FLAG,
        ...await help(cfg),
        components: actionComponents,
      });
    }

    case "setup": {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("setupDenied"),
        });
      }
      const channel = data?.options?.find((o: any) => o.name === "channel")?.value as string;
      if (!channel) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("invalidChannel"),
        });
      }

      if (env.DISCORD_BOT_TOKEN) {
        const perm = await validateBotChannelPermissions(env.DISCORD_BOT_TOKEN, guild_id, channel, {
          requireView: true,
          requireSend: true,
          requireEmbed: true,
          botUserId: appId,
        });
        if (!perm.valid) {
          return jsonResponse({
            flags: EPHEMERAL_FLAG,
            ...await reply("setupError", { error: perm.remediation || perm.error || "Missing permissions.", missing: perm.missingPermissions.join(", ") }),
            components: actionComponents,
          });
        }
      }

      const existing = (await getGuildConfig(env, guild_id)) ?? { channelId: "", roleIds: [] };
      await setGuildConfig(env, guild_id, { ...existing, channelId: channel });

      return jsonResponse({
        flags: EPHEMERAL_FLAG,
        ...await reply("setup", { channel: `<#${channel}>`, roles: roleList(existing) }),
        components: actionComponents,
      });
    }

    case "add-role": {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("addDenied"),
        });
      }
      const roleId = data?.options?.find((o: any) => o.name === "role")?.value as string;
      if (!roleId) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("addMissing") });
      }
      await addGuildRole(env, guild_id, roleId);
      const cfg = await getGuildConfig(env, guild_id);

      return jsonResponse({
        flags: EPHEMERAL_FLAG,
        ...await reply("add", { role: `<@&${roleId}>`, roles: roleList(cfg) }),
      });
    }

    case "remove-role": {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("removeDenied"),
        });
      }
      const roleId = data?.options?.find((o: any) => o.name === "role")?.value as string;
      if (!roleId) {
        return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("removeMissing") });
      }
      await removeGuildRole(env, guild_id, roleId);
      const cfg = await getGuildConfig(env, guild_id);

      return jsonResponse({
        flags: EPHEMERAL_FLAG,
        ...await reply("remove", { role: `<@&${roleId}>`, roles: roleList(cfg) }),
      });
    }

    case "check": {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("checkDenied"),
        });
      }
      const cfg = await getGuildConfig(env, guild_id);
      if (!cfg || !cfg.channelId) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("required"),
          components: actionComponents,
        });
      }

      runAsync(
        (async () => {
          try {
            const result = await postAllListingsToGuild(env, guild_id, portalOrigin);
            if (result.error) {
              await editOriginalInteractionResponse(appId, interactionToken, {
                ...await reply("checkWarning", { channel: `<#${cfg.channelId}>`, error: result.error }),
              });
              return;
            }
            if (result.count === 0) {
              await editOriginalInteractionResponse(appId, interactionToken, {
                ...await reply("checkEmpty", { notice: result.notice ? " " + result.notice : "" }),
              });
              return;
            }

            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("checkPosted", { count: String(result.count), channel: `<#${cfg.channelId}>` }),
            });
          } catch (err: any) {
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("checkFailed", { error: err?.message || "Unexpected error." }),
            });
          }
        })()
      );
      return deferredResponse(false, false);
    }

    case "widget": {
      if (!hasManageServerPermission(member)) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("widgetDenied"),
        });
      }
      const targetChannelId = String(body.channel_id || "").trim();
      if (!targetChannelId) {
        return jsonResponse({
          flags: EPHEMERAL_FLAG,
          ...await reply("widgetChannel"),
        });
      }
      const actorId = String(member?.user?.id || body?.user?.id || "").trim();
      const actorName = String(member?.user?.username || body?.user?.username || "").trim();

      runAsync(
        (async () => {
          try {
            if (env.DISCORD_BOT_TOKEN) {
              const perm = await validateBotChannelPermissions(
                env.DISCORD_BOT_TOKEN,
                guild_id,
                targetChannelId,
                {
                  requireView: true,
                  requireSend: true,
                  requireEmbed: true,
                  botUserId: appId,
                }
              );
              if (!perm.valid) {
                await editOriginalInteractionResponse(appId, interactionToken, {
                  ...await reply("previewDenied", { channel: `<#${targetChannelId}>`, error: perm.remediation || perm.error || "Missing permissions." }),
                  components: [],
                });
                return;
              }
            }
            const [previewPayload, pending] = await Promise.all([
              buildWidgetMessagePayload(env, portalOrigin, { guildId: guild_id }),
              createPendingWidgetConfirmation(env, {
                guildId: guild_id,
                channelId: targetChannelId,
                userId: actorId,
                username: actorName,
              }),
            ]);
            const actionRows = Array.isArray(previewPayload.components)
              ? [...previewPayload.components]
              : [];
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("preview", { channel: `<#${targetChannelId}>` }, previewPayload.embeds),
              components: [
                ...actionRows.slice(0, 1),
                {
                  type: 1,
                  components: [
                    {
                      type: 2,
                      style: 3,
                      custom_id: `widget_confirm:${pending.token}:${targetChannelId}:${actorId}`,
                      label: "Post Widget in This Channel",
                    },
                    {
                      type: 2,
                      style: 4,
                      custom_id: `widget_cancel:${pending.token}:${targetChannelId}:${actorId}`,
                      label: "Cancel",
                    },
                  ],
                },
              ],
            });
          } catch (err: any) {
            await editOriginalInteractionResponse(appId, interactionToken, {
              ...await reply("previewFailed", { error: err?.message || "Unexpected error." }),
              components: [],
            });
          }
        })()
      );
      return deferredResponse(true, false);
    }

    default:
      return jsonResponse({ flags: EPHEMERAL_FLAG, ...await reply("unknown") });
  }
}
