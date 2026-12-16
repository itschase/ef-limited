import assert from "node:assert/strict";
import test from "node:test";
import worker from "../../index";
import { createSessionToken } from "../../admin";
import { setCachedUserGuilds, setMonitorStateValue } from "../../d1";
import { createLocalD1 } from "../../localD1";

test("Dashboard target authority follows cached guild permission, not the URL or bot membership", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => assert.fail("Local Dashboard fixture must not reach the network"));
  const db = createLocalD1(":memory:");
  t.after(() => db.close());
  const actor = "990000000000000001";
  const bot = "990000000000000002";
  const a = "990000000000000011";
  const b = "990000000000000012";
  const guilds = [
    { id: a, name: "Fixture Alpha", icon: null, owner: false, permissions: "32" },
    { id: b, name: "Fixture Beta", icon: null, owner: false, permissions: "0" },
  ];
  await setCachedUserGuilds(db, actor, guilds, Date.now() + 600_000);
  await setMonitorStateValue(db, "cache:bot_guilds", { guilds, fetchedAt: Date.now() });
  for (const [guildId, channelName, id] of [[a, "alpha-alerts", "990000000000000021"], [b, "beta-private", "990000000000000022"]]) {
    await setMonitorStateValue(db, "guild_controls:" + guildId, {
      channels: [{ id, name: channelName, type: 0 }], roles: [], cachedAt: Date.now(),
    });
  }
  const notificationReads: string[] = [];
  const env = {
    DB: db,
    DISCORD_CLIENT_SECRET: "local-dashboard-fixture-key",
    DISCORD_APPLICATION_ID: bot,
    DISCORD_BOT_TOKEN: "fixture-only-never-forwarded",
    PUBLIC_ORIGIN: "https://dashboard-authority.fixture.invalid",
    NOTIFICATION_ROLES: {
      idFromName: (guildId: string) => guildId,
      get: (guildId: string) => ({
        async fetch(req: Request) {
          assert.equal(new URL(req.url).pathname, "/status");
          assert.deepEqual(await req.json(), { guildId });
          notificationReads.push(guildId);
          return Response.json({ enabled: false, mode: "existing", roles: [] });
        },
      }),
    },
  } as unknown as Parameters<typeof worker.fetch>[1];
  const ctx = { waitUntil() { assert.fail("No background work allowed for this fixture"); } } as unknown as Parameters<typeof worker.fetch>[2];
  const cookie = "everfall_session=" + await createSessionToken(actor, "Fixture manager", "", env.DISCORD_CLIENT_SECRET!);
  const get = (path: string, signed = true) => worker.fetch(new Request(
    new URL(path, env.PUBLIC_ORIGIN), { headers: signed ? { Cookie: cookie } : undefined },
  ), env, ctx);
  const servers = "/api/dashboard/servers";
  const roleStatus = (id: string) => servers + "/" + id + "/notification-role";
  const readList = async () => {
    const response = await get(servers);
    assert.equal(response.status, 200);
    return await response.json() as { servers: Array<{ id: string; isInstalled: boolean; channels: Array<{ name: string }> }> };
  };
  assert.equal((await get(servers, false)).status, 401);
  const initial = await readList();
  assert.deepEqual(initial.servers.map(item => item.id), [a]);
  assert.equal(initial.servers[0].isInstalled, true);
  assert.deepEqual(initial.servers[0].channels.map(item => item.name), ["alpha-alerts"]);
  assert.doesNotMatch(JSON.stringify(initial), /beta-private|Fixture Beta/);
  assert.equal((await get(roleStatus(a), false)).status, 401);
  assert.equal((await get(roleStatus(b))).status, 403);
  assert.deepEqual(notificationReads, []);
  assert.equal((await get(roleStatus(a))).status, 200);
  assert.deepEqual(notificationReads, [a]);

  await setCachedUserGuilds(db, actor, [
    { ...guilds[0], permissions: "0" }, { ...guilds[1], permissions: "32" },
  ], Date.now() + 600_000);
  assert.deepEqual((await readList()).servers.map(item => item.id), [b]);
  assert.equal((await get(roleStatus(a))).status, 403);
  assert.equal((await get(roleStatus(b))).status, 200);
  assert.deepEqual(notificationReads, [a, b]);
  assert.equal(network.mock.callCount(), 0);
});
