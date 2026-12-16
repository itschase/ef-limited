import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  getStudioPreviewScenarios,
  StudioPreviewScenarios,
} from "../../web/features/admin/StudioPreviewScenarios";

test("route-aware preview pairs distinguish archive, empty, and unavailable without implying manager access", () => {
  const history = getStudioPreviewScenarios("history_detail");
  assert.deepEqual(history.map((preset) => preset.state), ["default", "default", "loading", "empty", "stale", "unavailable"]);
  assert.ok(history.every((preset) => preset.audience === "anonymous" || preset.audience === "member"));
  assert.deepEqual(getStudioPreviewScenarios("server_settings").map(({ audience, state }) => [audience, state]), [
    ["member", "default"], ["anonymous", "denied"],
  ]);
  assert.deepEqual(getStudioPreviewScenarios("dashboard").map(({ id, audience, state }) => [id, audience, state]), [
    ["public", "anonymous", "default"], ["actual", "admin", "default"],
  ]);
  assert.ok(getStudioPreviewScenarios("about").every(({ state }) => state !== "stale"));
  assert.deepEqual(getStudioPreviewScenarios("changelog").map(({ audience, state }) => [audience, state]), [
    ["anonymous", "default"], ["member", "default"],
  ]);
});

test("preview scenarios switch one transient role/state pair with a visible current selection", () => {
  const html = renderToStaticMarkup(createElement(StudioPreviewScenarios, {
    routeKey: "history",
    currentAudience: "anonymous",
    currentState: "stale",
    onApply: () => assert.fail("Rendering must not apply a scenario"),
  }));
  assert.match(html, /without editing the page or changing access/);
  assert.match(html, /aria-pressed="true"[^>]*>Saved archive/);
  assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1);
});
