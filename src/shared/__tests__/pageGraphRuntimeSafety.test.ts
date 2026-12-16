import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { compileNodeStyles } from "../styleCompiler";
import {
  createCollectionCursor,
  evaluateCalculation,
  formatBoundValue,
  mergeReleaseTimeline,
  parseCollectionCursor,
  resolveCollectionView,
} from "../dataBindings";
import { validateSiteGraph } from "../pageGraphValidation";
import { resolveDocumentHttpPolicy } from "../routePolicy";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { VehicleCard } from "../../web/components/listings/VehicleCard";
import { TooltipProvider } from "../../web/components/ui/tooltip";
import { RouteState } from "../../web/components/common/RouteState";

test("styleCompiler enforces cascade order, scoped selectors, named container matching, and OS modes", () => {
  const compiled = compileNodeStyles(
    {
      id: "node-hero-1",
      kind: "stack",
      name: "Hero Card",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "authored",
      props: {},
      sharedClassIds: ["cls-card"],
      styles: { gap: "1rem", padding: { blockStart: "1.5rem" } },
      responsiveStyles: { mobile: { gap: "0.75rem" } },
      containerRules: [
        {
          id: "cq-1",
          containerName: "sidebarPanel",
          minWidthPx: 400,
          styles: { display: "grid" },
        },
        {
          id: "cq-missing",
          containerName: "missingPanel",
          minWidthPx: 300,
          styles: { display: "flex" },
        },
      ],
    },
    {
      breakpoint: "mobile",
      containerWidths: { sidebarPanel: 480 },
      nearestUnnamedContainerWidth: 520,
      reducedMotion: true,
      forcedColors: true,
      sharedClasses: {
        "cls-card": {
          id: "cls-card",
          name: "Shared Card",
          styles: { gap: "2rem", borderRadius: "0.75rem" },
        },
      },
    },
  );

  assert.equal(compiled.scopeSelector, '[data-ef-authored-scope] [data-ef-node="node-hero-1"]');
  assert.equal(compiled.cssDeclarations.gap, "0.75rem"); // responsive overrides instance_local and shared_class
  assert.equal(compiled.cssDeclarations.display, "grid"); // named container query matched
  assert.equal(compiled.cssDeclarations.transitionDuration, "0ms"); // reducedMotion
  assert.equal(compiled.cssDeclarations.outline, "2px solid ButtonText"); // forcedColors fallback
  assert.equal(compiled.warnings.length, 1);
  assert.match(compiled.warnings[0], /unnamed container/i);
  assert.match(compiled.scopedCssText, /^\[data-ef-authored-scope\] \[data-ef-node="node-hero-1"\]/);
});

test("dataBindings enforces Pin+Fill dedup, cursor invalidation, zero vs missing, and timeline provenance", () => {
  const rows = [
    { id: "101", name: "Alpha", isAvailable: true, detectedAt: 1000, price: 25 },
    { id: "102", name: "Beta", isAvailable: false, detectedAt: 2000, price: 0 },
    { id: "103", name: "Gamma", isAvailable: true, detectedAt: 3000, price: 50 },
    { id: "104", name: "Delta", isAvailable: false, detectedAt: 4000, price: 75 },
  ];

  const page1 = resolveCollectionView(
    rows,
    { providerId: "releases", pinnedIds: ["101"], limit: 2, sortKey: "detectedAt", sortDir: "desc" },
    "member",
  );
  assert.equal(page1.denied, false);
  assert.deepEqual(
    page1.items.map((i) => i.id),
    ["101", "104"],
  );
  assert.ok(page1.nextCursor);

  const page2 = resolveCollectionView(
    rows,
    { providerId: "releases", pinnedIds: ["101"], limit: 2, sortKey: "detectedAt", sortDir: "desc" },
    "member",
    page1.nextCursor,
  );
  // Pinned item 101 must never duplicate on continuation page
  assert.deepEqual(
    page2.items.map((i) => i.id),
    ["103", "102"],
  );

  // Changing role or sort invalidates cursor safely
  const parsedWrongRole = parseCollectionCursor(
    page1.nextCursor,
    { providerId: "releases", pinnedIds: ["101"], sortKey: "detectedAt", sortDir: "desc", filters: [], limit: 2 },
    "anonymous",
  );
  assert.equal(parsedWrongRole.valid, false);

  const customCursor = createCollectionCursor({ q: 1 }, 5, "member");
  assert.equal(parseCollectionCursor(customCursor, { q: 2 }, "member").valid, false);

  // Missing soldOutAt yields "unknown", never 0
  const calc = evaluateCalculation(
    {
      id: "dur",
      label: "Duration",
      op: "duration_between",
      inputs: ["detectedAt", "soldOutAt"],
      outputType: "duration",
    },
    { detectedAt: 1796000000000, soldOutAt: null },
    "anonymous",
  );
  assert.equal(calc.status, "unknown");
  assert.equal(calc.value, null);

  // Zero vs null vs false formatting
  assert.equal(
    formatBoundValue(0, { kind: "currency", zeroText: "$0.00 (Free)" }).text,
    "$0.00 (Free)",
  );
  assert.equal(
    formatBoundValue(null, { kind: "currency", emptyText: "Unknown" }).isMissing,
    true,
  );
  assert.equal(formatBoundValue(false).text, "false");
  assert.equal(formatBoundValue(false).isMissing, false);

  // Timeline provenance separation
  const merged = mergeReleaseTimeline(
    [{ id: "obs-1", label: "Detected", timestamp: 1000 }],
    { listingId: "101", ownerNote: "Owner highlight", estimatedNote: "Est. batch", updatedAt: 2000 },
  );
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((m) => m.trust),
    ["verified", "curated_note", "estimate"],
  );
});

test("validateSiteGraph & resolveDocumentHttpPolicy enforce route hygiene and access boundaries", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());

  // Built-in valid baseline passes with 0 errors
  const baselineIssues = validateSiteGraph(graph).filter((i) => i.severity === "error");
  assert.equal(baselineIssues.length, 0);

  // Inject reserved path, alias loop, private social image, and nested interactive hazard (F13)
  const bad = structuredClone(graph);
  bad.routes["route-bad"] = {
    id: "route-bad",
    slug: "api-hijack",
    path: "/api/public/hijack",
    aliases: ["/api/public/hijack"],
    locale: "en-US",
    folderId: null,
    order: 99,
    shellId: "shell-public",
    documentId: "doc-home",
    title: "Bad Route",
    description: "Bad",
    robots: "noindex,nofollow",
    canonicalMode: "self",
    socialImageRef: "/api/admin/private-shot.png",
    minAudience: "anonymous",
    enabled: true,
  };
  bad.documents["doc-about"].nodes["nested-btn"] = {
    id: "nested-btn",
    kind: "button",
    name: "Nested Button",
    parentId: "about-header",
    slotName: "default",
    order: 0,
    disposition: "authored",
    props: { label: "Inner" },
  };
  bad.documents["doc-about"].nodes["about-header"].kind = "link";

  const badIssues = validateSiteGraph(bad);
  const codes = new Set(badIssues.map((i) => i.code));
  assert.ok(codes.has("RESERVED_PATH"));
  assert.ok(codes.has("PRIVATE_SOCIAL_IMAGE"));
  assert.ok(codes.has("NESTED_INTERACTIVE"));

  // HTTP status policy tests
  assert.equal(resolveDocumentHttpPolicy("/no-such-route-xyz", { graph }, "anonymous").status, 404);
  assert.equal(resolveDocumentHttpPolicy("/_errors/503", { graph }, "anonymous").status, 503);
  assert.equal(resolveDocumentHttpPolicy("/_errors/403", { graph }, "anonymous").status, 403);
  assert.equal(resolveDocumentHttpPolicy("/admin", { graph }, "anonymous").status, 403);
  assert.equal(resolveDocumentHttpPolicy("/admin", { graph }, "admin").status, 200);

  // Custom restricted route + alias must return 404 (not leak 302/403) to unauthorized callers
  const gated = structuredClone(graph);
  gated.routes["route-secret"] = {
    id: "route-secret",
    slug: "vip-preview",
    path: "/pages/vip-preview",
    aliases: ["/pages/vip-old"],
    locale: "en-US",
    folderId: null,
    order: 50,
    shellId: "shell-public",
    documentId: "doc-about",
    title: "VIP",
    description: "VIP",
    robots: "noindex,nofollow",
    canonicalMode: "self",
    minAudience: "admin",
    enabled: true,
  };
  assert.equal(resolveDocumentHttpPolicy("/pages/vip-old", { graph: gated }, "anonymous").status, 404);
  assert.equal(resolveDocumentHttpPolicy("/pages/vip-preview", { graph: gated }, "anonymous").status, 404);
  const adminRedirect = resolveDocumentHttpPolicy("/pages/vip-old", { graph: gated }, "admin");
  assert.equal(adminRedirect.status, 302);
  assert.equal(adminRedirect.redirectLocation, "/pages/vip-preview");
});

test("SSR render verification: unique ARIA/SVG IDs, zero nested interactive elements, and authored RouteState copy", () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 0, retry: false } },
  });
  const cardHtml = renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        TooltipProvider,
        null,
        createElement(VehicleCard, {
          listing: {
            id: "7815813",
            name: "Brutus EV",
            description: "Limited edition vehicle drop.",
            url: "https://store.everfallcommunity.com/package/7815813",
            images: ["/icon.webp", "/icon.webp"],
            isAvailable: true,
            detectedAt: 1796000000000,
            lastVerifiedAt: 1796000060000,
            soldOutAt: null,
            lastHttpStatus: 200,
            readiness: "ready",
          },
          onInspect: () => {},
        }),
      ),
    ),
  );
  queryClient.clear();
  // Verify <button> does not wrap <a> or another <button>
  assert.equal(/<button\b[^>]*>(?:(?!(<\/button>)).)*<(button|a)\b/i.test(cardHtml), false);

  // Two tabs instances render distinct ARIA control IDs (useId uniqueness F05)
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const tabsDoc = {
    id: "doc-tabs-id-test",
    routeId: "route-custom-tabs",
    rootNodeIds: ["tabs-1", "tabs-2"],
    salvagedNodes: {},
    nodes: {
      "tabs-1": {
        id: "tabs-1",
        kind: "tabs" as const,
        name: "Tabs One",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored" as const,
        props: { tabs: [{ id: "a", label: "First", content: "Panel A" }] },
      },
      "tabs-2": {
        id: "tabs-2",
        kind: "tabs" as const,
        name: "Tabs Two",
        parentId: null,
        slotName: "root",
        order: 1,
        disposition: "authored" as const,
        props: { tabs: [{ id: "b", label: "Second", content: "Panel B" }] },
      },
    },
  };
  const tabsHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: tabsDoc,
      graph,
      previewMode: true,
    }),
  );
  const idMatches = [...tabsHtml.matchAll(/id="([^"]*-tabpanel-\d+)"/g)].map((m) => m[1]);
  assert.equal(idMatches.length, 2);
  assert.notEqual(idMatches[0], idMatches[1]);

  // Authored error variant copy renders inside RouteState while default fallback stays exact
  const default404 = renderToStaticMarkup(createElement(RouteState, { kind: "not_found" }));
  assert.match(default404, /This page could not be found/);
  const custom404Graph = structuredClone(graph);
  custom404Graph.errorVariants.not_found.heading = "Custom Garage 404";
  const custom404 = renderToStaticMarkup(
    createElement(RouteState, { kind: "not_found", graph: custom404Graph }),
  );
  assert.match(custom404, /Custom Garage 404/);

  // Explicit blank "" heading on RouteState does not resurrect fallback text
  const blank404Graph = structuredClone(graph);
  blank404Graph.errorVariants.not_found.heading = "";
  const blank404 = renderToStaticMarkup(
    createElement(RouteState, { kind: "not_found", graph: blank404Graph }),
  );
  assert.equal(blank404.includes("This page could not be found"), false);
});

test("empty state branches stay blank", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const branchDoc = structuredClone(graph.documents["doc-about"]);
  branchDoc.stateBranches = { empty: [] };
  const emptyBranchHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: branchDoc,
      graph,
      runtimeState: "empty",
      previewMode: true,
    }),
  );
  assert.equal(emptyBranchHtml.includes(branchDoc.nodes["about-mission"].props.heading as string), false);
});

function releaseWitnesses() {
  const witnessRecords: Array<{ id: string } & Record<string, unknown>> = [
    {
      id: "7815813",
      name: "Brutus EV",
      description: "First witness drop.",
      isAvailable: true,
      detectedAt: 1796000003000,
      lastVerifiedAt: 1796000003000,
      soldOutAt: null,
      coverUrl: "/icon.webp",
      images: ["/icon.webp"],
      price: 49.99,
    },
    {
      id: "7815819",
      name: "Sentinel Limited",
      description: "Sold out drop.",
      isAvailable: false,
      detectedAt: 1796000002000,
      lastVerifiedAt: 1796000002000,
      soldOutAt: 1796000002500,
      coverUrl: "/icon.webp",
      images: ["/icon.webp"],
      price: 0,
    },
    {
      id: "7815999",
      name: "Unverified Prototype",
      description: "Unknown stock witness.",
      isAvailable: undefined,
      detectedAt: 1796000001000,
      lastVerifiedAt: 1796000001000,
      soldOutAt: null,
      coverUrl: "/icon.webp",
      images: ["/icon.webp"],
      price: null,
    },
  ];
  return witnessRecords;
}

test("Home respects badge slots and audience prices", async () => {
  const { executeSetSlotOverride } = await import("../graphCommands");
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const witnessRecords = releaseWitnesses();
  const guestHomeHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: graph.documents["doc-home"],
      graph,
      shell: graph.shells["shell-public"],
      renderShellChrome: true,
      audience: "anonymous",
      records: witnessRecords,
      previewMode: true,
    }),
  );
  assert.match(guestHomeHtml, /data-ef-collection-template="authored"/);
  assert.match(guestHomeHtml, /Brutus EV/);
  assert.match(guestHomeHtml, /In Stock/);
  assert.match(guestHomeHtml, /Sold Out/);
  assert.match(guestHomeHtml, /Status Unknown/);
  assert.equal(guestHomeHtml.includes("$49.99"), false);
  assert.equal(/href="https:\/\//i.test(guestHomeHtml), false);

  // Member sees formatted currency + $0.00 (Free)
  const memberHomeHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: graph.documents["doc-home"],
      graph,
      audience: "member",
      records: witnessRecords,
      previewMode: true,
    }),
  );
  assert.match(memberHomeHtml, /\$49\.99/);
  assert.match(memberHomeHtml, /\$0\.00 \(Free\)/);

  // Hiding the release_card "badge" slot via executeSetSlotOverride removes badges from rendered Home cards
  const hiddenBadge = executeSetSlotOverride(graph, {
    documentId: "doc-home",
    nodeId: "home-listings-item-template",
    slotName: "badge",
    mode: "blank",
  });
  assert.equal(hiddenBadge.ok, true);
  const noBadgeHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: hiddenBadge.graph.documents["doc-home"],
      graph: hiddenBadge.graph,
      audience: "anonymous",
      records: witnessRecords,
      previewMode: true,
    }),
  );
  assert.equal(noBadgeHtml.includes("Status Unknown"), false);
  assert.equal(noBadgeHtml.includes("Sold Out"), false);
});

test("History shows unknown availability independently of filter labels", async () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const witnessRecords = releaseWitnesses();
  // 3. History fallback collection witness treats undefined isAvailable as Status Unknown, never Sold Out
  const historyHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: graph.documents["doc-history"],
      graph,
      audience: "anonymous",
      records: [witnessRecords[2]],
      previewMode: true,
    }),
  );
  const badges = Array.from(historyHtml.matchAll(/<div[^>]*data-ef-stock-badge="true"[^>]*>([^<]*)<\/div>/g), m => m[1]);
  assert.deepEqual(badges, ["Status Unknown"]);
});

test("settings require manager access and guild context", async () => {
  const { buildSyntheticSandboxFixtures } = await import("../syntheticFixtures");
  // 4. Guarded server-settings fixture witness: guest blocked, missing guildId warned, manager+guildId enabled
  const fx = buildSyntheticSandboxFixtures()["synthetic-guarded-settings"];
  assert.ok(fx);
  const settingsDoc = fx.graph.documents["doc-server-settings"];
  const guestSettingsHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: settingsDoc,
      graph: fx.graph,
      audience: "anonymous",
      records: fx.sampleRecords,
      previewMode: true,
    }),
  );
  assert.match(guestSettingsHtml, /Access Restricted/);
  assert.equal(guestSettingsHtml.includes("Save server settings"), false);

  const missingCtxHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: settingsDoc,
      graph: fx.graph,
      audience: "manager",
      records: [],
      activeRecord: null,
      previewMode: true,
    }),
  );
  assert.match(missingCtxHtml, /Select server context/);

  const validMgrHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: settingsDoc,
      graph: fx.graph,
      audience: "manager",
      records: fx.sampleRecords,
      previewMode: true,
    }),
  );
  assert.match(validMgrHtml, /Guild 990000000000000099/);
  assert.match(validMgrHtml, /Save server settings/);

});

test("keyset cursor stays stable across newer inserts", async () => {
  // 5. Keyset cursor stability when a newer item is inserted above existing cursor
  const initialRows = [
    { id: "a", name: "Item A", detectedAt: 300 },
    { id: "b", name: "Item B", detectedAt: 200 },
    { id: "c", name: "Item C", detectedAt: 100 },
  ];
  const p1 = resolveCollectionView(
    initialRows,
    { providerId: "releases", limit: 2, sortKey: "detectedAt", sortDir: "desc" },
    "anonymous",
  );
  assert.deepEqual(
    p1.items.map((i) => i.id),
    ["a", "b"],
  );
  const withNewerInserted = [
    { id: "z-new", name: "Newest Drop", detectedAt: 500 },
    ...initialRows,
  ];
  const p2 = resolveCollectionView(
    withNewerInserted,
    { providerId: "releases", limit: 2, sortKey: "detectedAt", sortDir: "desc" },
    "anonymous",
    p1.nextCursor,
  );
  assert.deepEqual(
    p2.items.map((i) => i.id),
    ["c"],
  );
});

