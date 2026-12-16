import assert from "node:assert/strict";
import test from "node:test";
import worker from "../../index";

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
