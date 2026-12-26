import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStoreCheckControl, readLocalStoreState, runWindowsStoreChecks, scanWindowsStore, submitWindowsBrowserStoreScan } from "./watcher-activity.mjs";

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

test("browser verification is saved locally without uploading results", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ef-browser-state-"));
  try {
    const result = await submitWindowsBrowserStoreScan(directory, {
      verifiedStoreSync: true, source: "windows-app", authoritative: true,
      targetUrl: "https://everfall.tebex.io/category/limited-cars", observedAt: 1_800_000_000_000,
      listings: [{ id: "123", name: "Fixture" }], confirmedSoldOutIds: [],
    });
    assert.equal(result.state, "verified");
    assert.match(result.message, /saved results on this PC/);
    assert.deepEqual((await readLocalStoreState(directory)).ids, ["123"]);
    const rejected = await submitWindowsBrowserStoreScan(directory, {
      verifiedStoreSync: true, source: "windows-app", authoritative: false,
      targetUrl: "https://everfall.tebex.io/category/limited-cars", listings: [], confirmedSoldOutIds: [],
    });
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
