import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph, upgradeStudioAuthoringGraph } from "../graphMigration";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "../../web/components/ui/tooltip";
import { VehicleCard } from "../../web/components/listings/VehicleCard";
import type { ListingItem } from "../../web/lib/api";
import { executeDeleteNode, executeMoveNode, executeInsertNode, executeCrossDocumentMove, executeSetNativeHomePresentation } from "../graphCommands";
import { projectVisitorGraph } from "../publicGraphProjection";
import { HOME_RELEASE_BADGE_NODE, HOME_RELEASE_DOCUMENT, HOME_RELEASE_TEMPLATE, HOME_RELEASE_METADATA_NODE, HOME_RELEASE_PRICE_NODE, resolveHomeReleasePresentation, projectHomeReleaseProps, describeHomeReleaseCardStyle } from "../homeReleasePresentation";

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
  card.props.homeReleaseHideUnknownField = true;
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

const nativeNodes = (graph: ReturnType<typeof makeGraph>) => graph.documents[HOME_RELEASE_DOCUMENT].nodes;
const placement = (graph: ReturnType<typeof makeGraph>) => resolveHomeReleasePresentation("published", graph)?.cardSlots?.badge;
const badgeMove = (graph: ReturnType<typeof makeGraph>, targetSlotName: string, inputSource: "tap" | "keyboard" | "drag" = "keyboard") =>
  executeMoveNode(graph, { documentId: HOME_RELEASE_DOCUMENT, nodeId: HOME_RELEASE_BADGE_NODE,
    targetParentId: HOME_RELEASE_TEMPLATE, targetSlotName, targetIndex: 0, expectedRevision: graph.documentRevision, inputSource });

test("Home moves the existing bound badge without a second placement property", () => {
  const graph = makeGraph();
  const original = structuredClone(nativeNodes(graph)[HOME_RELEASE_BADGE_NODE]);
  assert.equal(placement(graph), undefined);
  nativeNodes(graph)[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement = "before-title";
  assert.equal(placement(graph), "before-title"); // an older stored snapshot still reads correctly
  const damaged = structuredClone(graph);
  nativeNodes(damaged)[HOME_RELEASE_BADGE_NODE].slotName = "unknown-old-field";
  assert.equal(placement(projectVisitorGraph(damaged, createDefaultPresentationConfig().pages!.home)), "before-title");
  for (const source of ["drag", "tap", "keyboard"] as const) {
    const move = badgeMove(graph, "availability-after-title", source);
    assert.ok(move.ok && move.historyEntry);
    assert.deepEqual(move.historyEntry.beforeGraph, graph);
    assert.deepEqual(nativeNodes(move.graph)[HOME_RELEASE_BADGE_NODE], { ...original, slotName: "availability-after-title" });
    assert.equal(nativeNodes(move.graph)[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement, undefined);
    assert.equal(placement(move.graph), "after-title");
    const pub = projectVisitorGraph(move.graph, createDefaultPresentationConfig().pages!.home);
    assert.equal(nativeNodes(pub)[HOME_RELEASE_BADGE_NODE].slotName, "availability-after-title");
    assert.equal(placement(pub), "after-title");
    assert.equal(placement(move.historyEntry.beforeGraph), "before-title");
  }

  const before = badgeMove(graph, "availability-before-title").graph;
  const after = badgeMove(before, "availability-after-times").graph;
  const hidden = badgeMove(after, "availability-hidden").graph;
  assert.equal(placement(before), "before-title");
  assert.equal(placement(after), "after-times");
  assert.equal(placement(hidden), "hidden");
  const media = badgeMove(hidden, "availability-media");
  assert.ok(media.ok);
  assert.equal(nativeNodes(media.graph)[HOME_RELEASE_BADGE_NODE].slotName, "availability-media");
  nativeNodes(media.graph)[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement = "hidden";
  assert.equal(placement(media.graph), undefined); // legacy prop never wins once the badge has a structural slot
  assert.equal(placement(projectVisitorGraph(media.graph, createDefaultPresentationConfig().pages!.home)), undefined);
  const noOp = badgeMove(media.graph, "availability-media");
  assert.ok(noOp.ok && !noOp.historyEntry);
  assert.equal(noOp.graph, media.graph);
  const compatibility = executeSetNativeHomePresentation(graph, {
    group: "cards", field: "homeReleaseBadgePlacement", value: "after-title",
  });
  assert.ok(compatibility.ok);
  assert.equal(nativeNodes(compatibility.graph)[HOME_RELEASE_BADGE_NODE].slotName, "availability-after-title");
  assert.equal(nativeNodes(compatibility.graph)[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement, undefined);
});

test("Home badge cannot escape its native card, replace another node, or revive a hidden slot", () => {
  const graph = makeGraph();
  const node = nativeNodes(graph)[HOME_RELEASE_BADGE_NODE];
  assert.equal(executeMoveNode(graph, { documentId: HOME_RELEASE_DOCUMENT, nodeId: node.id,
    targetParentId: null, targetIndex: 0 }).errorCode, "NATIVE_HOME_BADGE_SCOPE");
  assert.equal(executeCrossDocumentMove(graph, { sourceDocumentId: HOME_RELEASE_DOCUMENT, nodeId: node.id,
    targetDocumentId: "doc-about", targetParentId: null }).errorCode, "NATIVE_HOME_BADGE_SCOPE");
  assert.equal(executeInsertNode(graph, { documentId: HOME_RELEASE_DOCUMENT,
    node: { ...node, id: "new-badge" }, targetParentId: HOME_RELEASE_TEMPLATE,
    targetSlotName: "availability-after-title", targetIndex: 0 }).errorCode, "NATIVE_HOME_BADGE_SCOPE");
  assert.equal(executeMoveNode(graph, { documentId: HOME_RELEASE_DOCUMENT, nodeId: node.id,
    targetParentId: HOME_RELEASE_TEMPLATE, targetSlotName: "availability-after-title", targetIndex: 0,
    expectedRevision: graph.documentRevision + 1 }).ok, false);
  const template = nativeNodes(graph)[HOME_RELEASE_TEMPLATE];
  template.slotOverrides = { "availability-after-title": { mode: "blank", disposition: "explicit_blank" } };
  assert.equal(badgeMove(graph, "availability-after-title").errorCode, "NATIVE_HOME_BADGE_OCCUPIED");
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardFields?.badge, undefined);
  template.slotOverrides.badge = { mode: "blank", disposition: "explicit_blank" };
  assert.equal(badgeMove(graph, "availability-after-times").errorCode, "NATIVE_HOME_BADGE_OCCUPIED");
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardFields?.badge, false);
  delete template.slotOverrides;
  const moved = badgeMove(graph, "availability-after-title");
  assert.ok(moved.ok);
  const deleted = executeDeleteNode(moved.graph, { documentId: HOME_RELEASE_DOCUMENT, nodeId: node.id });
  assert.ok(deleted.ok);
  assert.equal(resolveHomeReleasePresentation("published",
    projectVisitorGraph(deleted.graph, createDefaultPresentationConfig().pages!.home))?.cardFields?.badge, false);
  nativeNodes(moved.graph)[node.id].visibleAudiences = ["admin"];
  const projected = projectVisitorGraph(moved.graph, createDefaultPresentationConfig().pages!.home);
  assert.equal(nativeNodes(projected)[node.id], undefined);
  assert.equal(placement(projected), undefined); // hidden editor-only child is not a public authored deletion
  assert.equal(resolveHomeReleasePresentation("published", projected)?.cardFields?.badge, undefined);
});

test("Home release mobile density projects independently and clearing restores inherited spacing", () => {
  const graph = makeGraph();
  const edit = (input: ReturnType<typeof makeGraph>, field: string, value: string | null) =>
    executeSetNativeHomePresentation(input, { group: "cards", field, value });
  const base = edit(graph, "homeReleaseCardDensity", "comfortable");
  assert.equal(base.ok, true);
  const tone = edit(base.graph, "homeReleaseCardSurface", "muted");
  assert.equal(tone.ok, true);
  const mobile = edit(tone.graph, "homeReleaseMobileCardDensity", "compact");
  assert.equal(mobile.ok, true);
  assert.deepEqual(resolveHomeReleasePresentation("published", projectVisitorGraph(mobile.graph, createDefaultPresentationConfig().pages!.home))?.cardStyle,
    { density: "comfortable", mobileDensity: "compact", surface: "muted" });
  assert.equal(edit(mobile.graph, "homeReleaseMobileCardDensity", "p-0").ok, false);
  const cleared = edit(mobile.graph, "homeReleaseMobileCardDensity", null);
  assert.equal(cleared.ok, true);
  assert.deepEqual(resolveHomeReleasePresentation("published", projectVisitorGraph(cleared.graph, createDefaultPresentationConfig().pages!.home))?.cardStyle,
    { density: "comfortable", surface: "muted" });
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardStyle, undefined);
});

test("Native Home release appearance describes exact viewport winners without accepting malformed fields", () => {
  const defaults = describeHomeReleaseCardStyle({ homeReleaseMobileCardDensity:"p-0", homeReleaseMediaFit:"url(x)" });
  assert.equal(defaults.homeReleaseMediaFit, "Cover · Native default");
  assert.equal(defaults.homeReleaseCardSurface, "Standard card surface · Native default");
  assert.match(defaults.homeReleaseCardDensity, /Standard \(20px\).*Inherited native default/);
  const authored = describeHomeReleaseCardStyle({ homeReleaseCardDensity:"comfortable", homeReleaseMobileCardDensity:"compact", homeReleaseMediaFit:"contain", homeReleaseCardSurface:"outline" });
  assert.equal(authored.homeReleaseCardDensity, "Desktop (640px and up): Comfortable (24px) · Authored base. Below 640px: Compact (12px) · Authored mobile override.");
  assert.equal(authored.homeReleaseMediaFit, "Contain · Authored");
  assert.equal(authored.homeReleaseCardSurface, "Outline (transparent background) · Authored");
  assert.equal(describeHomeReleaseCardStyle({homeReleaseCardDensity:"comfortable"}).homeReleaseMobileCardDensity, "Below 640px: Comfortable (24px) · Inherited from authored base.");
});

test("Home card focus is projected independently from fit and can inherit center", () => {
  const graph = makeGraph();
  const edit = (input: ReturnType<typeof makeGraph>, field: string, value: string | null) =>
    executeSetNativeHomePresentation(input, { group: "cards", field, value });
  const get = (input: ReturnType<typeof makeGraph>) =>
    resolveHomeReleasePresentation("published", projectVisitorGraph(input, createDefaultPresentationConfig().pages!.home))?.cardStyle;
  const fit = edit(graph, "homeReleaseMediaFit", "contain");
  assert.ok(fit.ok);
  const focus = edit(fit.graph, "homeReleaseMediaFocus", "left");
  assert.ok(focus.ok);
  assert.deepEqual(get(focus.graph), { mediaFit: "contain", mediaFocus: "left" });
  assert.equal(edit(focus.graph, "homeReleaseMediaFocus", "90% 0%").ok, false);
  assert.deepEqual(get(edit(focus.graph, "homeReleaseMediaFocus", null).graph), { mediaFit: "contain" });
  assert.equal(get(graph), undefined);
});

test("Home archive empty text is published only when explicitly authored on its native section", () => {
  const graph = makeGraph();
  const section = graph.documents["doc-home"].nodes["home-listings-section"];
  const project = () => projectVisitorGraph(graph, createDefaultPresentationConfig().pages!.home);
  section.props.archiveEmptyTitle = "Fixture archive";
  section.props.archiveEmptyDescription = "Wait for the next drop.";
  assert.deepEqual(resolveHomeReleasePresentation("published", project())?.copy, {});
  section.props.homeReleaseEmptyTitleAuthored = section.props.homeReleaseEmptyDescriptionAuthored = true;
  assert.deepEqual(resolveHomeReleasePresentation("published", project())?.copy, {
    archiveEmptyTitle: "Fixture archive",
    archiveEmptyDescription: "Wait for the next drop.",
  });
  section.props.archiveEmptyTitle = "x".repeat(121);
  section.props.archiveEmptyDescription = "Bad\u0000copy";
  const projected = project();
  assert.deepEqual(resolveHomeReleasePresentation("published", projected)?.copy, {});
  assert.equal(projected.documents["doc-home"].nodes[section.id].props.archiveEmptyTitle, undefined);
  assert.equal(projected.documents["doc-home"].nodes[section.id].props.archiveEmptyDescription, undefined);
});


test("removing Home metadata-slot elements reaches the real card without exposing member pricing", () => {
  const graph = makeGraph();
  const doc = graph.documents[HOME_RELEASE_DOCUMENT];
  const bundle = createDefaultPresentationConfig();
  const project = (value: typeof graph) => projectVisitorGraph(value, bundle.pages!.home);
  const fields = (value: typeof graph) => resolveHomeReleasePresentation("published", project(value))?.cardFields;
  const client = new QueryClient();
  const listing: ListingItem = {
    id: "fixture", name: "Release", description: "Original description", images: [], isAvailable: true,
    url: "https://example.invalid/fixture", detectedAt: 1, lastVerifiedAt: 1, soldOutAt: null, lastHttpStatus: 200, readiness: "ready",
  };
  const render = (value: typeof graph, member: boolean) => {
    client.setQueryData(["session"], { user: member ? { id: "fixture-member" } : null });
    client.setQueryData(["member-listing-prices", "fixture-member"], { prices: { fixture: { currency: "USD", amount: 123 } } });
    return renderToStaticMarkup(createElement(QueryClientProvider, { client },
      createElement(TooltipProvider, { children: createElement(VehicleCard, {
        listing, releaseFields: fields(value), previewMode: true, showMemberPrice: member,
        onCanvasSelect: () => true,
      }) })));
  };
  assert.equal(doc.nodes[HOME_RELEASE_METADATA_NODE].parentId, HOME_RELEASE_TEMPLATE);
  assert.equal(project(graph).documents[doc.id].nodes[HOME_RELEASE_PRICE_NODE], undefined);
  assert.deepEqual(fields(graph), {});
  assert.match(render(graph, false), /View Metadata &amp; Specs/);
  assert.doesNotMatch(render(graph, false), /vehicle-price|\$123/);
  assert.match(render(graph, true), /data-preview-region="vehicle-price"/);
  assert.match(render(graph, true), /data-ef-native-selection="home-listings-card-metadata"/);
  assert.match(render(graph, true), /data-ef-native-selection="home-listings-card-price"/);

  const price = executeDeleteNode(graph, { documentId: doc.id, nodeId: HOME_RELEASE_PRICE_NODE });
  assert.equal(price.ok, true);
  assert.deepEqual(fields(price.graph), { price: false });
  assert.doesNotMatch(render(price.graph, true), /vehicle-price|\$123/);
  assert.match(render(price.graph, true), /View Metadata &amp; Specs/);

  const metadata = executeDeleteNode(graph, { documentId: doc.id, nodeId: HOME_RELEASE_METADATA_NODE });
  assert.equal(metadata.ok, true);
  assert.deepEqual(fields(metadata.graph), { metadata: false });
  assert.doesNotMatch(render(metadata.graph, true), /View Metadata &amp; Specs|home-listings-card-metadata/);
  assert.match(render(metadata.graph, true), /vehicle-price/);
  assert.equal(upgradeStudioAuthoringGraph(metadata.graph), metadata.graph);
  assert.equal(upgradeStudioAuthoringGraph(metadata.graph).documents[doc.id].nodes[HOME_RELEASE_METADATA_NODE], undefined);

  const blankPrice = structuredClone(graph);
  blankPrice.documents[doc.id].nodes[HOME_RELEASE_PRICE_NODE].disposition = "explicit_blank";
  assert.deepEqual(fields(blankPrice), { price: false });
  const unrelated = structuredClone(graph);
  unrelated.documents[doc.id].nodes[HOME_RELEASE_PRICE_NODE].binding!.fieldPath = "coverUrl";
  const removed = executeDeleteNode(unrelated, { documentId: doc.id, nodeId: HOME_RELEASE_PRICE_NODE });
  assert.deepEqual(fields(removed.graph), {});
  client.clear();
});

test("normal Studio upgrades old Home drafts without restoring deleted disclosure or changing untouched output", () => {
  const legacy = makeGraph();
  const nodes = legacy.documents[HOME_RELEASE_DOCUMENT].nodes;
  delete nodes[HOME_RELEASE_METADATA_NODE];
  delete nodes[HOME_RELEASE_TEMPLATE].props.homeReleaseMetadataImported;
  const prior = resolveHomeReleasePresentation("published", legacy);
  const upgraded = upgradeStudioAuthoringGraph(legacy);
  assert.ok(upgraded.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_METADATA_NODE]);
  assert.equal(legacy.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_METADATA_NODE], undefined);
  assert.equal(upgradeStudioAuthoringGraph(upgraded), upgraded);
  assert.deepEqual(resolveHomeReleasePresentation("published", upgraded), prior);
});
