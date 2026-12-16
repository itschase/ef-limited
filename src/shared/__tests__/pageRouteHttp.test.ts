import assert from "node:assert/strict";
import test from "node:test";
import worker from "../../index";
import { createSessionToken } from "../../admin";
import { createLocalD1 } from "../../localD1";
import { upsertListingRecord } from "../../kv";
import { KNOWN_LIMITED_CARS } from "../../scraper";
import { createMemoryR2 } from "../../localR2";
import { ensureSiteState } from "../../publicSitePublication";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";

const HTML = "<!doctype html><title>Fixture app shell</title><div id=\"root\"></div>";

const routeCases = [
  ["/", 200],
  ["/history", 200],
  ["/missing-fixture-page", 404],
  ["/_errors/403", 403],
  ["/_errors/404", 404],
  ["/_errors/503", 503],
] as const;

for (const [path, status] of routeCases) {
  test(`Worker HTML entry point returns ${status} for GET and HEAD ${path}`, async (t) => {
    const network = t.mock.method(globalThis, "fetch", async () => {
      assert.fail("No external network calls are allowed");
    });
    const seen: string[] = [];
    const env = {
      ASSETS: {
        async fetch(request: Request) {
          seen.push(request.method + " " + new URL(request.url).pathname);
          return new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
        },
      },
    };
    const ctx = {
      waitUntil() { assert.fail("No background work is allowed"); },
    } as unknown as Parameters<typeof worker.fetch>[2];

    for (const method of ["GET", "HEAD"]) {
      const result = await worker.fetch(new Request("https://fixture.invalid" + path, { method }), env, ctx);
      assert.equal(result.status, status);
      assert.equal(result.headers.get("Content-Type"), "text/html; charset=utf-8");
      assert.match(result.headers.get("Cache-Control") ?? "", /private/);
      assert.equal(result.headers.get("Vary"), "Cookie");
      if (method === "HEAD") assert.equal(result.body, null);
      assert.equal(await result.text(), method === "HEAD" ? "" : HTML);
    }
    assert.deepEqual(seen, ["GET " + path, "HEAD " + path]);
    assert.equal(network.mock.callCount(), 0);
  });
}

test("actual Worker keeps redirects, guarded shells, public projection and exact History data authority separate", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    assert.fail("Fixture must not make an external request");
  });
  const store = new Map<string, { value: ArrayBuffer; metadata: unknown }>();
  const bucket = createMemoryR2({
    async getWithMetadata(key: string) {
      const item = store.get(key);
      return { value: item?.value.slice(0) ?? null, metadata: item?.metadata ?? null };
    },
    async put(key: string, value: ArrayBuffer, options?: { metadata?: unknown }) {
      store.set(key, { value: value.slice(0), metadata: options?.metadata });
    },
    async delete(key: string) { store.delete(key); },
  } as unknown as KVNamespace);
  const db = createLocalD1(":memory:");
  t.after(() => db.close());
  const env = {
    DB: db, MEDIA_BUCKET: bucket,
    DISCORD_CLIENT_SECRET: "test-fixture-secret-not-production",
    DISCORD_PRIMARY_ADMINISTRATOR: "123456789012345678",
    ASSETS: {
      async fetch(request: Request) {
        const path = new URL(request.url).pathname;
        if (path === "/assets/fixture.bin") return new Response(request.method === "HEAD" ? null : "fixture bytes", {
          headers: { "Content-Type": "application/octet-stream", "Cache-Control": "public, max-age=60" },
        });
        return new Response(HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      },
    },
  };
  const ctx = { waitUntil() { assert.fail("No fixture background writes are allowed"); } } as unknown as Parameters<typeof worker.fetch>[2];
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  bundle.pages.site.customPages = [
    { id: "fixture-open", slug: "fixture-open", title: "Open fixture", description: "", enabled: true, sections: [] },
    { id: "fixture-member", slug: "fixture-member", title: "Member fixture marker", description: "", enabled: true, sections: [] },
    { id: "fixture-disabled", slug: "fixture-disabled", title: "Disabled fixture marker", description: "", enabled: true, sections: [] },
  ];
  const graph = migratePresentationToGraph(bundle);
  graph.routes["route-custom-fixture-open"].aliases = ["/pages/fixture-old"];
  graph.routes["route-custom-fixture-member"].aliases = ["/pages/fixture-member-old"];
  graph.routes["route-custom-fixture-member"].minAudience = "member";
  graph.routes["route-custom-fixture-disabled"].enabled = false;
  await ensureSiteState(env, async () => ({ ...bundle, graph }));
  // Seed the existing built-in archive migrations in local storage. A cold
  // archive's repair runs before History detail; it must not use real media.
  for (const { id } of KNOWN_LIMITED_CARS) {
    await upsertListingRecord(env, id, { name: "Archive migration fixture", images: [] }, false);
  }
  await upsertListingRecord(env, "8100001", { name: "Exact fixture vehicle", images: [], price: { currency: "USD", amount: 45.5 } }, true);
  const cookie = async (id: string) => "everfall_session=" + await createSessionToken(id, "Fixture", "", env.DISCORD_CLIENT_SECRET);
  const member = await cookie("123456789012345679");
  const owner = await cookie(env.DISCORD_PRIMARY_ADMINISTRATOR);
  const request = (path: string, method = "GET", session = "") => worker.fetch(
    new Request("https://fixture.invalid" + path, { method, headers: session ? { cookie: session } : undefined }), env, ctx);
  const checks: Array<[string, number, string?, string?]> = [
    ["/pages/fixture-open", 200], ["/pages/fixture-old", 302, "", "/pages/fixture-open"],
    ["/pages/fixture-member", 404], ["/pages/fixture-member-old", 404],
    ["/pages/fixture-disabled", 404, owner], ["/pages/fixture-member", 200, member],
    ["/pages/fixture-member-old", 302, member, "/pages/fixture-member"],
    ["/admin/pages", 403], ["/admin/pages", 403, member], ["/admin/pages", 200, owner],
    ["/history/8100001", 200], ["/history/8100999", 200], ["/history/invalid.fixture", 404],
    ["/dashboard/servers/123456789012345678/settings", 200],
  ];
  for (const [path, status, session, location] of checks) {
    for (const method of ["GET", "HEAD"]) {
      const response = await request(path, method, session);
      assert.equal(response.status, status, method + " " + path);
      assert.equal(response.headers.get("Location"), location ?? null);
      assert.match(response.headers.get("Cache-Control") ?? "", /private/);
      assert.equal(response.headers.get("Vary"), "Cookie");
      assert.equal(await response.text(), method === "HEAD" || status === 302 ? "" : HTML);
    }
  }
  const nonHtml = await request("/assets/fixture.bin");
  assert.equal(nonHtml.headers.get("Cache-Control"), "public, max-age=60");
  assert.equal(await nonHtml.text(), "fixture bytes");
  const projected = await request("/api/public/presentation");
  assert.equal(projected.status, 200);
  const projectionBody = await projected.text();
  assert.match(projectionBody, /Open fixture/);
  assert.doesNotMatch(projectionBody, /Member fixture marker|Disabled fixture marker|fixture-member-old/);
  const record = await request("/api/public/history/8100001");
  assert.equal(record.status, 200);
  const recordBody = await record.text();
  assert.match(recordBody, /Exact fixture vehicle/);
  assert.doesNotMatch(recordBody, /"price"\s*:/);
  assert.equal((await request("/api/public/history/8100999")).status, 404);
  assert.equal((await request("/api/public/history/invalid.fixture")).status, 400);
  assert.equal((await request("/api/admin/pages-editor")).status, 401);
  assert.equal((await request("/api/admin/pages-editor", "GET", member)).status, 403);
  assert.equal((await request("/api/listing-prices")).status, 401);
  const privatePrices = await request("/api/listing-prices", "GET", member);
  assert.equal(privatePrices.status, 200);
  assert.equal(privatePrices.headers.get("Cache-Control"), "private, no-store");
  assert.equal(privatePrices.headers.get("Vary"), "Cookie");
  const privateBody = await privatePrices.json() as { prices: Record<string, { amount: number; currency: string }> };
  assert.deepEqual(privateBody.prices["8100001"], { amount: 45.5, currency: "USD" });
  assert.equal(network.mock.callCount(), 0);
});
