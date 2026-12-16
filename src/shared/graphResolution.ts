import type {
  ComponentDefinition,
  GraphNode,
  PageGraphDocument,
  SiteGraphDocument,
} from "./pageGraph";

export type ScopeChildren = (
  nodes: Record<string, GraphNode>,
  parentId: string | null | undefined,
) => readonly GraphNode[];

/** Use one index per synchronous renderer pass; never keep it across mutable draft edits. */
export function createScopeChildrenIndex(): ScopeChildren {
  const indices = new WeakMap<Record<string, GraphNode>, Map<string | null, GraphNode[]>>();
  return (nodes, parentId) => {
    if (parentId === undefined) return [];
    let byParent = indices.get(nodes);
    if (!byParent) {
      byParent = new Map();
      for (const node of Object.values(nodes)) {
        const children = byParent.get(node.parentId);
        if (children) children.push(node);
        else byParent.set(node.parentId, [node]);
      }
      indices.set(nodes, byParent);
    }
    return byParent.get(parentId) ?? [];
  };
}

const scanScopeChildren: ScopeChildren = (nodes, parentId) =>
  Object.values(nodes).filter(node => node.parentId === parentId);

export interface ResolvedDefinitionResult {
  definition?: Omit<ComponentDefinition, "versions"> & { versions?: ComponentDefinition["versions"] };
  revisionMismatch: boolean;
  expectedVersion?: number;
  actualVersion?: number;
}

export interface ResolvedSlotChild {
  node: GraphNode;
  source: "authored" | "definition";
  definitionId?: string;
  definitionVersion?: number;
  /** Node map to query when descending into this child's own slots. */
  scopeNodesById: Record<string, GraphNode>;
}

export interface SlotResolutionResult {
  mode: "blank" | "replace" | "inherit" | "authored" | "cycle_blocked" | "revision_mismatch";
  children: ResolvedSlotChild[];
  revisionMismatch?: boolean;
}

export function resolveComponentDefinition(
  graph: Pick<SiteGraphDocument, "definitions">,
  ref?: { definitionId: string; version: number } | null,
): ResolvedDefinitionResult {
  if (!ref) return { revisionMismatch: false };
  const def = graph.definitions[ref.definitionId];
  if (!def) {
    return {
      revisionMismatch: true,
      expectedVersion: ref.version,
    };
  }
  if (def.version === ref.version) {
    return { definition: def, revisionMismatch: false };
  }
  const archived = def.versions?.[ref.version];
  if (archived && archived.version === ref.version) {
    return {
      definition: { ...archived, versions: def.versions },
      revisionMismatch: false,
    };
  }
  return {
    revisionMismatch: true,
    expectedVersion: ref.version,
    actualVersion: def.version,
  };
}

/**
 * Shared revision-aware, ancestor-scoped slot resolver used by both
 * GraphRenderer and executeDetachInstance so live rendering and detached trees match.
 */
export function resolveSlotChildren(params: {
  graph: SiteGraphDocument;
  scopeNodesById: Record<string, GraphNode>;
  parentId: string | null;
  slotName: string;
  visitedDefs?: Set<string>;
  childrenInScope?: ScopeChildren;
}): SlotResolutionResult {
  const { graph, scopeNodesById, parentId, slotName, childrenInScope = scanScopeChildren } = params;
  const visitedDefs = params.visitedDefs ?? new Set<string>();
  const effectiveSlot = parentId === null ? "root" : slotName || "default";
  const parentNode = parentId ? scopeNodesById[parentId] : undefined;
  const override = parentNode?.slotOverrides?.[effectiveSlot];

  if (override?.mode === "blank") {
    return { mode: "blank", children: [] };
  }

  const authored = childrenInScope(scopeNodesById, parentId)
    .filter((n) => n.slotName === effectiveSlot)
    .sort((a, b) => a.order - b.order);

  if (override?.mode === "replace") {
    return {
      mode: "replace",
      children: authored.map((node) => ({
        node,
        source: "authored",
        scopeNodesById,
      })),
    };
  }

  // Prefer authored children unless explicitly forced to "inherit"
  if (authored.length > 0 && override?.mode !== "inherit") {
    return {
      mode: "authored",
      children: authored.map((node) => ({
        node,
        source: "authored",
        scopeNodesById,
      })),
    };
  }

  if (parentNode?.definitionRef) {
    const defKey = `${parentNode.definitionRef.definitionId}@${parentNode.definitionRef.version}`;
    if (visitedDefs.has(parentNode.definitionRef.definitionId) || visitedDefs.has(defKey)) {
      return { mode: "cycle_blocked", children: [] };
    }
    const resolvedDef = resolveComponentDefinition(graph, parentNode.definitionRef);
    if (resolvedDef.revisionMismatch || !resolvedDef.definition) {
      return {
        mode: "revision_mismatch",
        children: [],
        revisionMismatch: true,
      };
    }
    const def = resolvedDef.definition;
    const matchedDefParentId = def.rootNodeIds[0];
    if (!matchedDefParentId) {
      return { mode: "inherit", children: [] };
    }
    const defChildren = childrenInScope(def.nodes, matchedDefParentId)
      .filter((dn) => dn.slotName === effectiveSlot)
      .sort((a, b) => a.order - b.order);

    return {
      mode: "inherit",
      children: defChildren.map((dn) => ({
        node: dn,
        source: "definition",
        definitionId: def.id,
        definitionVersion: def.version,
        scopeNodesById: def.nodes,
      })),
    };
  }

  return {
    mode: "authored",
    children: authored.map((node) => ({
      node,
      source: "authored",
      scopeNodesById,
    })),
  };
}

/**
 * Returns every slot name populated or declared on a parent node (authored + definition + overrides).
 */
export function collectChildSlotNames(params: {
  graph: SiteGraphDocument;
  scopeNodesById: Record<string, GraphNode>;
  parentNode: GraphNode;
  childrenInScope?: ScopeChildren;
}): string[] {
  const { graph, scopeNodesById, parentNode, childrenInScope = scanScopeChildren } = params;
  const slots = new Set<string>();
  if (parentNode.definitionRef) {
    const resolved = resolveComponentDefinition(graph, parentNode.definitionRef);
    if (resolved.definition) {
      for (const s of resolved.definition.slots || []) {
        slots.add(s.name);
      }
      const rootId = resolved.definition.rootNodeIds[0];
      const matchedParent = rootId;
      for (const dn of childrenInScope(resolved.definition.nodes, matchedParent)) {
        slots.add(dn.slotName || "default");
      }
    }
  }
  for (const s of Object.keys(parentNode.slotOverrides || {})) slots.add(s);
  for (const child of childrenInScope(scopeNodesById, parentNode.id)) {
    slots.add(child.slotName || "default");
  }
  if (slots.size === 0) slots.add("default");
  return [...slots];
}

export function getEffectiveInstanceNode(
  graph: SiteGraphDocument,
  node: GraphNode,
): GraphNode {
  if (!node.definitionRef) return node;
  const resolved = resolveComponentDefinition(graph, node.definitionRef);
  if (!resolved.definition) return node;
  const defRoot = resolved.definition.nodes[resolved.definition.rootNodeIds[0]];
  if (!defRoot) return node;
  return {
    ...node,
    props: { ...defRoot.props, ...node.props },
    styles: {
      ...defRoot.styles,
      ...resolved.definition.variantPresets?.find((preset) => preset.id === node.variantId)?.styles,
      ...node.styles,
    },
  };
}

/**
 * Materializes the full resolved subtree (including nested instances and slot overrides)
 * into a concrete PageGraphDocument during detach without losing or duplicating slots.
 */
export function materializeDetachedSubtree(params: {
  graph: SiteGraphDocument;
  doc: PageGraphDocument;
  instanceNode: GraphNode;
}): {
  ok: boolean;
  error?: string;
  updatedInstance?: GraphNode;
  createdNodes: GraphNode[];
} {
  const { graph, doc, instanceNode } = params;
  if (!instanceNode.definitionRef) {
    return { ok: false, error: "Node is not a component instance.", createdNodes: [] };
  }
  const resolved = resolveComponentDefinition(graph, instanceNode.definitionRef);
  if (resolved.revisionMismatch || !resolved.definition) {
    return {
      ok: false,
      error: resolved.actualVersion !== undefined
        ? `Definition revision mismatch: instance pins v${resolved.expectedVersion}, active definition is v${resolved.actualVersion}.`
        : "Source component definition is missing.",
      createdNodes: [],
    };
  }

  function concreteNode(source: GraphNode) {
    const copy = structuredClone(getEffectiveInstanceNode(graph, source));
    delete copy.definitionRef;
    delete copy.variantId;
    copy.originTag = "authored";
    if (copy.disposition === "inherited") copy.disposition = "authored";
    return copy;
  }
  const updatedInstance = concreteNode(instanceNode);
  const createdNodes: GraphNode[] = [];
  const existingIds = new Set(Object.keys(doc.nodes));

  const allocUniqueId = (baseId: string): string => {
    let candidate = baseId;
    let counter = 2;
    while (existingIds.has(candidate)) {
      candidate = `${baseId}-${counter++}`;
    }
    existingIds.add(candidate);
    return candidate;
  };

  function expand(
    parent: GraphNode,
    scopeNodesById: Record<string, GraphNode>,
    target: GraphNode,
    visitedDefs: Set<string>,
  ): string | undefined {
    if (parent.definitionRef && !resolveComponentDefinition(graph, parent.definitionRef).definition) {
      return "Nested component definition revision mismatch.";
    }
    const slots = collectChildSlotNames({ graph, scopeNodesById, parentNode: parent });
    // Retain declaration order when the definition is no longer available.
    if (parent.definitionRef) target.slotOverrides = {};
    for (const slotName of slots) {
      const result = resolveSlotChildren({
        graph, scopeNodesById, parentId: parent.id, slotName, visitedDefs,
      });
      if (result.mode === "cycle_blocked") return "Recursive component reference.";
      if (result.revisionMismatch) return "Component definition revision mismatch.";
      if (parent.definitionRef) {
        target.slotOverrides![slotName] = result.mode === "blank"
          ? { mode: "blank", disposition: "explicit_blank" }
          : { mode: "replace", disposition: "authored" };
      }
      for (const [order, entry] of result.children.entries()) {
        // Local overrides already belong to the document. Children authored
        // inside a definition still need independent document identities.
        if (entry.scopeNodesById === doc.nodes) continue;
        const clone = concreteNode(entry.node);
        clone.id = allocUniqueId(target.id + "--detached-" + entry.node.id);
        clone.parentId = target.id;
        clone.slotName = slotName;
        clone.order = order;
        createdNodes.push(clone);
        const next = new Set(visitedDefs);
        if (entry.definitionId) next.add(entry.definitionId + "@" + entry.definitionVersion);
        const error = expand(entry.node, entry.scopeNodesById, clone, next);
        if (error) return error;
      }
    }
  }

  const error = expand(instanceNode, doc.nodes, updatedInstance, new Set());
  if (error) return { ok: false, error, createdNodes: [] };

  return {
    ok: true,
    updatedInstance,
    createdNodes,
  };
}
