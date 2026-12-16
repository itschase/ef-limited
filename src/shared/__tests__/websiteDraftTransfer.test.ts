import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { reviewWebsiteDraftTransfer } from "../websiteDraftTransfer";

test("website transfer reviews effective changed areas without touching either input", () => {
  const baseline = createDefaultPresentationConfig();
  const pages = structuredClone(baseline.pages!);
  pages.features.showHeader = false;
  pages.home.primaryCtaLabel = "";
  const input = { schema: 1, pages, hero: baseline.hero };
  const baselineBefore = JSON.stringify(baseline);
  const inputBefore = JSON.stringify(input);
  const result = reviewWebsiteDraftTransfer(input, baseline);
  assert.deepEqual(result.changedAreas, ["home", "features"]);
  assert.equal(result.pages.features.showHeader, false);
  assert.equal(result.pages.home.primaryCtaLabel, "");
  assert.equal(JSON.stringify(baseline), baselineBefore);
  assert.equal(JSON.stringify(input), inputBefore);
  assert.deepEqual(reviewWebsiteDraftTransfer(input, result).changedAreas, []);
  assert.deepEqual(reviewWebsiteDraftTransfer(input, baseline), result);
});

test("website transfer rejects incomplete, graph-bearing and unknown version envelopes", () => {
  const baseline = createDefaultPresentationConfig();
  const input = { schema: 1, hero: baseline.hero, pages: baseline.pages! };
  for (const invalid of [null, [], { ...input, schema: 2 }, { ...input, graph: {} },
    { ...input, pages: { home: {} } }, { ...input, hero: [] }]) {
    assert.throws(() => reviewWebsiteDraftTransfer(invalid, baseline));
  }
});
