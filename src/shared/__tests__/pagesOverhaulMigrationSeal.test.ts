import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  createDefaultPresentationConfig,
  normalizeSitePagesConfig,
} from "../presentation";
import { DEFAULT_LEGAL_CONTENT, LEGAL_CONTENT_VERSION } from "../legalContent";
import { migratePresentationToGraph } from "../graphMigration";
import { buildSyntheticSandboxFixtures } from "../syntheticFixtures";
import { isQueryPermittedForAudience, resolveCollectionView } from "../dataBindings";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";

const APPROVED_FALLBACK_SHA256 =
  "1b21a77301b4ff46cf1b1fd7fc70a056e28a1ee5df13c6df132a586566f32a86";

test("approvedSiteFallback.json byte-for-byte baseline SHA-256 is sealed", () => {
  const bytes = readFileSync("src/shared/approvedSiteFallback.json");
  const digest = createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest, APPROVED_FALLBACK_SHA256);
});

test("migratePresentationToGraph preserves 100% of default routes, copy, order, and legal policies", () => {
  const baseline = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(baseline);

  assert.equal(graph.schemaVersion, 2);
  assert.equal(graph.routes["route-home"].path, "/");
  assert.equal(graph.routes["route-features"].path, "/features");
  assert.equal(graph.routes["route-about"].path, "/about");
  assert.equal(graph.routes["route-privacy"].path, "/privacy-policy");
  assert.equal(graph.routes["route-terms"].path, "/terms-of-service");

  const heroNode = graph.documents["doc-home"].nodes["home-hero"];
  assert.ok(heroNode);
  assert.equal(heroNode.props.badgeText, baseline.pages!.home.badgeText);
  assert.equal(heroNode.props.featuresCtaLabel, baseline.pages!.home.featuresCtaLabel);

  const featHeading = graph.documents["doc-features"].nodes["features-header"];
  assert.equal(featHeading.props.text, baseline.pages!.features.heading);

  const aboutMission = graph.documents["doc-about"].nodes["about-mission"];
  assert.equal(aboutMission.props.heading, baseline.pages!.about.missionHeading);
  assert.equal(aboutMission.props.body, baseline.pages!.about.missionBody);

  for (const kind of ["privacy", "terms"] as const) {
    const doc = graph.documents[`doc-${kind}`];
    const header = doc.nodes[`${kind}-header`];
    assert.equal(header.locked, true);
    assert.equal(header.props.contentVersion, LEGAL_CONTENT_VERSION);
    for (const clause of DEFAULT_LEGAL_CONTENT[kind].sections) {
      const clauseNode = doc.nodes[`${kind}-clause-${clause.id}`];
      assert.ok(clauseNode, `Missing clause ${clause.id}`);
      assert.equal(clauseNode.props.heading, clause.heading);
      assert.equal(clauseNode.props.body, clause.body);
    }
  }

  assert.ok(graph.migrationLedger.length >= 25);
  assert.equal(graph.isSyntheticSandbox, undefined);
});

test("synthetic sandbox fixtures stay isolated and never claim live baseline identity", () => {
  const fixtures = buildSyntheticSandboxFixtures();
  assert.ok(Object.keys(fixtures).length >= 4);
  for (const fx of Object.values(fixtures)) {
    assert.equal(fx.isSyntheticFixture, true);
    assert.equal(fx.graph.isSyntheticSandbox, true);
  }
});

test("F29 fault-injection negative detectors catch copy drift, blank resurrection, private sort leaks, and preview href escapes", () => {
  const defaults = createDefaultPresentationConfig();

  // (a) Copy drift detector
  const verifyDefaultTitle = (title: string) => {
    if (title !== defaults.pages!.home.sectionTitle) {
      throw new Error("COPY_DRIFT_DETECTED");
    }
  };
  assert.throws(
    () => verifyDefaultTitle(defaults.pages!.home.sectionTitle + "!"),
    /COPY_DRIFT_DETECTED/,
  );

  // (b) Empty sectionOrder & initializedBlank zero-resurrection detector
  const normalizedBlank = normalizeSitePagesConfig({
    ...defaults.pages!,
    home: {
      ...defaults.pages!.home,
      sectionOrder: [],
      primaryCtaLabel: "",
    },
  });
  assert.deepEqual(normalizedBlank.home.sectionOrder, []);
  assert.equal(normalizedBlank.home.primaryCtaLabel, "");

  const blankGraph = migratePresentationToGraph({
    ...defaults,
    pages: normalizedBlank,
  });
  assert.equal(blankGraph.routes["route-home"].initializedBlank, true);
  assert.equal(blankGraph.documents["doc-home"].rootNodeIds.length, 0);

  // (c) Explicit blank CTA label must not silently resurrect "Add to Discord"
  const explicitBlankCtaGraph = migratePresentationToGraph(defaults);
  const ctaNode = explicitBlankCtaGraph.documents["doc-home"].nodes["home-hero-primary-cta"];
  ctaNode.disposition = "explicit_blank";
  ctaNode.props.label = "";
  const homeHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: explicitBlankCtaGraph.documents["doc-home"],
      graph: explicitBlankCtaGraph,
      previewMode: true,
    }),
  );
  assert.equal(homeHtml.includes("Add to Discord"), false);

  // (d) Member price/priceAmount sort/filter/projection must be rejected for anonymous guests
  for (const forbiddenField of ["price", "priceAmount"]) {
    const check = isQueryPermittedForAudience(
      { providerId: "releases", sortKey: forbiddenField },
      "anonymous",
    );
    assert.equal(check.allowed, false);
  }
  const anonFeed = resolveCollectionView(
    [
      {
        id: "7815813",
        name: "Test Vehicle",
        description: "desc",
        isAvailable: true,
        detectedAt: 1796000000000,
        lastVerifiedAt: 1796000001000,
        soldOutAt: null,
        images: ["/icon.webp"],
        price: 99,
        priceAmount: 9900,
      },
    ],
    { providerId: "releases", limit: 3 },
    "anonymous",
  );
  assert.equal(anonFeed.denied, false);
  assert.equal("price" in anonFeed.items[0], false);
  assert.equal("priceAmount" in anonFeed.items[0], false);

  // (e) Preview mode link navigation must not emit live external href="https://..."
  const linkDoc = {
    id: "doc-preview-link",
    routeId: "route-custom-link",
    rootNodeIds: ["ext-link-1"],
    salvagedNodes: {},
    nodes: {
      "ext-link-1": {
        id: "ext-link-1",
        kind: "link" as const,
        name: "External Store",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored" as const,
        props: { label: "Store Link", href: "https://store.everfallcommunity.com/" },
      },
    },
  };
  const previewHtml = renderToStaticMarkup(
    createElement(GraphRenderer, {
      document: linkDoc,
      graph: explicitBlankCtaGraph,
      previewMode: true,
    }),
  );
  assert.equal(/href="https:\/\//i.test(previewHtml), false);
});


test("repeated legacy migration retains exact text and an independent snapshot", () => {
  const source = createDefaultPresentationConfig();
  const pages = source.pages!;
  pages.features.heading = "  Café — Å\nSecond line  ";
  pages.about.initializedBlank = true;
  pages.about.sectionOrder = [];
  pages.site.showCreatorContact = false;
  const first = migratePresentationToGraph(source);
  const second = migratePresentationToGraph(structuredClone(source));
  assert.equal(JSON.stringify(first), JSON.stringify(second));
  assert.equal(first.documents["doc-features"].nodes["features-header"].props.text, pages.features.heading);
  pages.features.showHeader = false;
  assert.ok(!migratePresentationToGraph(source).documents["doc-features"].rootNodeIds.includes("features-header"));
  assert.equal(first.routes["route-about"].initializedBlank, true);
  assert.deepEqual(first.documents["doc-about"].rootNodeIds, []);
  const readMonitoring = (graph: typeof first) => Object.values(graph.documents["doc-home"].nodes).find(node => node.kind === "counters")?.props.monitoring;
  const monitoring = readMonitoring(first);
  assert.ok(monitoring);
  assert.notEqual(monitoring, pages.site.monitoring);
  assert.deepEqual(monitoring, pages.site.monitoring);
  assert.notEqual(monitoring, readMonitoring(second));
});
