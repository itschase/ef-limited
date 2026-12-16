import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeDeleteNode } from "../graphCommands";
import { resolveHomeReleasePresentation, projectHomeReleaseProps } from "../homeReleasePresentation";

const makeGraph = () => migratePresentationToGraph(createDefaultPresentationConfig());

test("Home release presentation follows legacy copy/count until authored and accepts published only", () => {
  const graph = makeGraph();
  const doc = graph.documents["doc-home"];
  const section = doc.nodes["home-listings-section"];
  const collection = doc.nodes["home-listings-collection"];
  section.props.sectionTitle = "Fixture stale";
  section.props.sectionBadge = "";
  collection.binding!.limit = 6;
  const inherited = resolveHomeReleasePresentation("published", graph);
  assert.deepEqual(inherited?.copy, {});
  assert.equal(inherited?.limit, undefined);
  section.props.homeReleaseTitleAuthored = section.props.homeReleaseBadgeAuthored = true;
  section.props.homeReleaseSubtitleAuthored = true;
  section.props.sectionSubtitle = "x".repeat(1001);
  collection.props.homeReleaseCountAuthored = true;
  const authored = resolveHomeReleasePresentation("published", graph);
  assert.deepEqual(authored?.copy, { sectionTitle: "Fixture stale", sectionBadge: "" });
  assert.equal(authored?.limit, 6);
  assert.equal(resolveHomeReleasePresentation("current", graph), undefined);
  assert.equal(resolveHomeReleasePresentation("packaged", graph), undefined);
  assert.equal(resolveHomeReleasePresentation("published", undefined), undefined);
  collection.binding!.limit = 11;
  assert.equal(resolveHomeReleasePresentation("published", graph)?.limit, undefined);
});

test("Home missing fields inherit; explicit field deletion and template deletion survive as blank", () => {
  const graph = makeGraph();
  const doc = graph.documents["doc-home"];
  const media = doc.nodes["home-listings-card-media"];
  delete doc.nodes[media.id];
  assert.deepEqual(resolveHomeReleasePresentation("published", graph)?.cardFields, {});
  doc.nodes[media.id] = media;
  doc.nodes["home-listings-card-desc"].disposition = "explicit_blank";
  const removedField = executeDeleteNode(graph, { documentId: doc.id, nodeId: media.id });
  assert.equal(removedField.ok, true);
  assert.deepEqual(resolveHomeReleasePresentation("published", removedField.graph)?.cardFields, { media: false, summary: false });
  const removedDoc = removedField.graph.documents[doc.id];
  assert.deepEqual(projectHomeReleaseProps(removedDoc.nodes["home-listings-item-template"], removedDoc.nodes), { homeReleaseHideMedia: true });
  const removedTemplate = executeDeleteNode(removedField.graph, { documentId: doc.id, nodeId: "home-listings-item-template" });
  assert.equal(removedTemplate.ok, true);
  assert.equal(resolveHomeReleasePresentation("published", removedTemplate.graph)?.hideCards, true);
  assert.equal(resolveHomeReleasePresentation("published", graph)?.hideCards, undefined);
});

test("public Home adapter ignores malformed roots, unsupported fields and draft/synthetic graphs", () => {
  const graph = makeGraph();
  const nodes = graph.documents["doc-home"].nodes;
  const card = nodes["home-listings-item-template"];
  card.props.homeReleaseHideMedia = true;
  card.props.homeReleaseHidePrice = true;
  card.props.homeReleaseHideTitle = true;
  nodes["home-listings-card-media"].visibleAudiences = ["admin"];
  delete nodes["home-listings-card-title"];
  assert.deepEqual(projectHomeReleaseProps(card, nodes), { homeReleaseHideTitle: true });
  assert.deepEqual(resolveHomeReleasePresentation("published", graph)?.cardFields, { title: false });
  graph.routes["route-home"].minAudience = "admin";
  assert.equal(resolveHomeReleasePresentation("published", graph), undefined);
});

test("Home release style accepts only exact card properties and preserves the native default when unset", () => {
  const graph = makeGraph();
  const doc = graph.documents["doc-home"];
  const card = doc.nodes["home-listings-item-template"];
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardStyle, undefined);

  card.props.homeReleaseMediaFit = "contain";
  card.props.homeReleaseCardDensity = "compact";
  card.props.homeReleaseCardSurface = "muted";
  assert.deepEqual(resolveHomeReleasePresentation("published", graph)?.cardStyle,
    { mediaFit: "contain", density: "compact", surface: "muted" });
  assert.deepEqual(projectHomeReleaseProps(card, doc.nodes), {
    homeReleaseMediaFit: "contain", homeReleaseCardDensity: "compact", homeReleaseCardSurface: "muted",
  });
  assert.equal(resolveHomeReleasePresentation("current", graph), undefined);

  card.props.homeReleaseMediaFit = "fill";
  card.props.homeReleaseCardDensity = "p-99";
  card.props.homeReleaseCardSurface = "bg-red-500";
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardStyle, undefined);
  assert.deepEqual(projectHomeReleaseProps(card, doc.nodes), {});
});
