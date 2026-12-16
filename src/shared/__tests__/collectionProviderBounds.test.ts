import assert from "node:assert/strict";
import test from "node:test";
import { resolveCollectionView } from "../dataBindings";
import type { DataBindingSpec } from "../pageGraph";

const examples = Array.from({ length: 60 }, (_, i) => ({
  id: String(i).padStart(2, "0"),
  title: `Example ${i}`,
  // Not a field of this provider; it cannot affect order or continuation.
  detectedAt: 600 - i,
}));

test("collection page size observes provider and shared ceilings", () => {
  const capped = resolveCollectionView(examples, { providerId: "features_examples", limit: 48 }, "anonymous");
  assert.equal(capped.items.length, 10);
  assert.equal(capped.totalAuthorized, 60);
  assert.ok(capped.nextCursor);
  assert.equal(resolveCollectionView(examples, { providerId: "release_detail" }, "anonymous").items.length, 1);
  assert.equal(resolveCollectionView(examples, { providerId: "releases", limit: 100 }, "anonymous").items.length, 48);
});

test("collection sizes are whole numbers with a safe default", () => {
  assert.equal(resolveCollectionView(examples, { providerId: "releases", limit: NaN }, "anonymous").items.length, 12);
  assert.equal(resolveCollectionView(examples, { providerId: "releases", limit: Infinity }, "anonymous").items.length, 12);
  assert.equal(resolveCollectionView(examples, { providerId: "releases", limit: 1.8 }, "anonymous").items.length, 1);
  assert.equal(resolveCollectionView(examples, { providerId: "releases", limit: -1 }, "anonymous").items.length, 1);
});

test("a collection's authored audience is enforced before touching records", () => {
  const binding: DataBindingSpec = { providerId: "releases", requiredAudience: "manager" };
  const view = resolveCollectionView(examples, binding, "member");
  assert.equal(view.denied, true);
  assert.deepEqual(view.items, []);
  assert.equal(view.totalAuthorized, 0);
  assert.equal(view.budget.rowsVisited, 0);
  assert.equal(resolveCollectionView(examples, binding, "manager").denied, false);
});

test("a filter must satisfy both the field floor and any stricter authored requirement", () => {
  const releases = [{ id: "x", name: "Fixture Vehicle", priceAmount: 40 }];
  const field: DataBindingSpec = {
    providerId: "releases",
    filters: [{ id: "price", field: "priceAmount", op: "gt", value: 30, minimumAudience: "anonymous" }],
  };
  assert.equal(resolveCollectionView(releases, field, "anonymous").denied, true);
  assert.deepEqual(resolveCollectionView(releases, field, "member").items, releases);
  const strict: DataBindingSpec = {
    providerId: "releases",
    filters: [{ id: "name", field: "name", op: "present", minimumAudience: "manager" }],
  };
  assert.equal(resolveCollectionView(releases, strict, "member").denied, true);
  assert.equal(resolveCollectionView(releases, strict, "manager").items.length, 1);
});

test("default continuation uses stable IDs when the provider does not declare a sortable date", () => {
  const query: DataBindingSpec = { providerId: "features_examples", limit: 2 };
  const first = resolveCollectionView(examples, query, "anonymous");
  assert.deepEqual(first.items.map(({ id }) => id), ["59", "58"]);
  assert.ok(first.nextCursor);
  assert.equal(Object.hasOwn(JSON.parse(first.nextCursor), "lastSortValue"), false);
  const continued = resolveCollectionView(
    examples.map((record) => ({ ...record, detectedAt: -record.detectedAt })),
    query, "anonymous", first.nextCursor,
  );
  assert.equal(continued.cursorResetReason, undefined);
  assert.deepEqual(continued.items.map(({ id }) => id), ["57", "56"]);
});
