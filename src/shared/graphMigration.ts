import {
  DEFAULT_HERO_CONFIG,
  DEFAULT_SITE_PAGES_CONFIG,
  type HeroConfig,
  type PresentationConfigBundle,
  type SitePagesConfig,
} from "./presentation";
import { DEFAULT_SITE_CONTENT } from "./siteContent";
import { DEFAULT_LEGAL_CONTENT, LEGAL_CONTENT_VERSION } from "./legalContent";
import { MONITOR_COPY, DEFAULT_WEBSITE_LINKS } from "./website";
import {
  deterministicDigest,
  type AudienceRole,
  type ComponentDefinition,
  type ErrorDocVariant,
  type GraphNode,
  type MigrationRouteLedgerEntry,
  type PageGraphDocument,
  type RouteFolder,
  type RouteManifestEntry,
  type ShellTemplate,
  type SiteGraphDocument,
  type StyleTokenSet,
} from "./pageGraph";

const SERVER_CONTROL_BASELINE = [
  {
    id: "srv-ctrl-channel",
    title: "Choose Your Notification Channel",
    description:
      "Select the text channel in your server where automated limited-vehicle announcements are sent.",
    icon: "send",
  },
  {
    id: "srv-ctrl-roles",
    title: "Target Role Mentions",
    description:
      "Choose pingable community roles for alerts, with built-in permission verification and clear remediation.",
    icon: "users",
  },
  {
    id: "srv-ctrl-reminders",
    title: "Scheduled Check Cadence",
    description:
      "Monitor checks are scheduled continuously while preserving historical listing records on any transient outage.",
    icon: "clock",
  },
  {
    id: "srv-ctrl-widget",
    title: "One-Click Persistent Status Widget",
    description:
      "Deploy a persistent live Discord board directly to any server channel from the dashboard or /widget command.",
    icon: "layout-panel-top",
  },
] as const;

function buildDefaultTokenSets(): Record<string, StyleTokenSet> {
  return {
    "tokens-zinc-dark": {
      id: "tokens-zinc-dark",
      name: "Everfall Zinc Dark (Canonical)",
      tokens: {
        "--ef-bg": "#09090B",
        "--ef-surface": "#121215",
        "--ef-card": "#18181B",
        "--ef-border": "#27272A",
        "--ef-text": "#FAFAFA",
        "--ef-muted": "#A1A1AA",
        "--ef-radius": "0.75rem",
        "--ef-measure": "65ch",
      },
    },
    "tokens-zinc-compact": {
      id: "tokens-zinc-compact",
      name: "Compact Editorial Surface",
      tokens: {
        "--ef-bg": "#09090B",
        "--ef-surface": "#121215",
        "--ef-card": "#18181B",
        "--ef-border": "#27272A",
        "--ef-text": "#FAFAFA",
        "--ef-muted": "#A1A1AA",
        "--ef-radius": "0.5rem",
        "--ef-measure": "58ch",
      },
    },
  };
}

function buildDefaultShells(site: SitePagesConfig["site"]): Record<string, ShellTemplate> {
  const headerLinks = site.navigation.filter((l) => l.placements.includes("header") && l.enabled);
  const footerLinks = site.navigation.filter((l) => l.placements.includes("footer") && l.enabled);

  const mkShellNavNode = (
    id: string,
    kind: GraphNode["kind"],
    name: string,
    order: number,
    slotName: string,
    props: Record<string, unknown>,
  ): GraphNode => ({
    id,
    kind,
    name,
    parentId: null,
    slotName,
    order,
    disposition: "authored",
    props,
    originTag: "migrated_legacy",
  });

  const publicNodes: Record<string, GraphNode> = {
    "shell-public-navbar": mkShellNavNode("shell-public-navbar", "navbar", "Public Header & Navigation", 0, "header", {
      brandTitle: "Everfall Limited Watcher",
      logoUrl: "/icon.webp",
      sticky: site.appearance.header === "sticky",
      navStyle: site.appearance.navigation,
      links: headerLinks,
    }),
    "shell-public-mobile-menu": mkShellNavNode("shell-public-mobile-menu", "mobile_menu", "Mobile Drawer Navigation", 1, "header", {
      triggerLabel: "Menu",
      restoreFocusToTrigger: true,
      links: headerLinks,
    }),
    "shell-public-account": mkShellNavNode("shell-public-account", "account_menu", "Account & Sign-In Control", 2, "header", {
      showAccountBanner: site.appearance.showAccountBanner,
      showAccountTag: site.appearance.showAccountTag,
      showAccountName: site.appearance.showAccountName,
      signInLabel: "Sign in",
    }),
    "shell-public-footer": mkShellNavNode("shell-public-footer", "footer", "Public Footer", 0, "footer", {
      brandTitle: "Everfall Limited Watcher",
      footerText: site.footerText,
      showCreatorFooter: site.showCreatorFooter,
      links: footerLinks,
    }),
  };

  const workspaceNodes: Record<string, GraphNode> = {
    "shell-workspace-sidebar": mkShellNavNode("shell-workspace-sidebar", "mobile_menu", "Signed-In Workspace Sidebar", 0, "header", {
      brandTitle: "Everfall Limited Watcher",
      navigation: site.navigation.filter((l) => l.placements.includes("sidebar") && l.enabled),
    }),
    "shell-workspace-account": mkShellNavNode("shell-workspace-account", "account_menu", "Workspace Account Menu", 1, "header", {
      showAccountBanner: site.appearance.showAccountBanner,
      showAccountTag: site.appearance.showAccountTag,
      showAccountName: site.appearance.showAccountName,
    }),
  };

  return {
    "shell-public": {
      id: "shell-public",
      name: "Public Site Shell",
      kind: "public",
      headerNodeIds: ["shell-public-navbar", "shell-public-mobile-menu", "shell-public-account"],
      footerNodeIds: ["shell-public-footer"],
      mobileNavMode: "drawer",
      stickyHeader: site.appearance.header === "sticky",
      navigationStyle: site.appearance.navigation,
      maxWidth: site.appearance.width,
      nodes: publicNodes,
    },
    "shell-workspace": {
      id: "shell-workspace",
      name: "Signed-In Workspace Shell",
      kind: "workspace",
      headerNodeIds: ["shell-workspace-sidebar", "shell-workspace-account"],
      footerNodeIds: [],
      mobileNavMode: "drawer",
      stickyHeader: true,
      navigationStyle: "links",
      maxWidth: "wide",
      nodes: workspaceNodes,
    },
    "shell-minimal": {
      id: "shell-minimal",
      name: "Minimal Standalone Shell",
      kind: "minimal",
      headerNodeIds: [],
      footerNodeIds: ["shell-public-footer"],
      mobileNavMode: "none",
      stickyHeader: false,
      navigationStyle: "links",
      maxWidth: "standard",
      nodes: {
        "shell-minimal-footer": structuredClone(publicNodes["shell-public-footer"]),
      },
    },
    "shell-blank": {
      id: "shell-blank",
      name: "Blank Shell (No Chrome)",
      kind: "blank",
      headerNodeIds: [],
      footerNodeIds: [],
      mobileNavMode: "none",
      stickyHeader: false,
      navigationStyle: "links",
      maxWidth: "full",
      nodes: {},
    },
  };
}

function buildBuiltinDefinitions(): Record<string, ComponentDefinition> {
  return {
    "def-release-card": {
      id: "def-release-card",
      version: 1,
      name: "Limited Release Card",
      description: "Reusable vehicle release card recipe with isolated media, status badge, metadata, and link slots.",
      category: "recipe",
      slots: [
        { name: "media", label: "Cover Media", allowedKinds: ["image", "asset_placeholder"], maxItems: 1 },
        { name: "badge", label: "Availability Badge", allowedKinds: ["badge"], maxItems: 2 },
        { name: "default", label: "Card Content", maxItems: 6 },
        { name: "metadata", label: "Metadata Rows", allowedKinds: ["field_binding", "metadata_pair"], maxItems: 4 },
        { name: "actions", label: "Card Link Actions", allowedKinds: ["link", "button"], maxItems: 2 },
      ],
      rootNodeIds: ["def-rc-root"],
      nodes: {
        "def-rc-root": {
          id: "def-rc-root",
          kind: "release_card",
          name: "Release Card Wrapper",
          parentId: null,
          slotName: "root",
          order: 0,
          disposition: "inherited",
          props: { showPriceForMembers: true },
          styles: { borderRadius: "0.75rem", padding: { blockStart: "1rem", blockEnd: "1rem", inlineStart: "1rem", inlineEnd: "1rem" } },
          originTag: "recipe",
        },
      },
      variantPresets: [
        { id: "compact", label: "Compact Card", styles: { padding: { blockStart: "0.75rem", blockEnd: "0.75rem", inlineStart: "0.75rem", inlineEnd: "0.75rem" } } },
        { id: "feature", label: "Featured Card", styles: { padding: { blockStart: "1.25rem", blockEnd: "1.25rem", inlineStart: "1.25rem", inlineEnd: "1.25rem" } } },
      ],
    },
    "def-creator-credit": {
      id: "def-creator-credit",
      version: 1,
      name: "Creator Attribution Block",
      description: "Decomposed creator credit card allowing separate layout/hiding of avatar Art, Bio, and Links.",
      category: "chrome",
      slots: [
        { name: "avatar", label: "Profile Artwork", maxItems: 1 },
        { name: "links", label: "Social Links", maxItems: 4 },
      ],
      rootNodeIds: ["def-cc-root"],
      nodes: {
        "def-cc-root": {
          id: "def-cc-root",
          kind: "creator_contact",
          name: "Creator Contact Card",
          parentId: null,
          slotName: "root",
          order: 0,
          disposition: "inherited",
          props: { showArtwork: true, showLinks: true },
          originTag: "recipe",
        },
      },
    },
  };
}

function buildErrorVariants(): Record<"not_found" | "unavailable" | "denied", ErrorDocVariant> {
  return {
    not_found: {
      kind: "not_found",
      httpStatus: 404,
      heading: "This page could not be found",
      body: "The address may have changed. Return to the homepage to find the right page.",
      primaryActionLabel: "Go to homepage",
      primaryActionHref: "/",
      documentId: "doc-error-not-found",
    },
    unavailable: {
      kind: "unavailable",
      httpStatus: 503,
      heading: "This page could not be loaded",
      body: "A connection or page update may have interrupted loading. Reload to try again; saved settings are unchanged.",
      primaryActionLabel: "Reload page",
      primaryActionHref: "",
      secondaryActionLabel: "Go to homepage",
      documentId: "doc-error-unavailable",
    },
    denied: {
      kind: "denied",
      httpStatus: 403,
      heading: "Access Restricted",
      body: "Sign in with an authorized account or server Manage Server permissions to open this surface.",
      primaryActionLabel: "Go to homepage",
      primaryActionHref: "/",
      secondaryActionLabel: "Sign in with Discord",
      documentId: "doc-error-denied",
    },
  };
}

function addNode(
  doc: PageGraphDocument,
  partial: Omit<GraphNode, "order" | "disposition"> & {
    order?: number;
    disposition?: GraphNode["disposition"];
  },
): string {
  const existingSiblings = Object.values(doc.nodes).filter(
    (n) => n.parentId === partial.parentId && n.slotName === partial.slotName,
  );
  const order = partial.order ?? existingSiblings.length;
  const node: GraphNode = {
    ...partial,
    order,
    disposition: partial.disposition ?? "authored",
  };
  doc.nodes[node.id] = node;
  if (node.parentId === null && node.slotName === "root" && !doc.rootNodeIds.includes(node.id)) {
    doc.rootNodeIds.push(node.id);
  }
  return node.id;
}

function buildEmptyDoc(id: string, routeId: string): PageGraphDocument {
  return { id, routeId, rootNodeIds: [], nodes: {}, salvagedNodes: {} };
}

function appendExtraSections(
  doc: PageGraphDocument,
  sections: SitePagesConfig["home"]["extraSections"],
  prefix: string,
) {
  for (const sec of sections || []) {
    if (!sec.enabled) continue;
    addNode(doc, {
      id: `${prefix}-extra-${sec.id}`,
      kind: sec.kind && sec.kind !== "text" ? "state_panel" : "section",
      name: sec.title || "Extra Section",
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      legacySourceKey: `extraSections.${sec.id}`,
      props: {
        legacySection: sec,
        heading: sec.title,
        body: sec.body,
        buttonLabel: sec.buttonLabel,
        buttonUrl: sec.buttonUrl,
      },
    });
  }
}

export function migratePresentationToGraph(
  rawBundle?: Partial<PresentationConfigBundle> | null,
): SiteGraphDocument {
  const pagesInput = rawBundle?.pages;
  const pages: SitePagesConfig = {
    site: pagesInput?.site ?? DEFAULT_SITE_CONTENT,
    home: pagesInput?.home ?? DEFAULT_SITE_PAGES_CONFIG.home,
    features: pagesInput?.features ?? DEFAULT_SITE_PAGES_CONFIG.features,
    about: pagesInput?.about ?? DEFAULT_SITE_PAGES_CONFIG.about,
    privacy: pagesInput?.privacy ?? DEFAULT_LEGAL_CONTENT.privacy,
    terms: pagesInput?.terms ?? DEFAULT_LEGAL_CONTENT.terms,
  };
  const hero: HeroConfig = rawBundle?.hero ?? DEFAULT_HERO_CONFIG;

  const folders: Record<string, RouteFolder> = {
    "folder-public": { id: "folder-public", name: "Public Website", parentFolderId: null, order: 0 },
    "folder-legal": { id: "folder-legal", name: "Legal Policies", parentFolderId: "folder-public", order: 1 },
    "folder-archive": { id: "folder-archive", name: "Archive & Releases", parentFolderId: null, order: 1 },
    "folder-member": { id: "folder-member", name: "Server Manager", parentFolderId: null, order: 2 },
    "folder-admin": { id: "folder-admin", name: "Administrator Surfaces", parentFolderId: null, order: 3 },
    "folder-errors": { id: "folder-errors", name: "Error & State Documents", parentFolderId: null, order: 4 },
  };

  const routes: Record<string, RouteManifestEntry> = {};
  const documents: Record<string, PageGraphDocument> = {};
  const ledger: MigrationRouteLedgerEntry[] = [];

  const registerRoute = (
    route: RouteManifestEntry,
    doc: PageGraphDocument,
    sourceOwner: string,
    discrepanciesResolved: string[],
  ) => {
    routes[route.id] = route;
    documents[doc.id] = doc;
    ledger.push({
      routeId: route.id,
      path: route.path,
      sourceOwner,
      atomCount: Object.keys(doc.nodes).length,
      preservedExactCopy: true,
      initializedBlank: Boolean(route.initializedBlank),
      discrepanciesResolved,
      digest: deterministicDigest(doc),
    });
  };

  // 1. HOME (/) - Explicit blank vs authored sectionOrder preserved WITHOUT resurrection (A01, A06, G01)
  const homeDoc = buildEmptyDoc("doc-home", "route-home");
  const homeSectionOrderRaw = pagesInput?.home?.sectionOrder;
  const homeInitializedBlank =
    Array.isArray(homeSectionOrderRaw) && homeSectionOrderRaw.length === 0;

  if (!homeInitializedBlank) {
    const orderList =
      Array.isArray(homeSectionOrderRaw) && homeSectionOrderRaw.length > 0
        ? homeSectionOrderRaw
        : DEFAULT_SITE_PAGES_CONFIG.home.sectionOrder || ["hero", "telemetry", "community", "listings", "features", "slash_commands"];

    for (const key of orderList) {
      if (key === "hero" && pages.home.showHero !== false) {
        const heroId = addNode(homeDoc, {
          id: "home-hero",
          kind: "hero_recipe",
          name: "Homepage Hero",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.hero",
          props: {
            badgeText: pages.home.badgeText,
            showHeroBadge: pages.home.showHeroBadge !== false,
            heroConfig: hero,
            primaryCtaLabel: pages.home.primaryCtaLabel ?? "",
            primaryCtaDisposition:
              pages.home.primaryCtaLabel === "" ? "explicit_blank" : "authored",
            primaryCtaUrl: pages.home.primaryCtaUrl ?? "",
            communityCtaUrl: pages.home.communityCtaUrl ?? "",
            featuresCtaLabel: pages.home.featuresCtaLabel,
            secondaryCtaUrl: pages.home.secondaryCtaUrl ?? "/history",
          },
        });
        addNode(homeDoc, {
          id: "home-hero-primary-cta",
          kind: "button",
          name: "Hero Primary CTA",
          parentId: heroId,
          slotName: "actions",
          originTag: "migrated_legacy",
          legacySourceKey: "home.primaryCtaLabel",
          disposition:
            pages.home.primaryCtaLabel === "" ? "explicit_blank" : "authored",
          props: {
            label: pages.home.primaryCtaLabel ?? "",
            href: pages.home.primaryCtaUrl ?? "",
          },
          action: {
            actionId: "navigate",
            label: pages.home.primaryCtaLabel ?? "",
            requiredContext: "none",
            minimumAudience: "anonymous",
          },
        });
      } else if (key === "telemetry" && pages.home.showTelemetry !== false) {
        addNode(homeDoc, {
          id: "home-telemetry",
          kind: "counters",
          name: "Store Monitoring Telemetry",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.telemetry",
          props: { monitoring: pages.site.monitoring },
          binding: {
            providerId: "monitoring_status",
            requiredAudience: "anonymous",
          },
        });
      } else if (key === "community" && pages.home.showCommunity !== false) {
        addNode(homeDoc, {
          id: "home-community",
          kind: "quote",
          name: "Community Discord Invitation",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.community",
          props: {
            communityCtaUrl: pages.home.communityCtaUrl ?? "",
            modalNotice: pages.home.sectionText?.["home.communityNotice"] ?? "",
          },
        });
      } else if (key === "listings" && pages.home.showListingsSection !== false) {
        const listSecId = addNode(homeDoc, {
          id: "home-listings-section",
          kind: "section",
          name: "Recent Limited Releases Showcase",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.listings",
          props: {
            sectionBadge: pages.home.sectionBadge,
            sectionTitle: pages.home.sectionTitle,
            sectionSubtitle: pages.home.sectionSubtitle,
            archiveEmptyTitle: pages.home.archiveEmptyTitle,
            archiveEmptyDescription: pages.home.archiveEmptyDescription,
            retryLabel: MONITOR_COPY.retry,
            retryingLabel: MONITOR_COPY.retrying,
            loadErrorText: MONITOR_COPY.loadError,
            refreshErrorText: MONITOR_COPY.refreshError,
          },
        });
        const feedId = addNode(homeDoc, {
          id: "home-listings-collection",
          kind: "collection",
          name: "Recent Vehicles Feed",
          parentId: listSecId,
          slotName: "default",
          originTag: "migrated_legacy",
          legacySourceKey: "home.listings.feed",
          props: { itemLimit: 3, showFilterTabs: true },
          binding: {
            providerId: "releases",
            limit: 3,
            sortKey: "detectedAt",
            sortDir: "desc",
            requiredAudience: "anonymous",
          },
        });
        const cardTemplateId = addNode(homeDoc, {
          id: "home-listings-item-template",
          kind: "release_card",
          name: "Release Card Template",
          parentId: feedId,
          slotName: "itemTemplate",
          definitionRef: { definitionId: "def-release-card", version: 1 },
          originTag: "migrated_legacy",
          legacySourceKey: "home.listings.card",
          props: { showPriceForMembers: true },
        });
        addNode(homeDoc, {
          id: "home-listings-card-media",
          kind: "image",
          name: "Card Cover Media",
          parentId: cardTemplateId,
          slotName: "media",
          originTag: "migrated_legacy",
          altText: "Vehicle drop preview",
          props: { placeholderLabel: "No preview image" },
          binding: {
            providerId: "releases",
            fieldPath: "coverUrl",
            requiredAudience: "anonymous",
          },
        });
        addNode(homeDoc, {
          id: "home-listings-card-badge",
          kind: "badge",
          name: "Availability Status Badge",
          parentId: cardTemplateId,
          slotName: "badge",
          originTag: "migrated_legacy",
          props: {},
          binding: {
            providerId: "releases",
            fieldPath: "isAvailable",
            requiredAudience: "anonymous",
          },
        });
        addNode(homeDoc, {
          id: "home-listings-card-title",
          kind: "heading",
          headingLevel: 3,
          name: "Vehicle Title",
          parentId: cardTemplateId,
          slotName: "default",
          originTag: "migrated_legacy",
          props: { text: "Vehicle Drop" },
          binding: {
            providerId: "releases",
            fieldPath: "name",
            requiredAudience: "anonymous",
          },
        });
        addNode(homeDoc, {
          id: "home-listings-card-desc",
          kind: "text",
          name: "Vehicle Summary",
          parentId: cardTemplateId,
          slotName: "default",
          originTag: "migrated_legacy",
          props: { text: "" },
          binding: {
            providerId: "releases",
            fieldPath: "description",
            requiredAudience: "anonymous",
          },
        });
        addNode(homeDoc, {
          id: "home-listings-card-price",
          kind: "field_binding",
          name: "Member Store Price",
          parentId: cardTemplateId,
          slotName: "metadata",
          visibleAudiences: ["member", "manager", "admin"],
          originTag: "migrated_legacy",
          props: { label: "Store Price" },
          binding: {
            providerId: "releases",
            fieldPath: "price",
            requiredAudience: "member",
            formatter: {
              kind: "currency",
              currency: "USD",
              zeroText: "$0.00 (Free)",
              omitWhenMissing: true,
            },
          },
        });
        addNode(homeDoc, {
          id: "home-listings-card-link",
          kind: "link",
          name: "View Vehicle Details",
          parentId: cardTemplateId,
          slotName: "actions",
          originTag: "migrated_legacy",
          props: {
            label: "View details",
            href: "/history",
            hrefTemplate: "/history/{id}",
          },
        });
      } else if (key === "features" && pages.home.showFeaturesSection !== false) {
        const featSec = addNode(homeDoc, {
          id: "home-features-section",
          kind: "grid",
          name: "Home Feature Highlights",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.featureCards",
          props: {
            columns: pages.home.featureColumns || 3,
            ctaLabel: pages.home.featuresCtaLabel,
          },
          styles: {
            display: "grid",
            gridTemplateColumns: `repeat(${pages.home.featureColumns || 3}, minmax(0, 1fr))`,
            gap: "1rem",
          },
        });
        for (const card of pages.home.featureCards || []) {
          if (card.enabled === false) continue;
          addNode(homeDoc, {
            id: `home-feature-${card.id}`,
            kind: "quote",
            name: card.title,
            parentId: featSec,
            slotName: "default",
            originTag: "migrated_legacy",
            legacySourceKey: `home.featureCards.${card.id}`,
            props: { title: card.title, description: card.description, icon: card.icon },
          });
        }
      } else if (key === "slash_commands" && pages.home.showSlashCommands !== false) {
        addNode(homeDoc, {
          id: "home-slash-commands",
          kind: "state_panel",
          name: "Bot Slash Commands Overview",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.slashCommands",
          props: { mode: "summary" },
        });
      }
    }
    appendExtraSections(homeDoc, pages.home.extraSections, "home");
  }

  registerRoute(
    {
      id: "route-home",
      slug: "",
      path: "/",
      aliases: [],
      locale: "en-US",
      folderId: "folder-public",
      order: 0,
      shellId: "shell-public",
      documentId: "doc-home",
      title: "Everfall Limited Watcher | Automated Everfall Store & Discord Drop Alerts",
      description: hero.secondaryDescription,
      robots: "index,follow",
      canonicalMode: "self",
      minAudience: "anonymous",
      enabled: true,
      builtInKey: "home",
      initializedBlank: homeInitializedBlank,
    },
    homeDoc,
    "src/shared/presentation.ts (home) + HomePageSections.tsx",
    [
      "Preserved empty sectionOrder without auto-resurrection (A01/A06)",
      "Replaced hardcoded .slice(0,3) with configurable binding.limit (D06/G01)",
      "Promoted explicit_blank CTA label without fallback resurrection (D13)",
    ],
  );

  // 2. FEATURES (/features) - A07, G02, D30
  const featuresDoc = buildEmptyDoc("doc-features", "route-features");
  const featOrderRaw = pagesInput?.features?.sectionOrder;
  const featBlank = Array.isArray(featOrderRaw) && featOrderRaw.length === 0;
  if (!featBlank) {
    addNode(featuresDoc, {
      id: "features-header",
      kind: "heading",
      headingLevel: 1,
      name: "Features Page Heading",
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      legacySourceKey: "features.heading",
      props: {
        badgeText: pages.features.badgeText,
        text: pages.features.heading,
        subheading: pages.features.subheading,
        primaryCtaLabel: pages.features.primaryCtaLabel,
        secondaryCtaLabel: pages.features.secondaryCtaLabel,
      },
    });
    if (pages.features.showPreviews !== false) {
      addNode(featuresDoc, {
        id: "features-previews",
        kind: "widget_preview",
        name: "Interactive Discord Output Previews",
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        legacySourceKey: "features.previews",
        props: {
          heading: pages.features.previewsHeading,
          subheading: pages.features.previewsSubheading,
          provenanceLabel: "Illustrative Example Data",
        },
        binding: { providerId: "features_examples", requiredAudience: "anonymous" },
      });
    }
    if (pages.features.showServerControls !== false) {
      const scGrid = addNode(featuresDoc, {
        id: "features-server-controls-grid",
        kind: "grid",
        name: "Server Controls Capabilities Grid",
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        legacySourceKey: "features.serverControls",
        props: { heading: "Per-Server Controls" },
        styles: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "1rem" },
      });
      for (const sc of SERVER_CONTROL_BASELINE) {
        addNode(featuresDoc, {
          id: `features-sc-${sc.id}`,
          kind: "quote",
          name: sc.title,
          parentId: scGrid,
          slotName: "default",
          originTag: "migrated_legacy",
          props: { ...sc },
        });
      }
    }
    if (pages.features.showCapabilities !== false) {
      const capGrid = addNode(featuresDoc, {
        id: "features-capabilities-grid",
        kind: "grid",
        name: pages.features.capabilitiesHeading,
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        legacySourceKey: "features.capabilities",
        props: {
          heading: pages.features.capabilitiesHeading,
          subheading: pages.features.capabilitiesSubheading,
          columns: pages.features.capabilitiesColumns || 3,
        },
      });
      for (const cap of pages.features.capabilities || []) {
        addNode(featuresDoc, {
          id: `features-cap-${cap.id}`,
          kind: "quote",
          name: cap.title,
          parentId: capGrid,
          slotName: "default",
          originTag: "migrated_legacy",
          props: { ...cap },
        });
      }
    }
    appendExtraSections(featuresDoc, pages.features.extraSections, "features");
  }
  registerRoute(
    {
      id: "route-features",
      slug: "features",
      path: "/features",
      aliases: [],
      locale: "en-US",
      folderId: "folder-public",
      order: 1,
      shellId: "shell-public",
      documentId: "doc-features",
      title: "Features | Everfall Limited Watcher",
      description: pages.features.subheading,
      robots: "index,follow",
      canonicalMode: "self",
      minAudience: "anonymous",
      enabled: true,
      builtInKey: "features",
      initializedBlank: featBlank,
    },
    featuresDoc,
    "src/shared/presentation.ts (features) + FeaturesPageSections.tsx",
    ["Promoted hardcoded SERVER_CONTROL_FEATURES into individually selectable nodes (A07/G02)"],
  );

  // 3. ABOUT (/about) - A08, A09, G03
  const aboutDoc = buildEmptyDoc("doc-about", "route-about");
  const aboutOrderRaw = pagesInput?.about?.sectionOrder;
  const aboutBlank = Array.isArray(aboutOrderRaw) && aboutOrderRaw.length === 0;
  if (!aboutBlank) {
    addNode(aboutDoc, {
      id: "about-header",
      kind: "heading",
      headingLevel: 1,
      name: "About Heading",
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      props: {
        badgeText: pages.about.badgeText,
        text: pages.about.heading,
        subheading: pages.about.subheading,
      },
    });
    addNode(aboutDoc, {
      id: "about-mission",
      kind: "rich_article",
      name: pages.about.missionHeading,
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      props: {
        heading: pages.about.missionHeading,
        body: pages.about.missionBody,
        icon: pages.about.missionIcon,
      },
    });
    addNode(aboutDoc, {
      id: "about-creator-credit",
      kind: "creator_contact",
      name: "Creator Attribution & Contact",
      parentId: null,
      slotName: "root",
      definitionRef: { definitionId: "def-creator-credit", version: 1 },
      originTag: "migrated_legacy",
      props: {
        heading: pages.site.creatorContactHeading,
        visible: pages.site.showCreatorContact,
        showArtwork: true,
        showLinks: true,
      },
    });
    appendExtraSections(aboutDoc, pages.about.extraSections, "about");
  }
  registerRoute(
    {
      id: "route-about",
      slug: "about",
      path: "/about",
      aliases: [],
      locale: "en-US",
      folderId: "folder-public",
      order: 2,
      shellId: "shell-public",
      documentId: "doc-about",
      title: "About | Everfall Limited Watcher",
      description: pages.about.subheading,
      robots: "index,follow",
      canonicalMode: "self",
      minAudience: "anonymous",
      enabled: true,
      builtInKey: "about",
      initializedBlank: aboutBlank,
    },
    aboutDoc,
    "src/shared/presentation.ts (about) + CreatorContactCard.tsx",
    ["Decomposed CreatorContactCard into slot-capable instance (A09/G03)"],
  );

  // 4. LEGAL (/privacy-policy & /terms-of-service) - A10, G07, G08, E29
  for (const kind of ["privacy", "terms"] as const) {
    const docData = pages[kind];
    const graphDoc = buildEmptyDoc(`doc-${kind}`, `route-${kind}`);
    if (docData.showHeader !== false) {
      addNode(graphDoc, {
        id: `${kind}-header`,
        kind: "heading",
        headingLevel: 1,
        name: `${kind === "privacy" ? "Privacy" : "Terms"} Document Header`,
        parentId: null,
        slotName: "root",
        locked: true,
        lockReason: `Legal policy heading (${LEGAL_CONTENT_VERSION}) is policy-governed.`,
        originTag: "migrated_legacy",
        props: {
          text: docData.heading,
          subheading: docData.subheading,
          operatorName: docData.operatorName,
          effectiveDate: docData.effectiveDate,
          contentVersion: docData.contentVersion ?? LEGAL_CONTENT_VERSION,
        },
      });
    }
    if (docData.showSections !== false) {
      for (const clause of docData.sections || []) {
        addNode(graphDoc, {
          id: `${kind}-clause-${clause.id}`,
          kind: "rich_article",
          name: clause.heading,
          parentId: null,
          slotName: "root",
          locked: Boolean(clause.locked),
          originTag: "migrated_legacy",
          props: { heading: clause.heading, body: clause.body },
        });
      }
    }
    if (docData.showContact !== false) {
      addNode(graphDoc, {
        id: `${kind}-contact`,
        kind: "creator_contact",
        name: "Policy Contact & Email Select Transport",
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        props: {
          heading: docData.contactHeading || pages.site.creatorContactHeading,
          email: docData.contactEmail,
          contactText: docData.contactText,
        },
        action: {
          actionId: "copy_contact_email",
          label: "Select support email",
          requiredContext: "none",
          minimumAudience: "anonymous",
        },
      });
    }
    registerRoute(
      {
        id: `route-${kind}`,
        slug: kind === "privacy" ? "privacy-policy" : "terms-of-service",
        path: kind === "privacy" ? "/privacy-policy" : "/terms-of-service",
        aliases: [],
        locale: "en-US",
        folderId: "folder-legal",
        order: kind === "privacy" ? 0 : 1,
        shellId: "shell-public",
        documentId: graphDoc.id,
        title: `${docData.heading} | Everfall Limited Watcher`,
        description: docData.subheading,
        robots: "index,follow",
        canonicalMode: "self",
        minAudience: "anonymous",
        enabled: true,
        builtInKey: kind,
      },
      graphDoc,
      `src/shared/legalContent.ts (${kind} v${LEGAL_CONTENT_VERSION})`,
      ["Separated legal policy lock & copy-email transport (A10/G07/G08/E29)"],
    );
  }

  // 5. HISTORY BROWSE (/history) & HISTORY DETAIL (/history/:packageId) - A11, A12, G04, G05, G06
  const historyDoc = buildEmptyDoc("doc-history", "route-history");
  addNode(historyDoc, {
    id: "history-header",
    kind: "heading",
    headingLevel: 1,
    name: "Drop History Title",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      text: pages.site.historyHeading,
      description: pages.site.historyDescription,
    },
  });
  addNode(historyDoc, {
    id: "history-filter-bar",
    kind: "filter_bar",
    name: "Archive Search & Status Tabs",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      allLabel: MONITOR_COPY.all,
      inStockLabel: MONITOR_COPY.inStock,
      soldOutLabel: MONITOR_COPY.soldOut,
    },
  });
  addNode(historyDoc, {
    id: "history-collection",
    kind: "collection",
    name: "Vehicle Archive Grid",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: { pageSize: 12 },
    binding: {
      providerId: "releases",
      limit: 12,
      sortKey: "detectedAt",
      sortDir: "desc",
      requiredAudience: "anonymous",
    },
  });
  registerRoute(
    {
      id: "route-history",
      slug: "history",
      path: "/history",
      aliases: [],
      locale: "en-US",
      folderId: "folder-archive",
      order: 0,
      shellId: "shell-public",
      documentId: "doc-history",
      title: "Drop History | Everfall Limited Watcher",
      description: pages.site.historyDescription,
      robots: "index,follow",
      canonicalMode: "self",
      minAudience: "anonymous",
      enabled: true,
      builtInKey: "history",
    },
    historyDoc,
    "src/web/features/history/HistoryPage.tsx",
    ["Decoupled History browse from detail route & enabled Pin+Fill + member price projection guard (G04/G06)"],
  );

  const historyDetailDoc = buildEmptyDoc("doc-history-detail", "route-history-detail");
  addNode(historyDetailDoc, {
    id: "history-detail-root",
    kind: "vehicle_detail",
    name: "Vehicle Detail Composition",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      showTimeline: true,
      showMemberPrice: true,
      showGallery: true,
    },
    binding: { providerId: "release_detail", requiredAudience: "anonymous" },
  });
  addNode(historyDetailDoc, {
    id: "history-detail-member-price",
    kind: "field_binding",
    name: "Member Listing Price",
    parentId: "history-detail-root",
    slotName: "metadata",
    originTag: "migrated_legacy",
    visibleAudiences: ["member", "manager", "admin"],
    props: { label: "Store Price" },
    binding: {
      providerId: "release_detail",
      fieldPath: "price",
      requiredAudience: "member",
      fallbackDisposition: "explicit_blank",
    },
  });
  registerRoute(
    {
      id: "route-history-detail",
      slug: "history-detail",
      path: "/history/:packageId",
      aliases: [],
      locale: "en-US",
      folderId: "folder-archive",
      order: 1,
      shellId: "shell-public",
      documentId: "doc-history-detail",
      title: "Vehicle Details | Everfall Limited Watcher",
      description: "Historical limited vehicle release details and media archive.",
      robots: "index,follow",
      canonicalMode: "self",
      minAudience: "anonymous",
      dynamicKey: "packageId",
      enabled: true,
      builtInKey: "history_detail",
    },
    historyDetailDoc,
    "src/web/components/listings/VehicleDetailCard.tsx",
    ["Split detail layout per projection + enforced anonymous price redaction (G05/G06)"],
  );

  // 6. CHANGELOG (/changelog) - G10
  const changelogDoc = buildEmptyDoc("doc-changelog", "route-changelog");
  addNode(changelogDoc, {
    id: "changelog-header",
    kind: "heading",
    headingLevel: 1,
    name: "Changelog Title",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      text: pages.site.changelogHeading,
      description: pages.site.changelogDescription,
    },
  });
  addNode(changelogDoc, {
    id: "changelog-feed",
    kind: "collection",
    name: "Release Notes Feed",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {},
    binding: { providerId: "changelog", requiredAudience: "member" },
  });
  registerRoute(
    {
      id: "route-changelog",
      slug: "changelog",
      path: "/changelog",
      aliases: [],
      locale: "en-US",
      folderId: "folder-archive",
      order: 2,
      shellId: "shell-workspace",
      documentId: "doc-changelog",
      title: "Changelog | Everfall Limited Watcher",
      description: pages.site.changelogDescription,
      robots: "noindex,nofollow",
      canonicalMode: "self",
      minAudience: "member",
      enabled: true,
      builtInKey: "changelog",
    },
    changelogDoc,
    "src/web/features/changelog/ChangelogPage.tsx",
    ["Isolated member changelog projection from release admin authoring (G10)"],
  );

  // 7. DASHBOARD (/dashboard) & SERVER SETTINGS (/dashboard/servers/:serverId/settings) - A14, D17, D22, G11, G12
  const dashDoc = buildEmptyDoc("doc-dashboard", "route-dashboard");
  addNode(dashDoc, {
    id: "dashboard-header",
    kind: "heading",
    headingLevel: 1,
    name: "Server Manager Title",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      text: pages.site.dashboardHeading,
      description: pages.site.dashboardDescription,
    },
  });
  addNode(dashDoc, {
    id: "dashboard-servers-list",
    kind: "collection",
    name: "Your Managed Discord Servers",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: { emptyText: "No Discord servers with Manage Server permissions were found for your account." },
    binding: { providerId: "server_summary", requiredAudience: "manager" },
  });
  registerRoute(
    {
      id: "route-dashboard",
      slug: "dashboard",
      path: "/dashboard",
      aliases: [],
      locale: "en-US",
      folderId: "folder-member",
      order: 0,
      shellId: "shell-workspace",
      documentId: "doc-dashboard",
      title: "Server Manager | Everfall Limited Watcher",
      description: pages.site.dashboardDescription,
      robots: "noindex,nofollow",
      canonicalMode: "self",
      minAudience: "member",
      enabled: true,
      builtInKey: "dashboard",
    },
    dashDoc,
    "src/web/features/dashboard/DashboardPage.tsx",
    ["Authored task hub distinct from per-server settings (G11)"],
  );

  const srvSettingsDoc = buildEmptyDoc("doc-server-settings", "route-server-settings");
  const srvPanel = addNode(srvSettingsDoc, {
    id: "srv-settings-form",
    kind: "setup_panel",
    name: "Guarded Server Alert Settings",
    parentId: null,
    slotName: "root",
    locked: true,
    lockReason: "Server settings actions remain bound to authorized runtime guildId.",
    originTag: "migrated_legacy",
    props: { saveLabel: "Save server settings" },
    binding: { providerId: "server_settings", requiredAudience: "manager" },
    action: {
      actionId: "save_server_settings",
      label: "Save server settings",
      requiredContext: "guildId",
      minimumAudience: "manager",
      simulationOnlyNotice: "Preview mode simulates saves without contacting Discord.",
    },
  });
  addNode(srvSettingsDoc, {
    id: "srv-settings-help",
    kind: "text",
    name: "Channel Configuration Guidance",
    parentId: srvPanel,
    slotName: "default",
    originTag: "migrated_legacy",
    props: { text: "Choose an alert channel and optional notification roles for this server." },
  });
  registerRoute(
    {
      id: "route-server-settings",
      slug: "server-settings",
      path: "/dashboard/servers/:serverId/settings",
      aliases: [],
      locale: "en-US",
      folderId: "folder-member",
      order: 1,
      shellId: "shell-workspace",
      documentId: "doc-server-settings",
      title: "Server Settings | Everfall Limited Watcher",
      description: "Configure alert channels, role mentions, and live widgets for a server.",
      robots: "noindex,nofollow",
      canonicalMode: "self",
      minAudience: "manager",
      dynamicKey: "serverId",
      enabled: true,
      builtInKey: "server_settings",
    },
    srvSettingsDoc,
    "src/web/features/dashboard/DashboardPage.tsx (per-server panel)",
    ["Enforced requiredContext=guildId and runtime read freshness checks (A14/D17/D22/G12/E31)"],
  );

  // 8. ADMIN ROUTES (G13-G26 capability registration)
  const adminSpecs: Array<{
    key: NonNullable<RouteManifestEntry["builtInKey"]>;
    slug: string;
    path: string;
    title: string;
    desc: string;
  }> = [
    { key: "admin_overview", slug: "admin", path: "/admin", title: "Admin Overview", desc: "Listing availability, server readiness, and recent deliveries." },
    { key: "admin_servers", slug: "admin-servers", path: "/admin/servers", title: "Connected Servers", desc: "Composed directory of connected Discord servers and readiness." },
    { key: "admin_onboarding", slug: "admin-onboarding", path: "/admin/onboarding", title: "Onboarding", desc: "Invitation and setup guidance states." },
    { key: "admin_widgets", slug: "admin-widgets", path: "/admin/widgets", title: "Status Widgets", desc: "Deployed live Discord widget templates and previews." },
    { key: "admin_embeds", slug: "admin-embeds", path: "/admin/embeds", title: "Embed Manager", desc: "Discord announcement templates and read-only specimen previews." },
    { key: "admin_metadata", slug: "admin-metadata", path: "/admin/metadata", title: "Vehicle Metadata", desc: "Metadata override editor for limited vehicle listings." },
    { key: "admin_images", slug: "admin-images", path: "/admin/images", title: "Image Manager", desc: "R2 vehicle asset ordering and widget artwork slot controls." },
    { key: "admin_pages", slug: "admin-pages", path: "/admin/pages", title: "Pages Studio", desc: "Unified Pages & Content Studio workspace." },
    { key: "admin_hero", slug: "admin-hero", path: "/admin/hero", title: "Hero Section (Pages Studio)", desc: "Deep-link bridge to Homepage Hero inside Pages Studio." },
    { key: "admin_changelog", slug: "admin-changelog", path: "/admin/changelog", title: "Release Notes Admin", desc: "Operator release notes authoring isolated from live deploy." },
    { key: "admin_monitor", slug: "admin-monitor", path: "/admin/monitor", title: "Store Monitoring", desc: "Conditional monitoring status and manual verification triggers." },
    { key: "admin_dispatch", slug: "admin-dispatch", path: "/admin/dispatch", title: "Dispatch & Deliveries", desc: "Announcement delivery logs and guarded resend controls." },
    { key: "admin_testing", slug: "admin-testing", path: "/admin/testing", title: "Test Environment", desc: "Inert test environment rehearsal fixtures." },
    { key: "admin_bot", slug: "admin-bot", path: "/admin/bot", title: "Bot Control", desc: "Slash commands, platform invite, and rich presence settings." },
  ];
  adminSpecs.forEach((spec, idx) => {
    const aDoc = buildEmptyDoc(`doc-${spec.slug}`, `route-${spec.slug}`);
    addNode(aDoc, {
      id: `${spec.slug}-surface`,
      kind: "setup_panel",
      name: spec.title,
      parentId: null,
      slotName: "root",
      locked: true,
      lockReason: "Admin operational controls require administrator session.",
      originTag: "migrated_legacy",
      props: { title: spec.title, description: spec.desc, delegatesTo: spec.key === "admin_hero" ? "/admin/pages#home-hero" : undefined },
    });
    registerRoute(
      {
        id: `route-${spec.slug}`,
        slug: spec.slug,
        path: spec.path,
        aliases: [],
        locale: "en-US",
        folderId: "folder-admin",
        order: idx,
        shellId: "shell-workspace",
        documentId: aDoc.id,
        title: `${spec.title} | Everfall Limited Watcher`,
        description: spec.desc,
        robots: "noindex,nofollow",
        canonicalMode: "self",
        minAudience: "admin",
        enabled: true,
        builtInKey: spec.key,
      },
      aDoc,
      `src/web/features/admin (${spec.path})`,
      [spec.key === "admin_hero" ? "Single-writer bridge to Pages Hero node (G25)" : `Capability boundary registered (${spec.key})`],
    );
  });

  // 9. CUSTOM EDITORIAL PAGES (/pages/:slug) - G09, A02, A04, A05
  pages.site.customPages.forEach((cp, idx) => {
    const cDoc = buildEmptyDoc(`doc-custom-${cp.id}`, `route-custom-${cp.id}`);
    if (cp.title) {
      addNode(cDoc, {
        id: `custom-${cp.id}-title`,
        kind: "heading",
        headingLevel: 1,
        name: "Page Title",
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        props: { text: cp.title, description: cp.description },
      });
    }
    appendExtraSections(cDoc, cp.sections, `custom-${cp.id}`);
    registerRoute(
      {
        id: `route-custom-${cp.id}`,
        slug: cp.slug,
        path: `/pages/${cp.slug}`,
        aliases: [],
        locale: "en-US",
        folderId: "folder-public",
        order: 10 + idx,
        shellId: "shell-public",
        documentId: cDoc.id,
        title: `${cp.title} | Everfall Limited Watcher`,
        description: cp.description || cp.title,
        robots: cp.enabled ? "index,follow" : "noindex,nofollow",
        canonicalMode: "self",
        minAudience: "anonymous",
        enabled: cp.enabled,
      },
      cDoc,
      `site.customPages[${idx}] (/pages/${cp.slug})`,
      ["Assigned stable route ID & independent shell capability (A02/G09)"],
    );
  });

  // 10. AUTHORED ERROR DOCUMENTS (not_found, unavailable, denied) - G28
  const errorVariants = buildErrorVariants();
  (["not_found", "unavailable", "denied"] as const).forEach((errKey, idx) => {
    const ev = errorVariants[errKey];
    const eDoc = buildEmptyDoc(ev.documentId!, `route-error-${errKey}`);
    addNode(eDoc, {
      id: `error-${errKey}-shell`,
      kind: "error_shell",
      name: `Authored Error (${ev.httpStatus})`,
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      props: {
        kind: ev.kind,
        httpStatus: ev.httpStatus,
        heading: ev.heading,
        body: ev.body,
        primaryActionLabel: ev.primaryActionLabel,
        primaryActionHref: ev.primaryActionHref,
        secondaryActionLabel: ev.secondaryActionLabel,
      },
    });
    registerRoute(
      {
        id: `route-error-${errKey}`,
        slug: `error-${errKey}`,
        path: `/_errors/${errKey}`,
        aliases: [],
        locale: "en-US",
        folderId: "folder-errors",
        order: idx,
        shellId: "shell-minimal",
        documentId: eDoc.id,
        title: `${ev.heading} | Everfall Limited Watcher`,
        description: ev.body,
        robots: "noindex,nofollow",
        canonicalMode: "self",
        minAudience: "anonymous",
        enabled: true,
        builtInKey: `error_${errKey}` as RouteManifestEntry["builtInKey"],
      },
      eDoc,
      "src/web/components/common/RouteState.tsx (authored error state)",
      [`Authored ${errKey} document bound with runtime HTTP ${ev.httpStatus} (G28)`],
    );
  });

  const collections: SiteGraphDocument["collections"] = {
    "col-faqs": {
      id: "col-faqs",
      name: "Community FAQs",
      version: 1,
      fields: [
        { id: "f-slug", key: "slug", label: "Slug", type: "text", required: true, unique: true, minimumAudience: "anonymous" },
        { id: "f-q", key: "question", label: "Question", type: "text", required: true, minimumAudience: "anonymous" },
        { id: "f-a", key: "answer", label: "Answer", type: "rich_text", required: true, minimumAudience: "anonymous" },
        { id: "f-status", key: "category", label: "Category", type: "enum", enumValues: ["alerts", "archive", "setup"], minimumAudience: "anonymous" },
      ],
      rows: [],
    },
  };

  return {
    schemaVersion: 2,
    documentRevision: 1,
    rendererCapabilityVersion: 2,
    activeTokenSetId: "tokens-zinc-dark",
    tokenSets: buildDefaultTokenSets(),
    sharedClasses: {
      "class-card-surface": {
        id: "class-card-surface",
        name: "Zinc Card Surface",
        styles: {
          borderWidth: "1px",
          borderColor: "var(--ef-border)",
          borderRadius: "var(--ef-radius)",
          padding: { blockStart: "1.25rem", blockEnd: "1.25rem", inlineStart: "1.25rem", inlineEnd: "1.25rem" },
          backgroundLayers: [{ id: "bg-1", kind: "solid", color: "var(--ef-card)" }],
        },
        containerRules: [
          {
            id: "cr-wide",
            containerName: "ef-main",
            minWidthPx: 720,
            styles: {
              padding: { blockStart: "1.75rem", blockEnd: "1.75rem", inlineStart: "1.75rem", inlineEnd: "1.75rem" },
            },
          },
        ],
      },
    },
    shells: buildDefaultShells(pages.site),
    definitions: buildBuiltinDefinitions(),
    folders,
    routes,
    documents,
    collections,
    curatedAnnotations: {},
    errorVariants,
    migrationLedger: ledger,
    sourceLegacyDigest: deterministicDigest({ hero, pages }),
  };
}

export function extractRouteTextAtoms(
  graph: SiteGraphDocument,
  routeId: string,
): Array<{ nodeId: string; kind: string; strings: string[] }> {
  const route = graph.routes[routeId];
  const doc = route ? graph.documents[route.documentId] : undefined;
  if (!doc) return [];
  const results: Array<{ nodeId: string; kind: string; strings: string[] }> = [];
  for (const node of Object.values(doc.nodes)) {
    const strings: string[] = [];
    for (const val of Object.values(node.props)) {
      if (typeof val === "string" && val.length > 0) strings.push(val);
    }
    if (strings.length > 0) results.push({ nodeId: node.id, kind: node.kind, strings });
  }
  return results;
}

export function syncLegacyBundleFromGraph(
  baseBundle: PresentationConfigBundle,
  graph: SiteGraphDocument,
): PresentationConfigBundle {
  const next = structuredClone(baseBundle);
  const pages = next.pages ?? structuredClone(DEFAULT_SITE_PAGES_CONFIG);

  // Sync Home edited atoms back to legacy fields without altering untouched fields
  const homeDoc = graph.documents["doc-home"];
  if (homeDoc) {
    if (graph.routes["route-home"]?.initializedBlank || homeDoc.rootNodeIds.length === 0) {
      pages.home.sectionOrder = [];
    }
    const heroNode = homeDoc.nodes["home-hero"];
    if (heroNode) {
      if (typeof heroNode.props.badgeText === "string") pages.home.badgeText = heroNode.props.badgeText;
      if (typeof heroNode.props.featuresCtaLabel === "string") {
        pages.home.featuresCtaLabel = heroNode.props.featuresCtaLabel;
      }
      if (typeof heroNode.props.primaryCtaLabel === "string") {
        pages.home.primaryCtaLabel = heroNode.props.primaryCtaLabel;
      }
    }
    const primaryCtaNode = homeDoc.nodes["home-hero-primary-cta"];
    if (primaryCtaNode) {
      if (typeof primaryCtaNode.props.label === "string") {
        pages.home.primaryCtaLabel = primaryCtaNode.props.label;
      }
    }
    const listingsNode = homeDoc.nodes["home-listings-section"];
    if (listingsNode) {
      if (typeof listingsNode.props.sectionTitle === "string") pages.home.sectionTitle = listingsNode.props.sectionTitle;
      if (typeof listingsNode.props.sectionSubtitle === "string") pages.home.sectionSubtitle = listingsNode.props.sectionSubtitle;
      if (typeof listingsNode.props.sectionBadge === "string") pages.home.sectionBadge = listingsNode.props.sectionBadge;
    }
  }

  // Sync error doc copy safely if customized in graph
  for (const kind of ["not_found", "unavailable", "denied"] as const) {
    const errDoc = graph.documents[`doc-error-${kind}`];
    const shellNode = errDoc?.nodes[`error-${kind}-shell`];
    if (shellNode) {
      graph.errorVariants[kind] = {
        ...graph.errorVariants[kind],
        heading: String(shellNode.props.heading ?? graph.errorVariants[kind].heading),
        body: String(shellNode.props.body ?? graph.errorVariants[kind].body),
        primaryActionLabel: String(
          shellNode.props.primaryActionLabel ?? graph.errorVariants[kind].primaryActionLabel,
        ),
      };
    }
  }

  // Ensure navigation keeps mandatory defaults intact unless untouched
  if (!pages.site.navigation?.length) {
    pages.site.navigation = structuredClone(DEFAULT_WEBSITE_LINKS);
  }
  next.pages = pages;
  return next;
}
