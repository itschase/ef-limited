import assert from "node:assert/strict";
import { test } from "node:test";
import { studioInsertScope } from "../../web/studioInsertCatalog";

test("the insertion catalog distinguishes native, public custom, gated, and synthetic routes", () => {
  const custom = { enabled: true, minAudience: "anonymous" } as const;
  assert.equal(studioInsertScope(custom, false), "custom-visitor");
  assert.equal(studioInsertScope({ ...custom, builtInKey: "home" }, false), "native-draft");
  assert.equal(studioInsertScope({ ...custom, enabled: false }, false), "custom-gated");
  assert.equal(studioInsertScope({ ...custom, minAudience: "member" }, false), "custom-gated");
  assert.equal(studioInsertScope({ ...custom, isSyntheticFixture: true }, false), "preview-only");
  assert.equal(studioInsertScope(custom, true), "preview-only");
  assert.equal(studioInsertScope(undefined, false), "preview-only");
});
