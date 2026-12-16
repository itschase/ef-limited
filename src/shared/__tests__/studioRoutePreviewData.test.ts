import assert from "node:assert/strict";
import test from "node:test";
import { resolveStudioRoutePreviewData } from "../studioRoutePreviewData";

const listings = [
  { id: "release-a", name: "First", price: 0, priceAmount: 0, isAvailable: false, images: ["/safe.webp", { other: "discard" }], internalNote: "never preview" },
  { id: "release-b", name: "Second", price: 123, isAvailable: true },
  { id: "guild-record", guildId: "never fixture", name: "Private server" },
];
const base = { audience: "anonymous" as const, state: "default" as const, listings };

test("history preview never substitutes another record when explicitly selected ID disappears", () => {
  const route = { builtInKey: "history_detail", minAudience: "anonymous" } as const;
  const current = resolveStudioRoutePreviewData({ ...base, route });
  assert.equal(current.previewRecord?.id, "release-a");
  assert.equal(current.previewRecord?.price, undefined);
  assert.equal(current.previewRecord?.internalNote, undefined);
  assert.deepEqual(current.previewRecord?.images, ["/safe.webp"]);
  const missing = resolveStudioRoutePreviewData({ ...base, route, detailId: "gone" });
  assert.equal(missing.missingDetailSelection, true);
  assert.equal(missing.previewRecord, undefined);
  assert.deepEqual(missing.previewRecords, []);
  const member = resolveStudioRoutePreviewData({ ...base, audience: "member", route });
  assert.equal(member.previewRecord?.price, 0);
});

test("denied and unavailable History previews cannot feed records to active bindings", () => {
  const route = { builtInKey: "history", minAudience: "anonymous" } as const;
  for (const state of ["denied", "empty", "loading", "unavailable"] as const) {
    const result = resolveStudioRoutePreviewData({ ...base, route, state });
    assert.deepEqual(result.previewRecords, []);
    assert.equal(result.previewRecord, undefined);
  }
  const stale = resolveStudioRoutePreviewData({ ...base, route, state: "stale" });
  assert.deepEqual(stale.previewRecords.map(record => record.id), ["release-a", "release-b"]);
});

test("server routes use only opt-in synthetic contexts and obey both access gates", () => {
  const route = { builtInKey: "server_settings", minAudience: "manager" } as const;
  const input = { ...base, route, simulateServerContext: true };
  assert.deepEqual(resolveStudioRoutePreviewData(input).previewRecords, []);
  const simulated = resolveStudioRoutePreviewData({ ...input, audience: "manager" });
  assert.equal(simulated.previewRecord?.guildId, "studio-fixture");
  assert.deepEqual(resolveStudioRoutePreviewData({ ...input, audience: "manager", route: { ...route, minAudience: "admin" } }).previewRecords, []);
  const dashboard = resolveStudioRoutePreviewData({ ...input, audience: "manager", route: { ...route, builtInKey: "dashboard" } });
  assert.deepEqual(dashboard.previewRecords, [{ id: "studio-server-fixture", name: "Studio sample server", configured: false }]);
  assert.equal(dashboard.previewRecord, undefined);
});

test("a deliberately bound editorial collection gets safe listings, not fallback data for other pages", () => {
  const custom = { minAudience: "anonymous" as const };
  assert.deepEqual(resolveStudioRoutePreviewData({ ...base, route: custom }).previewRecords, []);
  const records = resolveStudioRoutePreviewData({ ...base, route: custom, allowPublicReleaseCollections: true }).previewRecords;
  assert.deepEqual(records.map(record => record.id), ["release-a", "release-b"]);
  assert.ok(records.every(record => !("price" in record) && !("internalNote" in record)));
  const changelog = { builtInKey: "changelog", minAudience: "member" } as const;
  assert.deepEqual(resolveStudioRoutePreviewData({
    ...base, route: changelog, audience: "member", allowPublicReleaseCollections: true,
  }).previewRecords, []);
});
