import assert from "node:assert/strict";
import { test } from "node:test";
import { executeSetNativeFeaturesAppearance } from "../graphCommands";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FeaturesPageSections } from "../../web/features/features/FeaturesPageSections";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { getNativeFeaturesPresentationAnchor, projectNativeFeaturesPresentationProps,
  resolveNativeFeaturesPresentation } from "../nativeFeaturesPresentation";

test("published Features layout belongs to exact visible native roots and only known style tokens", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  assert.equal(resolveNativeFeaturesPresentation("published", graph),undefined);
  const metadata = getNativeFeaturesPresentationAnchor(graph,"metadata_demo")!;
  metadata.props.nativeFeaturesAppearance = { width: "wide", spacing: "compact", surface: "muted",
    redirect: "/no", hidden: true, sectionTitle: "No copy change" };
  const appearance = { width: "wide", spacing: "compact", surface: "muted" };
  assert.deepEqual(resolveNativeFeaturesPresentation("published", graph), { metadata_demo: appearance });
  assert.equal(resolveNativeFeaturesPresentation("current", graph), undefined);
  assert.deepEqual(projectNativeFeaturesPresentationProps(graph,metadata),{ nativeFeaturesAppearance: appearance });
  assert.deepEqual(projectNativeFeaturesPresentationProps(graph,{...metadata}),{});
  metadata.visibleAudiences = ["member"];
  assert.deepEqual(projectNativeFeaturesPresentationProps(graph,metadata),{});
  metadata.visibleAudiences = undefined;
  graph.documents["doc-features"].rootNodeIds = graph.documents["doc-features"].rootNodeIds.filter(id => id !== metadata.id);
  assert.equal(resolveNativeFeaturesPresentation("published", graph), undefined);
});

test("native Features editor rehearsal preserves all existing words, hides disabled hero and keeps archive links inert", () => {
  const bundle = createDefaultPresentationConfig();
  const featuresCopy = {
    ...bundle.pages!.features, showHeader: false,
    sectionOrder: ["header","metadata_demo","archive_showcase"] as ("header"|"metadata_demo"|"archive_showcase")[],
  };
  const graph = migratePresentationToGraph({ ...bundle, pages: { ...bundle.pages!, features: featuresCopy } });
  assert.equal(getNativeFeaturesPresentationAnchor(graph,"header"),undefined);
  const props = { featuresCopy, previewMode: true, showReadOnlyLinks: true };
  const baseline = renderToStaticMarkup(createElement(FeaturesPageSections, props));
  assert.equal(renderToStaticMarkup(createElement(FeaturesPageSections, {
    ...props, nativePresentation: resolveNativeFeaturesPresentation("published",graph),
  })), baseline);
  assert.doesNotMatch(baseline, /<h1/);
  assert.match(baseline, /<span role="link" aria-disabled="true"[^>]*>[^]*?Explore Drop History/);
  const metadata = getNativeFeaturesPresentationAnchor(graph,"metadata_demo")!;
  metadata.props.nativeFeaturesAppearance = { width:"narrow", spacing:"spacious", surface:"plain" };
  const adjusted = renderToStaticMarkup(createElement(FeaturesPageSections, {
    ...props, nativePresentation: resolveNativeFeaturesPresentation("published",graph),
  }));
  assert.match(adjusted, /py-14 sm:py-20 max-w-5xl/);
  assert.doesNotMatch(adjusted, /<h1/);
  assert.equal(adjusted.replace(/ class="[^"]*"/g, ""),baseline.replace(/ class="[^"]*"/g, ""));
});

test("Features gallery art direction is canonical, independently resettable, and not accepted on a widget", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const first = executeSetNativeFeaturesAppearance(graph, { section: "galleries", field: "galleryImageFit", value: "contain" });
  assert.equal(first.ok, true);
  const second = executeSetNativeFeaturesAppearance(first.graph, { section: "galleries", field: "galleryImageFocus", value: "top" });
  const third = executeSetNativeFeaturesAppearance(second.graph, { section: "galleries", field: "galleryThumbnailFit", value: "contain" });
  assert.equal(third.ok, true);
  const expected = { galleryImageFit: "contain", galleryImageFocus: "top", galleryThumbnailFit: "contain" };
  assert.deepEqual(resolveNativeFeaturesPresentation("published", third.graph), { galleries: expected });
  const gallery = getNativeFeaturesPresentationAnchor(third.graph, "galleries")!;
  assert.deepEqual(projectNativeFeaturesPresentationProps(third.graph, gallery), { nativeFeaturesAppearance: expected });
  assert.equal(executeSetNativeFeaturesAppearance(third.graph, { section: "widget_showcase", field: "galleryImageFit", value: "contain" }).ok, false);
  assert.equal(executeSetNativeFeaturesAppearance(third.graph, { section: "galleries", field: "galleryImageFocus", value: "12%" }).ok, false);
  const widget = getNativeFeaturesPresentationAnchor(third.graph, "widget_showcase")!;
  widget.props.nativeFeaturesAppearance = { galleryImageFit: "contain", width: "wide" };
  assert.deepEqual(projectNativeFeaturesPresentationProps(third.graph, widget), { nativeFeaturesAppearance: { width: "wide" } });
  const reset = executeSetNativeFeaturesAppearance(third.graph, { section: "galleries", field: "galleryImageFit", value: null });
  assert.deepEqual(resolveNativeFeaturesPresentation("published", reset.graph)?.galleries, { galleryImageFocus: "top", galleryThumbnailFit: "contain" });
  gallery.disposition = "explicit_blank";
  assert.equal(resolveNativeFeaturesPresentation("published", third.graph)?.galleries, undefined);
});
