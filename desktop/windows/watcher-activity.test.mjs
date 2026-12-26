import test from "node:test";
import assert from "node:assert/strict";
import { createStoreCheckControl, runWindowsStoreChecks, scanWindowsStore, submitWindowsBrowserStoreScan } from "./watcher-activity.mjs";

test("manual store check wakes the five-minute wait and is consumed once", async () => {
  const control = createStoreCheckControl(new AbortController().signal);
  const waiting = control.wait(60_000);
  assert.equal(control.request(), true);
  assert.equal(await waiting, true);
  assert.equal(control.take(), true);
  assert.equal(control.take(), false);
});

test("Windows store scan returns listing metadata only after category and package verification", async () => {
  const fetcher = async url => url.includes("/category/")
    ? new Response('<html><h1>Limited Cars</h1><p>' + "x".repeat(250) + '</p><a href="/package/12345">Car</a></html>', { status: 200 })
    : new Response('<meta property="og:title" content="Example Car | Everfall"><meta property="og:description" content="A limited car"><meta property="og:image" content="https://images.example/car.png">', { status: 200 });
  const result = await scanWindowsStore("a".repeat(64), { enabled: true, domain: "store.everfallcommunity.com" }, fetcher, 1_800_000_000_000);
  assert.equal(result.state, "verified");
  assert.equal(result.payload.authoritative, true);
  assert.equal(result.payload.source, "windows-app");
  assert.deepEqual(result.payload.listings[0], {
    id: "12345", name: "Example Car", description: "A limited car", url: "https://store.everfallcommunity.com/package/12345",
    images: ["https://images.example/car.png"],
  });
});

test("Windows store scan records a challenge as non-authoritative", async () => {
  const fetcher = async () => new Response("<title>Just a moment...</title><div>challenge-platform</div>", {
    status: 403, headers: { "cf-mitigated": "challenge" },
  });
  const result = await scanWindowsStore("a".repeat(64), { enabled: true, domain: "everfall.tebex.io" }, fetcher, 1_800_000_000_000);
  assert.equal(result.state, "cloudflare-challenge");
  assert.equal(result.payload.authoritative, false);
  assert.equal(result.payload.cloudflareChallenge, true);
});

test("Windows store scan does not fetch when local monitoring is off", async () => {
  const result = await scanWindowsStore("a".repeat(64), { enabled: false, domain: "store.everfallcommunity.com" }, async () => {
    throw new Error("must not fetch while disabled");
  });
  assert.equal(result.state, "disabled");
  assert.equal(result.payload, undefined);
});

test("runWindowsStoreChecks triggers Worker-backed scan and reports verified status", async () => {
  const controller = new AbortController();
  const events = [];
  const bodies = [];
  const fetcher = async (url, options = {}) => {
    if (url.endsWith("/api/bot/windows-store-scan") && options.method === "GET") {
      return new Response(JSON.stringify({ enabled: true, domain: "everfall.tebex.io" }), { status: 200 });
    }
    if (url.endsWith("/api/bot/windows-store-scan") && options.method === "POST") {
      bodies.push(JSON.parse(options.body));
      controller.abort();
      return new Response(JSON.stringify({ ok: true, authoritative: true, listingCount: 0, message: "Verified 0 store listings." }), { status: 202 });
    }
    throw new Error(`unexpected fetch: ${url}`);
  };
  await runWindowsStoreChecks(controller.signal, "a".repeat(64), event => events.push(event), fetcher);
  assert.deepEqual(bodies, [{ mode: "worker-scan" }]);
  assert.equal(events[0]?.state, "checking");
  assert.equal(events[0]?.background, true);
  assert.equal(events[1]?.state, "verified");
  assert.equal(events[1]?.message, "Verified 0 store listings.");
});

test("runWindowsStoreChecks reports the selected storefront for a fresh in-app challenge request", async () => {
  const controller = new AbortController();
  const events = [];
  const fetcher = async (url, options = {}) => {
    if (url.endsWith("/api/bot/windows-store-scan") && options.method === "GET") {
      return new Response(JSON.stringify({ enabled: true, domain: "everfall.tebex.io" }), { status: 200 });
    }
    if (url.endsWith("/api/bot/windows-store-scan") && options.method === "POST") {
      controller.abort();
      return new Response(JSON.stringify({ ok: true, cloudflareChallenge: true, message: "Challenge blocked." }), { status: 202 });
    }
    throw new Error(`unexpected fetch: ${url}`);
  };
  await runWindowsStoreChecks(controller.signal, "a".repeat(64), event => events.push(event), fetcher);
  assert.equal(events[1]?.state, "cloudflare-challenge");
  assert.equal(events[1]?.storeUrl, "https://everfall.tebex.io/category/limited-cars");
  assert.equal("challengePage" in events[1], false);
});

test("in-app browser results use the signed browser-scan route", async () => {
  const payload = { verifiedStoreSync: true, source: "windows-app", authoritative: true, targetUrl: "https://everfall.tebex.io/category/limited-cars" };
  let request;
  const result = await submitWindowsBrowserStoreScan("a".repeat(64), payload, async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ ok: true, authoritative: true, listingCount: 2 }), { status: 202 });
  }, 1_800_000_000_000);
  assert.equal(request.url, "https://everfall-limited-watcher.itschase.workers.dev/api/bot/windows-store-scan");
  assert.equal(request.options.method, "POST");
  assert.deepEqual(JSON.parse(request.options.body), { ...payload, mode: "browser-scan", manual: true });
  assert.match(request.options.headers.Authorization, /^PresenceRelayV2 \d+\.[a-f0-9]{64}$/);
  assert.equal(result.state, "verified");
  assert.equal(result.message, "Verified 2 store listings in the in-app browser.");
});
