import test from "node:test";
import assert from "node:assert/strict";
import { resolveCollectionView } from "../dataBindings";
import type { DataBindingSpec } from "../pageGraph";

const query: DataBindingSpec = {
  providerId: "releases",
  pinnedIds: ["a", "b", "a", "c"],
  sortKey: "detectedAt",
  limit: 2,
};
const record = (id: string, detectedAt: number) => ({ id, detectedAt });
const first = [record("a", 1), record("b", 2), record("c", 3), record("d", 4)];

test("pin continuation survives removal of its anchor or an earlier pin", () => {
  const page = resolveCollectionView(first, query, "anonymous");
  assert.deepEqual(page.items.map(x => x.id), ["a", "b"]);
  assert.ok(page.nextCursor);
  const next = resolveCollectionView(first.slice(2), query, "anonymous", page.nextCursor);
  assert.deepEqual(next.items.map(x => x.id), ["c", "d"]);
  assert.equal(next.nextCursor, null);
});

test("a newly matching earlier pin does not replay an already visited pin", () => {
  const page = resolveCollectionView(first.slice(1), { ...query, limit: 1 }, "anonymous");
  assert.deepEqual(page.items.map(x => x.id), ["b"]);
  assert.ok(page.nextCursor);
  const next = resolveCollectionView(first, { ...query, limit: 1 }, "anonymous", page.nextCursor);
  assert.deepEqual(next.items.map(x => x.id), ["c"]);
});
