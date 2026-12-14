import { handleInteraction } from "../../commands";
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { createLocalD1 } from "../../localD1";
import {
  authorizationEvent,
  onboardingApi,
  setupPermission,
} from "../../onboarding";
import {
  buildSetupMessage,
  defaultAutomation,
  defaultMessage as message,
} from "../onboarding";
import { setGuildConfig } from "../../kv";

const primary = "100000000000000001",
  installer = "100000000000000002",
  owner = "100000000000000003",
  guild = "100000000000000004",
  app = "100000000000000005";
const origin = "https://example.org";
test("Setup embeds reject unknown variables, oversized text and mentions", () => {
  assert.throws(() =>
    buildSetupMessage(
      { ...message, titlePrefix: "{vehicle}" },
      "test",
      origin,
      false,
    ),
  );
  assert.throws(() =>
    buildSetupMessage(
      { ...message, customDescription: "a".repeat(4097) },
      "test",
      origin,
      false,
    ),
  );
  const payload = buildSetupMessage(message, "@everyone", origin, true);
  assert.deepEqual(payload.allowed_mentions.parse, []);
  assert.ok(!payload.embeds[0].title.includes("@"));
  assert.equal(payload.components[0].components[0].url, origin + "/dashboard");
});
test("Verified install, one-time grants, atomic claims, history, owner and isolated administrator tests", async (t) => {
  const db = createLocalD1();
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const env = {
    PUBLIC_ORIGIN: origin,
    DB: db,
    DISCORD_PRIMARY_ADMINISTRATOR: primary,
    DISCORD_APPLICATION_ID: app,
    DISCORD_BOT_TOKEN: "mock",
    DISCORD_PUBLIC_KEY: publicKey
      .export({ format: "der", type: "spki" })
      .subarray(-32)
      .toString("hex"),
  };
  const sent: string[] = [];
  const links: string[] = [];
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    db.close();
  });
  const joined = new Date(Date.now() - 10000).toISOString();
  let blocked = false;
  const titles: string[] = [];
  let configureDuringOpen = false;
  let patches = 0;
  const application = {
    id: app,
    verify_key: env.DISCORD_PUBLIC_KEY,
    event_webhooks_types: ["ENTITLEMENT_CREATE"],
    event_webhooks_url: "",
  };

  globalThis.fetch = async (input, init) => {
    const path = String(input);
    if (path.endsWith("/applications/@me")) {
      if (init?.method === "PATCH") {
        patches++;
        Object.assign(application, JSON.parse(String(init.body)));
      }
      return Response.json(application);
    }
    if (path.endsWith("/guilds/" + guild))
      return Response.json({
        id: guild,
        name: "Sample",
        owner_id: owner,
        roles: [{ id: guild, permissions: "32" }],
      });
    if (path.includes("/members/"))
      return Response.json({
        user: { id: path.split("/").pop(), username: "Member" },
        joined_at: joined,
        roles: [],
      });
    if (path.includes("/audit-logs"))
      return new Response(null, { status: 403 });
    if (path.endsWith("/users/@me/channels")) {
      if (configureDuringOpen)
        await setGuildConfig(env, guild, { channelId: app, roleIds: [] });
      sent.push(JSON.parse(String(init?.body)).recipient_id);
      return Response.json({ id: "100000000000000006" });
    }
    if (path.endsWith("/messages"))
      titles.push(JSON.parse(String(init?.body)).embeds[0].title);
    if (path.endsWith("/messages"))
      links.push(
        JSON.parse(String(init?.body)).components[0].components[0].url,
      );
    if (path.endsWith("/messages"))
      return blocked
        ? new Response(null, { status: 403 })
        : Response.json({ id: "1" });
    throw Error("Unexpected request");
  };
  const call = (body?: unknown, id = primary) =>
    onboardingApi(
      new Request(origin, {
        method: body ? "POST" : "GET",
        body: JSON.stringify(body),
      }),
      env,
      { id, username: "Admin" },
      origin,
      async () => [
        { id: guild, name: "Sample" },
        { id: owner, name: "Other" },
      ],
      async (id) => (id === primary ? [{ id: guild }] : []),
    );
  const event = JSON.stringify({
    application_id: app,
    type: 1,
    event: {
      type: "APPLICATION_AUTHORIZED",
      timestamp: joined,
      data: {
        user: { id: installer, username: "Installer" },
        guild: { id: guild },
        integration_type: 0,
        scopes: ["bot"],
      },
    },
  });
  const stamp = String(Math.floor(Date.now() / 1000));
  const webhook = (raw: string, signed = event) =>
    authorizationEvent(
      new Request(origin, {
        method: "POST",
        body: raw,
        headers: {
          "x-signature-timestamp": stamp,
          "x-signature-ed25519": sign(
            null,
            Buffer.from(stamp + signed),
            privateKey,
          ).toString("hex"),
        },
      }),
      env,
    );
  for (const ping of [
    JSON.stringify({ version: 1, application_id: app, type: 0 }),
    '{"type":0}',
  ]) {
    const response = await webhook(ping, ping);
    assert.equal(response.status, 204);
    assert.equal(await response.text(), "");
    assert.equal((await webhook(ping + " ", ping)).status, 401);
  }
  const wrong = JSON.stringify({ type: 0, application_id: owner });
  assert.equal((await webhook(wrong, wrong)).status, 403);
  assert.equal((await call({ action: "connectEvents" }, owner)).status, 403);
  assert.equal(
    (await call({ action: "connectEvents", url: "https://other.example" }))
      .status,
    400,
  );
  assert.deepEqual(await (await call({ action: "checkEvents" })).json(), {
    connected: false,
  });
  application.event_webhooks_url = "https://other.example/events";
  assert.equal((await call({ action: "connectEvents" })).status, 409);
  application.event_webhooks_url = "";
  assert.equal(patches, 0);
  assert.deepEqual(await (await call({ action: "connectEvents" })).json(), {
    connected: true,
  });
  assert.equal(application.event_webhooks_url, origin + "/discord/events");
  assert.deepEqual(application.event_webhooks_types, [
    "ENTITLEMENT_CREATE",
    "APPLICATION_AUTHORIZED",
    "APPLICATION_DEAUTHORIZED",
  ]);
  await call({ action: "connectEvents" });
  assert.equal(patches, 1);
  assert.equal((await webhook(event + " ")).status, 401);
  assert.equal((await webhook(event)).status, 204);
  assert.equal((await webhook(event)).status, 204);
  assert.equal((await call(undefined, installer)).status, 403);
  assert.equal(
    (await call({ action: "test", message, recipient: installer })).status,
    400,
  );
  const overview = (await (await call()).json()) as any;
  assert.deepEqual(overview.testServers, [{ id: guild, name: "Sample" }]);
  assert.equal(
    (await call({ action: "test", message, testServerId: owner })).status,
    403,
  );
  assert.equal(
    (await call({ action: "test", message, testServerId: guild })).status,
    200,
  );
  assert.equal(links[0], origin + "/dashboard/servers/" + guild + "/settings");
  assert.deepEqual(sent, [primary]);
  assert.equal((await call({ action: "test", message })).status, 409);
  const review = (await (
    await call({ action: "review", guild })
  ).json()) as any;
  assert.equal(review.installer.id, installer);
  assert.equal(review.owner.id, owner);
  const saved = structuredClone(defaultAutomation);
  saved.reminder.message.titlePrefix = "Reminder for {server_name}";
  const send = (
    token: string,
    repeat = false,
    id = installer,
    template?: "manual" | "welcome",
  ) =>
    call({
      action: "send",
      guild,
      target: id === owner ? "owner" : "installer",
      review: { id, name: "Sample", token },
      template,
      message:
        template === "manual"
          ? message
          : template === "welcome"
            ? saved.welcome.message
            : saved.reminder.message,
      repeat,
    });
  assert.equal((await send("1")).status, 409);
  assert.equal(
    (await call({ action: "save", enabled: true, message, automation: saved }))
      .status,
    200,
  );
  assert.equal((await send("1")).status, 409);
  const interact = async (
    id: string,
    custom_id: string,
    permissions = "32",
  ) => {
    const raw = JSON.stringify({
      type: 3,
      application_id: app,
      id,
      guild_id: guild,
      member: { permissions, user: { id: installer } },
      message: { author: { id: app } },
      data: { custom_id },
    });
    const response = await handleInteraction(
      new Request(origin, {
        method: "POST",
        body: raw,
        headers: {
          "x-signature-timestamp": stamp,
          "x-signature-ed25519": sign(
            null,
            Buffer.from(stamp + raw),
            privateKey,
          ).toString("hex"),
        },
      }),
      env,
    );
    const result = (await response.json()) as any;
    assert.equal(result.data.flags, 64);
  };
  await interact("1", "setup_dm_request", "0");
  assert.equal((await send("1")).status, 409);
  await interact("1", "setup_dm_request");
  const pending = (await (await call()).json()) as any;
  assert.equal(pending.servers[0].requested, true);
  await interact("2", "setup_dm_cancel");
  assert.equal((await send("1")).status, 409);
  await setupPermission(db, guild, installer, true, "3");
  const revoke = JSON.stringify({
    application_id: app,
    type: 1,
    event: {
      type: "APPLICATION_DEAUTHORIZED",
      timestamp: new Date().toISOString(),
      data: { user: { id: installer } },
    },
  });
  await setupPermission(db, app, owner, true, "7");
  assert.equal((await webhook(revoke)).status, 401);
  assert.equal((await webhook(revoke, revoke)).status, 204);
  assert.equal((await send("3")).status, 409);
  const other = await db
    .prepare("SELECT expires FROM setup_permission WHERE recipient=?")
    .bind(owner)
    .first<{ expires: number }>();
  assert.ok(other && other.expires > Date.now());
  await setupPermission(db, guild, installer, true, "6");
  await db
    .prepare(
      "UPDATE setup_permission SET expires=expires+1000 WHERE recipient=?",
    )
    .bind(installer)
    .run();
  assert.equal((await webhook(revoke, revoke)).status, 204);
  await setGuildConfig(env, guild, { channelId: app, roleIds: [] });
  assert.equal((await send("6")).status, 409);
  await setGuildConfig(env, guild, { channelId: "", roleIds: [] });
  configureDuringOpen = true;
  assert.deepEqual(await (await send("6")).json(), { status: "Cancelled" });
  assert.equal(links.length, 1);
  configureDuringOpen = false;
  await setGuildConfig(env, guild, { channelId: "", roleIds: [] });
  await setupPermission(db, guild, owner, true, "4");
  blocked = true;
  assert.deepEqual(await (await send("4", false, owner, "welcome")).json(), {
    status: "Blocked",
  });
  assert.match(titles[1], /Welcome/);
  blocked = false;
  await setupPermission(db, guild, installer, true, "7");
  const concurrent = await Promise.all([send("7"), send("7")]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  assert.equal(titles[2], "Reminder for Sample");
  await setupPermission(db, guild, owner, true, "9");
  assert.equal((await send("9", true, owner, "manual")).status, 409);
  await setupPermission(db, guild, installer, true, "8");
  assert.equal((await send("8")).status, 409);
  await setGuildConfig(env, guild, { channelId: "123", roleIds: [] });
  assert.equal((await send("8", true)).status, 409);
  await setGuildConfig(env, guild, {
    channelId: "",
    roleIds: [],
    environment: "test",
  });
  assert.equal((await send("8", true)).status, 409);
  assert.deepEqual(sent, [primary, installer, owner, installer]);
  assert.deepEqual(
    links,
    Array(3).fill(origin + "/dashboard/servers/" + guild + "/settings"),
  );
  const result = (await (await call()).json()) as any;
  assert.equal(result.history.length, 4);
  assert.equal(result.servers[0].status, "Test server");
});

test("Automatic DMs require separate requests, match installs, deduplicate and stop on setup", async (t) => {
  const db = createLocalD1();
  t.after(() => db.close());
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const env = {
    DB: db,
    PUBLIC_ORIGIN: origin,
    DISCORD_APPLICATION_ID: app,
    DISCORD_PRIMARY_ADMINISTRATOR: primary,
    DISCORD_BOT_TOKEN: "mock",
    DISCORD_PUBLIC_KEY: publicKey
      .export({ format: "der", type: "spki" })
      .subarray(-32)
      .toString("hex"),
  };
  const {
    processSetupMessages,
    requestAutomatic,
    cancelAutomatic,
    setupOptions,
  } = await import("../../onboarding");
  const settings = structuredClone(defaultAutomation);
  const save = async () => {
    const response = await onboardingApi(
      new Request(origin, {
        method: "POST",
        body: JSON.stringify({
          action: "save",
          enabled: false,
          message,
          automation: settings,
        }),
      }),
      env,
      { id: primary, username: "Admin" },
      origin,
      async () => [],
      async () => [],
    );
    assert.equal(response.status, 200);
  };
  assert.equal((await setupOptions(db)).welcome, false);
  const request = (kind: "welcome" | "reminder") =>
    requestAutomatic(
      db,
      guild,
      installer,
      kind,
      kind === "welcome" ? 0 : 5,
      crypto.randomUUID(),
    );
  assert.match(await request("welcome"), /changed/);
  settings.welcome.enabled = true;
  settings.reminder.enabled = true;
  settings.delayMinutes = 5;
  await save();
  const delivered: string[] = [];
  const joined = new Date(Date.now() - 15000).toISOString();
  t.mock.method(
    globalThis,
    "fetch",
    async (input: unknown, init: RequestInit) => {
      const path = String(input);
      if (path.endsWith("/guilds/" + guild))
        return Response.json({
          id: guild,
          owner_id: installer,
          name: "My server",
          roles: [],
        });
      if (path.includes("/members/"))
        return Response.json({
          joined_at: joined,
          user: { id: path.split("/").pop(), username: "Manager" },
        });
      if (path.endsWith("/users/@me/channels")) {
        assert.equal(JSON.parse(String(init.body)).recipient_id, installer);
        return Response.json({ id: app });
      }
      if (path.endsWith("/messages")) {
        const payload = JSON.parse(String(init.body));
        assert.equal(
          payload.components[0].components[0].url,
          origin + "/dashboard/servers/" + guild + "/settings",
        );
        delivered.push(payload.embeds[0].title);
        return Response.json({ id: app });
      }
      throw Error(path);
    },
  );
  const authorize = async (id: string) => {
    const stamp = String(Math.floor(Date.now() / 1000));
    const raw = JSON.stringify({
      application_id: app,
      type: 1,
      event: {
        type: "APPLICATION_AUTHORIZED",
        timestamp: new Date().toISOString(),
        data: {
          integration_type: 0,
          scopes: ["bot"],
          user: { id, username: "Manager" },
          guild: { id: guild },
        },
      },
    });
    const result = await authorizationEvent(
      new Request(origin, {
        method: "POST",
        body: raw,
        headers: {
          "x-signature-timestamp": stamp,
          "x-signature-ed25519": sign(
            null,
            Buffer.from(stamp + raw),
            privateKey,
          ).toString("hex"),
        },
      }),
      env,
    );
    assert.equal(result.status, 204);
  };
  const run = () => processSetupMessages(env);
  await authorize(installer);
  await run();
  assert.equal(delivered.length, 0);
  await request("reminder");
  await setGuildConfig(env, guild, { channelId: app, roleIds: [] });
  await setGuildConfig(env, guild, { channelId: "", roleIds: [] });
  const count = () =>
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM setup_auto WHERE state IN ('queued','waiting')",
      )
      .first<number>("n");
  assert.equal(await count(), 0);
  await request("welcome");
  await cancelAutomatic(db, guild, installer);
  assert.equal(await count(), 0);
  await request("welcome");
  settings.welcome.enabled = false;
  await save();
  assert.equal(await count(), 0);
  await run();
  assert.equal(delivered.length, 0);
  settings.welcome.enabled = true;
  await save();
  await request("welcome");
  await request("reminder");
  await Promise.all([run(), run()]);
  assert.equal(delivered.length, 1);
  assert.match(delivered[0], /Welcome/);
  assert.equal(await count(), 0);
  assert.match(await request("reminder"), /Already/);
  await authorize(installer);
  await run();
  assert.equal(delivered.length, 1);
});
