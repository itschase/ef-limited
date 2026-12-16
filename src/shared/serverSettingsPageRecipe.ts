import type { GraphNode, PageGraphDocument, RouteManifestEntry } from "./pageGraph";

const source = "src/web/features/dashboard/DashboardPage.tsx (per-server panel)";

// Editable presentation only. Runtime guild selection, role checks and mutations
// remain in DashboardPage; the studio never resolves a real guild for this recipe.
export function buildServerSettingsPageRecipe() {
  const route: RouteManifestEntry = {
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
  };
  const document: PageGraphDocument = {
    id: route.documentId,
    routeId: route.id,
    rootNodeIds: [],
    nodes: {},
    salvagedNodes: {},
  };

  function add(key: string, text: string, kind: "stack" | "heading" | "text", parentId: string | null, order: number) {
    const id = "srv-settings-" + key;
    const node: GraphNode = {
      id, name: text, kind, order, parentId,
      slotName: parentId ? "default" : "root",
      visibleAudiences: ["manager", "admin"],
      disposition: "authored",
      originTag: "migrated_legacy",
      legacySourceKey: source + "#" + key,
      props: kind === "stack" ? {} : { text },
      ...(kind === "heading" ? { headingLevel: parentId === "srv-settings-intro" ? 1 : 2 } : {}),
    };
    document.nodes[id] = node;
    if (!parentId) document.rootNodeIds.push(id);
    return id;
  }

  const intro = add("intro", "Settings introduction", "stack", null, 0);
  add("title", "Server Settings", "heading", intro, 0);
  add("intro-caption", route.description, "text", intro, 1);
  const settings = add("channels", "Channel & roles", "stack", null, 1);
  add("channel-heading", "Channel & roles", "heading", settings, 0);
  add("notification-channel", "Notification Channel", "text", settings, 1);
  add("notification-guidance", "Choose where new limited drop notifications will be posted.", "text", settings, 2);
  add("test-guidance", "Test notifications require a designated Test server.", "text", settings, 3);
  const surfaces = [
    ["customizations", "Customizations"],
    ["live-widget", "Live Widget"],
    ["vehicle-cards", "Vehicle Cards"],
  ];
  surfaces.forEach(([key, title], index) => {
    const section = add(key, title, "stack", null, index + 2);
    add(key + "-heading", title, "heading", section, 0);
  });
  return { route, document, source };
}
