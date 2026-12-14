import { verifyKey } from "discord-interactions";
import { ensureD1Schema, getMonitorStateValue } from "./d1";
import { getGuildConfig, resetGuildSetupBefore } from "./kv";
import { checkBotMembership } from "./admin";
import {
  buildSetupMessage,
  defaultMessage,
  defaultAutomation,
  autoKinds,
  type AutoKind,
  type AutoRequest,
  type Automation,
  type Contact,
  type Overview,
  type Server,
  type Attempt,
} from "./shared/onboarding";

const key = "onboarding:settings";
const snowflake = (id: unknown): id is string =>
  typeof id === "string" && /^\d{17,20}$/.test(id);
// Both delivery paths reserve against the same server, regardless of recipient or template.
const liveGate = `NOT EXISTS(SELECT 1 FROM guilds WHERE guild_id=? AND
  (channel_id<>'' OR environment<>'production' OR NOT json_valid(config_json)))
  AND EXISTS(SELECT 1 FROM monitor_state WHERE key=? AND value_json=?)`;
const unsent = `NOT EXISTS(SELECT 1 FROM setup_attempt WHERE guild=? AND test=0
  AND status IN ('Pending','Accepted','Uncertain'))`;
const week = 7 * 86400000;
const reply = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 409) => reply({ error }, status);
const ack = () => new Response(null, { status: 204 });
const appId = (env: any) => env.DISCORD_APPLICATION_ID || env.DISCORD_CLIENT_ID;

export async function authorizationEvent(request: Request, env: any, ctx?: Pick<ExecutionContext, "waitUntil">) {
  const stamp = request.headers.get("x-signature-timestamp") || "";
  const signature = request.headers.get("x-signature-ed25519") || "";
  const raw = new Uint8Array(await request.arrayBuffer());
  if (
    !/^\d+$/.test(stamp) ||
    Math.abs(Date.now() - Number(stamp) * 1000) > 300000 ||
    !/^[a-f0-9]{128}$/i.test(signature) ||
    !env.DISCORD_PUBLIC_KEY
  )
    return new Response(null, { status: 401 });
  const valid = await verifyKey(
    raw,
    signature,
    stamp,
    env.DISCORD_PUBLIC_KEY,
  ).catch(() => false);
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return new Response(null, { status: valid ? 400 : 401 });
  }
  if (!valid) {
    if (body?.type === 0)
      console.warn("Discord ping signature rejected", {
        application:
          body.application_id === appId(env)
            ? "expected"
            : "different or missing",
      });
    return new Response(null, { status: 401 });
  }
  if (body?.type === 0 && body.application_id == null) return ack();
  if (body?.application_id !== appId(env))
    return new Response(null, { status: 403 });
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
    await env.DB.prepare(
      "UPDATE setup_auto SET state='cancelled' WHERE recipient=? AND created<=? AND state IN ('waiting','queued')",
    )
      .bind(data.user.id, at)
      .run();
    // Discord identifies the person, not a guild. Keep newer requests on retries.
    await env.DB.prepare(
      "UPDATE setup_permission SET expires=0 WHERE recipient=? AND expires>0 AND expires<=?",
    )
      .bind(data.user.id, at + week)
      .run();
    return ack();
  }
  if (
    event.type !== "APPLICATION_AUTHORIZED" ||
    data.integration_type !== 0 ||
    !data.scopes?.includes("bot") ||
    !snowflake(data.guild?.id)
  )
    return ack();
  await ensureD1Schema(env.DB);
  await env.DB.prepare(
    `INSERT INTO setup_install(guild,recipient,name,at) VALUES(?,?,?,?)
    ON CONFLICT(guild) DO UPDATE SET recipient=excluded.recipient,name=excluded.name,at=excluded.at
    WHERE excluded.at>setup_install.at`,
  )
    .bind(data.guild.id, data.user.id, data.user.username, at)
    .run();
  const reconcile = (async () => {
    try {
      const joinedAt = await checkBotMembership(env, data.guild.id);
      if (typeof joinedAt === "number") {
        await resetGuildSetupBefore(env, data.guild.id, joinedAt);
        await activateInviteRequests(env, data.guild.id, joinedAt);
      }
    } catch (error) {
      // API errors are not proof of a reinstall. Server Manager retries on
      // its next successful membership lookup.
      console.warn("Could not verify Discord installation after authorization.", error);
    }
  })();
  if (ctx) ctx.waitUntil(reconcile);
  else await reconcile;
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
  if (!allow) await cancelAutomatic(db, guild, user);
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
  if (!origin || new URL(origin).protocol !== "https:")
    return fail("Configure the public HTTPS origin first.");
  const url = new URL("/discord/events", origin).href;
  const app = await lookup(env, "/applications/@me");
  if (app.id !== appId(env) || app.verify_key !== env.DISCORD_PUBLIC_KEY)
    return fail(
      "The bot application's ID or public key does not match this deployment.",
    );
  if (app.event_webhooks_url && app.event_webhooks_url !== url)
    return fail(
      "Discord already uses a different webhook URL. Review it in the Developer Portal before changing it.",
    );
  const active = (value: any) =>
    value.event_webhooks_url === url &&
    value.event_webhooks_status === 2 &&
    setupEvents.every((type) => value.event_webhooks_types?.includes(type));
  if (!connect || active(app)) return reply({ connected: active(app) });
  const result = await fetch("https://discord.com/api/v10/applications/@me", {
    method: "PATCH",
    headers: {
      Authorization: "Bot " + env.DISCORD_BOT_TOKEN,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      event_webhooks_url: url,
      event_webhooks_status: 2,
      event_webhooks_types: [
        ...new Set([...(app.event_webhooks_types || []), ...setupEvents]),
      ],
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!result.ok)
    return fail(
      "Discord rejected webhook setup (HTTP " +
        result.status +
        "). Check the application's Webhooks page.",
    );
  if (!active(await result.json()))
    return fail(
      "Discord did not confirm both subscriptions. Check the connection again.",
    );
  return reply({ connected: true });
}

async function settings(db: D1Database) {
  return (
    (await getMonitorStateValue<Overview["settings"]>(db, key)) || {
      enabled: false,
      message: defaultMessage,
      automation: defaultAutomation,
    }
  );
}
// An invite authorizes one reminder for this installer and this installation,
// after the disclosed delay. Manual recovery and the scheduler share its token.
const dueInviteReminder = `q.token LIKE 'invite:%' AND q.kind='reminder'
 AND q.state='queued' AND q.due BETWEEN ? AND ? AND q.retry_at<=?
 AND EXISTS(SELECT 1 FROM setup_install i WHERE i.guild=q.guild AND i.recipient=q.recipient
   AND ABS(i.at-(q.due-q.delay))<=60000)
 AND NOT EXISTS(SELECT 1 FROM setup_attempt a WHERE a.token=q.token)`;
const invitePrefix = "invite:reminder:";
const directPermissionToken = "direct-recipient-permission:one-time";
const directPermissionGate = "NOT EXISTS(SELECT 1 FROM setup_auto WHERE guild=? AND recipient=? AND token LIKE 'invite:%' AND state IN ('waiting','queued','cancelled'))"
  + " AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE recipient=? AND test=0 AND status='Blocked')"
  + " AND NOT EXISTS(SELECT 1 FROM setup_permission WHERE guild=? AND recipient=? AND expires=0)";
function reminderWindow(now: number) {
  return [now - 3600000, now, now] as const;
}
async function readyInviteReminder(db: D1Database, guild: string, installer: string, joined: number) {
  return db.prepare(`SELECT q.* FROM setup_auto q WHERE q.guild=? AND q.recipient=?
    AND q.due-q.delay=? AND ${dueInviteReminder} ORDER BY q.created DESC LIMIT 1`)
    .bind(guild, installer, joined, ...reminderWindow(Date.now())).first<AutoRequest>();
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
    const automation = config.automation ?? defaultAutomation;
    const admin = {
      id: primary,
      name: user.username,
      source: "Primary administrator",
    };
    if (request.method === "GET") {
      const [guilds, mine] = await Promise.all([list(), managed(primary)]);
      const ids = new Set(mine.map((server) => server.id));
      const testServers = guilds
        .filter((g) => ids.has(g.id))
        .map(({ id, name }) => ({ id, name }));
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
        WHERE expires>? AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE token=p.token)
        AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE guild=p.guild AND test=0 AND status IN ('Pending','Accepted','Uncertain'))`,
        )
        .bind(Date.now())
        .all<{ guild: string }>();
      const pending = new Set(requests.results.map((row) => row.guild));
      const invitePending = await db.prepare(`SELECT DISTINCT q.guild FROM setup_auto q WHERE ${dueInviteReminder}`)
        .bind(...reminderWindow(Date.now())).all<{ guild: string }>();
      for (const row of invitePending.results) pending.add(row.guild);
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
            "SELECT a.guild,a.recipient,a.name,a.at,a.status,a.test,q.kind FROM setup_attempt a LEFT JOIN setup_auto q ON q.token=a.token ORDER BY a.at DESC",
          )
          .all<Attempt>()
      ).results;
      const queue = (
        await db
          .prepare(
            "SELECT * FROM setup_auto WHERE state IN ('waiting','queued') ORDER BY due",
          )
          .all<AutoRequest>()
      ).results;
      return reply({
        applicationId: appId(env),
        servers,
        testServers,
        admin,
        settings: { ...config, automation },
        history,
        queue,
        origin,
      });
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
            "automation",
            "guild",
            "target",
            "review",
            "repeat",
            "template",
            "directPermission",
          ].includes(k),
      )
    )
      return fail("Invalid request", 400);
    const { action, guild, target } = body;
    if (action === "checkEvents" || action === "connectEvents") {
      if (Object.keys(body).length !== 1)
        return fail("Unexpected connection options.", 400);
      try {
        return await eventConnection(env, action === "connectEvents");
      } catch {
        return fail(
          "Could not confirm Discord settings. Check the connection again.",
          503,
        );
      }
    }
    if (action === "save") {
      if (typeof body.enabled !== "boolean")
        return fail("Choose a delivery mode.", 400);
      buildSetupMessage(body.message, "Sample server", origin, false);
      const next: Automation =
        body.automation === undefined ? automation : body.automation;
      if (
        !next ||
        !Number.isInteger(next.delayMinutes) ||
        next.delayMinutes < 5 ||
        next.delayMinutes > 8640
      )
        return fail(
          "Choose a reminder delay between 5 minutes and 6 days.",
          400,
        );
      for (const kind of autoKinds) {
        if (typeof next[kind]?.enabled !== "boolean")
          return fail("Invalid automatic delivery mode.", 400);
        buildSetupMessage(next[kind].message, "Sample server", origin, false);
      }
      const saved = {
        enabled: body.enabled,
        message: body.message,
        automation: next,
      };
      await db.batch([
        db
          .prepare(
            "INSERT INTO monitor_state(key,updated_at,value_json) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET updated_at=excluded.updated_at,value_json=excluded.value_json",
          )
          .bind(key, Date.now(), JSON.stringify(saved)),
        ...autoKinds
          .filter((k) => !next[k].enabled)
          .map((k) =>
            db
              .prepare(
                "UPDATE setup_auto SET state='cancelled' WHERE kind=? AND state IN ('waiting','queued')",
              )
              .bind(k),
          ),
      ]);
      return reply({ ok: true });
    }
    const test = action === "test";
    const template = body.template ?? "reminder";
    const direct = body.directPermission === true;
    if ("directPermission" in body && (!direct || action !== "send" || template !== "reminder"))
      return fail("Direct permission covers only one incomplete-setup reminder.", 400);
    if (!["manual", "welcome", "reminder"].includes(template))
      return fail("Unknown setup template.", 400);
    const liveMessage =
      template === "manual"
        ? config.message
        : template === "welcome"
          ? automation.welcome.message
          : automation.reminder.message;
    if (!test && action !== "review" && action !== "send")
      return fail("Unknown action", 400);
    if (!test && !snowflake(guild)) return fail("Select a server.", 400);
    let contact: Contact = admin,
      name = "Sample server",
      token = crypto.randomUUID() as string;
    if (!test && "testServerId" in body)
      return fail("Invalid test selection.", 400);
    if (test) {
      if ("guild" in body || "target" in body || "review" in body)
        return fail("Test recipient cannot be changed.", 400);
      if ("testServerId" in body) {
        const id = body.testServerId;
        if (
          !snowflake(id) ||
          !(await managed(primary)).some((server) => server.id === id)
        )
          return fail("Select a server you manage.", 403);
        const server = await lookup(env, "/guilds/" + id);
        if (server.id !== id || !server.name)
          return fail("Server unavailable.");
        name = server.name;
      }
    } else {
      const current = await getGuildConfig(env, guild);
      if (current?.channelId || current?.environment === "test")
        return fail("Only live servers without an alert channel are eligible.");
      const contacts = await verifiedContacts(env, guild);
      name = contacts.info.name;
      const permissions = await grants(db, guild, contacts.joined);
      for (const id of Object.keys(permissions)) {
        if (id !== contacts.installer?.id && id !== contacts.owner.id)
          delete permissions[id];
      }
      const invitedReminder = contacts.installer && automation.reminder.enabled
        ? await readyInviteReminder(db, guild, contacts.installer.id, contacts.joined)
        : null;
      if (invitedReminder) permissions[invitedReminder.recipient] = invitedReminder.token;
      if (action === "review")
        return reply({
          installer: contacts.installer,
          owner: contacts.owner,
          grants: permissions,
          directPermissionAvailable: !await db.prepare("SELECT 1 FROM setup_attempt WHERE token=?").bind(directPermissionToken).first(),
          name,
        });
      if (!config.enabled) return fail("Live delivery is paused.");
      const chosen =
        target === "installer"
          ? contacts.installer
          : target === "owner"
            ? contacts.owner
            : null;
      if (!chosen || (!direct && !permissions[chosen.id]))
        return fail("This recipient has no active permission for a setup DM.");
      if (direct && permissions[chosen.id]) return fail("Use the permission that is already on file.");
      contact = chosen;
      token = direct ? directPermissionToken : permissions[chosen.id];
      if (token.startsWith(invitePrefix) && template !== "reminder") {
        return fail("This invitation permission only covers the saved incomplete-setup reminder.", 400);
      }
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
        (direct ? body.review?.token !== undefined : body.review?.token !== token) ||
        body.review?.name !== name ||
        JSON.stringify(body.message) !== JSON.stringify(liveMessage)
      )
        return fail(
          "Details changed. Review the recipient and saved message again.",
        );
      if (invitedReminder && token === invitedReminder.token) {
        await processOne(env, db, invitedReminder, Date.now());
        const attempt = await db.prepare("SELECT status FROM setup_attempt WHERE token=?")
          .bind(token).first<{ status: string }>();
        return attempt ? reply({ status: attempt.status })
          : fail("The reminder was cancelled or is no longer eligible. Refresh before retrying.");
      }
    }
    const payload = buildSetupMessage(
      test ? body.message : liveMessage,
      name,
      origin,
      test,
      test ? body.testServerId : guild,
    );
    const at = Date.now();
    const scope = test ? "test" : guild;
    const permissionGate = direct ? directPermissionGate
      : "EXISTS(SELECT 1 FROM setup_permission WHERE guild=? AND recipient=? AND token=? AND expires>?)";
    const gate = permissionGate + " AND " + liveGate;
    const args = (time: number) => [
      ...(direct ? [scope, contact.id, contact.id, scope, contact.id] : [scope, contact.id, token, time]),
      scope,
      key,
      JSON.stringify(config),
    ];
    const claimed = await db
      .prepare(
        `INSERT OR IGNORE INTO setup_attempt(token,guild,recipient,name,at,status,test)
      SELECT ?,?,?,?,?,'Pending',? WHERE (?=1 AND
          NOT EXISTS(SELECT 1 FROM setup_attempt WHERE test=1 AND status='Pending' AND at>?)
          AND (?=1 OR NOT EXISTS(SELECT 1 FROM setup_attempt WHERE test=1 AND recipient=? AND status IN ('Accepted','Uncertain','Pending')))
        ) OR (
        ${gate} AND ${unsent}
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
        ...args(at),
        scope,
      )
      .run();
    if (!claimed.meta.changes)
      return fail(
        "Already sent, pending, or no longer eligible. Refresh and review delivery history.",
      );
    const status = await deliver(
      env,
      db,
      token,
      contact.id,
      payload,
      test
        ? undefined
        : async () =>
            !!(await db
              .prepare("SELECT 1 WHERE " + gate)
              .bind(...args(Date.now()))
              .first()),
    );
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

async function deliver(
  env: any,
  db: D1Database,
  token: string,
  recipient: string,
  payload: ReturnType<typeof buildSetupMessage>,
  stillEligible?: () => Promise<boolean>,
  suppressLegacyRequests = true,
) {
  let status = "Failed";
  try {
    const dm = await discord(env, "/users/@me/channels", {
      recipient_id: recipient,
    });
    if (dm.ok) {
      const channel = (await dm.json()) as any;
      if (snowflake(channel.id)) {
        if (stillEligible && !(await stillEligible())) {
          await db
            .prepare(
              "UPDATE setup_attempt SET status='Cancelled' WHERE token=?",
            )
            .bind(token)
            .run();
          return "Cancelled";
        }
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
  if (suppressLegacyRequests && stillEligible && (status === "Accepted" || status === "Uncertain")) {
    await db
      .prepare(
        `UPDATE setup_auto SET state='suppressed' WHERE state IN ('waiting','queued')
      AND guild=(SELECT guild FROM setup_attempt WHERE token=?) AND token<>? AND token NOT LIKE 'invite:%'`,
      )
      .bind(token, token)
      .run();
  }
  return status;
}

export async function setupOptions(db: D1Database) {
  const auto = (await settings(db)).automation ?? defaultAutomation;
  return {
    welcome: auto.welcome.enabled,
    reminder: auto.reminder.enabled,
    delayMinutes: auto.delayMinutes,
  };
}

export async function cancelAutomatic(
  db: D1Database,
  guild: string,
  user: string,
) {
  await db
    .prepare(
      "UPDATE setup_auto SET state='cancelled' WHERE guild=? AND recipient=? AND state IN ('waiting','queued')",
    )
    .bind(guild, user)
    .run();
}

export async function requestAutomatic(
  db: D1Database,
  guild: string,
  user: string,
  kind: AutoKind,
  delayMinutes: number,
  requestId: string,
) {
  const config = await settings(db);
  const auto = config.automation;
  if (
    !autoKinds.includes(kind) ||
    !auto?.[kind].enabled ||
    delayMinutes !== (kind === "welcome" ? 0 : auto.delayMinutes)
  )
    return "That option changed. Refresh your setup choices.";
  const now = Date.now(),
    delay = delayMinutes * 60000;
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO setup_auto(token,guild,recipient,kind,created,delay,due,state)
    SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM monitor_state WHERE key=? AND value_json=?)
    AND NOT EXISTS(SELECT 1 FROM guilds WHERE guild_id=? AND (channel_id<>'' OR environment='test')) AND ${unsent}`,
    )
    .bind(
      kind + ":" + requestId,
      guild,
      user,
      kind,
      now,
      delay,
      now + delay,
      "queued",
      key,
      JSON.stringify(config),
      guild,
      guild,
    )
    .run();
  if (!result.meta.changes) return "Already requested or no longer available.";
  return (
    "Requested one " +
    kind +
    " DM if you are the installer or owner and still need a channel. Cancel in /help."
  );
}

// The installer must explicitly choose the invite-with-DMs action. An admin
// switch enables a message type; it can never grant recipient permission.
export async function cancelInviteMessages(db: D1Database, guild: string, recipient: string) {
  await ensureD1Schema(db);
  await db.prepare("UPDATE setup_auto SET state='cancelled' WHERE guild=? AND recipient=? AND token LIKE 'invite:%' AND state='waiting'")
    .bind(guild, recipient).run();
}

export async function requestInviteMessages(db: D1Database, guild: string, recipient: string, requested: AutoKind[]) {
  if (!snowflake(guild) || !snowflake(recipient)) return false;
  const config = await settings(db);
  const auto = config.automation;
  if (!auto) return false;
  const selected = autoKinds.filter(kind => requested.includes(kind) && auto[kind].enabled);
  if (selected.length === 0 || selected.length !== requested.length) return false;
  const created = Date.now();
  const id = crypto.randomUUID();
  await db.batch(selected.flatMap(kind => [
    db.prepare("UPDATE setup_auto SET state='expired' WHERE guild=? AND recipient=? AND kind=? AND state='waiting' AND created<?")
      .bind(guild, recipient, kind, created - 3600000),
    db.prepare(`INSERT OR IGNORE INTO setup_auto(token,guild,recipient,kind,created,delay,due,state)
      SELECT ?,?,?,?,?,?,NULL,'waiting' WHERE EXISTS(SELECT 1 FROM monitor_state WHERE key=? AND value_json=?)
      AND NOT EXISTS(SELECT 1 FROM guilds WHERE guild_id=? AND environment='test')`)
      .bind("invite:" + kind + ":" + id, guild, recipient, kind, created, kind === "welcome" ? 0 : auto.delayMinutes * 60000, key, JSON.stringify(config), guild),
  ]));
  const rows = await db.prepare(`SELECT kind FROM setup_auto WHERE guild=? AND recipient=?
    AND token LIKE 'invite:%' AND state='waiting' AND created>=?`)
    .bind(guild, recipient, created - 3600000).all<{ kind: AutoKind }>();
  return selected.every(kind => rows.results.some(row => row.kind === kind));
}

async function activateInviteRequests(env: any, guild: string, joined: number) {
  const db: D1Database = env.DB;
  const install = await db.prepare("SELECT recipient,at FROM setup_install WHERE guild=?").bind(guild)
    .first<{ recipient: string; at: number }>();
  if (!install || Math.abs(install.at - joined) > 60000) return;
  const now = Date.now();
  await db.prepare(`UPDATE setup_auto SET state='queued', due=?+delay WHERE guild=? AND recipient=?
    AND token LIKE 'invite:%' AND state='waiting' AND created<=? AND created>=?`)
    .bind(joined, guild, install.recipient, Math.min(install.at, joined), joined - 3600000).run();
  const welcome = await db.prepare(`SELECT * FROM setup_auto WHERE guild=? AND recipient=? AND kind='welcome'
    AND token LIKE 'invite:%' AND state='queued' AND due=?`).bind(guild, install.recipient, joined).first<AutoRequest>();
  if (welcome) await processOne(env, db, welcome, now);
}

export async function processSetupMessages(env: any) {
  const db: D1Database = env.DB;
  await ensureD1Schema(db);
  const now = Date.now();
  const rows = await db
    .prepare(
      `SELECT * FROM setup_auto WHERE
    (state='queued' AND due<=? AND retry_at<=?) OR (state='waiting' AND (
      created<? OR (retry_at<=? AND token LIKE 'invite:%' AND EXISTS(
        SELECT 1 FROM setup_install i WHERE i.guild=setup_auto.guild AND i.recipient=setup_auto.recipient
          AND i.at>=setup_auto.created AND i.at<=setup_auto.created+3600000))))
      ORDER BY COALESCE(due,created) LIMIT 4`,
    )
    .bind(now, now, now - 3600000, now)
    .all<AutoRequest>();
  for (const row of rows.results) {
    try {
      if (row.state === "waiting" && row.created >= now - 3600000) {
        const joined = await checkBotMembership(env, row.guild);
        if (typeof joined === "number") await activateInviteRequests(env, row.guild, joined);
        await db.prepare("UPDATE setup_auto SET retry_at=? WHERE token=? AND state='waiting'")
          .bind(now + 60000, row.token).run();
      } else await processOne(env, db, row, now);
    } catch {
      await db
        .prepare(
          "UPDATE setup_auto SET retry_at=? WHERE token=? AND state IN ('waiting','queued')",
        )
        .bind(now + 300000, row.token)
        .run();
      console.warn("Setup request verification unavailable.");
    }
  }
}

async function processOne(
  env: any,
  db: D1Database,
  row: AutoRequest,
  now: number,
) {
  const { guild, recipient, token, kind } = row;
  const invite = token.startsWith("invite:");
  const needsChannelMissing = !invite || kind === "reminder";
  const finish = async (state: string) =>
    db
      .prepare(
        "UPDATE setup_auto SET state=? WHERE token=? AND state IN ('waiting','queued')",
      )
      .bind(state, token)
      .run();
  if (row.due === null || now > row.due + 3600000) return finish("expired");
  const previous = await db
    .prepare("SELECT status,at FROM setup_attempt WHERE token=?")
    .bind(token)
    .first<{ status: string; at: number }>();
  if (previous) {
    if (previous.status !== "Pending" || now - previous.at > 120000)
      await finish("processed");
    return;
  }
  const config = await settings(db);
  if (!config.automation?.[kind]?.enabled) return finish("cancelled");
  const cfg = await getGuildConfig(env, guild);
  if ((needsChannelMissing && cfg?.channelId) || cfg?.environment === "test") return finish("cancelled");
  const { info, owner, installer, joined } = await verifiedContacts(env, guild);
  const contact =
    owner.id === recipient
      ? owner
      : installer?.id === recipient
        ? installer
        : null;
  if (!contact || (invite
    ? installer?.id !== recipient || joined !== row.due - row.delay
    : joined > row.due - row.delay + 60000)) return finish("ineligible");
  if (owner.id !== recipient) {
    const member = await lookup(
      env,
      "/guilds/" + guild + "/members/" + recipient,
    );
    if (
      !info.roles.some(
        (role: any) =>
          (role.id === guild || member.roles.includes(role.id)) &&
          (BigInt(role.permissions) & 40n) !== 0n,
      )
    )
      return finish("ineligible");
  }
  const payload = buildSetupMessage(
    config.automation[kind].message,
    info.name,
    env.PUBLIC_ORIGIN,
    false,
    guild,
  );
  // Recheck the request, settings and destination together with the unique send claim.
  const gate = `EXISTS(SELECT 1 FROM setup_auto WHERE token=? AND state='queued') AND ${
    needsChannelMissing ? liveGate : liveGate.replace("channel_id<>'' OR ", "")
  }`;
  const dedup = invite ? `NOT EXISTS(SELECT 1 FROM setup_attempt a JOIN setup_auto q ON a.token=q.token
    WHERE a.guild=? AND a.test=0 AND q.token LIKE 'invite:%' AND q.kind=? AND q.due-q.delay=?
    AND a.status IN ('Pending','Accepted','Uncertain'))` : unsent;
  const args = [token, guild, key, JSON.stringify(config)];
  const claim = await db
    .prepare(
      `INSERT OR IGNORE INTO setup_attempt(token,guild,recipient,name,at,status,test)
    SELECT ?,?,?,?,?,'Pending',0 WHERE ${gate}
    AND ${dedup}
    AND NOT EXISTS(SELECT 1 FROM setup_attempt WHERE guild=? AND recipient=? AND test=0 AND status='Blocked')`,
    )
    .bind(token, guild, recipient, contact.name, now, ...args, ...(invite ? [guild, kind, joined] : [guild]), guild, recipient)
    .run();
  if (!claim.meta.changes) {
    if (
      !(await db
        .prepare("SELECT 1 FROM setup_attempt WHERE token=?")
        .bind(token)
        .first())
    )
      await finish("suppressed");
    return;
  }
  await deliver(
    env,
    db,
    token,
    recipient,
    payload,
    async () =>
      !!(await db
        .prepare("SELECT 1 WHERE " + gate)
        .bind(...args)
        .first()),
    !invite,
  );
  await finish("processed");
}
