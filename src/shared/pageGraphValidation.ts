import { HOME_MONITORING_CODEC, HOME_MONITORING_DOC, HOME_MONITORING_NODE, isHomeMonitoringCard, isHomeMonitoringSlot } from "./homeMonitoringNodes";
import { HOME_RELEASE_BADGE_NODE, HOME_RELEASE_DOCUMENT, HOME_RELEASE_TEMPLATE, getHomeReleaseCardTemplate, isCanonicalHomeReleaseBadge, isHomeReleaseBadgeSlot } from "./homeReleasePresentation";
import type { GraphNode, RouteManifestEntry, SiteGraphDocument } from "./pageGraph";
import { resolveComponentDefinition } from "./graphResolution";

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

function isInteractiveKind(kind: GraphNode["kind"]): boolean {
  return kind === "button" || kind === "link";
}

function hasParentCycleLocal(
  nodes: Record<string, GraphNode>,
  nodeId: string,
  candidateParentId: string | null,
): boolean {
  let cursor = candidateParentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === nodeId || visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = nodes[cursor]?.parentId ?? null;
  }
  return false;
}

export function hasDefinitionCycle(
  definitions: SiteGraphDocument["definitions"],
  definitionId: string,
  stack = new Set<string>(),
  version = definitions[definitionId]?.version,
): boolean {
  const key = definitionId + "@" + version;
  if (stack.has(definitionId) || stack.has(key)) return true;
  const active = definitions[definitionId];
  const def = active?.version === version ? active : active?.versions?.[version];
  if (!def) return false;
  const next = new Set(stack);
  next.add(key);
  for (const { definitionRef: ref } of Object.values(def.nodes)) {
    if (ref && hasDefinitionCycle(definitions, ref.definitionId, next, ref.version)) return true;
  }
  return false;
}

export interface PlacementValidationInput {
  graph: SiteGraphDocument;
  documentId: string;
  targetParentId: string | null;
  targetSlotName?: string;
  incomingRootNodes: GraphNode[];
  candidateSubtreeNodes?: GraphNode[];
  ignoreExistingNodeIds?: string[];
  checkTargetLocked?: boolean;
}

export function validatePlacement(
  input: PlacementValidationInput,
): { valid: boolean; code?: string; error?: string } {
  const doc = input.graph.documents[input.documentId];
  if (!doc) {
    return { valid: false, code: "DOCUMENT_MISSING", error: "Destination document does not exist." };
  }
  const targetParentId = input.targetParentId;
  const targetParent = targetParentId ? doc.nodes[targetParentId] : undefined;
  if (targetParentId && !targetParent) {
    return { valid: false, code: "PARENT_MISSING", error: "Destination container does not exist." };
  }
  if (input.checkTargetLocked !== false && targetParent?.locked) {
    return {
      valid: false,
      code: "LOCKED_TARGET",
      error: targetParent.lockReason || `Destination "${targetParent.name}" is locked.`,
    };
  }

  const slotName = targetParentId === null ? "root" : input.targetSlotName || "default";
  const ignored = new Set(input.ignoreExistingNodeIds || []);

  const monitoringSlot = doc.id === HOME_MONITORING_DOC && targetParentId === HOME_MONITORING_NODE &&
    isHomeMonitoringSlot(slotName);
  const activeMonitoringSlot = monitoringSlot && targetParent?.props[HOME_MONITORING_CODEC] === 1;
  const monitoringCards = (input.candidateSubtreeNodes ?? input.incomingRootNodes).filter(isHomeMonitoringCard);
  if ((monitoringSlot || monitoringCards.length) &&
      !(activeMonitoringSlot && monitoringCards.length === 1 && input.incomingRootNodes.length === 1 &&
        input.incomingRootNodes[0] === monitoringCards[0] &&
        doc.nodes[monitoringCards[0].id] === monitoringCards[0] && ignored.has(monitoringCards[0].id))) {
    return { valid: false, code: "NATIVE_HOME_MONITORING_SCOPE",
      error: "Move the existing monitoring card between its own Home placements." };
  }

  const homeBadgeParent = doc.id === HOME_RELEASE_DOCUMENT && targetParentId === HOME_RELEASE_TEMPLATE;
  const customBadgeSlot = slotName !== "badge" && isHomeReleaseBadgeSlot(slotName);
  const nativeBadgeIncoming = input.incomingRootNodes.find(node => node.id === HOME_RELEASE_BADGE_NODE &&
    (doc.id === HOME_RELEASE_DOCUMENT || input.graph.documents[HOME_RELEASE_DOCUMENT]?.nodes[node.id] === node));
  const nativeBadgeMove = Boolean(homeBadgeParent && customBadgeSlot &&
    input.incomingRootNodes.length === 1 && nativeBadgeIncoming && doc.nodes[nativeBadgeIncoming.id] === nativeBadgeIncoming &&
    ignored.has(nativeBadgeIncoming.id) && isCanonicalHomeReleaseBadge(nativeBadgeIncoming) &&
    isHomeReleaseBadgeSlot(nativeBadgeIncoming.slotName) && getHomeReleaseCardTemplate(input.graph) === targetParent);
  if ((nativeBadgeIncoming && !nativeBadgeMove) || (homeBadgeParent && customBadgeSlot && !nativeBadgeMove)) {
    return { valid: false, code: "NATIVE_HOME_BADGE_SCOPE",
      error: "Move the existing Home availability badge between its own card placements." };
  }
  if (nativeBadgeMove && (targetParent?.slotOverrides?.[nativeBadgeIncoming!.slotName]?.mode === "blank" ||
      targetParent?.slotOverrides?.[nativeBadgeIncoming!.slotName]?.mode === "inherit" ||
      targetParent?.slotOverrides?.[slotName]?.mode === "blank" ||
      targetParent?.slotOverrides?.[slotName]?.mode === "inherit" ||
      Object.values(doc.nodes).some(node => node.id !== HOME_RELEASE_BADGE_NODE && node.parentId === targetParentId && node.slotName === slotName))) {
    return { valid: false, code: "NATIVE_HOME_BADGE_OCCUPIED",
      error: "This badge placement is explicitly blank, inherited, or already occupied." };
  }

  // Cycle checks for existing nodes
  for (const incoming of input.incomingRootNodes) {
    if (doc.nodes[incoming.id] && hasParentCycleLocal(doc.nodes, incoming.id, targetParentId)) {
      return {
        valid: false,
        code: "PARENT_CYCLE",
        error: "Cannot move a component inside itself or one of its descendants.",
      };
    }
  }
  for (const incoming of input.candidateSubtreeNodes || input.incomingRootNodes) {
    const ref = incoming.definitionRef;
    if (ref && !resolveComponentDefinition(input.graph, ref).definition) {
      return {
        valid: false,
        code: "DEFINITION_REVISION_MISMATCH",
        error: "Restore the referenced component revision before placing this instance.",
      };
    }
    if (
      ref && hasDefinitionCycle(input.graph.definitions, ref.definitionId, new Set(), ref.version)
    ) {
      return {
        valid: false,
        code: "DEFINITION_CYCLE",
        error: "Cannot place a recursive reusable component definition.",
      };
    }
  }

  // Slot rules from target definition (or explicit slots)
  if (targetParent?.definitionRef) {
    const defRes = resolveComponentDefinition(input.graph, targetParent.definitionRef);
    const def = defRes.definition;
    if (defRes.revisionMismatch || !def) {
      return {
        valid: false,
        code: "DEFINITION_REVISION_MISMATCH",
        error: "Target component instance pins a missing or mismatched definition revision.",
      };
    }
    if (def.slots && def.slots.length > 0) {
      const slotDecl = def.slots.find((s) => s.name === slotName);
      if (!slotDecl && slotName !== "default" && !nativeBadgeMove) {
        return {
          valid: false,
          code: "UNKNOWN_SLOT",
          error: `Container "${targetParent.name}" does not declare slot "${slotName}".`,
        };
      }
      if (slotDecl) {
        if (slotDecl.allowedKinds && slotDecl.allowedKinds.length > 0) {
          for (const incoming of input.incomingRootNodes) {
            if (!slotDecl.allowedKinds.includes(incoming.kind)) {
              return {
                valid: false,
                code: "SLOT_DISALLOWED_KIND",
                error: `Slot "${slotDecl.label || slotName}" only accepts [${slotDecl.allowedKinds.join(", ")}], not "${incoming.kind}".`,
              };
            }
          }
        }
        if (typeof slotDecl.maxItems === "number") {
          const existingCount = Object.values(doc.nodes).filter(
            (n) => !ignored.has(n.id) && n.parentId === targetParentId && n.slotName === slotName,
          ).length;
          if (existingCount + input.incomingRootNodes.length > slotDecl.maxItems) {
            return {
              valid: false,
              code: "SLOT_CAPACITY",
              error: `Slot "${slotDecl.label || slotName}" accepts at most ${slotDecl.maxItems} item(s).`,
            };
          }
        }
      }
    }
  }

  // Nested interactive hazard guard (F13): neither ancestors nor subtree may stack interactive controls
  let interactiveAncestor: GraphNode | undefined;
  let cursor = targetParentId;
  const seenAncestors = new Set<string>();
  while (cursor) {
    if (seenAncestors.has(cursor)) break;
    seenAncestors.add(cursor);
    const anc = doc.nodes[cursor];
    if (!anc) break;
    if (isInteractiveKind(anc.kind)) {
      interactiveAncestor = anc;
      break;
    }
    cursor = anc.parentId;
  }

  const allIncoming = input.candidateSubtreeNodes || input.incomingRootNodes;
  if (interactiveAncestor) {
    const offending = allIncoming.find((n) => isInteractiveKind(n.kind));
    if (offending) {
      return {
        valid: false,
        code: "NESTED_INTERACTIVE",
        error: `Cannot place interactive "${offending.name}" inside interactive "${interactiveAncestor.name}".`,
      };
    }
  }

  // Also check internally within candidateSubtreeNodes if a root interactive contains another interactive
  if (allIncoming.length > 1) {
    const incomingMap = new Map(allIncoming.map((n) => [n.id, n]));
    for (const n of allIncoming) {
      if (!isInteractiveKind(n.kind)) continue;
      let p = n.parentId;
      const seen = new Set<string>();
      while (p && !seen.has(p)) {
        seen.add(p);
        const pNode = incomingMap.get(p);
        if (!pNode) break;
        if (isInteractiveKind(pNode.kind)) {
          return {
            valid: false,
            code: "NESTED_INTERACTIVE",
            error: `Interactive "${n.name}" cannot be nested inside "${pNode.name}".`,
          };
        }
        p = pNode.parentId;
      }
    }
  }

  return { valid: true };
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
    if (hasDefinitionCycle(graph.definitions, def.id)) {
      issues.push({
        severity: "error",
        code: "DEFINITION_CYCLE",
        message: `Component definition "${def.name}" contains a cyclic self-reference.`,
      });
    }
  }

  // 3. Per-document accessibility checks across all named slots (C18 heading outline, B21 alt, F13 nested interactive)
  for (const doc of Object.values(graph.documents)) {
    const walkOrdered: GraphNode[] = [];
    const seen = new Set<string>();
    const visit = (parentId: string | null) => {
      const children = Object.values(doc.nodes)
        .filter((n) => n.parentId === parentId && (parentId !== null || n.slotName === "root"))
        .sort((a, b) => a.slotName.localeCompare(b.slotName) || a.order - b.order);
      for (const child of children) {
        if (seen.has(child.id)) continue;
        seen.add(child.id);
        walkOrdered.push(child);
        visit(child.id);
      }
    };
    visit(null);

    // Also include any orphaned nodes for completeness checks
    for (const node of Object.values(doc.nodes)) {
      if (!seen.has(node.id)) walkOrdered.push(node);
    }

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
        !(node.props.useVehicleNameAsAlt && node.binding?.providerId === "releases") &&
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
      if (isInteractiveKind(node.kind)) {
        let p = node.parentId;
        const ancVisited = new Set<string>();
        while (p && !ancVisited.has(p)) {
          ancVisited.add(p);
          const ancestor = doc.nodes[p];
          if (!ancestor) break;
          if (isInteractiveKind(ancestor.kind)) {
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
