import assert from "node:assert/strict";
import test from "node:test";
import { confirmWebsiteReview } from "../publicationReviewGuard";

const binding = { accountId: "fixture-owner", revision: 2 };
const check = (overrides: Partial<Parameters<typeof confirmWebsiteReview>[0]> = {}) => confirmWebsiteReview({
  reviewed: binding, current: binding, unsaved: false, nativeReviewAcknowledged: false, ...overrides,
});

test("a full website confirmation belongs to the saved revision and account originally reviewed", () => {
  assert.equal(check(), "ready");
  assert.equal(check({ reviewed: null }), "stale");
  assert.equal(check({ current: { ...binding, revision: 3 }, nativeReviewAcknowledged: true }), "stale");
  assert.equal(check({ current: { ...binding, accountId: "fixture-other" } }), "stale");
  assert.equal(check({ unsaved: true }), "stale");
});

test("unknown or truncated graph impact needs an explicit acknowledgment for the same review", () => {
  const route = { routeId: "route-history", path: "/history", projectedChanges: 1, nonPublishedChanges: 0, unverifiedChanges: 1, examples: [] };
  const impact = { routes: [route], truncated: false };
  assert.equal(check({ impact }), "acknowledgment-required");
  assert.equal(check({ impact: { routes: [], truncated: true } }), "acknowledgment-required");
  assert.equal(check({ impact, nativeReviewAcknowledged: true }), "ready");
  assert.equal(check({ impact, nativeReviewAcknowledged: true, current: { ...binding, revision: 3 } }), "stale");
  assert.equal(check({ impact: { routes: [{ ...route, nonPublishedChanges: 1, unverifiedChanges: 0 }], truncated: false } }), "ready");
});
