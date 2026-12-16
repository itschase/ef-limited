import assert from "node:assert/strict";
import test from "node:test";
import { resolveStudioPreviewMode } from "../studioPreviewMode";

test("the native default, simulation and experimental composition are distinct", () => {
  const home = { componentComparison: false, sandbox: false, native: true, nativeAvailable: true,
    builtIn: true, explicitComposition: false, runtimeState: "default" as const };
  assert.equal(resolveStudioPreviewMode(home), "native");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, runtimeState: "loading" }), "simulation");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, explicitComposition: true }), "experimental");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, nativeAvailable: false }), "composition");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, nativeAvailable: false, builtIn: false }), "custom");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, sandbox: true, runtimeState: "loading" }), "sandbox");
});
