import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../index";
import { createLocalD1 } from "../../localD1";
import { getScraplingStoreDomain, setScraplingStoreDomain } from "../../storeMonitorConfig";

test("Scrapling domain persists and is available to the authenticated runner", async () => {
  const db = createLocalD1(":memory:");
  const env = { DB: db, CRON_SECRET: "test-secret" };
  const ctx = {} as ExecutionContext;
  try {
    assert.equal(await getScraplingStoreDomain(env), "store.everfallcommunity.com");
    await setScraplingStoreDomain(env, "everfall.tebex.io");
    const denied = await worker.fetch(new Request("https://example.test/api/monitor/store-domain"), env, ctx);
    assert.equal(denied.status, 401);
    const response = await worker.fetch(new Request("https://example.test/api/monitor/store-domain", {
      headers: { "X-Cron-Secret": "test-secret" }
    }), env, ctx);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await response.json(), { domain: "everfall.tebex.io" });
    await setScraplingStoreDomain(env, "store.everfallcommunity.com");
    assert.equal(await getScraplingStoreDomain(env), "store.everfallcommunity.com");
  } finally {
    db.close();
  }
});

test("runner configuration fails closed when storage is unavailable", async () => {
  const response = await worker.fetch(new Request("https://example.test/api/monitor/store-domain", {
    headers: { "X-Cron-Secret": "test-secret" }
  }), { CRON_SECRET: "test-secret" }, {} as ExecutionContext);
  assert.equal(response.status, 503);
});
