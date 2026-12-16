import assert from "node:assert/strict";
import { test } from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { defaultWorkspaceView, emptyWorkspacePreferences, parseWorkspacePreferences, restoreWorkspaceSelection, serializeWorkspacePreferences,
  updateWorkspaceRail, updateWorkspaceDisclosure, updateWorkspacePreferences, workspaceNodeTrail, workspaceRoutePreference } from "../studioWorkspacePreferences";

test("Workspace preferences hold only bounded viewport and editor IDs, without document or simulation data", () => {
  const prefs = parseWorkspacePreferences(JSON.stringify({
    version: 1, lastRoute: "route-home", routes: {
      "route-home": { ...defaultWorkspaceView, breakpoint: "mobile", scale: "actual", documentId: "doc-home",
        selection: ["home-hero", "home-hero", ["no"], "__proto__"], simulatedRecord: { secret: 20 } },
      "route-features": { breakpoint: "giant", desktopWidth: "x", scale: false, documentId: "doc-features" },
    },
    draft: { text: "not a preference" }, previewState: "loading", previewAudience: "admin",
  }));
  assert.deepEqual(prefs, { lastRoute: "route-home", routes: {
    "route-home": { breakpoint: "mobile", desktopWidth: "fluid", scale: "actual", documentId: "doc-home", selection: ["home-hero"] },
    "route-features": { ...defaultWorkspaceView, documentId: "doc-features", selection: [] },
  } });
  assert.equal(workspaceRoutePreference(prefs, "route-home", "different-doc"), undefined);
  assert.equal(workspaceRoutePreference(prefs, "constructor", "doc-features"), undefined);
  for (const raw of [null, "broken JSON", '{"version":2}', "x".repeat(65_537)])
    assert.deepEqual(parseWorkspacePreferences(raw), emptyWorkspacePreferences());
  let bounded: ReturnType<typeof emptyWorkspacePreferences> = prefs;
  for (let i = 0; i < 60; i++) bounded = updateWorkspacePreferences(bounded, "route-" + i, {
    ...defaultWorkspaceView, documentId: "doc-" + i, selection: [],
  });
  assert.equal(Object.keys(bounded.routes).length, 48);
  assert.equal(bounded.lastRoute, "route-59");
  assert.equal(workspaceRoutePreference(bounded, "route-home", "doc-home"), undefined);
  let large = emptyWorkspacePreferences();
  for (let i = 0; i < 48; i++) large = updateWorkspacePreferences(large, "route-" + i, {
    ...defaultWorkspaceView, documentId: "doc-" + i, selection: Array.from({ length: 32 }, (_, n) => "node-" + n + "x".repeat(175)),
  });
  const roundTrip = parseWorkspacePreferences(serializeWorkspacePreferences(large));
  assert.equal(roundTrip.lastRoute, "route-47");
  assert.ok(Object.keys(roundTrip.routes).length < 48);
  assert.equal(roundTrip.routes["route-47"].selection.length, 32);
});

test("Workspace selection restores nearest existing visible ancestor and cannot cross documents", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const home = graph.documents["doc-home"];
  const child = Object.values(home.nodes).find(node => node.parentId === "home-listings-section")!;
  assert.ok(child);
  const bookmark = workspaceNodeTrail(home, child.id);
  assert.deepEqual(bookmark.slice(0, 2), [child.id, "home-listings-section"]);
  assert.equal(restoreWorkspaceSelection(home, bookmark), child.id);
  assert.equal(restoreWorkspaceSelection(graph.documents["doc-features"], bookmark), null);
  child.disposition = "explicit_blank";
  assert.equal(restoreWorkspaceSelection(home, bookmark), "home-listings-section");
  delete home.nodes[child.id];
  assert.equal(restoreWorkspaceSelection(home, bookmark), "home-listings-section");
  delete home.nodes["home-listings-section"];
  assert.equal(restoreWorkspaceSelection(home, bookmark), null);
});

test("Inspector disclosures round-trip alongside existing route, selection and width preferences", () => {
  const v1 = parseWorkspacePreferences(JSON.stringify({ version: 1, lastRoute: "route-home", routes: {
    "route-home": { ...defaultWorkspaceView, desktopWidth: 1280, documentId: "doc-home", selection: ["home-hero"] },
  }, disclosures: JSON.parse('{"home-hero":true,"features":false,"bad":"new copy","features-header":7,"__proto__":true}') }));
  assert.deepEqual(v1.disclosures, { "home-hero": true, features: false });
  const collapsed = updateWorkspaceDisclosure(v1, "home-hero", false);
  const route = workspaceRoutePreference(collapsed, "route-home", "doc-home")!;
  const saved = updateWorkspacePreferences(collapsed, "route-home", { ...route, breakpoint: "tablet" });
  const restored = parseWorkspacePreferences(serializeWorkspacePreferences(saved));
  assert.deepEqual(restored, saved);
  assert.equal(restored.disclosures?.["home-hero"], false);
  assert.deepEqual(restored.routes["route-home"].selection, ["home-hero"]);
  assert.equal(restored.routes["route-home"].desktopWidth, 1280);
  assert.equal(v1.disclosures?.["home-hero"], true);
  assert.equal(emptyWorkspacePreferences().disclosures, undefined);
});
test("Rails keep only bounded controls and survive route and disclosure updates", () => {
  const prefs = parseWorkspacePreferences(JSON.stringify({ version: 1, routes: {}, rails: {
    outline: { width: 1000, collapsed: true, title: "ignore" },
    inspector: { width: 100, collapsed: "yes" }, extra: { width: 250 },
  } }));
  assert.deepEqual(prefs.rails, { outline: { width: 352, collapsed: true }, inspector: { width: 240 } });
  const wider = updateWorkspaceRail(prefs, "inspector", { width: 311.7 });
  const expanded = updateWorkspaceRail(wider, "outline", { collapsed: false });
  const next = updateWorkspacePreferences(updateWorkspaceDisclosure(expanded, "home-hero", true), "route-home", {
    ...defaultWorkspaceView, documentId: "doc-home", selection: ["home-hero"],
  });
  assert.deepEqual(parseWorkspacePreferences(serializeWorkspacePreferences(next)), next);
  assert.deepEqual(next.rails, { outline: { width: 352, collapsed: false }, inspector: { width: 312 } });
  assert.equal(emptyWorkspacePreferences().rails, undefined);
  assert.equal(prefs.rails?.outline?.collapsed, true);
});