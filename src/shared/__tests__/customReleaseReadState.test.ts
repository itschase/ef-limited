import assert from "node:assert/strict";
import test from "node:test";
import { resolveCustomReleaseReadState, type CustomReleaseCatalog } from "../../web/lib/customReleaseReadState";

const saved = (results: number, archiveFallback = false) => ({
  listings: Array.from({ length: results }, (_, i) => ({ id: String(i) })),
  archiveFallback,
}) as CustomReleaseCatalog;

test("custom collection distinguishes pending, confirmed empty, failed, and saved reads", () => {
  const state = (data?: CustomReleaseCatalog, overrides = {}) => resolveCustomReleaseReadState({
    data, isPending: false, isFetching: false, isError: false, ...overrides,
  });
  assert.equal(state(undefined, { isPending: true }), "loading");
  assert.equal(state(undefined, { isError: true }), "unavailable");
  assert.equal(state(saved(0)), "empty");
  assert.equal(state(saved(0), { isError: true }), "unavailable");
  assert.equal(state(saved(1), { isFetching: true }), "default");
  assert.equal(state(saved(1), { isError: true }), "stale");
  assert.equal(state(saved(1, true)), "stale");
  assert.equal(state(saved(0, true)), "stale");
  assert.equal(state({} as CustomReleaseCatalog), "unavailable");
});
