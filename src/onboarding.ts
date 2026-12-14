import { verifyKey } from "discord-interactions";
import {
  ensureD1Schema,
  getMonitorStateValue,
  setMonitorStateValue,
} from "./d1";
import { getGuildConfig } from "./kv";
import {
  buildSetupMessage,
  defaultMessage,
  type Contact,
  type Overview,
  type Server,
  type Attempt,
} from "./shared/onboarding";

const key = "onboarding:settings";
const snowflake = (id: unknown): id is string =>
  typeof id === "string" && /^\d{17,20}$/.test(id);
const week = 7 * 86400000;
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 409) => reply({ error }, status);
const ack = () => new Response(null, { status: 204 });
const appId = (env: any) => env.DISCORD_APPLICATION_ID || env.DISCORD_CLIENT_ID;

export async function authorizationEvent(request: Request, env: any) {
  const stamp = request.headers.get("x-signature-timestamp") || "";
  const signature = request.headers.get("x-signature-ed25519") || "";
  const raw = new Uint8Array(await request.arrayBuffer());
  if (!/^\d+$/.test(stamp) || Math.abs(Date.now() - Number(stamp) * 1000) > 300000 ||
      !/^[a-f0-9]{128}$/i.test(signature) || !env.DISCORD_PUBLIC_KEY)
    return new Response(null, {status:401});
  const valid = await verifyKey(raw, signature, stamp, env.DISCORD_PUBLIC_KEY).catch(() => false);
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return new Response(null, {status:valid ? 400 : 401});
  }
  if (!valid) {
    if (body?.type === 0) console.warn("Discord ping signature rejected", {
      application: body.application_id === appId(env) ? "expected" : "different or missing"
    });
    return new Response(null, {status:401});
  }
  if (body?.type === 0 && body.application_id == null) return ack();
  if (body?.application_id !== appId(env)) return new Response(null, {status:403});
  if (body.type === 0) return ack();
  const event = body.event,
    data = event?.data;
  if (body.type !== 1 || !snowflake(data?.user?.id)) return ack();
  const at = Date.parse(
    /[zZ]|[+-]\d\d:\d\d$/.test(event.timestamp)
      ? event.timestamp
      : event.timestamp + "Z",
  );
  if (!Number.isFinite(at)) return ack();
  if (event.type === "APPLICATION_DEAUTHORIZED") {
    await ensureD1Schema(env.DB);
    // Discord identifies the person, not a guild. Keep newer requests on retries.
    await env.DB.prepare(
      "UPDATE setup_permission SET expires=0 WHERE recipient=? AND expires>0 AND expires<=?",
    ).bind(data.user.id, at + week).run();
    return ack();
  }
  if (event.type !== "APPLICATION_AUTHORIZED" || data.integration_type !== 0 ||
      !data.scopes?.includes("bot") || !snowflake(data.guild?.id)) return ack();
  await ensureD1Schema(env.DB);
  await env.DB.prepare(
    `INSERT INTO setup_install(guild,recipient,name,at) VALUES(?,?,?,?)
    ON CONFLICT(guild) DO UPDATE SET recipient=excluded.recipient,name=excluded.name,at=excluded.at
    WHERE excluded.at>setup_install.at`,
  )
    .bind(data.guild.id, data.user.id, data.user.username, at)
    .run();
  return ack();
}

// Only called from a signed, ephemeral server interaction.
export async function setupPermission(
  db: D1Database,
  guild: string,
  user: string,
  allow: boolean,
  interaction: string,
) {
  await ensureD1Schema(db);
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO setup_permission(guild,recipient,token,expires) VALUES(?,?,?,?)
    ON CONFLICT(guild,recipient) DO UPDATE SET token=excluded.token,expires=excluded.expires
    WHERE CAST(excluded.token AS INTEGER)>CAST(setup_permission.token AS INTEGER)`,
    )
    .bind(guild, user, interaction, allow ? now + week : 0)
    .run();
}

async function discord(env: any, path: string, body?: unknown) {
  return fetch("https://discord.com/api/v10" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bot " + env.DISCORD_BOT_TOKEN,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
}
async function lookup(env: any, path: string) {
  const response = await discord(env, path);
  if (!response.ok) throw Error("Discord lookup unavailable");
  return (await response.json()) as any;
}

async function verifiedContacts(env: any, guild: string) {
  const path = "/guilds/" + guild;
  const [info, self] = await Promise.all([
    lookup(env, path),
    lookup(env, path + "/members/" + appId(env)),
  ]);
  const joined = Date.parse(self.joined_at);
  if (info.id !== guild || !Number.isFinite(joined))
    throw Error("Unknown server");
  let installer = (await env.DB.prepare(
    "SELECT recipient AS id,name FROM setup_install WHERE guild=? AND at>=?",
  )
    .bind(guild, joined - 60000)
    .first()) as Contact | null;
  let source = "Install event";
  if (!installer) {
    // Optional historical recovery, only when the bot already has audit access.
    const audit = await discord(
      env,
      path + "/audit-logs?action_type=28&limit=100",
    );
    if (audit.ok) {
      const log = (await audit.json()) as any;
      const entry = log.audit_log_entries?.find(
        (e: any) =>
          e.target_id === self.user.id &&
          e.action_type === 28 &&
          Math.abs(Number(BigInt(e.id) >> 22n) + 1420070400000 - joined) <
            60000,
      );
      if (snowflake(entry?.user_id)) {
        installer = {
          id: entry.user_id,
          name:
            log.users?.find((u: any) => u.id === entry.user_id)?.username ||
            entry.user_id,
          source: "Audit log",
        };
        source = "Audit log";
      }
    }
  }
  const owner = await lookup(env, path + "/members/" + info.owner_id);
  if (installer && installer.id === info.owner_id)
    installer.name = owner.user.username;
  return {
    info,
    joined,
    installer: installer ? { ...installer, source } : undefined,
    owner: {
      id: info.owner_id,
      name: owner.user.username,
      source: "Server owner",
    },
  };
}

const setupEvents = ["APPLICATION_AUTHORIZED", "APPLICATION_DEAUTHORIZED"];

async function eventConnection(env: any, connect: boolean) {
  const origin = env.PUBLIC_ORIGIN;
  if (!origin || new URL(origin).protocol !== "https:") return fail("Configure the public HTTPS origin first.");
  const url = new URL("/discord/events", origin).href;
  const app = await lookup(env, "/applications/@me");
  if (app.id !== appId(env) || app.verify_key !== env.DISCORD_PUBLIC_KEY)
    return fail("The bot application's ID or public key does not match this deployment.");
  if (app.event_webhooks_url && app.event_webhooks_url !== url)
    return fail("Discord already uses a different webhook URL. Review it in the Developer Portal before changing it.");
  const active = (value: any) => value.event_webhooks_url === url && value.event_webhooks_status === 2 &&
    setupEvents.every(type => value.event_webhooks_types?.includes(type));
  if (!connect || active(app)) return reply({connected:active(app)});
  const result = await fetch("https://discord.com/api/v10/applications/@me", {
    method:"PATCH",
    headers:{Authorization:"Bot " + env.DISCORD_BOT_TOKEN, "Content-Type":"application/json"},
    body:JSON.stringify({
      event_webhooks_url:url,
      event_webhooks_status:2,
      event_webhooks_types:[...new Set([...(app.event_webhooks_types || []), ...setupEvents])],
    }),
    signal:AbortSignal.timeout(12000),
  });
  if (!result.ok) return fail("Discord rejected webhook setup (HTTP " + result.status + "). Check the application's Webhooks page.");
  if (!active(await result.json())) return fail("Discord did not confirm both subscriptions. Check the connection again.");
  return reply({connected:true});
}

async function settings(db: D1Database) {
  return (
    (await getMonitorStateValue<Overview["settings"]>(db, key)) || {
      enabled: false,
      message: defaultMessage,
    }
  );
}
async function grants(db: D1Database, guild: string, joined: number) {
  const rows = await db
    .prepare(
      `SELECT recipient,token FROM setup_permission p WHERE guild=? AND expires>? AND expires>=?
    AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE token=p.token)`,
    )
    .bind(guild, Date.now(), joined + week)
    .all<{ recipient: string; token: string }>();
  return Object.fromEntries(
    rows.results.map((row) => [row.recipient, row.token]),
  );
}

export async function onboardingApi(
  request: Request,
  env: any,
  user: { id: string; username: string } | null,
  origin: string,
  list: () => Promise<{ id: string; name: string }[]>,
  managed: (id: string) => Promise<{ id: string }[]>,
) {
  const primary = String(env.DISCORD_PRIMARY_ADMINISTRATOR || "").trim();
  if (!snowflake(primary) || user?.id !== primary)
    return fail(
      "Only the configured primary administrator can use onboarding.",
      403,
    );
  const db: D1Database = env.DB;
  if (!db || !env.DISCORD_BOT_TOKEN)
    return fail("Storage or Discord is unavailable.", 503);
  try {
    await ensureD1Schema(db);
    const config = await settings(db);
    const admin = {
      id: primary,
      name: user.username,
      source: "Primary administrator",
    };
    if (request.method === "GET") {
      const [guilds, mine] = await Promise.all([list(), managed(primary)]);
      const ids = new Set(mine.map(server => server.id));
      const testServers = guilds.filter(g => ids.has(g.id)).map(({id,name}) => ({id,name}));
      const states = await db
        .prepare(
          "SELECT guild_id, channel_id, environment, config_json FROM guilds",
        )
        .all<any>();
      const byId = new Map(states.results.map((r) => [r.guild_id, r]));
      const installs = await db
        .prepare("SELECT guild,recipient,name FROM setup_install")
        .all<any>();
      const contacts = new Map(
        installs.results.map((r) => [
          r.guild,
          { id: r.recipient, name: r.name, source: "Install event" },
        ]),
      );
      const requests = await db
        .prepare(
          `SELECT DISTINCT guild FROM setup_permission p
        WHERE expires>? AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE token=p.token)`,
        )
        .bind(Date.now())
        .all<{ guild: string }>();
      const pending = new Set(requests.results.map((row) => row.guild));
      const servers: Server[] = guilds.map(({ id, name }) => {
        const state = byId.get(id);
        const status =
          state?.environment === "test"
            ? "Test server"
            : !state?.channel_id
              ? "No channel"
              : JSON.parse(state.config_json).roleIds?.length
                ? "Configured"
                : "Optional role";
        return {
          id,
          name,
          status,
          requested: status === "No channel" && pending.has(id),
          installer: contacts.get(id),
          grants: {},
        };
      });
      const history = (
        await db
          .prepare(
            "SELECT guild,recipient,name,at,status,test FROM setup_attempt ORDER BY at DESC",
          )
          .all<Attempt>()
      ).results;
      return reply({ applicationId: appId(env), servers, testServers, admin, settings: config, history, origin });
    }
    if (request.method !== "POST") return fail("Method not allowed", 405);
    const body = (await request.json()) as any;
    if (
      !body ||
      typeof body !== "object" ||
      Object.keys(body).some(
        (k) =>
          ![
            "action",
            "testServerId",
            "message",
            "enabled",
            "guild",
            "target",
            "review",
            "repeat",
          ].includes(k),
      )
    )
      return fail("Invalid request", 400);
    const { action, guild, target } = body;
    if (action === "checkEvents" || action === "connectEvents") {
      if (Object.keys(body).length !== 1) return fail("Unexpected connection options.", 400);
      try { return await eventConnection(env, action === "connectEvents"); }
      catch { return fail("Could not confirm Discord settings. Check the connection again.", 503); }
    }
    if (action === "save") {
      if (typeof body.enabled !== "boolean")
        return fail("Choose a delivery mode.", 400);
      buildSetupMessage(body.message, "Sample server", origin, false);
      await setMonitorStateValue(db, key, {
        enabled: body.enabled,
        message: body.message,
      });
      return reply({ ok: true });
    }
    const test = action === "test";
    if (!test && action !== "review" && action !== "send")
      return fail("Unknown action", 400);
    if (!test && !snowflake(guild)) return fail("Select a server.", 400);
    let contact: Contact = admin,
      name = "Sample server",
      token = crypto.randomUUID() as string;
    if (!test && "testServerId" in body) return fail("Invalid test selection.", 400);
    if (test) {
      if ("guild" in body || "target" in body || "review" in body)
        return fail("Test recipient cannot be changed.", 400);
      if ("testServerId" in body) {
        const id = body.testServerId;
        if (!snowflake(id) || !(await managed(primary)).some(server => server.id === id))
          return fail("Select a server you manage.", 403);
        const server = await lookup(env, "/guilds/" + id);
        if (server.id !== id || !server.name) return fail("Server unavailable.");
        name = server.name;
      }
    } else {
      const contacts = await verifiedContacts(env, guild);
      name = contacts.info.name;
      const permissions = await grants(db, guild, contacts.joined);
      for (const id of Object.keys(permissions)) {
        if (id !== contacts.installer?.id && id !== contacts.owner.id)
          delete permissions[id];
      }
      if (action === "review")
        return reply({
          installer: contacts.installer,
          owner: contacts.owner,
          grants: permissions,
          name,
        });
      if (!config.enabled) return fail("Live delivery is paused.");
      const chosen =
        target === "installer"
          ? contacts.installer
          : target === "owner"
            ? contacts.owner
            : null;
      if (!chosen || !permissions[chosen.id])
        return fail("A fresh one-time request from this person is required.");
      contact = chosen;
      token = permissions[chosen.id];
      if (contact.id !== contacts.owner.id) {
        const member = await lookup(
          env,
          "/guilds/" + guild + "/members/" + contact.id,
        );
        if (
          !contacts.info.roles.some(
            (role: any) =>
              (role.id === guild || member.roles.includes(role.id)) &&
              (BigInt(role.permissions) & 40n) !== 0n,
          )
        )
          return fail("Installer no longer manages this server.");
      }
      if (
        body.review?.id !== contact.id ||
        body.review?.token !== token ||
        body.review?.name !== name ||
        JSON.stringify(body.message) !== JSON.stringify(config.message)
      )
        return fail(
          "Details changed. Review the recipient and saved message again.",
        );
      const current = await getGuildConfig(env, guild);
      if (current?.channelId || current?.environment === "test")
        return fail("This server is no longer eligible.");
    }
    const payload = buildSetupMessage(
      test ? body.message : config.message,
      name,
      origin,
      test,
      test ? body.testServerId : guild,
    );
    const at = Date.now();
    const scope = test ? "test" : guild;
    // The permission token is unique. Concurrent requests cannot both reserve it.
    const claimed = await db
      .prepare(
        `INSERT OR IGNORE INTO setup_attempt(token,guild,recipient,name,at,status,test)
      SELECT ?,?,?,?,?,'Pending',? WHERE (?=1 AND
          NOT EXISTS(SELECT 1 FROM setup_attempt WHERE test=1 AND status='Pending' AND at>?)
          AND (?=1 OR NOT EXISTS(SELECT 1 FROM setup_attempt WHERE test=1 AND recipient=? AND status IN ('Accepted','Uncertain','Pending')))
        ) OR (
        EXISTS(SELECT 1 FROM setup_permission WHERE guild=? AND recipient=? AND token=? AND expires>?)
        AND NOT EXISTS(SELECT 1 FROM guilds WHERE guild_id=? AND (channel_id<>'' OR environment<>'production' OR NOT json_valid(config_json)))
        AND EXISTS(SELECT 1 FROM monitor_state WHERE key=? AND value_json=?)
        AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE guild=? AND status='Pending' AND at>?)
        AND (?=1 OR NOT EXISTS(SELECT 1 FROM setup_attempt WHERE (guild=? OR recipient=?) AND test=0 AND status IN ('Accepted','Uncertain','Pending')))
      )`,
      )
      .bind(
        token,
        scope,
        contact.id,
        contact.name,
        at,
        +test,
        +test,
        at - 60000,
        Number(body.repeat === true),
        primary,
        scope,
        contact.id,
        token,
        at,
        scope,
        key,
        JSON.stringify(config),
        scope,
        at - 60000,
        Number(body.repeat === true),
        scope,
        contact.id,
      )
      .run();
    if (!claimed.meta.changes)
      return fail(
        "Already sent, pending, or no longer eligible. Refresh and review delivery history.",
      );
    let status = "Failed";
    try {
      const dm = await discord(env, "/users/@me/channels", {
        recipient_id: contact.id,
      });
      if (dm.ok) {
        const channel = (await dm.json()) as any;
        if (snowflake(channel.id)) {
          status = "Uncertain";
          const result = await discord(
            env,
            "/channels/" + channel.id + "/messages",
            payload,
          );
          if (result.ok) status = "Accepted";
          else if (result.status < 500)
            status =
              result.status === 403
                ? "Blocked"
                : result.status === 429
                  ? "Rate limited"
                  : "Rejected";
        }
      } else status = dm.status === 403 ? "Blocked" : "Failed";
    } catch {
      /* Never retry a potentially accepted message POST. */
    }
    await db
      .prepare("UPDATE setup_attempt SET status=? WHERE token=?")
      .bind(status, token)
      .run();
    return reply({ status });
  } catch (error) {
    return fail(
      error instanceof Error &&
        /^(Only |Fill |Use a |Embed exceeds)/.test(error.message)
        ? error.message
        : "Unable to verify or record delivery. Refresh history before trying again.",
      503,
    );
  }
}
