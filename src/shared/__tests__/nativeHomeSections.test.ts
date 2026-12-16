import assert from "node:assert/strict";
import test from "node:test";
import { projectPublicSite, publicSiteView } from "../../publicSitePublication";
import { HOME_RELEASE_DOCUMENT, HOME_RELEASE_COLLECTION } from "../homeReleasePresentation";
import { executeSetNativeHomeSections, executeSetNativeHomePresentation } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { resolveHomeSectionOrder, isNativeHomeSectionHidden } from "../nativeHomeSections";
import { resolveNativeHomePresentation } from "../nativeHomePresentation";
import { createDefaultPresentationConfig } from "../presentation";

test("Home order and hiding are allowed native projection changes, not mutations to existing content", () => {
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  const graph = migratePresentationToGraph(bundle);
  const original = structuredClone(bundle.pages.home);
  const originalOrder = resolveHomeSectionOrder(original);
  assert.deepEqual(resolveHomeSectionOrder(original, resolveNativeHomePresentation("published", graph)?.sections), originalOrder);

  const edited = executeSetNativeHomeSections(graph, {
    sections: { order: ["listings", "hero", "extra:unknown"], hidden: ["telemetry", "extra:private"] },
  });
  assert.ok(edited.ok);
  assert.equal(graph.documents["doc-home"].nativeHomeSections, undefined);
  const draft = resolveNativeHomePresentation("draft", edited.graph);
  assert.equal(draft, undefined);
  const projected = publicSiteView(projectPublicSite({ ...bundle, graph: edited.graph }));
  const layout = resolveNativeHomePresentation("published", projected.graph)?.sections;
  assert.deepEqual(layout, { order: ["listings", "hero"], hidden: ["telemetry"] });
  assert.equal(resolveHomeSectionOrder(projected.pages.home, layout)[0], "listings");
  assert.ok(isNativeHomeSectionHidden(layout, "telemetry"));
  assert.deepEqual(projected.pages.home, original);

  const reset = executeSetNativeHomeSections(edited.graph, { sections: null });
  assert.ok(reset.ok);
  assert.equal(reset.graph.documents["doc-home"].nativeHomeSections, undefined);
  const rejected = executeSetNativeHomeSections(graph, { sections: { order: ["hero", "hero"] } });
  assert.equal(rejected.ok, false);
  assert.equal(rejected.graph, graph);
});

test("empty initialized Home stays empty and synthetic graphs cannot acquire native authority", () => {
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  const graph = migratePresentationToGraph(bundle);
  const changed = executeSetNativeHomeSections(graph, { sections: { order: ["hero", "listings"] } });
  assert.ok(changed.ok);
  const blank = { ...bundle.pages.home, initializedBlank: true, sectionOrder: [], extraSections: [] };
  assert.deepEqual(resolveHomeSectionOrder(blank, changed.graph.documents["doc-home"].nativeHomeSections), []);
  const fake = { ...graph, isSyntheticSandbox: true };
  assert.equal(executeSetNativeHomeSections(fake, { sections: { hidden: ["hero"] } }).ok, false);
});

test("resetting an authored release count restores the legacy collection limit for both renderers", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const original = graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION];
  const first = executeSetNativeHomePresentation(graph, { group: "cards", field: "homeReleaseCount", value: 7 });
  assert.ok(first.ok);
  assert.equal(first.graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION].binding?.limit, 7);
  const next = executeSetNativeHomePresentation(first.graph, { group: "cards", field: "homeReleaseCount", value: 6 });
  assert.ok(next.ok);
  const persisted = JSON.parse(JSON.stringify(next.graph));
  const reset = executeSetNativeHomePresentation(persisted, { group: "cards", field: "homeReleaseCount", value: null });
  assert.ok(reset.ok);
  const restored = reset.graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION];
  assert.deepEqual(restored.props, original.props);
  assert.deepEqual(restored.binding, original.binding);
});

test("legacy count override without a receipt resets from the approved page setting", () => {
  const cfg = createDefaultPresentationConfig();
  cfg.pages!.home.listingsLimit = 11;
  const graph = migratePresentationToGraph(cfg);
  const feed = graph.documents["doc-home"].nodes["home-listings-collection"];
  feed.binding = { ...feed.binding!, limit: 6 };
  feed.props.itemLimit = 6;
  feed.props.homeReleaseCountAuthored = true;
  const params = { group: "cards" as const, field: "homeReleaseCount", inheritedReleaseCount: 11 };
  const invalid = executeSetNativeHomePresentation(graph, { ...params, value: 11 });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.graph, graph);
  const reset = executeSetNativeHomePresentation(graph, { ...params, value: null });
  assert.equal(reset.ok, true);
  const restored = reset.graph.documents["doc-home"].nodes[feed.id];
  assert.equal(restored.binding?.limit, 11);
  assert.equal(restored.props.itemLimit, 11);
  assert.equal(restored.props.homeReleaseCountAuthored, undefined);
  assert.equal(feed.binding.limit, 6);
});
