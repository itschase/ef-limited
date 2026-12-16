import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph, upgradeStudioFeatureExamples } from "../graphMigration";

test("Features examples are distinct movable imported nodes and upgrades do not resurrect deleted children", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const features = graph.documents["doc-features"];
  const modes = () => Object.values(features.nodes).filter(node => node.parentId === "features-previews").map(node => node.props.featuresExampleMode);
  assert.deepEqual(modes(), ["in_stock","sold_out","widget"]);
  assert.equal(features.nodes["features-widget_showcase-widget"].props.featuresExampleMode, "widget");
  delete features.nodes["features-previews-widget"];
  assert.equal(upgradeStudioFeatureExamples(graph), graph);
  assert.deepEqual(modes(), ["in_stock","sold_out"]);
  delete features.nodes["features-previews-in_stock"];
  delete features.nodes["features-previews-sold_out"];
  assert.equal(upgradeStudioFeatureExamples(graph), graph);
  delete features.nodes["features-previews"].props.featuresExamplesImported;
  const upgraded = upgradeStudioFeatureExamples(graph);
  assert.notEqual(upgraded, graph);
  assert.equal(features.nodes["features-previews-widget"], undefined);
  assert.equal(upgraded.documents["doc-features"].nodes["features-previews-widget"].props.featuresExampleMode, "widget");
  assert.equal(upgradeStudioFeatureExamples(upgraded), upgraded);
});
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { StudioFeatureExamples } from "../../web/components/composer/StudioFeatureExample";
import { DEFAULT_IN_STOCK_TEMPLATE, DEFAULT_SOLD_OUT_TEMPLATE, DEFAULT_WIDGET_TEMPLATE } from "../presentation";

test("Studio renders the imported widgets with the native preview card and leaves public output unchanged", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-features"];
  const options = { graph, document: doc, audience: "anonymous" as const, records: [] };
  const examples = { listings: [], monitorStatus: null, in_stock: DEFAULT_IN_STOCK_TEMPLATE,
    sold_out: DEFAULT_SOLD_OUT_TEMPLATE, widget: DEFAULT_WIDGET_TEMPLATE };
  const render = (previewMode: boolean) => renderToStaticMarkup(createElement(StudioFeatureExamples.Provider, { value: examples },
    createElement(GraphRenderer, { ...options, previewMode })));
  assert.match(render(true), /data-ef-node="features-previews-widget"/);
  assert.match(render(true), /data-ef-node="features-widget_showcase-widget"/);
  assert.match(render(true), new RegExp(DEFAULT_WIDGET_TEMPLATE.title));
  assert.doesNotMatch(render(false), /data-ef-node="features-previews-widget"/);
});
