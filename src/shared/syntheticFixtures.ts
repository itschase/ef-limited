import { migratePresentationToGraph } from "./graphMigration";
import type { SiteGraphDocument } from "./pageGraph";
import { createDefaultPresentationConfig } from "./presentation";

export interface SyntheticFixtureSpec {
  id: string;
  label: string;
  description: string;
  purpose: string;
  isSyntheticFixture: true;
  graph: SiteGraphDocument;
  sampleRecords?: Array<{
    id: string;
    guildId?: string;
    name: string;
    description: string;
    isAvailable: boolean;
    detectedAt: number;
    lastVerifiedAt: number;
    soldOutAt: number | null;
    images: string[];
    price?: number;
  }>;
}

const FIXED_TIME = 1796000000000;

export function buildSyntheticSandboxFixtures(): Record<string, SyntheticFixtureSpec> {
  // 1. Explicit Blank Route & Zero Resurrection Fixture (A01, A06, G01)
  const blankGraph = migratePresentationToGraph({
    ...createDefaultPresentationConfig(),
    pages: {
      ...createDefaultPresentationConfig().pages!,
      home: {
        ...createDefaultPresentationConfig().pages!.home,
        sectionOrder: [],
        primaryCtaLabel: "",
        extraSections: [],
      },
    },
  });
  blankGraph.isSyntheticSandbox = true;

  // 2. Six-Drop Campaign Home Layout + Curated Pins (D06, G01)
  const sixDropGraph = migratePresentationToGraph(createDefaultPresentationConfig());
  sixDropGraph.isSyntheticSandbox = true;
  const homeFeed = sixDropGraph.documents["doc-home"].nodes["home-listings-collection"];
  if (homeFeed) {
    homeFeed.props.itemLimit = 6;
    homeFeed.binding = {
      providerId: "releases",
      limit: 6,
      pinnedIds: ["990002", "990001"],
      sortKey: "detectedAt",
      sortDir: "desc",
      requiredAudience: "anonymous",
    };
  }
  sixDropGraph.curatedAnnotations["990002"] = {
    listingId: "990002",
    editorialBadge: "Featured Synthetic Campaign",
    ownerNote: "Pinned first in synthetic campaign demo without mutating live Watcher records.",
    attribution: "Studio Sandbox Fixture",
    updatedAt: FIXED_TIME,
  };

  // 3. Hostile Broken Theme & Removed Chrome Recovery Fixture (A26, G24, F25)
  const brokenThemeGraph = migratePresentationToGraph(createDefaultPresentationConfig());
  brokenThemeGraph.isSyntheticSandbox = true;
  brokenThemeGraph.routes["route-home"].shellId = "shell-blank";
  brokenThemeGraph.tokenSets["tokens-broken"] = {
    id: "tokens-broken",
    name: "Broken Contrast & Zero Opacity Stress Test",
    tokens: {
      "--ef-bg": "#000000",
      "--ef-surface": "#000000",
      "--ef-card": "#000000",
      "--ef-border": "#000000",
      "--ef-text": "#000000",
      "--ef-muted": "#000000",
      "--ef-radius": "0px",
    },
  };
  brokenThemeGraph.activeTokenSetId = "tokens-broken";

  // 4. Custom Authored 404 / 403 / 503 Error Documents + Aliases Fixture (G28, F19, A04)
  const errorDocsGraph = migratePresentationToGraph(createDefaultPresentationConfig());
  errorDocsGraph.isSyntheticSandbox = true;
  errorDocsGraph.errorVariants.not_found = {
    kind: "not_found",
    httpStatus: 404,
    heading: "Synthetic Custom 404 — Garage Door Closed",
    body: "This synthetic campaign slug does not exist in this sandbox test.",
    primaryActionLabel: "Return to Home",
    primaryActionHref: "/",
    documentId: "doc-error-not-found",
  };
  errorDocsGraph.errorVariants.denied = {
    kind: "denied",
    httpStatus: 403,
    heading: "Synthetic Custom 403 — Restricted Server Control",
    body: "This synthetic protected document requires Manage Server authorization.",
    primaryActionLabel: "Back to Safety",
    primaryActionHref: "/",
    documentId: "doc-error-denied",
  };

  // 5. Protected Guest vs Member Archive Projection Fixture (D16, D18, F04, G06)
  const sampleRecords = [
    {
      id: "990001",
      name: "Synthetic Interceptor Prototype",
      description: "First synthetic fixture release for pin-and-fill & guest redaction checks.",
      isAvailable: true,
      detectedAt: FIXED_TIME - 120_000,
      lastVerifiedAt: FIXED_TIME - 30_000,
      soldOutAt: null,
      images: ["/icon.webp"],
      price: 49.99,
    },
    {
      id: "990002",
      name: "Synthetic Apex Roadster",
      description: "Second synthetic release used to test pinned continuation order.",
      isAvailable: false,
      detectedAt: FIXED_TIME - 3_600_000,
      lastVerifiedAt: FIXED_TIME - 600_000,
      soldOutAt: FIXED_TIME - 1_200_000,
      images: ["/icon.webp"],
      price: 19.99,
    },
    {
      id: "990003",
      name: "Synthetic Zero-Price Promoted Vehicle",
      description: "Verifies 0 vs missing price distinction (C34/D12/D13).",
      isAvailable: false,
      detectedAt: FIXED_TIME - 7_200_000,
      lastVerifiedAt: FIXED_TIME - 1_800_000,
      soldOutAt: FIXED_TIME - 3_600_000,
      images: ["/icon.webp"],
      price: 0,
    },
  ];

  // 6. Guarded Server Settings Access & Context Witness Fixture (A14, D17, G12)
  const guardedSettingsGraph = migratePresentationToGraph(createDefaultPresentationConfig());
  guardedSettingsGraph.isSyntheticSandbox = true;
  const settingsRoute = guardedSettingsGraph.routes["route-server-settings"];
  if (settingsRoute) {
    guardedSettingsGraph.routes = {
      "route-server-settings": {
        ...settingsRoute,
        order: 0,
        isSyntheticFixture: true,
      },
      "route-home": {
        ...guardedSettingsGraph.routes["route-home"],
        order: 1,
      },
    };
  }

  return {
    "synthetic-blank-home": {
      id: "synthetic-blank-home",
      label: "Blank Home (No Hero / Zero Resurrection)",
      description: "Proves empty sectionOrder & empty primary CTA remain blank without auto-resurrection (A01/A06).",
      purpose: "Test blank document & slot override fidelity",
      isSyntheticFixture: true,
      graph: blankGraph,
    },
    "synthetic-six-drops-home": {
      id: "synthetic-six-drops-home",
      label: "6-Vehicle Campaign + Pin-and-Fill",
      description: "Demonstrates configurable itemLimit=6, pinned canonical IDs, and curated owner annotations (D05/D06).",
      purpose: "Test Pin+Fill deduplication & custom collection limit",
      isSyntheticFixture: true,
      graph: sixDropGraph,
      sampleRecords,
    },
    "synthetic-hostile-broken-theme": {
      id: "synthetic-hostile-broken-theme",
      label: "Hostile Broken Theme + Blank Shell",
      description: "Removes public navbar/footer and sets unreadable tokens to verify isolated emergency recovery (A26/G24).",
      purpose: "Rehearse broken-shell recovery isolation",
      isSyntheticFixture: true,
      graph: brokenThemeGraph,
    },
    "synthetic-error-docs": {
      id: "synthetic-error-docs",
      label: "Authored 404 / 403 / 503 Error Docs",
      description: "Tests distinct authored error documents alongside real HTTP status preservation (G28/F19).",
      purpose: "Test custom error documents & access gating",
      isSyntheticFixture: true,
      graph: errorDocsGraph,
      sampleRecords,
    },
    "synthetic-guarded-settings": {
      id: "synthetic-guarded-settings",
      label: "Guarded Server Settings Witness",
      description: "Tests manager role gate, guildId context requirement, and inert settings preview (G12/D17).",
      purpose: "Test guildId and manager role guard without touching Discord",
      isSyntheticFixture: true,
      graph: guardedSettingsGraph,
      sampleRecords: [
        {
          id: "srv-99",
          guildId: "990000000000000099",
          name: "Synthetic Test Guild",
          description: "Isolated synthetic Discord guild context.",
          isAvailable: true,
          detectedAt: FIXED_TIME,
          lastVerifiedAt: FIXED_TIME,
          soldOutAt: null,
          images: ["/icon.webp"],
        },
      ],
    },
  };
}
