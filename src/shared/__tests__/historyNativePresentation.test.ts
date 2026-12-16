import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeDeleteNode } from "../graphCommands";
import { HISTORY_BROWSE_DOC, HISTORY_DETAIL_DOC, historyNativeMarker,
  projectHistoryNativeProps, resolveHistoryNativePresentation } from "../historyNativePresentation";

const baseline = () => migratePresentationToGraph(createDefaultPresentationConfig());

test("native History only accepts exact scoped authored display fields from the active publication", () => {
  const graph = baseline();
  const browse = graph.documents[HISTORY_BROWSE_DOC].nodes;
  const detail = graph.documents[HISTORY_DETAIL_DOC].nodes;
  browse["history-header"].props.text = "Fixture imported but not edited";
  browse["history-filter-bar"].props = {
    allLabel: "Whole archive", historyNative_allLabel: true,
    queryParameters: ["other"], historyNative_queryParameters: true,
  };
  detail["history-detail-description-heading"].props = { text: "A particular vehicle", [historyNativeMarker("text")]: true };
  const output = resolveHistoryNativePresentation("published", graph);
  assert.equal(output.browse("history-header", "text"), undefined);
  assert.equal(output.browse("history-filter-bar", "allLabel"), "Whole archive");
  assert.equal(output.detail("history-detail-description-heading", "text"), "A particular vehicle");
  assert.equal(output.browse("history-detail-description-heading", "text"), undefined);
  assert.deepEqual(projectHistoryNativeProps(HISTORY_BROWSE_DOC,browse["history-filter-bar"],browse), {
    allLabel: "Whole archive", historyNative_allLabel: true,
  });
  assert.equal(resolveHistoryNativePresentation("current", graph).browse("history-filter-bar", "allLabel"), undefined);
  assert.equal(resolveHistoryNativePresentation("packaged", graph).detail("history-detail-description-heading", "text"), undefined);
  detail["history-detail-root"].visibleAudiences = ["admin"];
  assert.equal(output.detail("history-detail-description-heading", "text"), undefined);
});

test("published History gallery, timeline, and description preserve default on missing nodes and honor deliberate blank", () => {
  const graph = baseline();
  const doc = graph.documents[HISTORY_DETAIL_DOC];
  const gallery = doc.nodes["history-detail-gallery"];
  delete doc.nodes[gallery.id];
  assert.equal(resolveHistoryNativePresentation("published", graph).hideGallery, false);
  doc.nodes[gallery.id] = gallery;
  const removed = executeDeleteNode(graph, { documentId: doc.id, nodeId: gallery.id });
  assert.equal(removed.ok, true);
  const updated = removed.graph.documents[doc.id].nodes;
  updated["history-detail-description"].disposition = "explicit_blank";
  updated["history-detail-root"].props.showTimeline = false;
  updated["history-detail-root"].props.historyNative_showTimeline = true;
  const view = resolveHistoryNativePresentation("published", removed.graph);
  assert.equal(view.hideGallery, true);
  assert.equal(view.hideTimeline, true);
  assert.equal(view.hideDescription, true);
  assert.equal(resolveHistoryNativePresentation("published", graph).hideGallery, false);
  assert.deepEqual(projectHistoryNativeProps(doc.id, updated["history-detail-root"],updated), {
    showTimeline: false, historyNative_showTimeline: true, historyNative_hideGallery: true,
  });
  updated["history-detail-member-price"].props.historyNative_label = true;
  assert.deepEqual(projectHistoryNativeProps(doc.id,updated["history-detail-member-price"],updated),{});
});

test("History grid spacing is inherited unless the canonical grid explicitly sets an approved choice", () => {
  const graph = baseline();
  const nodes = graph.documents[HISTORY_BROWSE_DOC].nodes;
  const node = nodes["history-collection"];
  const field = "historyGridGap";
  const marker = historyNativeMarker(field);
  const read = (source = "published") => resolveHistoryNativePresentation(source, graph).browse(node.id, field);
  node.props[field] = "tight";
  assert.equal(read(), undefined);
  node.props[marker] = true;
  assert.equal(read(), "tight");
  assert.deepEqual(projectHistoryNativeProps(HISTORY_BROWSE_DOC, node, nodes), { [field]: "tight", [marker]: true });
  assert.equal(read("current"), undefined);
  node.props[field] = "roomy";
  assert.equal(read(), "roomy");
  node.props[field] = "arbitrary";
  assert.equal(read(), undefined);
  node.props[field] = "tight";
  node.visibleAudiences = ["admin"];
  assert.equal(read(), undefined);
  delete node.visibleAudiences;
  node.props[field] = null;
  node.props[marker] = false;
  assert.equal(read(), undefined);
  assert.equal(node.binding?.limit, 12);
});

test("History detail crop, focus and thumbnail fit project independently from the canonical authored gallery", () => {
  const graph = baseline();
  const nodes = graph.documents[HISTORY_DETAIL_DOC].nodes;
  const gallery = nodes["history-detail-gallery"];
  const read = (source = "published") => resolveHistoryNativePresentation(source, graph).galleryStyle;
  const inherited = { containImage: false, imagePosition: undefined, containThumbnail: false };
  Object.assign(gallery.props, {
    historyGalleryFit: "contain", historyGalleryFocus: "left", historyThumbnailFit: "contain",
  });
  assert.deepEqual(read(), inherited);
  gallery.props.historyNative_historyGalleryFocus = true;
  gallery.props.historyNative_historyThumbnailFit = true;
  assert.deepEqual(read(), { ...inherited, imagePosition: "0% 50%", containThumbnail: true });
  gallery.props.historyNative_historyGalleryFit = true;
  assert.deepEqual(read(), { containImage: true, imagePosition: "0% 50%", containThumbnail: true });
  assert.deepEqual(read("current"), inherited);
  gallery.props.historyGalleryFocus = "not-a-position";
  assert.equal(read().imagePosition, undefined);
  gallery.parentId = "history-detail-description";
  assert.deepEqual(read(), inherited);
  assert.deepEqual(projectHistoryNativeProps(HISTORY_DETAIL_DOC, gallery, nodes), {});
  gallery.parentId = "history-detail-root";
  gallery.disposition = "explicit_blank";
  assert.deepEqual(read(), inherited);
  assert.equal(resolveHistoryNativePresentation("published", graph).hideGallery, true);
});
