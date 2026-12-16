import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { nativeErrorLayoutVariants } from "../nativeErrorLayout";
import { resolveDocumentHttpPolicy } from "../routePolicy";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { RouteState } from "../../web/components/common/RouteState";

test("experimental error composition shares native fallback markup and keeps its slots editable", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  for (const kind of Object.keys(nativeErrorLayoutVariants) as (keyof typeof nativeErrorLayoutVariants)[]) {
    const spec = nativeErrorLayoutVariants[kind];
    const doc = graph.documents[spec.documentId];
    const shell = doc.nodes[spec.nodeId];
    const render = (previewMode = false) => renderToStaticMarkup(createElement(GraphRenderer, { graph, document:doc, previewMode }));
    const actual = render();
    const native = renderToStaticMarkup(createElement(RouteState, {kind,graph,embedded:true}));
    assert.ok(actual.includes(native), kind + " card markup matches the native fallback");
    assert.match(actual, new RegExp('data-ef-node="' + shell.id + '"'));
    assert.equal(resolveDocumentHttpPolicy("/_errors/" + spec.status, {graph}, "anonymous").status, spec.status);
    const preview = render(true);
    assert.match(preview, /<button/);
    assert.doesNotMatch(preview, /<a [^>]*href=/, "preview actions must not become navigable links");
    if (kind === "unavailable") assert.match(preview, /Go to homepage/);
    shell.props.heading = "Edited in the graph";
    shell.props.body = "";
    shell.props.nativeErrorLayout = { spacing: "compact" };
    const edited = render(true);
    assert.match(edited, /Edited in the graph/);
    assert.match(edited, /p-4/);
    assert.doesNotMatch(edited, /This page could not be loaded/);
    assert.equal(graph.errorVariants[kind].httpStatus,spec.status);
  }
});

test("custom error recipes keep their existing card styling even if their node ID matches a native anchor", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const spec = nativeErrorLayoutVariants.unavailable;
  const original = graph.documents[spec.documentId];
  const document = { ...structuredClone(original), id: "doc-custom-fixture", routeId: "route-custom-fixture" };
  const rendered = renderToStaticMarkup(createElement(GraphRenderer, { graph, document }));
  assert.match(rendered, /class="mx-auto my-8 w-full max-w-md rounded-xl border border-border bg-card p-6"/);
  assert.doesNotMatch(rendered, /Go to homepage/);
});
