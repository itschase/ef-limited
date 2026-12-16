import { VehicleTimelineFields } from "../../web/components/listings/VehicleTimelineFields";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { migratePresentationToGraph } from "../graphMigration";
import { HISTORY_DETAIL_COPY } from "../historyDetailPresentation";
import { createDefaultPresentationConfig } from "../presentation";

test("History browse and detail own distinct normal fixtures, route contracts and editable nodes", () => {
  const config = createDefaultPresentationConfig();
  config.pages!.site.historyHeading = "Fixture archive heading";
  config.pages!.site.historyDescription = "Fixture archive description";
  const before = structuredClone(config);
  const graph = migratePresentationToGraph(config);
  assert.deepEqual(config, before);
  const browseRoute = graph.routes["route-history"];
  const detailRoute = graph.routes["route-history-detail"];
  assert.equal(browseRoute.path, "/history");
  assert.equal(detailRoute.path, "/history/:packageId");
  assert.equal(detailRoute.dynamicKey, "packageId");
  assert.notEqual(browseRoute.documentId, detailRoute.documentId);
  const browse = graph.documents[browseRoute.documentId];
  const detail = graph.documents[detailRoute.documentId];
  assert.equal(browse.nodes["history-header"].props.text, config.pages!.site.historyHeading);
  assert.equal(browse.nodes["history-header"].props.description, config.pages!.site.historyDescription);
  assert.deepEqual(browse.nodes["history-filter-bar"].props.queryParameters, ["q", "status", "page"]);
  assert.equal(browse.nodes["history-filter-bar"].props.searchPlaceholder, "Search by vehicle name or ID...");
  assert.equal(browse.nodes["history-listings-item-template"].parentId, "history-collection");
  assert.equal(browse.nodes["history-collection"].binding?.providerId, "releases");
  assert.equal(detail.nodes["history-detail-root"].binding?.providerId, "release_detail");
  assert.equal(detail.nodes["history-detail-back"].props.preserveHistorySearch, true);
  assert.equal(detail.nodes["history-detail-guest-heading"].props.text, HISTORY_DETAIL_COPY.publicTitle);

  const browseOnly = { id: "browse-row", name: "Browse fixture only", price: 821.24,
    images: ["/browse.png"], isAvailable: false, detectedAt: 124 };
  const activeRecord = { id: "detail-row", name: "Detail fixture only", price: 432.15,
    images: ["/detail.png"], description: "Full selected record fixture.", isAvailable: true, detectedAt: 129 };
  const normalList = renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: browse, audience: "anonymous", records: [browseOnly],
  }));
  assert.match(normalList, /Browse fixture only/);
  assert.doesNotMatch(normalList, /Detail fixture only|821.24|No vehicles match your search/);
  const detailFor = (audience: "member" | "anonymous") =>
    renderToStaticMarkup(createElement(GraphRenderer, {
      graph, document: detail, audience, activeRecord, records: [browseOnly],
    }));
  const guest = detailFor("anonymous");
  assert.match(guest, /Detail fixture only/);
  assert.match(guest, /Full selected record fixture\./);
  assert.match(guest, /Preserved archive record for an Everfall Limited Edition vehicle drop\./);
  assert.doesNotMatch(guest, /Browse fixture only|432\.15|Historical Listing Not Found/);
  const member = detailFor("member");
  assert.match(member, /432\.15/);
  assert.doesNotMatch(member, /Browse fixture only|Preserved archive record for an Everfall Limited Edition vehicle drop/);
});

test("History alternate copy and retry contracts stay outside normal slot traversal", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const browse = graph.documents["doc-history"];
  const detail = graph.documents["doc-history-detail"];
  assert.equal(browse.nodes["history-empty-copy"].slotName, "empty");
  assert.equal(browse.nodes["history-empty-copy"].props.text, "No vehicles match your search. Try another name or vehicle ID.");
  for (const [doc, id] of [[browse, "history-archive-notice"], [detail, "history-detail-archive-notice"]] as const) {
    assert.equal(doc.nodes[id].slotName, "stale");
    assert.equal(doc.nodes[id].props.sectionTitle, "Showing the saved archive");
    assert.equal(doc.nodes[id].props.sectionSubtitle, "Live history is temporarily unavailable. Newer releases may be missing.");
    const retry = doc.nodes[id + "-retry"];
    assert.equal(retry.props.label, "Retry live history");
    assert.equal(retry.props.href, undefined);
    assert.equal(retry.action?.actionId, "retry_provider");
  }
  const missing = detail.nodes["history-detail-missing"];
  assert.equal(missing.slotName, "empty");
  assert.equal(missing.props.sectionTitle, HISTORY_DETAIL_COPY.missingTitle);
  assert.equal(detail.nodes[missing.id + "-retry"], undefined);
  assert.equal(detail.nodes[missing.id + "-return"].props.preserveHistorySearch, true);
  assert.equal(detail.nodes["history-detail-unavailable"].slotName, "unavailable");
  assert.equal(detail.nodes["history-detail-unavailable"].props.sectionTitle, HISTORY_DETAIL_COPY.unavailableTitle);
  assert.deepEqual(detail.nodes[missing.id + "-home"].visibleAudiences, ["anonymous"]);
  assert.equal(detail.nodes["history-detail-timeline"].props.soldOutLabel, "Confirmed Unavailable");
});

test("Experimental History details render the native timestamp fields without exposing price", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-history-detail"];
  const row = {
    id: "synthetic-timeline", name: "Timestamp fixture", price: 871.28,
    detectedAt: 1796000000000, lastVerifiedAt: 1796100000000, soldOutAt: 1796200000000,
    isAvailable: false, images: [],
  };
  const expected = renderToStaticMarkup(createElement(VehicleTimelineFields, row));
  const preview = renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: doc, audience: "anonymous", records: [], activeRecord: row, previewMode: true,
  }));
  assert.match(preview, /data-ef-node="history-detail-timeline"/);
  assert.ok(preview.includes(expected), "native timestamp labels, date formatting, icons, and tones");
  assert.doesNotMatch(preview, /871\.28/);
  doc.nodes["history-detail-timeline"].props.detectedLabel = "Custom recorded label";
  const updated = renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: doc, audience: "anonymous", records: [], activeRecord: row, previewMode: true,
  }));
  assert.match(updated, /Custom recorded label/);
});