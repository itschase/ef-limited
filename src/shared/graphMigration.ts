import {
  DEFAULT_HERO_CONFIG,
  DEFAULT_FEATURES_SECTION_ORDER,
  DEFAULT_ABOUT_SECTION_ORDER,
  getHeroActiveMessages,
  DEFAULT_SITE_PAGES_CONFIG,
  type HeroConfig,
  type PresentationConfigBundle,
  type SitePagesConfig,
} from "./presentation";
import { orderedPageSections } from "./pageSections";
import { getHomeReleaseCardTemplate, HOME_RELEASE_DOCUMENT, HOME_RELEASE_METADATA_NODE, HOME_RELEASE_TEMPLATE } from "./homeReleasePresentation";
import { HISTORY_DETAIL_COPY } from "./historyDetailPresentation";
import { SERVER_MANAGER_INVITE_PATH } from "./discordInstall";
import { buildAdminPageRecipes } from "./adminPageRecipes";
import { buildServerSettingsPageRecipe } from "./serverSettingsPageRecipe";
import { DEFAULT_SITE_CONTENT } from "./siteContent";
import { DEFAULT_LEGAL_CONTENT, LEGAL_CONTENT_VERSION } from "./legalContent";
import { MONITOR_COPY, DEFAULT_WEBSITE_LINKS } from "./website";
import {
  deterministicDigest,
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
    "id": "srv-ctrl-channel",
    "title": "Notification Channels",
    "description": "Bind any text channel with /setup or your Server Dashboard. Saving settings never triggers surprise test broadcasts.",
    "icon": "Server"
  },
  {
    "id": "srv-ctrl-roles",
    "title": "Mention Roles",
    "description": "Notify collectors with /add-role and /remove-role on initial In Stock drops, while suppressing role pings on Sold Out edits.",
    "icon": "Users"
  },
  {
    "id": "srv-ctrl-widget",
    "title": "Live Status Widgets",
    "description": "Run /widget for a private preview before posting publicly, or deploy, move, template-switch, and sync directly from your dashboard.",
    "icon": "LayoutDashboard"
  },
  {
    "id": "srv-ctrl-reminders",
    "title": "Controlled Updates & Scans",
    "description": "Trigger /check for on-demand verification, keep stock accurate when the storefront blocks crawlers, and inspect server sync health.",
    "icon": "RefreshCw"
  }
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
      // Native minimal routes start without public chrome.
      footerNodeIds: [],
      mobileNavMode: "none",
      stickyHeader: false,
      navigationStyle: "links",
      maxWidth: "standard",
      nodes: {},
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

function importStudioFeatureExamples(doc: PageGraphDocument) {
    for (const [parentId, modes] of [
      ["features-previews", ["in_stock", "sold_out", "widget"]],
      ["features-widget_showcase", ["widget"]],
    ] as const) {
      const owner = doc.nodes[parentId];
      if (!owner || owner.props.featuresExamplesImported === true) continue;
      owner.props = { ...owner.props, featuresExamplesImported: true };
      if (Object.values(doc.nodes).some(node => node.parentId === parentId && node.slotName === "default")) continue;
      for (const mode of modes) addNode(doc, {
        id: parentId + "-" + mode,
        name: mode === "in_stock" ? "In Stock" : mode === "sold_out" ? "Sold Out" : "Live Widget",
        kind: "widget_preview",
        parentId,
        slotName: "default",
        originTag: "migrated_legacy",
        props: { featuresExampleMode: mode, exampleAccentColor: "", exampleTitle: "", exampleSubtitle: "", exampleFooter: "" },
      });
    }

}

export function upgradeStudioFeatureExamples(graph: SiteGraphDocument): SiteGraphDocument {
  const source = graph.documents["doc-features"];
  if (!source || !["features-previews", "features-widget_showcase"].some(id =>
    source.nodes[id] && source.nodes[id].props.featuresExamplesImported !== true
  )) return graph;
  const doc = { ...source, nodes: { ...source.nodes } };
  for (const id of ["features-previews", "features-widget_showcase"]) {
    if (doc.nodes[id]) doc.nodes[id] = { ...doc.nodes[id] };
  }
  importStudioFeatureExamples(doc);
  return { ...graph, documents: { ...graph.documents, [doc.id]: doc } };
}

function importStudioHomeCardMetadata(doc: PageGraphDocument) {
  const card = doc.nodes[HOME_RELEASE_TEMPLATE];
  if (!card || card.props.homeReleaseMetadataImported === true) return;
  const policy = card.slotOverrides?.metadata;
  if (Object.hasOwn(doc.nodes, HOME_RELEASE_METADATA_NODE) ||
      card.props.homeReleaseHideMetadata === true || policy?.mode === "blank" || policy?.mode === "replace" ||
      Object.values(doc.nodes).filter(node => node.parentId === card.id && node.slotName === "metadata").length >= 4) return;
  card.props = { ...card.props, homeReleaseMetadataImported: true };
  addNode(doc, {
    id: HOME_RELEASE_METADATA_NODE,
    parentId: card.id,
    slotName: "metadata",
    kind: "metadata_pair",
    name: "Metadata & Specs disclosure",
    originTag: "migrated_legacy",
    props: {},
  });
}

export function upgradeStudioAuthoringGraph(input: SiteGraphDocument): SiteGraphDocument {
  const graph = upgradeStudioFeatureExamples(input);
  const card = getHomeReleaseCardTemplate(graph);
  if (!card || card.props.homeReleaseMetadataImported === true) return graph;
  const source = graph.documents[HOME_RELEASE_DOCUMENT];
  const doc = { ...source, nodes: { ...source.nodes, [card.id]: { ...card } } };
  importStudioHomeCardMetadata(doc);
  return Object.hasOwn(doc.nodes, HOME_RELEASE_METADATA_NODE) && !Object.hasOwn(source.nodes, HOME_RELEASE_METADATA_NODE)
    ? { ...graph, documents: { ...graph.documents, [doc.id]: doc } }
    : graph;
}

function addReleaseCard(doc: PageGraphDocument, feedId: string, prefix: string) {
  const cardTemplateId = addNode(doc, {
    id: prefix + "-item-template",
    kind: "release_card",
    name: "Release Card Template",
    parentId: feedId,
    slotName: "itemTemplate",
    definitionRef: { definitionId: "def-release-card", version: 1 },
    originTag: "migrated_legacy",
    legacySourceKey: prefix === "home-listings" ? "home.listings.card" : "history.listings.card",
    props: { showPriceForMembers: true },
  });
  addNode(doc, {
    id: prefix + "-card-media",
    kind: "image",
    name: "Card Cover Media",
    parentId: cardTemplateId,
    slotName: "media",
    originTag: "migrated_legacy",
    props: { placeholderLabel: "Preview Unavailable", useVehicleNameAsAlt: true },
    binding: {
      providerId: "releases",
      fieldPath: "coverUrl",
      requiredAudience: "anonymous",
    },
  });
  addNode(doc, {
    id: prefix + "-card-badge",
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
  addNode(doc, {
    id: prefix + "-card-title",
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
  addNode(doc, {
    id: prefix + "-card-desc",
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
  addNode(doc, {
    id: prefix + "-card-price",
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
  addNode(doc, {
    id: prefix + "-card-link",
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
  if (prefix === "home-listings") importStudioHomeCardMetadata(doc);
}

function buildEmptyDoc(id: string, routeId: string): PageGraphDocument {
  return { id, routeId, rootNodeIds: [], nodes: {}, salvagedNodes: {} };
}

// Preserve the same built-in and inserted-section sequence as the public view.
function orderSections(
  doc: PageGraphDocument, order: readonly string[], extras: SitePagesConfig["home"]["extraSections"],
  prefix: string, groups: Record<string, string[]>, trailing: string[] = [],
) {
  appendExtraSections(doc, extras, prefix);
  const ids = orderedPageSections(order, extras).flatMap((key) =>
    key.startsWith("extra:") ? [prefix + "-extra-" + key.slice(6)] : groups[key] ?? [],
  );
  doc.rootNodeIds = [...new Set([...ids, ...trailing])].filter((id) => Boolean(doc.nodes[id]));
  doc.rootNodeIds.forEach((id, index) => { doc.nodes[id].order = index; });
  const hidden = new Set(Object.keys(doc.nodes).filter((id) => !doc.nodes[id].parentId && !doc.rootNodeIds.includes(id)));
  for (const node of Object.values(doc.nodes)) {
    if (node.parentId && hidden.has(node.parentId)) hidden.add(node.id);
  }
  for (const id of hidden) delete doc.nodes[id];
}

function addAction(doc: PageGraphDocument, parentId: string, id: string, label: string, href: string, slotName = "default") {
  addNode(doc, {
    id, parentId, slotName, kind: "link", name: label || id, originTag: "migrated_legacy",
    disposition: label === "" ? "explicit_blank" : "authored", props: { label, href },
  });
}

function addHistoryStatePanel(
  doc: PageGraphDocument,
  parentId: string,
  id: string,
  slotName: "empty" | "stale" | "unavailable",
  title: string,
  body: string,
  retryLabel?: string,
) {
  addNode(doc, {
    id, parentId, slotName, kind: "section", name: title || id,
    originTag: "migrated_legacy", props: { sectionTitle: title, sectionSubtitle: body },
  });
  if (retryLabel) addNode(doc, {
    id: id + "-retry", parentId: id, slotName: "default", kind: "button",
    name: retryLabel, originTag: "migrated_legacy", props: { label: retryLabel },
    action: { actionId: "retry_provider", label: retryLabel },
  });
}

function appendExtraSections(
  doc: PageGraphDocument,
  sections: SitePagesConfig["home"]["extraSections"],
  prefix: string,
  retainHidden = false,
) {
  for (const sec of sections || []) {
    if (!sec.enabled && !retainHidden) continue;
    addNode(doc, {
      id: `${prefix}-extra-${sec.id}`,
      kind: sec.kind && sec.kind !== "text" ? "state_panel" : "section",
      name: sec.title || "Extra Section",
      parentId: null,
      slotName: "root",
      originTag: "migrated_legacy",
      legacySourceKey: "extraSections." + sec.id,
      disposition: sec.enabled ? "authored" : "explicit_blank",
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
      // Migration alone does not establish rendered or live snapshot parity.
      preservedExactCopy: false,
      initializedBlank: Boolean(route.initializedBlank),
      discrepanciesResolved,
      digest: deterministicDigest(doc),
    });
  };

  // 1. HOME (/) - Explicit blank vs authored sectionOrder preserved WITHOUT resurrection (A01, A06, G01)
  const homeDoc = buildEmptyDoc("doc-home", "route-home");
  const homeInitializedBlank = pages.home.initializedBlank === true
    || (Array.isArray(pages.home.sectionOrder) && pages.home.sectionOrder.length === 0);
  const orderList = homeInitializedBlank
    ? pages.home.sectionOrder ?? []
    : pages.home.sectionOrder?.length
      ? pages.home.sectionOrder
      : DEFAULT_SITE_PAGES_CONFIG.home.sectionOrder || ["hero", "telemetry", "community", "listings", "features", "slash_commands"];

  if (orderList.length > 0) {

    const community = { ...DEFAULT_SITE_PAGES_CONFIG.home.sectionText, ...pages.home.sectionText };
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
            hasMessageSlots: true,
            hasActionSlots: true,
            primaryCtaLabel: pages.home.primaryCtaLabel ?? "",
            primaryCtaDisposition:
              pages.home.primaryCtaLabel === "" ? "explicit_blank" : "authored",
            primaryCtaUrl: pages.home.primaryCtaUrl ?? "",
            communityCtaUrl: pages.home.communityCtaUrl ?? "",
            featuresCtaLabel: pages.home.featuresCtaLabel,
            secondaryCtaUrl: pages.home.secondaryCtaUrl || "/features",
          },
        });
        const first = getHeroActiveMessages(hero)[0] ?? DEFAULT_HERO_CONFIG.messages[0];
        addNode(homeDoc, {
          id: "home-hero-heading", parentId: heroId, slotName: "default", kind: "heading",
          name: "Hero heading", headingLevel: 1, originTag: "migrated_legacy",
          props: { text: [first.text.trim(), first.highlightText?.trim()].filter(Boolean).join(" ") },
        });
        addNode(homeDoc, {
          id: "home-hero-description", parentId: heroId, slotName: "default", kind: "text",
          name: "Hero description", originTag: "migrated_legacy",
          props: { text: first.subtext?.trim() || hero.secondaryDescription },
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
            href: pages.home.primaryCtaUrl || SERVER_MANAGER_INVITE_PATH,
          },
          action: {
            actionId: "navigate",
            label: pages.home.primaryCtaLabel ?? "",
            requiredContext: "none",
            minimumAudience: "anonymous",
          },
        });
        addAction(homeDoc, heroId, "home-hero-secondary-cta", pages.home.featuresCtaLabel, pages.home.secondaryCtaUrl || "/features", "actions");
      } else if (key === "telemetry" && pages.home.showTelemetry !== false) {
        addNode(homeDoc, {
          id: "home-telemetry",
          kind: "counters",
          name: "Store Monitoring Telemetry",
          parentId: null,
          slotName: "root",
          originTag: "migrated_legacy",
          legacySourceKey: "home.telemetry",
          props: { monitoring: pages.site.monitoring, storeCheckIntervalMinutes: pages.site.storeCheckIntervalMinutes, showScheduledCheck: pages.home.showScheduledCheck, scheduledCheckLabel: pages.home.scheduledCheckLabel },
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
            title: community["community-title"],
            description: community["community-description"],
            buttonLabel: community["community-button"],
            modalNotice: pages.home.sectionText?.["home.communityNotice"] ?? "",
          },
        });
        if (pages.home.communityCtaUrl) {
          addAction(homeDoc, "home-community", "home-community-join", community["community-button"], pages.home.communityCtaUrl);
        }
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
        const recentLimit = typeof pages.home.listingsLimit === "number" && pages.home.listingsLimit > 0
          ? Math.min(12, Math.round(pages.home.listingsLimit))
          : 3;
        const feedId = addNode(homeDoc, {
          id: "home-listings-collection",
          kind: "collection",
          name: "Recent Vehicles Feed",
          parentId: listSecId,
          slotName: "default",
          originTag: "migrated_legacy",
          legacySourceKey: "home.listings.feed",
          props: {
            itemLimit: recentLimit, showFilterTabs: true,
            emptyTitle: pages.home.archiveEmptyTitle, emptyText: pages.home.archiveEmptyDescription,
          },
          binding: {
            providerId: "releases",
            limit: recentLimit,
            sortKey: "detectedAt",
            sortDir: "desc",
            requiredAudience: "anonymous",
          },
        });
        addReleaseCard(homeDoc, feedId, "home-listings");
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
          props: {
            mode: "summary", title: "Discord Slash Commands",
            body: "Server configuration commands require Manage Server or Administrator permissions inside your Discord server.",
          },
        });
      }
    }
  }
  orderSections(homeDoc, orderList, pages.home.extraSections, "home", {
    hero: ["home-hero"], telemetry: ["home-telemetry"], community: ["home-community"],
    listings: ["home-listings-section"], features: ["home-features-section"], slash_commands: ["home-slash-commands"],
  });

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
  const feature = pages.features;
  const featBlank = feature.initializedBlank ?? (Array.isArray(feature.sectionOrder) && feature.sectionOrder.length === 0);
  const featOrder = featBlank ? feature.sectionOrder ?? [] : feature.sectionOrder?.length ? feature.sectionOrder : DEFAULT_FEATURES_SECTION_ORDER;
  {
    const copy = { ...DEFAULT_SITE_PAGES_CONFIG.features.sectionText, ...feature.sectionText };
    const line = (index: number) => copy["features-text-" + index] ?? "";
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
    addAction(featuresDoc, "features-header", "features-header-primary", feature.primaryCtaLabel, feature.primaryCtaUrl || SERVER_MANAGER_INVITE_PATH);
    addAction(featuresDoc, "features-header", "features-header-secondary", feature.secondaryCtaLabel, feature.secondaryCtaUrl || "#discord-showcase");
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
          sectionBadge: line(1),
          heading: pages.features.previewsHeading,
          subheading: pages.features.previewsSubheading,
          provenanceLabel: "Illustrative Example Data",
          anchorId: "discord-showcase",
          inStockEmptyHeading: line(2),
          inStockEmptyBody: line(3),
          soldOutEmptyHeading: line(4),
          soldOutEmptyBody: line(5),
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
        props: { sectionBadge: line(24), heading: line(25), subheading: line(26), columns: 2 },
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
    if (feature.showCapabilities !== false && feature.capabilities?.some((card) => card.enabled !== false)) {
      const capGrid = addNode(featuresDoc, {
        id: "features-capabilities-grid",
        kind: "grid",
        name: pages.features.capabilitiesHeading,
        parentId: null,
        slotName: "root",
        originTag: "migrated_legacy",
        legacySourceKey: "features.capabilities",
        props: {
          sectionBadge: line(27),
          heading: pages.features.capabilitiesHeading,
          subheading: pages.features.capabilitiesSubheading,
          columns: pages.features.capabilitiesColumns || 3,
        },
      });
      for (const cap of pages.features.capabilities || []) {
        if (cap.enabled === false) continue;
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
    const steps = (feature.workflowSteps?.length ? feature.workflowSteps : DEFAULT_SITE_PAGES_CONFIG.features.workflowSteps ?? [])
      .filter((step) => step.enabled !== false);
    if (feature.showWorkflow !== false && steps.length) {
      const parentId = addNode(featuresDoc, {
        id: "features-workflow", name: feature.workflowHeading, kind: "grid", parentId: null, slotName: "root",
        originTag: "migrated_legacy", props: { sectionBadge: line(6), heading: feature.workflowHeading, subheading: feature.workflowSubheading },
      });
      for (const step of steps) addNode(featuresDoc, {
        id: "features-workflow-" + step.id, name: step.title, parentId, kind: "quote", slotName: "default",
        originTag: "migrated_legacy", props: { ...step },
      });
    }
    for (const [key, index, visible] of [
      ["metadata_demo", 7, feature.showMetadataDemo], ["galleries", 12, feature.showGalleries],
      ["widget_showcase", 16, feature.showWidgetShowcase], ["archive_showcase", 19, feature.showArchiveShowcase],
    ] as const) {
      if (visible === false) continue;
      const parentId = addNode(featuresDoc, {
        id: "features-" + key, name: line(index + 1), kind: "section", parentId: null, slotName: "root",
        originTag: "migrated_legacy",
        legacySourceKey: "features.sectionText",
        props: {
          sectionBadge: line(index), sectionTitle: line(index + 1), sectionSubtitle: line(index + 2),
          ...(key === "metadata_demo" ? { noFeatureBadgesText: line(10) } : {}),
          ...(key === "galleries" ? { emptyBody: line(15) } : {}),
          ...(key === "archive_showcase" ? { emptyHeading: line(22), emptyBody: line(23) } : {}),
        },
      });
      if (key === "metadata_demo") addNode(featuresDoc, {
        id: "features-metadata-note", parentId, kind: "text", slotName: "default", name: "Metadata note",
        originTag: "migrated_legacy", props: { text: line(11) },
      });
    }
    importStudioFeatureExamples(featuresDoc);
    if (feature.showSlashCommands !== false) addNode(featuresDoc, {
      id: "features-slash-commands", name: "Discord Slash Commands", parentId: null, slotName: "root",
      kind: "section", originTag: "migrated_legacy", props: {
        sectionTitle: "Discord Slash Commands",
        sectionSubtitle: "Control alert destinations, mention roles, manual checks, and live status boards right inside Discord—restricted cleanly to authorized server managers.",
      },
    });
    if (feature.showCta !== false) {
      const parentId = addNode(featuresDoc, {
        id: "features-cta", name: feature.ctaTitle, parentId: null, slotName: "root",
        kind: "section", originTag: "migrated_legacy",
        props: { sectionTitle: feature.ctaTitle, sectionSubtitle: feature.ctaDescription },
      });
      addAction(featuresDoc, parentId, "features-cta-primary", feature.primaryCtaLabel, feature.primaryCtaUrl || SERVER_MANAGER_INVITE_PATH);
    }
    orderSections(featuresDoc, featOrder, feature.extraSections, "features", {
      header: feature.showHeader === false ? [] : ["features-header"], previews: ["features-previews"],
      workflow: ["features-workflow"], metadata_demo: ["features-metadata_demo"], galleries: ["features-galleries"],
      widget_showcase: ["features-widget_showcase"], archive_showcase: ["features-archive_showcase"],
      server_controls: ["features-server-controls-grid"], capabilities: ["features-capabilities-grid"],
      slash_commands: ["features-slash-commands"], cta: ["features-cta"],
    });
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
  const about = pages.about;
  const aboutBlank = about.initializedBlank ?? (Array.isArray(about.sectionOrder) && about.sectionOrder.length === 0);
  const aboutOrder = aboutBlank ? about.sectionOrder ?? [] : about.sectionOrder?.length ? about.sectionOrder : DEFAULT_ABOUT_SECTION_ORDER;
  {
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
    // The creator card is outside the body order and may render even when its body is blank.
    addAction(aboutDoc, "about-header", "about-cta-primary", about.primaryCtaLabel, about.primaryCtaUrl || "/features");
    addAction(aboutDoc, "about-header", "about-cta-secondary", about.secondaryCtaLabel, about.secondaryCtaUrl || "/history");
    const steps = (about.workflowSteps ?? []).filter((step) => step.enabled !== false);
    if (about.showWorkflow !== false && steps.length) {
      const parentId = addNode(aboutDoc, {
        id: "about-workflow", kind: "grid", name: about.workflowHeading, slotName: "root", parentId: null,
        originTag: "migrated_legacy", props: { heading: about.workflowHeading, columns: about.workflowColumns ?? 2 },
      });
      for (const step of steps) addNode(aboutDoc, {
        id: "about-step-" + step.id, kind: "quote", name: step.title, slotName: "default", parentId,
        originTag: "migrated_legacy", props: { ...step },
      });
    }
    const aboutNotes = ([
      ["architecture", about.showArchitecture, about.architectureHeading, about.architectureBody, about.architectureIcon],
      ["disclaimer", about.showDisclaimer, about.disclaimerHeading, about.disclaimerBody, about.disclaimerIcon],
    ] as const).filter(([, visible]) => visible !== false);
    if (aboutNotes.length) {
      const parentId = addNode(aboutDoc, {
        id: "about-architecture-disclaimer", kind: "grid", name: "Architecture and disclaimer",
        parentId: null, slotName: "root", originTag: "migrated_legacy",
        legacySourceKey: "about.architecture_disclaimer", props: { columns: aboutNotes.length },
      });
      for (const [key, , heading, body, icon] of aboutNotes) addNode(aboutDoc, {
        id: "about-" + key, kind: "rich_article", name: heading, parentId, slotName: "default",
        originTag: "migrated_legacy", legacySourceKey: "about." + key, props: { heading, body, icon },
      });
    }
    orderSections(aboutDoc, aboutOrder, about.extraSections, "about", {
      header: about.showHeader === false ? [] : ["about-header"],
      mission: about.showMission === false ? [] : ["about-mission"],
      workflow: ["about-workflow"], architecture_disclaimer: ["about-architecture-disclaimer"],
    }, pages.site.showCreatorContact ? ["about-creator-credit"] : []);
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
    for (const clause of docData.sections || []) {
      addNode(graphDoc, {
        id: `${kind}-clause-${clause.id}`,
        kind: "rich_article",
        name: clause.heading,
        parentId: null,
        slotName: "root",
        locked: Boolean(clause.locked),
        originTag: "migrated_legacy",
        legacySourceKey: `${kind}.sections.${clause.id}`,
        disposition: docData.showSections === false || clause.enabled === false ? "explicit_blank" : "authored",
        props: { heading: clause.heading, body: clause.body, icon: clause.icon },
      });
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
      searchPlaceholder: "Search by vehicle name or ID...",
      staleInStockLabel: "Live stock unavailable",
      queryParameters: ["q", "status", "page"],
    },
  });
  addNode(historyDoc, {
    id: "history-collection",
    kind: "collection",
    name: "Vehicle Archive Grid",
    parentId: null,
    slotName: "root",
    originTag: "migrated_legacy",
    props: {
      pageSize: 12,
      previousPageLabel: "Previous",
      nextPageLabel: "Next",
      staleInStockEmptyText: "Live stock is temporarily unavailable. Select All to see saved vehicles.",
    },
    binding: {
      providerId: "releases",
      limit: 12,
      sortKey: "detectedAt",
      sortDir: "desc",
      requiredAudience: "anonymous",
    },
  });
  addReleaseCard(historyDoc, "history-collection", "history-listings");
  addNode(historyDoc, {
    id: "history-empty-copy", parentId: "history-collection", slotName: "empty",
    kind: "text", name: "No matching archive entries", originTag: "migrated_legacy",
    props: { text: "No vehicles match your search. Try another name or vehicle ID." },
  });
  addHistoryStatePanel(historyDoc, "history-collection", "history-archive-notice", "stale",
    "Showing the saved archive", "Live history is temporarily unavailable. Newer releases may be missing.", "Retry live history");
  addHistoryStatePanel(historyDoc, "history-collection", "history-unavailable-copy", "unavailable",
    "", "Failed to load historical archive.", "Retry");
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
    id: "history-detail-guest-heading", kind: "heading", headingLevel: 1,
    name: "Public archive heading", parentId: null, slotName: "root",
    visibleAudiences: ["anonymous"], originTag: "migrated_legacy",
    props: {
      text: HISTORY_DETAIL_COPY.publicTitle,
      subheading: HISTORY_DETAIL_COPY.publicDescription,
    },
  });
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
  const detailParts: Array<Pick<GraphNode, "id" | "kind" | "name" | "props"> & Partial<GraphNode>> = [
    { id: "history-detail-back", kind: "link", name: "Return to History", props: { label: HISTORY_DETAIL_COPY.backLabel, href: "/history", preserveHistorySearch: true } },
    { id: "history-detail-title", kind: "heading", name: "Vehicle Title", headingLevel: 2,
      binding: { providerId: "release_detail", fieldPath: "name" }, props: {} },
    { id: "history-detail-badge", kind: "badge", name: "Stock Status",
      binding: { providerId: "release_detail", fieldPath: "isAvailable" },
      props: { availableLabel: "Available in Store", soldOutLabel: "Sold Out" } },
    { id: "history-detail-gallery", kind: "gallery", name: "Vehicle Gallery",
      binding: { providerId: "release_detail", fieldPath: "images" },
      props: { useVehicleNameAsAlt: true, emptyText: "Preview Unavailable" } },
    { id: "history-detail-description-heading", kind: "heading", name: "Description Title",
      headingLevel: 3, props: { text: "Vehicle Description" } },
    { id: "history-detail-description", kind: "text", name: "Full Description",
      binding: { providerId: "release_detail", fieldPath: "description" },
      props: { text: "No store description is available for this vehicle." } },
    { id: "history-detail-timeline", kind: "timeline", name: "Release Timeline",
      props: { detectedLabel: "First Recorded", verifiedLabel: "Last Checked", soldOutLabel: "Confirmed Unavailable" } },
  ];
  for (const part of detailParts) {
    addNode(historyDetailDoc, {
      parentId: "history-detail-root", slotName: "default", originTag: "migrated_legacy", ...part,
    });
  }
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
      formatter: { kind: "currency", currency: "USD", zeroText: "$0.00 (Free)", omitWhenMissing: true },
      fallbackDisposition: "explicit_blank",
    },
  });
  addHistoryStatePanel(historyDetailDoc, "history-detail-root", "history-detail-archive-notice", "stale",
    "Showing the saved archive", "Live history is temporarily unavailable. Newer releases may be missing.", "Retry live history");
  addHistoryStatePanel(historyDetailDoc, "history-detail-root", "history-detail-missing", "empty",
    HISTORY_DETAIL_COPY.missingTitle, "");
  addHistoryStatePanel(historyDetailDoc, "history-detail-root", "history-detail-unavailable", "unavailable",
    HISTORY_DETAIL_COPY.unavailableTitle, "", HISTORY_DETAIL_COPY.retryLabel);
  for (const panelId of ["history-detail-missing", "history-detail-unavailable"]) {
    const id = panelId + "-return";
    addAction(historyDetailDoc, panelId, id, HISTORY_DETAIL_COPY.returnLabel, "/history");
    historyDetailDoc.nodes[id].props.preserveHistorySearch = true;
    addNode(historyDetailDoc, {
      id: panelId + "-home", kind: "link", parentId: panelId, slotName: "default",
      name: HISTORY_DETAIL_COPY.homeLabel, originTag: "migrated_legacy", visibleAudiences: ["anonymous"],
      props: { label: HISTORY_DETAIL_COPY.homeLabel, href: "/" },
    });
  }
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
    props: { emptyText: "No Discord servers found with Manage Server or Administrator permissions." },
    binding: { providerId: "server_summary", requiredAudience: "manager", sortKey: "name", sortDir: "asc" },
  });
  addNode(dashDoc, {
    id: "dashboard-server-title", name: "Server name", parentId: "dashboard-servers-list",
    slotName: "itemTemplate", kind: "heading", headingLevel: 2, originTag: "migrated_legacy",
    binding: { providerId: "server_summary", requiredAudience: "manager", fieldPath: "name" }, props: {},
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

  const { route: srvSettingsRoute, document: srvSettingsDoc, source: srvSettingsSource } = buildServerSettingsPageRecipe();
  const srvPanel = addNode(srvSettingsDoc, {
    id: "srv-settings-form",
    kind: "setup_panel",
    name: "Server settings simulation",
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
  registerRoute(srvSettingsRoute, srvSettingsDoc, srvSettingsSource, [
    "Editable presentation only; native guild capability and operational actions are unchanged.",
    "The guarded settings simulator is preview-only and requires explicit fixture guild context.",
  ]);

  // 8. ADMIN ROUTES (G13-G26 capability registration)
  for (const { route, document, source } of buildAdminPageRecipes()) {
    registerRoute(route, document, source, ["Service controls remain in guarded route."]);
  }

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
    const nativeSectionOrder = [
      ...cp.sections.filter(section => section.after === "start"),
      ...cp.sections.filter(section => section.after !== "start"),
    ];
    appendExtraSections(cDoc, nativeSectionOrder, "custom-" + cp.id, true);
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

  // A migrated document must not share mutable legacy settings.
  return structuredClone({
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
  } satisfies SiteGraphDocument);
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
