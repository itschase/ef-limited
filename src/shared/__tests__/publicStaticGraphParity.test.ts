import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultPresentationConfig, normalizeSitePagesConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";

const extra = {
  id: "fixture-note", kind: "text" as const, after: "start", enabled: true,
  title: "Fixture context", body: "First paragraph.\n\nSecond paragraph.",
  icon: "none" as const, buttonLabel: "", buttonUrl: "", alignment: "left" as const, style: "subtle" as const, spacing: "standard" as const,
};

test("About and Features active and independently saved snapshots migrate literal values without cross-contamination", () => {
  const active = createDefaultPresentationConfig();
  const saved = structuredClone(active);
  active.pages!.about = {
    ...active.pages!.about, heading: "Fixture active About", missionBody: "Line one.\n\nSecond  line.",
    sectionOrder: ["mission", "header"], extraSections: [extra], secondaryCtaUrl: "/history?q=fixture",
  };
  saved.pages!.about.heading = "Fixture independently saved About";
  saved.pages!.about.missionBody = "";
  active.pages!.features = {
    ...active.pages!.features, heading: "Fixture active Features",
    sectionOrder: ["header", "previews", "metadata_demo", "galleries", "archive_showcase"],
    sectionText: {
      ...active.pages!.features.sectionText,
      "features-text-2": "Fixture no current drops",
      "features-text-3": "",
      "features-text-4": "Fixture no archive",
      "features-text-5": "Fixture archive explanation",
      "features-text-10": "Fixture no badges",
      "features-text-15": "",
      "features-text-22": "Fixture archive ready",
      "features-text-23": "Fixture archive help",
    },
  };
  saved.pages!.features.heading = "Fixture independently saved Features";
  const activeBefore = structuredClone(active);
  const savedBefore = structuredClone(saved);
  const graphA = migratePresentationToGraph(active);
  const graphB = migratePresentationToGraph(saved);
  assert.deepEqual(active, activeBefore);
  assert.deepEqual(saved, savedBefore);

  const about = graphA.documents["doc-about"];
  assert.deepEqual(about.rootNodeIds.slice(0, 3), ["about-extra-fixture-note", "about-mission", "about-header"]);
  assert.equal(about.nodes["about-header"].props.text, "Fixture active About");
  assert.equal(about.nodes["about-mission"].props.body, "Line one.\n\nSecond  line.");
  assert.equal(about.nodes["about-cta-secondary"].props.href, "/history?q=fixture");
  assert.equal(graphB.documents["doc-about"].nodes["about-header"].props.text, "Fixture independently saved About");
  assert.equal(graphB.documents["doc-about"].nodes["about-mission"].props.body, "");
  assert.deepEqual(about.nodes["about-extra-fixture-note"].props.legacySection, extra);

  const features = graphA.documents["doc-features"];
  assert.deepEqual(features.rootNodeIds, ["features-header", "features-previews", "features-metadata_demo", "features-galleries", "features-archive_showcase"]);
  assert.equal(features.nodes["features-header"].props.text, "Fixture active Features");
  assert.equal(graphB.documents["doc-features"].nodes["features-header"].props.text, "Fixture independently saved Features");
  assert.equal(features.nodes["features-header-secondary"].props.href, "#discord-showcase");
  const preview = features.nodes["features-previews"];
  assert.equal(preview.props.anchorId, "discord-showcase");
  assert.equal(preview.props.inStockEmptyHeading, "Fixture no current drops");
  assert.equal(preview.props.inStockEmptyBody, "");
  assert.equal(preview.props.soldOutEmptyHeading, "Fixture no archive");
  assert.equal(preview.props.soldOutEmptyBody, "Fixture archive explanation");
  assert.equal(preview.binding?.providerId, "features_examples");
  assert.equal(preview.action, undefined);
  assert.equal(features.nodes["features-metadata_demo"].props.noFeatureBadgesText, "Fixture no badges");
  assert.equal(features.nodes["features-galleries"].props.emptyBody, "");
  assert.equal(features.nodes["features-archive_showcase"].props.emptyHeading, "Fixture archive ready");
  assert.equal(features.nodes["features-archive_showcase"].props.emptyBody, "Fixture archive help");
});

test("explicitly blank built-in order preserves only authored extras and applicable About creator", () => {
  const bundle = createDefaultPresentationConfig();
  bundle.pages = normalizeSitePagesConfig({
    ...bundle.pages!,
    about: { ...bundle.pages!.about, initializedBlank: true, sectionOrder: [], extraSections: [extra] },
    features: { ...bundle.pages!.features, initializedBlank: true, sectionOrder: [], extraSections: [extra] },
    site: { ...bundle.pages!.site, showCreatorContact: true },
  });
  const graph = migratePresentationToGraph(bundle);
  assert.equal(graph.routes["route-about"].initializedBlank, true);
  assert.equal(graph.routes["route-features"].initializedBlank, true);
  assert.deepEqual(graph.documents["doc-about"].rootNodeIds, ["about-extra-fixture-note", "about-creator-credit"]);
  assert.deepEqual(graph.documents["doc-features"].rootNodeIds, ["features-extra-fixture-note"]);
  assert.equal(graph.documents["doc-about"].nodes["about-header"], undefined);
  assert.equal(graph.documents["doc-features"].nodes["features-previews"], undefined);
  bundle.pages.site.showCreatorContact = false;
  assert.deepEqual(migratePresentationToGraph(bundle).documents["doc-about"].rootNodeIds, ["about-extra-fixture-note"]);
});

test("ordinary empty legacy order still resolves the native defaults", () => {
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.about.initializedBlank = false;
  bundle.pages!.features.initializedBlank = false;
  bundle.pages!.about.sectionOrder = [];
  bundle.pages!.features.sectionOrder = [];
  const graph = migratePresentationToGraph(bundle);
  assert.ok(graph.documents["doc-about"].rootNodeIds.includes("about-header"));
  assert.ok(graph.documents["doc-features"].rootNodeIds.includes("features-header"));
});

test("About architecture and disclaimer preserve grouped order, semantic heading and visibility independently", () => {
  const bundle = createDefaultPresentationConfig();
  const about = bundle.pages!.about;
  about.sectionOrder = ["architecture_disclaimer", "mission"];
  about.showArchitecture = true;
  about.showDisclaimer = true;
  about.architectureHeading = "Fixture architecture";
  about.disclaimerHeading = "Fixture disclaimer";
  about.disclaimerBody = "Fixture first line.\nSecond line.";
  const render = () => migratePresentationToGraph(bundle).documents["doc-about"];
  const doc = render();
  assert.deepEqual(doc.rootNodeIds.slice(0, 2), ["about-architecture-disclaimer", "about-mission"]);
  assert.equal(doc.nodes["about-architecture"].parentId, "about-architecture-disclaimer");
  assert.equal(doc.nodes["about-disclaimer"].parentId, "about-architecture-disclaimer");
  assert.ok(doc.nodes["about-architecture"].order < doc.nodes["about-disclaimer"].order);
  assert.equal(doc.nodes["about-disclaimer"].props.body, "Fixture first line.\nSecond line.");
  about.showArchitecture = false;
  const single = render();
  assert.equal(single.nodes["about-architecture-disclaimer"].props.columns, 1);
  assert.equal(single.nodes["about-architecture"], undefined);
  assert.equal(single.nodes["about-disclaimer"].props.heading, "Fixture disclaimer");
  about.showDisclaimer = false;
  assert.equal(render().nodes["about-architecture-disclaimer"], undefined);
});
