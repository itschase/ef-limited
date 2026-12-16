import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeCreateCustomStudioRoute, executeSetNativeHomePresentation } from "../graphCommands";
import { validateSiteGraph } from "../pageGraphValidation";
import { resolveHomeReleasePresentation, projectHomeReleaseProps } from "../homeReleasePresentation";
import { hasNativePublicHeader } from "../nativePublicShell";
import { resolveNativeHomeSelection } from "../studioInspectorApplicability";
import { countSharedClassImpact, countDefinitionImpact, resolveStylePropertyOrigin } from "../studioSharedImpact";

const makeGraph = () => migratePresentationToGraph(createDefaultPresentationConfig());

test("executeCreateCustomStudioRoute creates valid blank, release-showcase, and faq-info custom routes and rejects invalid/conflicting paths", () => {
  const graph = makeGraph();

  // Blank route (0 root elements, initializedBlank: true)
  const blankRes = executeCreateCustomStudioRoute(graph, {
    rawPath: "fresh-blank",
    title: "Fresh Blank",
    shellId: "shell-public",
    templateId: "blank",
  });
  assert.equal(blankRes.ok, true);
  assert.ok(blankRes.newRouteId);
  const blankRoute = blankRes.graph.routes[blankRes.newRouteId!];
  const blankDoc = blankRes.graph.documents[blankRoute.documentId];
  assert.equal(blankRoute.path, "/pages/fresh-blank");
  assert.equal(blankRoute.initializedBlank, true);
  assert.equal(blankRoute.enabled, true);
  assert.deepEqual(blankDoc.rootNodeIds, []);
  assert.deepEqual(blankDoc.nodes, {});
  assert.deepEqual(validateSiteGraph(blankRes.graph).filter((i) => i.severity === "error"), []);

  // Starter Release Showcase on nested custom path, started as Private Draft
  const showcaseRes = executeCreateCustomStudioRoute(blankRes.graph, {
    rawPath: "/showcase/spring/drop-one",
    title: "Spring Showcase",
    shellId: "shell-public",
    templateId: "release-showcase",
    startPrivateDraft: true,
  });
  assert.equal(showcaseRes.ok, true);
  assert.ok(showcaseRes.newRouteId);
  const showcaseRoute = showcaseRes.graph.routes[showcaseRes.newRouteId!];
  const showcaseDoc = showcaseRes.graph.documents[showcaseRoute.documentId];
  assert.equal(showcaseRoute.path, "/showcase/spring/drop-one");
  assert.equal(showcaseRoute.slug, "drop-one");
  assert.equal(showcaseRoute.initializedBlank, false);
  assert.equal(showcaseRoute.enabled, false);
  assert.equal(showcaseDoc.rootNodeIds.length, 2);
  const nodes = Object.values(showcaseDoc.nodes);
  assert.ok(nodes.some((n) => n.kind === "collection" && n.binding?.providerId === "releases"));
  assert.ok(nodes.some((n) => n.kind === "release_card" && n.slotName === "itemTemplate"));
  assert.ok(nodes.some((n) => n.kind === "image" && n.styles?.borderWidth === "0px" && n.styles?.borderRadius === "8px"));
  assert.deepEqual(validateSiteGraph(showcaseRes.graph).filter((i) => i.severity === "error"), []);

  // Starter FAQ & Info route
  const faqRes = executeCreateCustomStudioRoute(showcaseRes.graph, {
    rawPath: "faq-guide",
    title: "Member FAQ",
    shellId: "shell-public",
    templateId: "faq-info",
  });
  assert.equal(faqRes.ok, true);
  assert.ok(faqRes.newRouteId);
  const faqDoc = faqRes.graph.documents[faqRes.graph.routes[faqRes.newRouteId!].documentId];
  assert.equal(faqDoc.rootNodeIds.length, 3);
  assert.ok(Object.values(faqDoc.nodes).some((n) => n.kind === "disclosure"));
  assert.deepEqual(validateSiteGraph(faqRes.graph).filter((i) => i.severity === "error"), []);

  // Reject reserved paths and duplicates
  assert.equal(
    executeCreateCustomStudioRoute(faqRes.graph, {
      rawPath: "/admin/secret",
      title: "Bad",
      shellId: "shell-public",
      templateId: "blank",
    }).ok,
    false,
  );
  assert.equal(
    executeCreateCustomStudioRoute(faqRes.graph, {
      rawPath: "/showcase/spring/drop-one",
      title: "Dup",
      shellId: "shell-public",
      templateId: "blank",
    }).ok,
    false,
  );
});

test("Home release extended layout, borderless media, badge variant, and hide toggles preserve zero-diff baseline when unset and round-trip cleanly", () => {
  let graph = makeGraph();
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardStyle, undefined);

  const edits: Array<[string, string | number | boolean]> = [
    ["homeReleaseGridColumns", 4],
    ["homeReleaseMobileLayout", "stack"],
    ["homeReleaseGridGap", "roomy"],
    ["homeReleaseMediaAspect", "16/9"],
    ["homeReleaseMediaRadius", "lg"],
    ["homeReleaseMediaBorder", "none"],
    ["homeReleaseActionsAlign", "end"],
    ["homeReleaseBadgeVariant", "minimal"],
    ["homeReleaseHideTimestamps", true],
    ["homeReleaseHidePrice", true],
    ["homeReleaseHideViewHistory", true],
  ];

  for (const [field, value] of edits) {
    const res = executeSetNativeHomePresentation(graph, { group: "cards", field, value });
    assert.equal(res.ok, true, `Failed setting ${field}`);
    graph = res.graph;
  }

  const card = graph.documents["doc-home"].nodes["home-listings-item-template"];
  assert.deepEqual(resolveHomeReleasePresentation("published", graph)?.cardStyle, {
    gridColumns: 4,
    mobileLayout: "stack",
    gridGap: "roomy",
    mediaAspect: "16/9",
    mediaRadius: "lg",
    mediaBorder: "none",
    actionsAlign: "end",
    badgeVariant: "minimal",
    hideTimestamps: true,
    hidePrice: true,
    hideViewHistory: true,
  });
  assert.equal(projectHomeReleaseProps(card, graph.documents["doc-home"].nodes).homeReleaseMediaBorder, "none");

  // Resetting fields back to null restores clean zero-diff state
  for (const [field] of edits) {
    const res = executeSetNativeHomePresentation(graph, { group: "cards", field, value: null });
    assert.equal(res.ok, true, `Failed resetting ${field}`);
    graph = res.graph;
  }
  assert.equal(resolveHomeReleasePresentation("published", graph)?.cardStyle, undefined);
});

test("studioSharedImpact counts real route/shell/definition usage while excluding synthetic fixtures, and resolves style property origin", () => {
  const graph = makeGraph();
  graph.sharedClasses["cls-card"] = {
    id: "cls-card",
    name: "Card Surface",
    styles: {
      borderRadius: "12px",
      backgroundLayers: [{ id: "bg-1", kind: "solid", color: "#18181b" }],
    },
    interaction: { hover: { borderColor: "#fafafa" } },
  };
  graph.definitions["def-callout"] = {
    id: "def-callout",
    name: "Notice Banner",
    version: 2,
    category: "content",
    rootNodeIds: ["def-root"],
    nodes: {
      "def-root": {
        id: "def-root",
        kind: "container",
        name: "Root",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored",
        sharedClassIds: ["cls-card"],
        props: {},
        styles: { padding: { blockStart: "1rem" } },
      },
    },
    slots: [],
  };

  const routeA = executeCreateCustomStudioRoute(graph, {
    rawPath: "alpha-test",
    title: "Alpha",
    shellId: "shell-public",
    templateId: "faq-info",
  });
  assert.equal(routeA.ok, true);
  const g = routeA.graph;
  const docA = g.documents[g.routes[routeA.newRouteId!].documentId];
  const targetNode = Object.values(docA.nodes).find((n) => n.kind === "container")!;
  targetNode.sharedClassIds = ["cls-card"];
  targetNode.definitionRef = { definitionId: "def-callout", version: 2 };
  targetNode.styles = { color: "#ffffff" };
  targetNode.responsiveStyles = { mobile: { fontSize: "14px" } };
  targetNode.interactionStyles = { hover: { opacity: 0.9 } };

  // Inject a synthetic fixture route to verify it is excluded from impact counts
  g.routes["route-synth"] = {
    ...g.routes[routeA.newRouteId!],
    id: "route-synth",
    path: "/synthetic-ignore",
    slug: "synthetic-ignore",
    documentId: "doc-synth",
    isSyntheticFixture: true,
  };
  g.documents["doc-synth"] = {
    id: "doc-synth",
    routeId: "route-synth",
    rootNodeIds: ["synth-1"],
    nodes: {
      "synth-1": {
        id: "synth-1",
        kind: "container",
        name: "Synth",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored",
        sharedClassIds: ["cls-card"],
        definitionRef: { definitionId: "def-callout", version: 2 },
        props: {},
      },
    },
    salvagedNodes: {},
  };

  const classImpact = countSharedClassImpact(g, "cls-card");
  assert.equal(classImpact.routes.length, 1);
  assert.equal(classImpact.usedInDefinitions, 1);
  assert.equal(classImpact.instanceCount, 2);

  const defImpact = countDefinitionImpact(g, "def-callout");
  assert.equal(defImpact.routes.length, 1);
  assert.equal(defImpact.instanceCount, 1);

  assert.equal(resolveStylePropertyOrigin(targetNode, "color", { breakpoint: "desktop", graph: g }).origin, "local");
  assert.equal(resolveStylePropertyOrigin(targetNode, "fontSize", { breakpoint: "mobile", graph: g }).origin, "responsive");
  assert.equal(resolveStylePropertyOrigin(targetNode, "opacity", { breakpoint: "desktop", interactionState: "hover", graph: g }).origin, "state");
  assert.equal(resolveStylePropertyOrigin(targetNode, "borderRadius", { breakpoint: "desktop", graph: g }).origin, "inherited");
  assert.equal(resolveStylePropertyOrigin(targetNode, "padding", { breakpoint: "desktop", graph: g }).origin, "inherited");
  assert.equal(resolveStylePropertyOrigin(targetNode, "shadows", { breakpoint: "desktop", graph: g }).origin, "default");
});

test("resolveNativeHomeSelection maps inner Home canvas markers cleanly and hasNativePublicHeader validates public chrome", () => {
  const graph = makeGraph();
  const homeDoc = graph.documents["doc-home"];
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-hero"), "home-hero");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-hero-badge"), "home-hero");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-listings-section"), "home-listings-section");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-listings-item-template"), "home-listings-item-template");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-listings-card-media"), "home-listings-card-media");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-listings-card-badge"), "home-listings-card-badge");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-features-section"), "home-features-section");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-commands-section"), "home-slash-commands");
  assert.equal(resolveNativeHomeSelection(graph, homeDoc, "home-community-section"), "home-community");

  assert.equal(hasNativePublicHeader(graph.shells["shell-public"]), true);
  assert.equal(hasNativePublicHeader(undefined), false);
});
