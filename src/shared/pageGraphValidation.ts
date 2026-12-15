import type { GraphNode, RouteManifestEntry, SiteGraphDocument } from "./pageGraph";
import { definitionContainsCycle } from "./graphCommands";

export const RESERVED_ROUTE_PREFIXES = [
  "/api",
  "/admin",
  "/auth",
  "/login",
  "/logout",
  "/cron",
  "/interactions",
  "/discord",
  "/media",
  "/health",
  "/.well-known",
  "/register-commands",
];

export const BUILTIN_FIXED_PATHS = [
  "/",
  "/features",
  "/about",
  "/privacy-policy",
  "/terms-of-service",
  "/history",
  "/changelog",
  "/dashboard",
];

export function normalizeRoutePath(rawPath: string): string {
  let decoded = rawPath.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw if malformed percent sequence so validation flags it cleanly
  }
  const normalized = decoded.toLowerCase().replace(/\/+/g, "/");
  if (normalized.length > 1 && normalized.endsWith("/")) {
    return normalized.slice(0, -1);
  }
  return normalized || "/";
}

export function isReservedSystemPath(candidatePath: string): boolean {
  const norm = normalizeRoutePath(candidatePath);
  return RESERVED_ROUTE_PREFIXES.some(
    (prefix) => norm === prefix || norm.startsWith(`${prefix}/`),
  );
}

export interface GraphValidationIssue {
  severity: "error" | "warning";
  code:
    | "RESERVED_PATH"
    | "ROUTE_COLLISION"
    | "ALIAS_CONFLICT"
    | "PRIVATE_SOCIAL_IMAGE"
    | "INVALID_CANONICAL"
    | "DEFINITION_CYCLE"
    | "HEADING_SKIP"
    | "MISSING_ALT"
    | "NESTED_INTERACTIVE"
    | "LEGAL_LINK_MISSING";
  message: string;
  routeId?: string;
  documentId?: string;
  nodeId?: string;
}

export function validateSiteGraph(graph: SiteGraphDocument): GraphValidationIssue[] {
  const issues: GraphValidationIssue[] = [];
  const claimedPaths = new Map<string, RouteManifestEntry>();

  // 1. Routes & aliases collision & reserved system path validation (A04, A05, E08, G09, G23)
  for (const route of Object.values(graph.routes)) {
    const normPath = normalizeRoutePath(route.path);
    if (!route.builtInKey && isReservedSystemPath(normPath)) {
      issues.push({
        severity: "error",
        code: "RESERVED_PATH",
        routeId: route.id,
        message: `Route "${route.path}" collides with a reserved system path.`,
      });
    }
    if (!route.builtInKey && BUILTIN_FIXED_PATHS.includes(normPath)) {
      issues.push({
        severity: "error",
        code: "ROUTE_COLLISION",
        routeId: route.id,
        message: `Custom route "${route.path}" cannot claim built-in path "${normPath}".`,
      });
    }
    const existing = claimedPaths.get(normPath);
    if (existing && existing.id !== route.id) {
      issues.push({
        severity: "error",
        code: "ROUTE_COLLISION",
        routeId: route.id,
        message: `Path "${route.path}" conflicts with existing route "${existing.title}".`,
      });
    } else {
      claimedPaths.set(normPath, route);
    }

    for (const alias of route.aliases || []) {
      const normAlias = normalizeRoutePath(alias);
      if (isReservedSystemPath(normAlias)) {
        issues.push({
          severity: "error",
          code: "RESERVED_PATH",
          routeId: route.id,
          message: `Alias "${alias}" targets reserved system prefix.`,
        });
        continue;
      }
      if (normAlias === normPath) {
        issues.push({
          severity: "error",
          code: "ALIAS_CONFLICT",
          routeId: route.id,
          message: `Alias "${alias}" points to the route's own active path (redirect loop).`,
        });
        continue;
      }
      const owner = claimedPaths.get(normAlias);
      if (owner && owner.id !== route.id) {
        issues.push({
          severity: "error",
          code: "ALIAS_CONFLICT",
          routeId: route.id,
          message: `Alias "${alias}" collides with "${owner.path}".`,
        });
      } else {
        claimedPaths.set(normAlias, route);
      }
    }

    // G23: canonical & private social image checks
    if (
      route.canonicalMode === "custom" &&
      route.canonicalCustom &&
      !/^(\/|https:\/\/[a-z0-9.-]+)/i.test(route.canonicalCustom.trim())
    ) {
      issues.push({
        severity: "error",
        code: "INVALID_CANONICAL",
        routeId: route.id,
        message: `Route "${route.path}" has an invalid canonical URL.`,
      });
    }
    if (
      route.socialImageRef &&
      (/\/api\/admin\//i.test(route.socialImageRef) ||
        /quarantine:/i.test(route.socialImageRef) ||
        /private:/i.test(route.socialImageRef))
    ) {
      issues.push({
        severity: "error",
        code: "PRIVATE_SOCIAL_IMAGE",
        routeId: route.id,
        message: `Route "${route.path}" cannot use a restricted/private image as a public share card.`,
      });
    }
  }

  // 2. Component definitions cycle check (A20)
  for (const def of Object.values(graph.definitions)) {
    if (definitionContainsCycle(graph.definitions, def.id)) {
      issues.push({
        severity: "error",
        code: "DEFINITION_CYCLE",
        message: `Component definition "${def.name}" contains a cyclic self-reference.`,
      });
    }
  }

  // 3. Per-document accessibility checks (C18 heading outline, B21 alt, F13 nested interactive)
  for (const doc of Object.values(graph.documents)) {
    const walkOrdered: GraphNode[] = [];
    const visit = (parentId: string | null, slotName: string) => {
      const children = Object.values(doc.nodes)
        .filter((n) => n.parentId === parentId && n.slotName === slotName)
        .sort((a, b) => a.order - b.order);
      for (const child of children) {
        walkOrdered.push(child);
        visit(child.id, "default");
      }
    };
    visit(null, "root");

    let prevHeading = 0;
    for (const node of walkOrdered) {
      if (node.kind === "heading" && node.headingLevel) {
        if (prevHeading > 0 && node.headingLevel > prevHeading + 1) {
          issues.push({
            severity: "warning",
            code: "HEADING_SKIP",
            documentId: doc.id,
            nodeId: node.id,
            message: `Heading "${node.name}" skips from h${prevHeading} to h${node.headingLevel}.`,
          });
        }
        prevHeading = node.headingLevel;
      }
      if (
        node.kind === "image" &&
        !node.decorative &&
        (!node.altText || !node.altText.trim())
      ) {
        issues.push({
          severity: "warning",
          code: "MISSING_ALT",
          documentId: doc.id,
          nodeId: node.id,
          message: `Image "${node.name}" is marked non-decorative but has empty alt text.`,
        });
      }
      // Check interactive ancestor hazard (F13)
      if (node.kind === "button" || node.kind === "link") {
        let p = node.parentId;
        while (p) {
          const ancestor = doc.nodes[p];
          if (!ancestor) break;
          if (ancestor.kind === "link" || ancestor.kind === "button") {
            issues.push({
              severity: "error",
              code: "NESTED_INTERACTIVE",
              documentId: doc.id,
              nodeId: node.id,
              message: `Interactive "${node.name}" cannot be nested inside interactive "${ancestor.name}".`,
            });
            break;
          }
          p = ancestor.parentId;
        }
      }
    }
  }

  return issues;
}
