import assert from "node:assert/strict";
import test from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { resolveDocumentHttpPolicy } from "../routePolicy";

test("untouched graph retains native signed-out shell and internal error HTTP contracts", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const paths = { "/changelog": 200, "/dashboard": 200, "/_errors/not_found": 404,
    "/_errors/unavailable": 404, "/_errors/denied": 404,
    "/_errors/404": 404, "/_errors/503": 503, "/_errors/403": 403 };
  for (const viewer of ["anonymous", "member", "manager", "admin"] as const) {
    for (const [path, status] of Object.entries(paths)) {
      assert.equal(resolveDocumentHttpPolicy(path, { pages: bundle.pages, graph }, viewer).status,
        status, viewer + " " + path);
    }
  }
  graph.routes["route-changelog"].aliases = ["/review-changelog"];
  assert.equal(resolveDocumentHttpPolicy("/review-changelog", { graph }, "anonymous").status, 404);
  graph.routes["route-changelog"].minAudience = "admin";
  assert.equal(resolveDocumentHttpPolicy("/changelog", { graph }, "member").status, 403);
  graph.routes["route-dashboard"].enabled = false;
  assert.equal(resolveDocumentHttpPolicy("/dashboard", { graph }, "anonymous").status, 404);
  assert.equal(resolveDocumentHttpPolicy("/admin/pages", { graph }, "member").status, 403);
});
