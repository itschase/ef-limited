import type {
  ComponentDefinition,
  GraphNode,
  PageGraphDocument,
  SiteGraphDocument,
} from "./pageGraph";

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
  graph: SiteGraphDocument,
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
}): SlotResolutionResult {
  const { graph, scopeNodesById, parentId, slotName } = params;
  const visitedDefs = params.visitedDefs ?? new Set<string>();
  const effectiveSlot = parentId === null ? "root" : slotName || "default";
  const parentNode = parentId ? scopeNodesById[parentId] : undefined;
  const override = parentNode?.slotOverrides?.[effectiveSlot];

  if (override?.mode === "blank") {
    return { mode: "blank", children: [] };
  }

  const authored = Object.values(scopeNodesById)
    .filter((n) => n.parentId === parentId && n.slotName === effectiveSlot)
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
    const defRootId = def.rootNodeIds[0];
    // Scope inherited lookup strictly to the matched definition parent node
    const matchedDefParentId =
      parentNode.id in def.nodes ? parentNode.id : defRootId;
    if (!matchedDefParentId) {
      return { mode: "inherit", children: [] };
    }
    const defChildren = Object.values(def.nodes)
      .filter((dn) => dn.parentId === matchedDefParentId && dn.slotName === effectiveSlot)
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
}): string[] {
  const { graph, scopeNodesById, parentNode } = params;
  const slots = new Set<string>();
  for (const child of Object.values(scopeNodesById)) {
    if (child.parentId === parentNode.id) {
      slots.add(child.slotName || "default");
    }
  }
  if (parentNode.definitionRef) {
    const resolved = resolveComponentDefinition(graph, parentNode.definitionRef);
    if (resolved.definition) {
      for (const s of resolved.definition.slots || []) {
        slots.add(s.name);
      }
      const rootId = resolved.definition.rootNodeIds[0];
      const matchedParent = parentNode.id in resolved.definition.nodes ? parentNode.id : rootId;
      for (const dn of Object.values(resolved.definition.nodes)) {
        if (dn.parentId === matchedParent) {
          slots.add(dn.slotName || "default");
        }
      }
    }
  }
  for (const s of Object.keys(parentNode.slotOverrides || {})) {
    slots.add(s);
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
    styles: { ...(defRoot.styles || {}), ...(node.styles || {}) },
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

  const def = resolved.definition;
  const defRoot = def.nodes[def.rootNodeIds[0]];
  const updatedInstance: GraphNode = structuredClone(instanceNode);
  updatedInstance.props = { ...(defRoot?.props || {}), ...instanceNode.props };
  updatedInstance.styles = { ...(defRoot?.styles || {}), ...(instanceNode.styles || {}) };
  delete updatedInstance.definitionRef;
  delete updatedInstance.variantId;
  updatedInstance.originTag = "authored";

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

  const materializeFromScope = (
    sourceParent: GraphNode,
    sourceScopeNodes: Record<string, GraphNode>,
    concreteParentId: string,
    visitedDefs: Set<string>,
    detachNestedInstances: boolean,
  ) => {
    const slotNames = collectChildSlotNames({
      graph,
      scopeNodesById: sourceScopeNodes,
      parentNode: sourceParent,
    });
    for (const slotName of slotNames) {
      const slotRes = resolveSlotChildren({
        graph,
        scopeNodesById: sourceScopeNodes,
        parentId: sourceParent.id,
        slotName,
        visitedDefs,
      });
      if (slotRes.revisionMismatch || slotRes.mode === "cycle_blocked") continue;

      slotRes.children.forEach((childEntry, idx) => {
        if (childEntry.source === "authored") {
          // Existing document child stays under concreteParentId; ensure nested instances remain consistent
          return;
        }
        const clone = structuredClone(childEntry.node);
        const newId = allocUniqueId(`${concreteParentId}--detached-${childEntry.node.id}`);
        clone.id = newId;
        clone.parentId = concreteParentId;
        clone.slotName = slotName;
        clone.order = idx;
        clone.originTag = "authored";
        clone.disposition = clone.disposition === "inherited" ? "authored" : clone.disposition;

        const nextVisited = new Set(visitedDefs);
        if (childEntry.definitionId) {
          nextVisited.add(childEntry.definitionId);
          nextVisited.add(`${childEntry.definitionId}@${childEntry.definitionVersion}`);
        }

        if (clone.definitionRef && detachNestedInstances) {
          const nestedRes = resolveComponentDefinition(graph, clone.definitionRef);
          if (nestedRes.definition) {
            const nestedRoot = nestedRes.definition.nodes[nestedRes.definition.rootNodeIds[0]];
            clone.props = { ...(nestedRoot?.props || {}), ...clone.props };
            clone.styles = { ...(nestedRoot?.styles || {}), ...(clone.styles || {}) };
            const origNestedRef = clone.definitionRef;
            delete clone.definitionRef;
            delete clone.variantId;
            createdNodes.push(clone);
            // Expand nested definition children cleanly using original childEntry.node & scope
            const virtualNode: GraphNode = {
              ...childEntry.node,
              definitionRef: origNestedRef,
            };
            materializeFromScope(virtualNode, childEntry.scopeNodesById, clone.id, nextVisited, true);
            return;
          }
        }

        createdNodes.push(clone);
        // Descend into any authored children inside this definition node
        materializeFromScope(childEntry.node, childEntry.scopeNodesById, clone.id, nextVisited, detachNestedInstances);
      });
    }
  };

  const initialVisited = new Set<string>([def.id, `${def.id}@${def.version}`]);
  materializeFromScope(instanceNode, doc.nodes, updatedInstance.id, initialVisited, true);

  return {
    ok: true,
    updatedInstance,
    createdNodes,
  };
}
