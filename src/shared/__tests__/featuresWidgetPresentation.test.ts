import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig, DEFAULT_WIDGET_TEMPLATE } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeDeleteNode } from "../graphCommands";
import { resolveFeaturesWidgetPresentation, projectFeaturesWidgetProps } from "../featuresWidgetPresentation";

const makeGraph = () => migratePresentationToGraph(createDefaultPresentationConfig());
const resolve = (source: string, graph: ReturnType<typeof makeGraph> | undefined) =>
  resolveFeaturesWidgetPresentation(source, graph, DEFAULT_WIDGET_TEMPLATE);

test("published Features adapter changes only allowlisted standalone widget presentation", () => {
  const graph = makeGraph();
  const nodes = graph.documents["doc-features"].nodes;
  nodes["features-previews-widget"].props.exampleTitle = "Unrelated tab";
  nodes["features-widget_showcase-widget"].props = {
    featuresExampleMode: "widget", exampleTitle: "Verified title", exampleSubtitle: "Verified subtitle",
    exampleFooter: "Verified footer", exampleAccentColor: "#1833AC", malicious: "not public",
  };
  const view = resolve("published", graph);
  assert.equal(view.mode, "override");
  assert.deepEqual(view.template, {
    ...DEFAULT_WIDGET_TEMPLATE, title: "Verified title", subtitle: "Verified subtitle",
    footerText: "Verified footer", accentColor: "#1833AC", useDynamicStockColor: false,
  });
  assert.deepEqual(projectFeaturesWidgetProps(nodes["features-widget_showcase-widget"].props), {
    featuresExampleMode: "widget", exampleTitle: "Verified title", exampleSubtitle: "Verified subtitle",
    exampleFooter: "Verified footer", exampleAccentColor: "#1833AC",
  });
  assert.equal(resolve("current", graph).mode, "default");
  assert.equal(resolve("packaged", graph).mode, "default");
  assert.equal(resolve("published", undefined).mode, "default");
  nodes["features-widget_showcase-widget"].parentId = "features-previews";
  assert.equal(resolve("published", graph).mode, "default");
});

test("absent/malformed widget falls back; deliberate deletion records durable blank", () => {
  const graph = makeGraph();
  const nodes = graph.documents["doc-features"].nodes;
  const node = nodes["features-widget_showcase-widget"];
  delete nodes[node.id];
  assert.equal(resolve("published", graph).mode, "default");
  nodes[node.id] = node;
  node.props.exampleTitle = "<img src=x> https://example.test";
  node.props.exampleAccentColor = "rgba(0,0,0,1)";
  assert.equal(resolve("published", graph).mode, "default");
  const removed = executeDeleteNode(graph, { documentId: "doc-features", nodeId: node.id });
  assert.equal(removed.ok, true);
  assert.equal(resolve("published", removed.graph).mode, "blank");
  assert.equal(resolve("current", removed.graph).mode, "default");
  assert.equal(resolve("published", graph).mode, "default");
});
import { resolveFeaturesTabsPresentation, projectFeaturesPreviewNodeProps } from "../featuresWidgetPresentation";
import { DEFAULT_IN_STOCK_TEMPLATE, DEFAULT_SOLD_OUT_TEMPLATE } from "../presentation";

const getTabs = (source: string, graph: ReturnType<typeof makeGraph>) =>
  resolveFeaturesTabsPresentation(source, graph, DEFAULT_IN_STOCK_TEMPLATE, DEFAULT_SOLD_OUT_TEMPLATE, DEFAULT_WIDGET_TEMPLATE);

test("the three published tab adapters are isolated from each other and the operational/default templates", () => {
  const graph = makeGraph();
  const nodes = graph.documents["doc-features"].nodes;
  nodes["features-previews-in_stock"].props = {
    ...nodes["features-previews-in_stock"].props, exampleTitle: "In Fixture", exampleSubtitle: "Available Fixture",
    exampleFooter: "Footer Fixture", exampleAccentColor: "#454545", showStoreButton: false,
  };
  nodes["features-previews-sold_out"].props.exampleTitle = "Sold Fixture";
  nodes["features-previews-widget"].props.exampleTitle = "Widget Fixture";
  const publicInStock = projectFeaturesPreviewNodeProps(nodes["features-previews-in_stock"], nodes);
  assert.equal(publicInStock.showStoreButton, undefined);
  const tabs = getTabs("published", graph);
  assert.equal(tabs.in_stock.mode, "override");
  assert.deepEqual(tabs.in_stock.template, { ...DEFAULT_IN_STOCK_TEMPLATE,
    titlePrefix: "In Fixture", availabilityHeading: "Available Fixture", footerText: "Footer Fixture", accentColor: "#454545" });
  assert.equal(tabs.sold_out.mode, "override");
  assert.equal(tabs.sold_out.template.titlePrefix, "Sold Fixture");
  assert.equal(tabs.widget.mode, "override");
  assert.equal(tabs.widget.template.title, "Widget Fixture");
  assert.equal(resolve("published", graph).mode, "default");
  assert.deepEqual(getTabs("current", graph), { in_stock: { mode: "default" }, sold_out: { mode: "default" }, widget: { mode: "default" } });
  nodes["features-previews-widget"].props.featuresExampleMode = "sold_out";
  assert.deepEqual(projectFeaturesPreviewNodeProps(nodes["features-previews-widget"], nodes), {});
  assert.equal(getTabs("published", graph).widget.mode, "default");
});

test("missing tabs are defaults, explicit removal is per-tab, and all tabs may be intentionally blank", () => {
  const graph = makeGraph();
  const doc = graph.documents["doc-features"];
  const self = doc.nodes["features-previews-in_stock"];
  delete doc.nodes[self.id];
  assert.equal(getTabs("published", graph).in_stock.mode, "default");
  doc.nodes[self.id] = self;
  const first = executeDeleteNode(graph, { documentId: doc.id, nodeId: self.id });
  assert.equal(first.ok, true);
  assert.equal(getTabs("published", first.graph).in_stock.mode, "blank");
  assert.equal(getTabs("published", first.graph).sold_out.mode, "default");
  const second = executeDeleteNode(first.graph, { documentId: doc.id, nodeId: "features-previews-sold_out" });
  assert.equal(second.ok, true);
  second.graph.documents[doc.id].nodes["features-previews-widget"].disposition = "explicit_blank";
  assert.deepEqual(getTabs("published", second.graph), { in_stock: { mode: "blank" }, sold_out: { mode: "blank" }, widget: { mode: "blank" } });
  assert.equal(getTabs("published", graph).in_stock.mode, "default");
  assert.equal(resolve("published", second.graph).mode, "default");
});
