import test from "node:test";
import assert from "node:assert/strict";
import worker from "../../index";
import { fetchStoreListings, fetchStoreScanForQueue } from "../../scraper";
import { parseStoreDomain, storeDomainFromUrl } from "../storeDomain";

test("store domain selection accepts only the two storefront hosts", () => {
  assert.equal(parseStoreDomain(" Everfall.Tebex.io "), "everfall.tebex.io");
  assert.equal(parseStoreDomain("store.everfallcommunity.com"), "store.everfallcommunity.com");
  for (const input of ["", "https://everfall.tebex.io", "example.com", "everfall.tebex.io.evil.test"]) {
    assert.equal(parseStoreDomain(input), null);
  }
  assert.equal(storeDomainFromUrl("https://everfall.tebex.io/category/limited-cars"), "everfall.tebex.io");
  assert.equal(storeDomainFromUrl("http://everfall.tebex.io/"), null);
});

test("cron rejects unauthenticated or invalid domain overrides before fetching", async () => {
  const env = { CRON_SECRET: "test-secret" };
  const ctx = {} as ExecutionContext;
  const unauthorized = await worker.fetch(new Request("https://example.test/cron", {
    method: "POST", headers: { "X-Store-Domain": "everfall.tebex.io" }
  }), env, ctx);
  assert.equal(unauthorized.status, 401);
  const invalid = await worker.fetch(new Request("https://example.test/cron", {
    method: "POST", headers: { "X-Cron-Secret": "test-secret", "X-Store-Domain": "example.com" }
  }), env, ctx);
  assert.equal(invalid.status, 400);
  const upload = await worker.fetch(new Request("https://example.test/cron", {
    method: "POST", headers: { "X-Cron-Secret": "test-secret", "X-Store-Domain": "everfall.tebex.io", "Content-Type": "application/json" },
    body: JSON.stringify({ verifiedStoreSync: true })
  }), env, ctx);
  assert.equal(upload.status, 400);
});

test("selected domain is used for category, details and sold-out verification", async () => {
  const originalFetch = globalThis.fetch;
  const requested: string[] = [];
  globalThis.fetch = async input => {
    const url = String(input);
    requested.push(url);
    if (url.includes("/category/")) {
      return new Response('<h1>Everfall Limited Cars</h1>' + " ".repeat(210) + '<a href="/package/9999999">New</a>');
    }
    if (url.endsWith("/package/123")) return new Response("Not found", { status: 404 });
    return new Response("<h1>New vehicle</h1>");
  };
  try {
    const result = await fetchStoreScanForQueue(["123"], "everfall.tebex.io");
    assert.equal(result.authoritative, true);
    assert.deepEqual(result.confirmedSoldOutIds, ["123"]);
    assert.deepEqual(requested, [
      "https://everfall.tebex.io/category/limited-cars",
      "https://everfall.tebex.io/package/9999999",
      "https://everfall.tebex.io/package/123"
    ]);
    requested.length = 0;
    globalThis.fetch = async input => {
      requested.push(String(input));
      return new Response("Challenge", { status: 403 });
    };
    assert.equal((await fetchStoreListings("cron-fetch", "store.everfallcommunity.com")).authoritative, false);
    assert.deepEqual(requested, ["https://store.everfallcommunity.com/category/limited-cars"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Windows challenge checks return status without replaying Worker HTML or falling back domains", async () => {
  const originalFetch = globalThis.fetch;
  const html = '<title>Just a moment...</title><script src="https://challenges.cloudflare.com/turnstile.js"></script>';
  const requested: string[] = [];
  globalThis.fetch = async input => {
    requested.push(String(input));
    return new Response(html, {
      status: 403,
      headers: { "cf-mitigated": "challenge", "set-cookie": "cf_chl=review; Path=/; Secure; HttpOnly" },
    });
  };
  try {
    const review = await fetchStoreListings("cron-fetch", "everfall.tebex.io");
    assert.equal(review.authoritative, false);
    assert.equal("challengePage" in review, false);
    assert.deepEqual(requested, ["https://everfall.tebex.io/category/limited-cars"]);
    requested.length = 0;
    const selectedChallenge = await fetchStoreScanForQueue([], "store.everfallcommunity.com", { skipFallbackOnChallenge: true });
    assert.equal(selectedChallenge.authoritative, false);
    assert.equal(selectedChallenge.cloudflareChallenge, true);
    assert.deepEqual(requested, ["https://store.everfallcommunity.com/category/limited-cars"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Windows Cloudflare retries check both configured domains ten times before returning the challenge", async () => {
  const originalFetch = globalThis.fetch;
  const requested: string[] = [];
  globalThis.fetch = async input => {
    requested.push(String(input));
    return new Response('<title>Just a moment...</title><script src="https://challenges.cloudflare.com/turnstile.js"></script>', {
      status: 403, headers: { "cf-mitigated": "challenge" },
    });
  };
  try {
    const result = await fetchStoreScanForQueue([], "everfall.tebex.io", {
      checkBothDomains: true,
      challengeRetries: 10,
      challengeRetryDelayMs: 0,
    });
    assert.equal(result.authoritative, false);
    assert.equal(result.cloudflareChallenge, true);
    assert.equal(result.attempts?.length, 22);
    assert.deepEqual(requested.slice(0, 4), [
      "https://everfall.tebex.io/category/limited-cars",
      "https://store.everfallcommunity.com/category/limited-cars",
      "https://everfall.tebex.io/category/limited-cars",
      "https://store.everfallcommunity.com/category/limited-cars",
    ]);
    assert.equal(requested.length, 22);
    assert.equal(requested.filter(url => url.startsWith("https://everfall.tebex.io/")).length, 11);
    assert.equal(requested.filter(url => url.startsWith("https://store.everfallcommunity.com/")).length, 11);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Windows Cloudflare retries stop as soon as either domain verifies", async () => {
  const originalFetch = globalThis.fetch;
  const requested: string[] = [];
  globalThis.fetch = async input => {
    const url = String(input);
    requested.push(url);
    if (url.includes("everfall.tebex.io")) {
      return new Response('<title>Just a moment...</title><div>challenge-platform</div>', { status: 403 });
    }
    return new Response('<h1>Limited Cars</h1>' + " ".repeat(210) + '<a href="/package/123">Car</a>');
  };
  try {
    const result = await fetchStoreScanForQueue([], "everfall.tebex.io", {
      checkBothDomains: true,
      challengeRetries: 10,
      challengeRetryDelayMs: 0,
    });
    assert.equal(result.authoritative, true);
    assert.equal(requested.length, 3);
    assert.match(requested[0], /everfall\.tebex\.io\/category/);
    assert.match(requested[1], /store\.everfallcommunity\.com\/category/);
    assert.match(requested[2], /store\.everfallcommunity\.com\/package\/123/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
