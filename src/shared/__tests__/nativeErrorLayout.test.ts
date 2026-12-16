import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDefaultPresentationConfig, DEFAULT_SITE_PAGES_CONFIG } from "../presentation";
import { projectVisitorGraph } from "../publicGraphProjection";
import { migratePresentationToGraph } from "../graphMigration";
import { resolveDocumentHttpPolicy } from "../routePolicy";
import { RouteState } from "../../web/components/common/RouteState";
import { getNativeErrorLayoutAnchor, nativeErrorLayoutVariants, projectNativeErrorLayoutProps,
  resolveNativeErrorLayout } from "../nativeErrorLayout";

test("native error appearance scopes to the 403, 404, and 503 published variants without touching status", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  for (const [kind, spec] of Object.entries(nativeErrorLayoutVariants)) {
    const key = kind as keyof typeof nativeErrorLayoutVariants;
    const node = graph.documents[spec.documentId].nodes[spec.nodeId];
    assert.equal(getNativeErrorLayoutAnchor(graph,key),node);
    assert.equal(resolveNativeErrorLayout("published",graph,key),undefined);
    node.props.nativeErrorLayout = { width:"narrow", alignment:"center", spacing:"spacious",
      heading:"not part of layout", action:"invalid", status:200 };
    const layout = { width:"narrow", alignment:"center", spacing:"spacious" };
    assert.deepEqual(resolveNativeErrorLayout("published",graph,key),layout);
    assert.deepEqual(projectNativeErrorLayoutProps(graph,node),{ nativeErrorLayout:layout });
    assert.deepEqual(projectNativeErrorLayoutProps(graph,{...node}),{});
    assert.equal(resolveNativeErrorLayout("current",graph,key),undefined);
    assert.equal(resolveNativeErrorLayout("packaged",graph,key),undefined);
    assert.equal(resolveDocumentHttpPolicy("/_errors/" + spec.status,{graph},"anonymous").status,spec.status);
    assert.equal(graph.errorVariants[key].httpStatus,spec.status);
  }
});

test("native errors retain existing heading, description, and actions with layout-only overrides", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const kind = "unavailable";
  const node = getNativeErrorLayoutAnchor(graph,kind)!;
  node.props.nativeErrorLayout = { width:"wide", spacing:"spacious", alignment:"center", surface:"bordered" };
  const nativeLayout = resolveNativeErrorLayout("published",graph,kind);
  const html = renderToStaticMarkup(createElement(RouteState,{ kind, graph, nativeLayout }));
  assert.match(html,/max-w-lg/);
  assert.match(html,/text-center/);
  assert.match(html,/justify-center/);
  assert.match(html,/This page could not be loaded/);
  assert.match(html,/Reload page/);
  assert.match(html,/href="\/"[^>]*>Go to homepage/);
  graph.errorVariants[kind].httpStatus = 404;
  assert.equal(resolveNativeErrorLayout("published",graph,kind),undefined);
  graph.errorVariants[kind].httpStatus = 503;
  graph.routes[nativeErrorLayoutVariants[kind].routeId].minAudience = "admin";
  assert.equal(resolveNativeErrorLayout("published",graph,kind),undefined);
});

test("error-only native preview projects the same fallback as full visitor output", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  for (const kind of Object.keys(nativeErrorLayoutVariants) as (keyof typeof nativeErrorLayoutVariants)[]) {
    const spec = nativeErrorLayoutVariants[kind];
    const node = graph.documents[spec.documentId].nodes[spec.nodeId];
    node.props.nativeErrorLayout = { spacing: "compact" };
    if (kind === "denied") node.originTag = "synthetic_fixture";
    if (kind === "unavailable") node.visibleAudiences = ["member"];
    const preview = projectVisitorGraph(graph, DEFAULT_SITE_PAGES_CONFIG.home, { routeId: spec.routeId });
    const full = projectVisitorGraph(graph, DEFAULT_SITE_PAGES_CONFIG.home);
    assert.deepEqual(preview.errorVariants[kind], full.errorVariants[kind]);
    assert.deepEqual(preview.documents[spec.documentId], full.documents[spec.documentId]);
    assert.deepEqual(Object.keys(preview.routes), [spec.routeId]);
    assert.deepEqual(resolveNativeErrorLayout("published", preview, kind),
      kind === "not_found" ? { spacing: "compact" } : undefined);
    assert.deepEqual(node.props.nativeErrorLayout, { spacing: "compact" });
  }
});
