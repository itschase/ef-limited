import assert from "node:assert/strict";
import test from "node:test";
import { classifyStudioInspector } from "../studioInspectorApplicability";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("Studio inspector distinguishes native fields, generic composition and external Changelog authoring", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const home = graph.documents["doc-home"];
  const features = graph.documents["doc-features"];
  const history = graph.documents["doc-history"];
  const changelog = graph.documents["doc-changelog"];
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-listings-section"]).homeReleaseHeading, true);
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-listings-collection"]).homeReleaseCount, true);
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-hero"]).general, "preview-only");
  assert.equal(classifyStudioInspector(graph, history, history.nodes["history-filter-bar"]).history, true);
  assert.equal(classifyStudioInspector(graph, features, features.nodes["features-previews-in_stock"]).featuresExample, true);
  assert.equal(classifyStudioInspector(graph, changelog, changelog.nodes["changelog-feed"]).manageChangelog, true);

  const before = graph.routes["route-home"];
  graph.routes[before.id] = { ...before, builtInKey: undefined };
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-listings-collection"]).general, "custom-published");
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-listings-collection"]).homeReleaseCount, false);
  graph.routes[before.id] = before;
  home.nodes["home-listings-section"].disposition = "explicit_blank";
  assert.equal(classifyStudioInspector(graph, home, home.nodes["home-listings-collection"]).homeReleaseCount, false);
  features.nodes["features-previews-in_stock"].slotName = "other";
  assert.equal(classifyStudioInspector(graph, features, features.nodes["features-previews-in_stock"]).featuresExample, false);
  history.rootNodeIds = history.rootNodeIds.filter(id => id !== "history-filter-bar");
  assert.equal(classifyStudioInspector(graph, history, history.nodes["history-filter-bar"]).history, false);
  features.nodes["features-previews-in_stock"].slotName = "default";
  graph.isSyntheticSandbox = true;
  assert.equal(classifyStudioInspector(graph, features, features.nodes["features-previews-in_stock"]).featuresExample, false);
});
