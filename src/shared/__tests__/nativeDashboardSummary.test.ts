import assert from "node:assert/strict";
import test from "node:test";
import type { SiteGraphDocument } from "../pageGraph";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { getDashboardSummaryAnchor, sanitizeDashboardSummaryLayout } from "../nativeDashboardSummary";

test("Dashboard layout uses the canonical member summary and bounded choices only", () => {
  const baseline = migratePresentationToGraph(createDefaultPresentationConfig());
  assert.equal(getDashboardSummaryAnchor(baseline)?.id, "dashboard-header");
  for (const [label, change] of [
    ["wrong audience", (g: SiteGraphDocument) => { g.routes["route-dashboard"].minAudience = "anonymous"; }],
    ["wrong route", (g: SiteGraphDocument) => { g.routes["route-dashboard"].path = "/dashboard/servers/123/settings"; }],
    ["disabled route", (g: SiteGraphDocument) => { g.routes["route-dashboard"].enabled = false; }],
    ["synthetic graph", (g: SiteGraphDocument) => { g.isSyntheticSandbox = true; }],
    ["explicit blank", (g: SiteGraphDocument) => { g.documents["doc-dashboard"].nodes["dashboard-header"].disposition = "explicit_blank"; }],
  ] as const) {
    const altered = structuredClone(baseline);
    change(altered);
    assert.equal(getDashboardSummaryAnchor(altered), undefined, label);
  }
  assert.equal(sanitizeDashboardSummaryLayout("setup-first"), "setup-first");
  assert.equal(sanitizeDashboardSummaryLayout("stacked"), "stacked");
  assert.equal(sanitizeDashboardSummaryLayout({ guildId: "123", role: "admin" }), undefined);
  assert.equal(sanitizeDashboardSummaryLayout("disabled"), undefined);
});
