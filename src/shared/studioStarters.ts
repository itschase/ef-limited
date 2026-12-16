import type { GraphNode, RouteManifestEntry, SiteGraphDocument } from "./pageGraph";
import { BUILTIN_FIXED_PATHS, isReservedSystemPath, normalizeRoutePath } from "./pageGraphValidation";

export type StudioStarterTemplateId = "blank" | "release-showcase" | "faq-info";

export interface StudioStarterTemplateMeta {
  id: StudioStarterTemplateId;
  label: string;
  description: string;
  defaultTitle: string;
  defaultPathHint: string;
}

export const STUDIO_STARTER_TEMPLATES: StudioStarterTemplateMeta[] = [
  {
    id: "blank",
    label: "Blank page (0 elements)",
    description: "Starts completely empty so you can compose sections, grids, text, and live collections from scratch.",
    defaultTitle: "Blank Page",
    defaultPathHint: "/pages/new-page",
  },
  {
    id: "release-showcase",
    label: "Starter: Limited Drop Showcase",
    description: "Editable hero header, CTA button, and bound release collection with a customizable card template slot.",
    defaultTitle: "Limited Showcase",
    defaultPathHint: "/showcase/spring-drop",
  },
  {
    id: "faq-info",
    label: "Starter: Info & FAQ Grid",
    description: "Two-column overview grid, collapsible FAQ sections, and action callout ready for customization.",
    defaultTitle: "Guide & FAQ",
    defaultPathHint: "/pages/guide-faq",
  },
];

export function isValidCustomPagePath(path: string): boolean {
  const normalized = normalizeRoutePath(path);
  return /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(normalized) &&
    normalized.length >= 2 && normalized.length <= 160 &&
    !BUILTIN_FIXED_PATHS.includes(normalized) &&
    !isReservedSystemPath(normalized) &&
    !/^\/(?:history|dashboard|_errors|assets)(?:\/|$)/.test(normalized) &&
    normalized !== "/pages";
}

export function parseCustomRouteCreationInput(
  rawInput: string,
  routes: Record<string, RouteManifestEntry>,
): { ok: true; path: string; slug: string } | { ok: false; error: string } {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) {
    return { ok: false, error: "Enter a slug (e.g. spring-drop) or nested path (e.g. /showcase/spring-drop)." };
  }
  const candidate = trimmed.startsWith("/") ? trimmed : `/pages/${trimmed}`;
  const path = normalizeRoutePath(candidate);
  if (!isValidCustomPagePath(path)) {
    return {
      ok: false,
      error: "Use lowercase letters, numbers, hyphens, and optional nested slashes (e.g. /showcase/spring-drop).",
    };
  }
  const conflict = Object.values(routes).some((route) =>
    [route.path, ...(route.aliases ?? [])].some((value) => normalizeRoutePath(value) === path),
  );
  if (conflict) {
    return { ok: false, error: "That path is already used by an existing route or redirect." };
  }
  const slug = path.split("/").filter(Boolean).at(-1) || "custom-page";
  return { ok: true, path, slug };
}

export function buildCustomPageNodesFromStarter(
  templateId: StudioStarterTemplateId,
  idPrefix: string,
  title: string,
): {
  initializedBlank: boolean;
  rootNodeIds: string[];
  nodes: Record<string, GraphNode>;
} {
  if (templateId === "blank") {
    return { initializedBlank: true, rootNodeIds: [], nodes: {} };
  }

  const uid = (suffix: string) => `${idPrefix}-${suffix}`;

  if (templateId === "release-showcase") {
    const heroId = uid("hero-section");
    const heroTitleId = uid("hero-title");
    const heroBodyId = uid("hero-body");
    const heroCtaId = uid("hero-cta");
    const showcaseId = uid("releases-section");
    const showcaseHeadingId = uid("releases-heading");
    const collectionId = uid("releases-collection");
    const cardTemplateId = uid("release-card-tpl");
    const cardImgId = uid("release-card-img");
    const cardBadgeId = uid("release-card-badge");
    const cardTitleId = uid("release-card-title");
    const cardSummaryId = uid("release-card-summary");
    const cardBtnId = uid("release-card-btn");

    const nodes: Record<string, GraphNode> = {
      [heroId]: {
        id: heroId,
        kind: "section",
        name: "Showcase Hero",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored",
        props: {},
        styles: {
          padding: { blockStart: "2.5rem", blockEnd: "2rem", inlineStart: "1.5rem", inlineEnd: "1.5rem" },
          margin: { blockEnd: "1.5rem" },
          borderRadius: "12px",
          borderColor: "var(--ef-border)",
          borderWidth: "1px",
          backgroundLayers: [
            {
              id: "bg-hero",
              kind: "linear_gradient",
              angleDeg: 135,
              stops: [
                { color: "#18181b", offsetPct: 0 },
                { color: "#121215", offsetPct: 100 },
              ],
            },
          ],
        },
        originTag: "authored",
      },
      [heroTitleId]: {
        id: heroTitleId,
        kind: "heading",
        name: "Hero Title",
        parentId: heroId,
        slotName: "default",
        order: 0,
        disposition: "authored",
        headingLevel: 1,
        props: { text: title || "Limited Showcase" },
        styles: {
          fontSize: "2rem",
          fontWeight: "600",
          margin: { blockEnd: "0.75rem" },
          color: "#fafafa",
        },
        originTag: "authored",
      },
      [heroBodyId]: {
        id: heroBodyId,
        kind: "text",
        name: "Hero Description",
        parentId: heroId,
        slotName: "default",
        order: 1,
        disposition: "authored",
        props: {
          text: "Curated vehicle releases tracked directly by Everfall Limited Watcher. Edit text, styles, or filters in Studio.",
        },
        styles: {
          color: "#a1a1aa",
          fontSize: "0.95rem",
          lineHeight: "1.6",
          maxInlineSize: "62ch",
          margin: { blockEnd: "1.25rem" },
        },
        originTag: "authored",
      },
      [heroCtaId]: {
        id: heroCtaId,
        kind: "button",
        name: "Browse History CTA",
        parentId: heroId,
        slotName: "default",
        order: 2,
        disposition: "authored",
        props: { label: "Browse Full History" },
        action: { actionId: "navigate", label: "Browse Full History", target: "/history", requiredContext: "none", minimumAudience: "anonymous" },
        styles: {
          backgroundLayers: [{ id: "btn-bg", kind: "solid", color: "#fafafa" }],
          color: "#09090b",
          borderRadius: "8px",
          padding: { blockStart: "0.55rem", blockEnd: "0.55rem", inlineStart: "1rem", inlineEnd: "1rem" },
          fontSize: "0.875rem",
          fontWeight: "600",
        },
        originTag: "authored",
      },
      [showcaseId]: {
        id: showcaseId,
        kind: "section",
        name: "Tracked Releases Section",
        parentId: null,
        slotName: "root",
        order: 1,
        disposition: "authored",
        props: {},
        styles: {
          padding: { blockStart: "1rem", blockEnd: "2.5rem" },
        },
        originTag: "authored",
      },
      [showcaseHeadingId]: {
        id: showcaseHeadingId,
        kind: "heading",
        name: "Collection Heading",
        parentId: showcaseId,
        slotName: "default",
        order: 0,
        disposition: "authored",
        headingLevel: 2,
        props: { text: "Tracked Limited Vehicles" },
        styles: {
          fontSize: "1.25rem",
          fontWeight: "600",
          margin: { blockEnd: "1rem" },
          color: "#fafafa",
        },
        originTag: "authored",
      },
      [collectionId]: {
        id: collectionId,
        kind: "collection",
        name: "Release Showcase Feed",
        parentId: showcaseId,
        slotName: "default",
        order: 1,
        disposition: "authored",
        props: { itemLimit: 6, emptyText: "No limited drops match the current filter." },
        binding: {
          providerId: "releases",
          limit: 6,
          sortKey: "detectedAt",
          sortDir: "desc",
          requiredAudience: "anonymous",
        },
        styles: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "1.25rem",
          alignItems: "stretch",
        },
        originTag: "authored",
      },
      [cardTemplateId]: {
        id: cardTemplateId,
        kind: "release_card",
        name: "Release Card Template",
        parentId: collectionId,
        slotName: "itemTemplate",
        order: 0,
        disposition: "authored",
        props: { title: "Vehicle Drop" },
        styles: {
          display: "flex",
          flexDirection: "column",
          justifyContent: "between",
          backgroundLayers: [{ id: "card-bg", kind: "solid", color: "#121215" }],
          borderColor: "#27272a",
          borderWidth: "1px",
          borderRadius: "12px",
          padding: { blockStart: "1rem", blockEnd: "1rem", inlineStart: "1rem", inlineEnd: "1rem" },
          gap: "0.75rem",
        },
        originTag: "authored",
      },
      [cardImgId]: {
        id: cardImgId,
        kind: "image",
        name: "Card Artwork",
        parentId: cardTemplateId,
        slotName: "default",
        order: 0,
        disposition: "authored",
        props: { useVehicleNameAsAlt: true },
        binding: {
          providerId: "releases",
          fieldPath: "imageUrl",
          rowScopeName: "item",
          requiredAudience: "anonymous",
        },
        styles: {
          aspectRatio: "16/10",
          objectFit: "cover",
          objectPosition: "50% 50%",
          borderWidth: "0px",
          borderRadius: "8px",
          overflow: "hidden",
        },
        originTag: "authored",
      },
      [cardBadgeId]: {
        id: cardBadgeId,
        kind: "badge",
        name: "Availability Badge",
        parentId: cardTemplateId,
        slotName: "default",
        order: 1,
        disposition: "authored",
        props: { badgeText: "In Stock" },
        binding: {
          providerId: "releases",
          fieldPath: "isAvailable",
          rowScopeName: "item",
          requiredAudience: "anonymous",
        },
        originTag: "authored",
      },
      [cardTitleId]: {
        id: cardTitleId,
        kind: "heading",
        name: "Vehicle Name",
        parentId: cardTemplateId,
        slotName: "default",
        order: 2,
        disposition: "authored",
        headingLevel: 3,
        props: { text: "Limited Vehicle" },
        binding: {
          providerId: "releases",
          fieldPath: "title",
          rowScopeName: "item",
          requiredAudience: "anonymous",
        },
        styles: {
          fontSize: "1.05rem",
          fontWeight: "600",
          color: "#fafafa",
        },
        originTag: "authored",
      },
      [cardSummaryId]: {
        id: cardSummaryId,
        kind: "text",
        name: "Drop Details",
        parentId: cardTemplateId,
        slotName: "default",
        order: 3,
        disposition: "authored",
        props: { text: "Release timing details" },
        binding: {
          providerId: "releases",
          fieldPath: "detectedAt",
          rowScopeName: "item",
          requiredAudience: "anonymous",
        },
        styles: {
          fontSize: "0.85rem",
          color: "#a1a1aa",
        },
        originTag: "authored",
      },
      [cardBtnId]: {
        id: cardBtnId,
        kind: "button",
        name: "Inspect Card Action",
        parentId: cardTemplateId,
        slotName: "default",
        order: 4,
        disposition: "authored",
        props: { label: "View Details" },
        action: { actionId: "navigate", label: "View Details", target: "/history", requiredContext: "none", minimumAudience: "anonymous" },
        styles: {
          margin: { blockStart: "auto" },
          borderRadius: "8px",
          borderColor: "#27272a",
          borderWidth: "1px",
          padding: { blockStart: "0.5rem", blockEnd: "0.5rem", inlineStart: "0.85rem", inlineEnd: "0.85rem" },
          fontSize: "0.825rem",
        },
        originTag: "authored",
      },
    };

    return {
      initializedBlank: false,
      rootNodeIds: [heroId, showcaseId],
      nodes,
    };
  }

  // faq-info starter
  const introId = uid("intro-section");
  const introHeadingId = uid("intro-heading");
  const introTextId = uid("intro-text");
  const gridId = uid("highlights-grid");
  const cardAId = uid("card-coverage");
  const cardATitleId = uid("card-coverage-title");
  const cardABodyId = uid("card-coverage-body");
  const cardBId = uid("card-alerts");
  const cardBTitleId = uid("card-alerts-title");
  const cardBBodyId = uid("card-alerts-body");
  const faqSectionId = uid("faq-section");
  const faqHeadingId = uid("faq-heading");
  const faqOneId = uid("faq-item-1");
  const faqTwoId = uid("faq-item-2");

  const nodes: Record<string, GraphNode> = {
    [introId]: {
      id: introId,
      kind: "section",
      name: "Page Header",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "authored",
      props: {},
      styles: {
        padding: { blockStart: "2rem", blockEnd: "1.5rem" },
      },
      originTag: "authored",
    },
    [introHeadingId]: {
      id: introHeadingId,
      kind: "heading",
      name: "Main Heading",
      parentId: introId,
      slotName: "default",
      order: 0,
      disposition: "authored",
      headingLevel: 1,
      props: { text: title || "Guide & FAQ" },
      styles: {
        fontSize: "2rem",
        fontWeight: "600",
        margin: { blockEnd: "0.75rem" },
        color: "#fafafa",
      },
      originTag: "authored",
    },
    [introTextId]: {
      id: introTextId,
      kind: "text",
      name: "Subtitle",
      parentId: introId,
      slotName: "default",
      order: 1,
      disposition: "authored",
      props: {
        text: "Everything members need to know about stock alerts, release history, and server alerts.",
      },
      styles: {
        fontSize: "0.95rem",
        color: "#a1a1aa",
        maxInlineSize: "64ch",
      },
      originTag: "authored",
    },
    [gridId]: {
      id: gridId,
      kind: "grid",
      name: "Highlights Grid",
      parentId: null,
      slotName: "root",
      order: 1,
      disposition: "authored",
      props: {},
      styles: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        gap: "1.25rem",
        alignItems: "stretch",
        margin: { blockEnd: "2rem" },
      },
      originTag: "authored",
    },
    [cardAId]: {
      id: cardAId,
      kind: "container",
      name: "Highlight Card 1",
      parentId: gridId,
      slotName: "default",
      order: 0,
      disposition: "authored",
      props: {},
      styles: {
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        padding: { blockStart: "1.25rem", blockEnd: "1.25rem", inlineStart: "1.25rem", inlineEnd: "1.25rem" },
        backgroundLayers: [{ id: "card-a-bg", kind: "solid", color: "#121215" }],
        borderColor: "#27272a",
        borderWidth: "1px",
        borderRadius: "12px",
      },
      originTag: "authored",
    },
    [cardATitleId]: {
      id: cardATitleId,
      kind: "heading",
      name: "Card 1 Heading",
      parentId: cardAId,
      slotName: "default",
      order: 0,
      disposition: "authored",
      headingLevel: 2,
      props: { text: "Real-Time Stock Checks" },
      styles: { fontSize: "1.05rem", fontWeight: "600", color: "#fafafa" },
      originTag: "authored",
    },
    [cardABodyId]: {
      id: cardABodyId,
      kind: "text",
      name: "Card 1 Body",
      parentId: cardAId,
      slotName: "default",
      order: 1,
      disposition: "authored",
      props: { text: "Continuous monitoring catches stock drops and limited sales quickly." },
      styles: { fontSize: "0.875rem", color: "#a1a1aa", lineHeight: "1.55" },
      originTag: "authored",
    },
    [cardBId]: {
      id: cardBId,
      kind: "container",
      name: "Highlight Card 2",
      parentId: gridId,
      slotName: "default",
      order: 1,
      disposition: "authored",
      props: {},
      styles: {
        display: "flex",
        flexDirection: "column",
        gap: "0.5rem",
        padding: { blockStart: "1.25rem", blockEnd: "1.25rem", inlineStart: "1.25rem", inlineEnd: "1.25rem" },
        backgroundLayers: [{ id: "card-b-bg", kind: "solid", color: "#121215" }],
        borderColor: "#27272a",
        borderWidth: "1px",
        borderRadius: "12px",
      },
      originTag: "authored",
    },
    [cardBTitleId]: {
      id: cardBTitleId,
      kind: "heading",
      name: "Card 2 Heading",
      parentId: cardBId,
      slotName: "default",
      order: 0,
      disposition: "authored",
      headingLevel: 2,
      props: { text: "Role-Scoped Alerts" },
      styles: { fontSize: "1.05rem", fontWeight: "600", color: "#fafafa" },
      originTag: "authored",
    },
    [cardBBodyId]: {
      id: cardBBodyId,
      kind: "text",
      name: "Card 2 Body",
      parentId: cardBId,
      slotName: "default",
      order: 1,
      disposition: "authored",
      props: { text: "Server admins choose their exact Discord channel, mention role, and alert mode." },
      styles: { fontSize: "0.875rem", color: "#a1a1aa", lineHeight: "1.55" },
      originTag: "authored",
    },
    [faqSectionId]: {
      id: faqSectionId,
      kind: "section",
      name: "Questions Section",
      parentId: null,
      slotName: "root",
      order: 2,
      disposition: "authored",
      props: {},
      styles: {
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
        padding: { blockEnd: "2.5rem" },
      },
      originTag: "authored",
    },
    [faqHeadingId]: {
      id: faqHeadingId,
      kind: "heading",
      name: "FAQ Heading",
      parentId: faqSectionId,
      slotName: "default",
      order: 0,
      disposition: "authored",
      headingLevel: 2,
      props: { text: "Frequently Asked Questions" },
      styles: { fontSize: "1.25rem", fontWeight: "600", color: "#fafafa", margin: { blockEnd: "0.5rem" } },
      originTag: "authored",
    },
    [faqOneId]: {
      id: faqOneId,
      kind: "disclosure",
      name: "FAQ Item 1",
      parentId: faqSectionId,
      slotName: "default",
      order: 1,
      disposition: "authored",
      props: {
        triggerLabel: "How fast are alerts dispatched?",
        body: "Watcher checks the store automatically on schedule and sends configured Discord notifications as soon as a limited drop appears.",
        defaultOpen: true,
      },
      originTag: "authored",
    },
    [faqTwoId]: {
      id: faqTwoId,
      kind: "disclosure",
      name: "FAQ Item 2",
      parentId: faqSectionId,
      slotName: "default",
      order: 2,
      disposition: "authored",
      props: {
        triggerLabel: "Can we configure alerts per server?",
        body: "Yes. Server administrators can configure target channels, role pings, and test mode independently in Server Manager.",
        defaultOpen: false,
      },
      originTag: "authored",
    },
  };

  return {
    initializedBlank: false,
    rootNodeIds: [introId, gridId, faqSectionId],
    nodes,
  };
}
