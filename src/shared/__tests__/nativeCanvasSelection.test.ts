import { executeAdoptNativeHomeMonitoringDefaults } from "../graphCommands";
import { nativeFeaturesPresentationAnchors, resolveNativeFeaturesSelection } from "../nativeFeaturesPresentation";
import assert from "node:assert/strict";
import { test } from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { classifyStudioInspector, resolveNativeHomeMonitoringSelection, resolveNativeHomeSelection } from "../studioInspectorApplicability";

test("the native Home release-heading marker selects the publishable inspector anchor only", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const home = graph.documents["doc-home"];
  const id = "home-listings-section";
  assert.equal(resolveNativeHomeSelection(graph, home, "home-release-heading"), id);
  assert.equal(classifyStudioInspector(graph, home, home.nodes[id]).homeReleaseHeading, true);
  assert.equal(resolveNativeHomeSelection(graph, home, "home-release-card"), undefined);
  assert.equal(resolveNativeHomeSelection(graph, graph.documents["doc-features"], "home-release-heading"), undefined);
  const section = home.nodes[id];
  section.visibleAudiences = ["admin"];
  assert.equal(resolveNativeHomeSelection(graph, home, "home-release-heading"), undefined);
  delete section.visibleAudiences;
  const inheritedDisposition = section.disposition;
  section.disposition = "explicit_blank";
  assert.equal(resolveNativeHomeSelection(graph, home, "home-release-heading"), undefined);
  section.disposition = inheritedDisposition;
  section.originTag = "synthetic_fixture";
  assert.equal(resolveNativeHomeSelection(graph, home, "home-release-heading"), undefined);
});
test("native Features selection uses the existing canonical publication anchors", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-features"];
  for (const [section, { nodeId }] of Object.entries(nativeFeaturesPresentationAnchors)) {
    assert.deepEqual(resolveNativeFeaturesSelection(graph, doc.id, "features:" + section), { section, nodeId });
  }
  for (const marker of [null, "home-release-heading", "features:__proto__", "features:constructor", "features:unbound"])
    assert.equal(resolveNativeFeaturesSelection(graph, doc.id, marker), undefined);
  assert.equal(resolveNativeFeaturesSelection(graph, "doc-home", "features:galleries"), undefined);
  const gallery = doc.nodes["features-galleries"];
  gallery.visibleAudiences = ["admin"];
  assert.equal(resolveNativeFeaturesSelection(graph, doc.id, "features:galleries"), undefined);
  delete gallery.visibleAudiences;
  gallery.disposition = "intentionally_deleted";
  assert.equal(resolveNativeFeaturesSelection(graph, doc.id, "features:galleries"), undefined);
  assert.equal(resolveNativeFeaturesSelection({ ...graph, isSyntheticSandbox: true }, doc.id, "features:previews"), undefined);
});

test("native Home monitoring selection keeps inherited cards intact and selects adopted graph nodes", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const cardId = "home-store-monitoring";
  const marker = "home-monitoring:" + cardId;
  const document = graph.documents["doc-home"];
  assert.deepEqual(resolveNativeHomeMonitoringSelection(graph, document, marker), { nodeId: "home-telemetry", cardId });
  assert.equal(resolveNativeHomeMonitoringSelection(graph, document, "home-monitoring:__proto__"), undefined);
  assert.equal(resolveNativeHomeMonitoringSelection(graph, graph.documents["doc-features"], marker), undefined);
  assert.equal(resolveNativeHomeMonitoringSelection({ ...graph, isSyntheticSandbox: true }, document, marker), undefined);
  const adopted = executeAdoptNativeHomeMonitoringDefaults(graph);
  assert.equal(adopted.ok, true);
  const authored = adopted.graph.documents["doc-home"];
  const nodeId = "home-monitoring-card--" + cardId;
  assert.deepEqual(resolveNativeHomeMonitoringSelection(adopted.graph, authored, marker), { nodeId, cardId });
  authored.nodes[nodeId].props.nativeHomeMonitoringItem = { id: cardId, kind: "status", hidden: true };
  assert.equal(resolveNativeHomeMonitoringSelection(adopted.graph, authored, marker), undefined);
});

test("Home hero badge targets only the canonical native appearance anchor", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-home"];
  assert.equal(resolveNativeHomeSelection(graph, doc, "home-hero-badge"), "home-hero");
  assert.equal(resolveNativeHomeSelection(graph, graph.documents["doc-features"], "home-hero-badge"), undefined);
  assert.equal(resolveNativeHomeSelection(graph, doc, "home-hero-primary-action"), undefined);
  const hero = doc.nodes["home-hero"];
  hero.visibleAudiences = ["admin"];
  assert.equal(resolveNativeHomeSelection(graph, doc, "home-hero-badge"), undefined);
  delete hero.visibleAudiences;
  hero.originTag = "synthetic_fixture";
  assert.equal(resolveNativeHomeSelection(graph, doc, "home-hero-badge"), undefined);
});
