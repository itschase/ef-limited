import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStoreCheckControl, readLocalStoreState, readWebsitePresence, runWindowsStoreChecks, scanWindowsStore, submitWindowsBrowserStoreScan } from "./watcher-activity.mjs";

test("manual store check wakes the five-minute wait and is consumed once", async () => {
  const control = createStoreCheckControl(new AbortController().signal);
  const waiting = control.wait(60_000);
  assert.equal(control.request(), true);
  assert.equal(await waiting, true);
  assert.equal(control.take(), true);
  assert.equal(control.take(), false);
});

test("Windows store scan verifies listings and sold-out IDs using only storefront requests", async () => {
  const requested = [];
  const fetcher = async url => {
    requested.push(new URL(url).hostname);
    if (url.includes("/category/")) {
      return new Response('<html><h1>Limited Cars</h1><p>' + "x".repeat(250) + '</p><a href="/package/12345">Car</a></html>', { status: 200 });
    }
    if (url.endsWith("/package/67890")) return new Response("", { status: 404 });
    return new Response('<meta property="og:title" content="Example Car | Everfall"><meta property="og:description" content="A limited car"><meta property="og:image" content="https://images.example/car.png">', { status: 200 });
  };
  const result = await scanWindowsStore({ enabled: true, domain: "store.everfallcommunity.com" }, fetcher, 1_800_000_000_000, ["67890"]);
  assert.equal(result.state, "verified");
  assert.equal(result.payload.authoritative, true);
  assert.equal(result.payload.source, "windows-app");
  assert.deepEqual(result.payload.listings[0], {
    id: "12345", name: "Example Car", description: "A limited car", url: "https://store.everfallcommunity.com/package/12345",
    images: ["https://images.example/car.png"],
  });
  assert.deepEqual(result.payload.confirmedSoldOutIds, ["67890"]);
  assert.ok(requested.every(host => host === "store.everfallcommunity.com"));
});

test("Windows store scan records challenges as non-authoritative", async () => {
  const fetcher = async () => new Response("<title>Just a moment...</title><div>challenge-platform</div>", {
    status: 403, headers: { "cf-mitigated": "challenge" },
  });
  const result = await scanWindowsStore({ enabled: true, domain: "everfall.tebex.io" }, fetcher, 1_800_000_000_000);
  assert.equal(result.state, "cloudflare-challenge");
  assert.equal(result.payload.authoritative, false);
  assert.equal(result.payload.cloudflareChallenge, true);
});

test("zero listings require an explicit empty-category marker", async () => {
  const page = body => async () => new Response(`<html><title>Limited Cars | Everfall</title><body>${body}${"x".repeat(250)}</body></html>`, { status: 200 });
  assert.equal((await scanWindowsStore({ enabled: true, domain: "store.everfallcommunity.com" }, page("No packages to display in this category"))).state, "verified");
  assert.equal((await scanWindowsStore({ enabled: true, domain: "store.everfallcommunity.com" }, page("Store category"))).state, "unverified");
});

test("Windows store scan does not fetch when local monitoring is off", async () => {
  const result = await scanWindowsStore({ enabled: false, domain: "store.everfallcommunity.com" }, async () => {
    throw new Error("must not fetch while disabled");
  });
  assert.equal(result.state, "disabled");
  assert.equal(result.payload, undefined);
});

test("runWindowsStoreChecks scans locally and persists only verified state", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ef-store-state-"));
  const controller = new AbortController();
  const events = [];
  const fetcher = async url => {
    assert.notEqual(new URL(url).hostname, "everfall-limited-watcher.itschase.workers.dev");
    if (url.includes("/category/")) {
      return new Response('<html><h1>Limited Cars</h1><p>' + "x".repeat(250) + '</p><a href="/package/12345">Car</a></html>', { status: 200 });
    }
    return new Response('<meta property="og:title" content="Example Car | Everfall">', { status: 200 });
  };
  try {
    await runWindowsStoreChecks(controller.signal, event => {
      events.push(event);
      if (event.state === "verified") controller.abort();
    }, fetcher, undefined, directory);
    assert.equal(events[0]?.state, "checking");
    assert.equal(events[0]?.background, true);
    assert.equal(events[1]?.state, "verified");
    assert.match(events[1]?.message, /saved results on this PC/);
    assert.deepEqual((await readLocalStoreState(directory)).ids, ["12345"]);
    assert.deepEqual(JSON.parse(await readFile(join(directory, "windows-store-state.json"), "utf8")).ids, ["12345"]);
  } finally {
    controller.abort();
    await rm(directory, { recursive: true, force: true });
  }
});

test("successful local scans report once to the website and use its domain and known IDs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ef-store-state-"));
  const controller = new AbortController();
  const events = [], reports = [];
  const token = "fixture-bot-token-that-is-long-enough-to-sign";
  const fetcher = async (url, options = {}) => {
    const parsed = new URL(url);
    if (parsed.pathname === "/api/bot/windows-store-scan") {
      assert.match(options.headers.Authorization, /^PresenceRelayBot /);
      return Response.json({ enabled: true, domain: "everfall.tebex.io", knownIds: ["67890"] });
    }
    if (parsed.pathname === "/api/bot/windows-store-result") {
      assert.match(options.headers.Authorization, /^PresenceRelayBot /);
      reports.push(JSON.parse(options.body));
      return Response.json({ ok: true, authoritative: true, listingCount: 1 }, { status: 202 });
    }
    assert.equal(parsed.hostname, "everfall.tebex.io");
    events.push(parsed.pathname);
    if (parsed.pathname === "/category/limited-cars") {
      return new Response('<html><h1>Limited Cars</h1><p>' + "x".repeat(250) + '</p><a href="/package/12345">Car</a></html>', { status: 200 });
    }
    return new Response('<meta property="og:title" content="Example Car | Everfall">', { status: 200 });
  };
  let activityRefreshes = 0;
  try {
    await runWindowsStoreChecks(controller.signal, event => {
      events.push(event.state);
      if (event.state === "verified") controller.abort();
    }, fetcher, undefined, directory, { token, onSiteUpdated: () => activityRefreshes++ });
    assert.equal(reports.length, 1);
    assert.equal(reports[0].source, "windows-app");
    assert.equal(reports[0].authoritative, true);
    assert.equal(reports[0].targetUrl, "https://everfall.tebex.io/category/limited-cars");
    assert.equal(activityRefreshes, 1);
    assert.deepEqual((await readLocalStoreState(directory)).ids, ["12345"]);
    assert.ok(events.includes("/package/67890"));
  } finally {
    controller.abort();
    await rm(directory, { recursive: true, force: true });
  }
});

test("website activity is signed and returned without locally composing a replacement", async () => {
  const token = "fixture-bot-token-that-is-long-enough-to-sign";
  const configured = { status: "dnd", activities: [{ type: 3, name: "Website-configured status", state: "Current store" }], since: null, afk: false };
  let checkedAt;
  const presence = await readWebsitePresence(token, async (url, options) => {
    assert.equal(new URL(url).pathname, "/api/bot/discord-activity");
    assert.match(options.headers.Authorization, /^PresenceRelayBot \d{10}\.[0-9a-f]{64}$/);
    return Response.json({ ok: true, presence: configured, lastCheckedAt: 1_800_000_000_000 });
  }, 1_800_000_000_000, value => { checkedAt = value; });
  assert.deepEqual(presence, configured);
  assert.equal(checkedAt, 1_800_000_000_000);
});

test("browser verification persists locally and reports the successful result", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ef-browser-state-"));
  const token = "fixture-bot-token-that-is-long-enough-to-sign";
  let reported = 0, refreshed = 0;
  try {
    const result = await submitWindowsBrowserStoreScan(directory, {
      verifiedStoreSync: true, source: "windows-app", authoritative: true,
      targetUrl: "https://everfall.tebex.io/category/limited-cars", observedAt: 1_800_000_000_000,
      httpStatus: 200, cloudflareChallenge: false, scanId: "11111111-1111-4111-8111-111111111111",
      listings: [{ id: "123", name: "Fixture" }], confirmedSoldOutIds: [],
    }, token, async (_url, options) => {
      assert.match(options.headers.Authorization, /^PresenceRelayBot /);
      reported++;
      return Response.json({ ok: true, authoritative: true, listingCount: 1 }, { status: 202 });
    }, () => refreshed++);
    assert.equal(result.state, "verified");
    assert.equal(result.siteSynced, true);
    assert.match(result.message, /updated the website/);
    assert.equal(reported, 1);
    assert.equal(refreshed, 1);
    assert.deepEqual((await readLocalStoreState(directory)).ids, ["123"]);
    const rejected = await submitWindowsBrowserStoreScan(directory, {
      verifiedStoreSync: true, source: "windows-app", authoritative: false,
      targetUrl: "https://everfall.tebex.io/category/limited-cars", listings: [], confirmedSoldOutIds: [],
    }, token);
    assert.equal(rejected.state, "upload-error");
    assert.deepEqual((await readLocalStoreState(directory)).ids, ["123"]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("a challenge retries both domains ten more times before requesting the in-app browser", async () => {
  const controller = new AbortController();
  const events = [];
  const calls = new Map();
  const fetcher = async url => {
    const host = new URL(url).hostname;
    calls.set(host, (calls.get(host) ?? 0) + 1);
    return new Response("<title>Just a moment</title>", { status: 403, headers: { "cf-mitigated": "challenge" } });
  };
  await runWindowsStoreChecks(controller.signal, event => {
    events.push(event);
    if (event.state === "cloudflare-challenge") controller.abort();
  }, fetcher);
  assert.equal(calls.get("store.everfallcommunity.com"), 11);
  assert.equal(calls.get("everfall.tebex.io"), 11);
  assert.equal(events.at(-1)?.state, "cloudflare-challenge");
  assert.match(events.at(-1)?.message, /10 retry rounds/);
});
