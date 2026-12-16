import type { GraphNode, PageGraphDocument, RouteManifestEntry } from "./pageGraph";

type AdminRecipe = {
  key: Extract<NonNullable<RouteManifestEntry["builtInKey"]>, `admin_${string}`>;
  owner: string;
  title: string;
  description: string;
  sections: [string, ...string[]][];
};

// Presentation only. No account, delivery, upload or service action enters the graph.
// The hero bridge uses the Pages owner and never creates a second hero content source.
const recipes: AdminRecipe[] = [
  {
    key: "admin_overview",
    owner: "AdminOverviewPage",
    title: "Administrator Overview",
    description: "Check listing availability, server readiness, and recent deliveries.",
    sections: [
      ["Monitored listings", "Connected servers", "Discord bot", "Delivery errors"],
      ["Recent Delivery Log", "Vehicle", "Guild ID", "Method"],
    ],
  },
  {
    key: "admin_servers",
    owner: "AdminServersPage",
    title: "Connected Discord Servers",
    description: "Inspect bot installations, alert channel readiness, role counts, and notification delivery logs.",
    sections: [
      ["Server", "Environment", "Configuration", "Widget", "Mention Roles"],
    ],
  },
  {
    key: "admin_onboarding",
    owner: "OnboardingPage",
    title: "Onboarding",
    description: "Review missing alert channels and send authorized setup instructions privately.",
    sections: [
      ["Servers"],
      ["Message & delivery", "Automatic delivery"],
      ["History"],
    ],
  },
  {
    key: "admin_widgets",
    owner: "AdminWidgetsPage",
    title: "Status Widgets",
    description: "Manage live widgets, templates, and synchronization. Widgets update when their content changes.",
    sections: [
      ["Deployed widgets", "No reported errors", "Sync errors"],
      ["Active Widget Deployments", "Server & Channel", "Template Preset", "Status", "Last Sync"],
    ],
  },
  {
    key: "admin_embeds",
    owner: "AdminEmbedsPage",
    title: "Embed & Widget Presentation",
    description: "Independently customize In Stock alerts, Sold Out updates, and Live Status Widget templates with dynamic variables, section ordering, and live Discord previews.",
    sections: [
      ["In Stock Announcements", "In Stock Drop Template", "Live Discord Preview — In Stock"],
      ["Sold Out Announcements", "Sold Out Update Template", "Live Discord Preview — Sold Out"],
      ["Live Widget Discord Preview"],
    ],
  },
  {
    key: "admin_metadata",
    owner: "AdminMetadataPage",
    title: "Vehicle Metadata Overrides",
    description: "Inspect extracted storefront metadata and configure clean administrator overrides without overwriting preserved listing records.",
    sections: [
      ["Original Storefront Record"],
      ["Auto-Extracted Capabilities & Terms", "Deterministic metadata extracted strictly from storefront text without inventing unverified traits."],
      ["Administrator Presentation Overrides", "Leave text fields blank to continue inheriting auto-extracted values. Overrides apply across public cards, modals, Discord embeds, and live status widgets.", "Display Name Override"],
    ],
  },
  {
    key: "admin_images",
    owner: "AdminImagesPage",
    title: "Image Manager & Placement",
    description: "Upload, replace, and reorder up to 10 high-resolution angles per listing directly inside Cloudflare R2 (everfall-media).",
    sections: [
      ["Slot 0 — Primary Card Thumbnail"],
      ["Widget Artwork", "Widget source for future listings"],
      ["Image Slots (0 – 9)"],
    ],
  },
  {
    key: "admin_pages",
    owner: "AdminPagesPage",
    title: "Pages & Content Editor",
    description: "Edit page content, sections, icons, and appearance with live previews.",
    sections: [
      ["Workspace Mode", "Page Sections", "Visual Graph Studio"],
    ],
  },
  {
    key: "admin_hero",
    owner: "AdminPagesPage",
    title: "Pages & Content Editor",
    description: "Edit page content, sections, icons, and appearance with live previews.",
    sections: [
      ["Workspace Mode", "Hero Section Focused", "Page Sections", "Visual Graph Studio"],
      ["Hero Colors & Style", "Adjust the homepage hero and see the result in Preview.", "Headline weight", "Background animation"],
    ],
  },
  {
    key: "admin_changelog",
    owner: "AdminChangelogPage",
    title: "Manage Release Notes",
    description: "Publish versioned updates for signed-in members. Explain useful features and improvements in everyday language; leave out internal tools and infrastructure details.",
    sections: [
      ["Versions"],
      ["Member preview"],
    ],
  },
  {
    key: "admin_monitor",
    owner: "AdminMonitorPage",
    title: "Store Monitoring",
    description: "Inspect 7-day storefront verification telemetry, live auto-sync logs, and run read-only scans without triggering new drop alerts.",
    sections: [
      ["Store Verification Log (7-Day Retention)", "Timestamp", "Trigger / Runner", "Outcome", "Response", "Activity", "Result"],
      ["Tracked Listings & Verification State", "Vehicle", "Stock", "Metadata Readiness", "HTTP Status", "Last Verified"],
    ],
  },
  {
    key: "admin_dispatch",
    owner: "AdminDispatchPage",
    title: "Dispatch & Deliveries",
    description: "Publish drop embeds, edit already-deployed Discord messages in-place (including Sold Out updates), recover untracked announcements, and manage live server status widgets.",
    sections: [
      ["1. Select Vehicle Listing"],
      ["2. Destination Servers & Deployed Embeds", "Include Mention Roles", "Allow Re-send if Already Sent"],
      ["Dispatch History", "Vehicle", "Guild / Message ID", "Method", "Environment"],
    ],
  },
  {
    key: "admin_testing",
    owner: "AdminTestingPage",
    title: "Isolated Test Environment",
    description: "Designate dedicated test Discord servers and send verified preview notifications without pinging roles or touching production servers.",
    sections: [
      ["Server Environment Designations"],
      ["Send Test Notification"],
    ],
  },
  {
    key: "admin_bot",
    owner: "AdminBotPage",
    title: "Bot Control",
    description: "Manage Discord connections, command responses, and server readiness.",
    sections: [
      ["Overview", "Command sync", "Bot connection", "Servers & widgets", "Last command sync", "Bot Operational Controls", "Bot Identity & Bindings"],
      ["Commands"],
      ["Platform Server"],
    ],
  },
];

export function buildAdminPageRecipes() {
  return recipes.map(({ key, owner, title, description, sections }, order) => {
    const slug = key === "admin_overview" ? "admin" : key.replace("_", "-");
    const route: RouteManifestEntry = {
      id: "route-" + slug,
      slug,
      path: "/" + slug.replace("-", "/"),
      aliases: [],
      locale: "en-US",
      folderId: "folder-admin",
      order,
      shellId: "shell-workspace",
      documentId: "doc-" + slug,
      title: title + " | Everfall Limited Watcher",
      description,
      robots: "noindex,nofollow",
      canonicalMode: "self",
      minAudience: "admin",
      enabled: true,
      builtInKey: key,
    };
    const document: PageGraphDocument = {
      id: route.documentId,
      routeId: route.id,
      rootNodeIds: [],
      nodes: {},
      salvagedNodes: {},
    };
    const source = "src/web/features/admin/" + owner + ".tsx";

    function add(key: string, name: string, kind: GraphNode["kind"], parentId: string | null, order: number) {
      const id = slug + "-" + key;
      document.nodes[id] = {
        id, name, kind, order, parentId,
        slotName: parentId ? "default" : "root",
        visibleAudiences: ["admin"],
        disposition: "authored",
        originTag: "migrated_legacy",
        legacySourceKey: source + "#" + key,
        props: kind === "stack" ? {} : { text: name },
        ...(kind === "heading" ? { headingLevel: parentId === slug + "-surface" ? 1 : 2 } : {}),
      };
      if (!parentId) document.rootNodeIds.push(id);
      return id;
    }

    const header = add("surface", title, "stack", null, 0);
    add("title", title, "heading", header, 0);
    add("description", description, "text", header, 1);
    sections.forEach(([label, ...parts], index) => {
      const prefix = "section-" + index;
      const section = add(prefix, label, "stack", null, index + 1);
      add(prefix + "-heading", label, "heading", section, 0);
      parts.forEach((part, i) => add(prefix + "-part-" + i, part, "text", section, i + 1));
    });
    return { route, document, source };
  });
}
