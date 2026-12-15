import type {
  GraphNode,
  NodeStyleDeclaration,
  PageGraphDocument,
  RouteManifestEntry,
  SiteGraphDocument,
  SlotOverrideMode,
  ValueDisposition,
} from "./pageGraph";
import { hasDefinitionCycle, validatePlacement } from "./pageGraphValidation";
import { materializeDetachedSubtree } from "./graphResolution";

export interface CommandReceipt {
  commandId: string;
  label: string;
  scopeLabel: string;
  affectedNodeIds: string[];
  affectedDocumentIds: string[];
  baseRevision: number;
  resultingRevision: number;
  focusTargetNodeId: string | null;
  unresolvedRemaps: string[];
  timestamp: number;
}

export interface CommandHistoryEntry {
  id: string;
  label: string;
  scopeLabel: string;
  beforeGraph: SiteGraphDocument;
  afterGraph: SiteGraphDocument;
  selectedBefore: string | null;
  selectedAfter: string | null;
}

export interface CommandResult {
  ok: boolean;
  graph: SiteGraphDocument;
  historyEntry?: CommandHistoryEntry;
  receipt?: CommandReceipt;
  selectedNodeId: string | null;
  error?: string;
}

function cloneGraph(graph: SiteGraphDocument): SiteGraphDocument {
  return structuredClone(graph);
}

function normalizeSiblingOrders(doc: PageGraphDocument, parentId: string | null, slotName: string) {
  const siblings = Object.values(doc.nodes)
    .filter((n) => n.parentId === parentId && n.slotName === slotName)
    .sort((a, b) => a.order - b.order);
  siblings.forEach((node, idx) => {
    node.order = idx;
  });
  if (parentId === null && slotName === "root") {
    doc.rootNodeIds = siblings.map((n) => n.id);
  }
}

export function getChildIdsInSlot(
  doc: PageGraphDocument,
  parentId: string | null,
  slotName = "default",
): string[] {
  return Object.values(doc.nodes)
    .filter((n) => n.parentId === parentId && n.slotName === (parentId === null ? "root" : slotName))
    .sort((a, b) => a.order - b.order)
    .map((n) => n.id);
}

export function wouldCreateParentCycle(
  doc: PageGraphDocument,
  nodeId: string,
  candidateParentId: string | null,
): boolean {
  let cursor = candidateParentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === nodeId || visited.has(cursor)) return true;
    visited.add(cursor);
    cursor = doc.nodes[cursor]?.parentId ?? null;
  }
  return false;
}

export function definitionContainsCycle(
  definitions: SiteGraphDocument["definitions"],
  definitionId: string,
  stack = new Set<string>(),
): boolean {
  return hasDefinitionCycle(definitions, definitionId, stack);
}

export function computeFallbackFocusNodeId(
  doc: PageGraphDocument,
  removedNode: GraphNode,
): string | null {
  const siblings = Object.values(doc.nodes)
    .filter(
      (n) =>
        n.id !== removedNode.id &&
        n.parentId === removedNode.parentId &&
        n.slotName === removedNode.slotName,
    )
    .sort((a, b) => a.order - b.order);
  if (siblings.length > 0) {
    const after = siblings.find((n) => n.order > removedNode.order);
    return (after || siblings[siblings.length - 1]).id;
  }
  if (removedNode.parentId && doc.nodes[removedNode.parentId]) {
    return removedNode.parentId;
  }
  return doc.rootNodeIds.find((id) => id !== removedNode.id) ?? null;
}

function collectSubtreeIds(doc: PageGraphDocument, rootId: string): string[] {
  const result: string[] = [];
  const queue = [rootId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (result.includes(id)) continue;
    result.push(id);
    for (const node of Object.values(doc.nodes)) {
      if (node.parentId === id) queue.push(node.id);
    }
  }
  return result;
}

function makeCommandResult(
  label: string,
  scopeLabel: string,
  beforeGraph: SiteGraphDocument,
  nextGraph: SiteGraphDocument,
  affectedNodeIds: string[],
  affectedDocumentIds: string[],
  selectedBefore: string | null,
  selectedAfter: string | null,
  unresolvedRemaps: string[] = [],
): CommandResult {
  const baseRevision = beforeGraph.documentRevision;
  nextGraph.documentRevision = baseRevision + 1;
  const id = `cmd-${nextGraph.documentRevision}-${affectedNodeIds[0] || "doc"}`;
  return {
    ok: true,
    graph: nextGraph,
    selectedNodeId: selectedAfter,
    historyEntry: {
      id,
      label,
      scopeLabel,
      beforeGraph,
      afterGraph: nextGraph,
      selectedBefore,
      selectedAfter,
    },
    receipt: {
      commandId: id,
      label,
      scopeLabel,
      affectedNodeIds,
      affectedDocumentIds,
      baseRevision,
      resultingRevision: nextGraph.documentRevision,
      focusTargetNodeId: selectedAfter,
      unresolvedRemaps,
      timestamp: Date.now(),
    },
  };
}

export function executeMoveNode(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    nodeId: string;
    targetParentId: string | null;
    targetSlotName?: string;
    targetIndex: number;
    expectedRevision?: number;
    inputSource?: "drag" | "tap" | "keyboard";
  },
): CommandResult {
  if (
    params.expectedRevision !== undefined &&
    params.expectedRevision !== graph.documentRevision
  ) {
    return {
      ok: false,
      graph,
      selectedNodeId: params.nodeId,
      error: "Document revision changed before move could apply.",
    };
  }
  const doc = graph.documents[params.documentId];
  const node = doc?.nodes[params.nodeId];
  if (!doc || !node) {
    return { ok: false, graph, selectedNodeId: null, error: "Selected component was not found." };
  }
  if (node.locked) {
    return {
      ok: false,
      graph,
      selectedNodeId: node.id,
      error: node.lockReason || "This element is locked. Unlock it in the outline before moving.",
    };
  }
  const targetParentId = params.targetParentId;
  const slotName = targetParentId === null ? "root" : params.targetSlotName || "default";
  const subtreeIds = collectSubtreeIds(doc, node.id);
  const subtreeNodes = subtreeIds.map((id) => doc.nodes[id]).filter(Boolean);
  const placement = validatePlacement({
    graph,
    documentId: params.documentId,
    targetParentId,
    targetSlotName: slotName,
    incomingRootNodes: [node],
    candidateSubtreeNodes: subtreeNodes,
    ignoreExistingNodeIds: [node.id],
  });
  if (!placement.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: node.id,
      error: placement.error || "Move rejected by slot placement policy.",
    };
  }
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const nextNode = nextDoc.nodes[params.nodeId];
  const oldParent = nextNode.parentId;
  const oldSlot = nextNode.slotName;

  const currentSiblings = Object.values(nextDoc.nodes)
    .filter((n) => n.id !== nextNode.id && n.parentId === targetParentId && n.slotName === slotName)
    .sort((a, b) => a.order - b.order);

  const insertAt = Math.max(0, Math.min(currentSiblings.length, Math.trunc(params.targetIndex)));
  nextNode.parentId = targetParentId;
  nextNode.slotName = slotName;
  currentSiblings.splice(insertAt, 0, nextNode);
  currentSiblings.forEach((n, idx) => {
    n.order = idx;
  });

  if (oldParent !== targetParentId || oldSlot !== slotName) {
    normalizeSiblingOrders(nextDoc, oldParent, oldSlot);
  }
  if (targetParentId === null) {
    nextDoc.rootNodeIds = currentSiblings.map((n) => n.id);
  } else {
    normalizeSiblingOrders(nextDoc, null, "root");
  }

  return makeCommandResult(
    `Move ${node.name}`,
    params.documentId,
    graph,
    next,
    [node.id],
    [params.documentId],
    node.id,
    node.id,
  );
}

export function executeInsertNode(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    node: GraphNode;
    targetParentId: string | null;
    targetSlotName?: string;
    targetIndex?: number;
  },
): CommandResult {
  const doc = graph.documents[params.documentId];
  if (!doc) return { ok: false, graph, selectedNodeId: null, error: "Document not found." };
  const targetParentId = params.targetParentId;
  const slotName = targetParentId === null ? "root" : params.targetSlotName || "default";
  const placement = validatePlacement({
    graph,
    documentId: params.documentId,
    targetParentId,
    targetSlotName: slotName,
    incomingRootNodes: [params.node],
    checkTargetLocked: true,
  });
  if (!placement.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: null,
      error: placement.error || "Insert rejected by slot placement policy.",
    };
  }
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const siblings = Object.values(nextDoc.nodes)
    .filter((n) => n.parentId === targetParentId && n.slotName === slotName)
    .sort((a, b) => a.order - b.order);
  const idx =
    params.targetIndex === undefined
      ? siblings.length
      : Math.max(0, Math.min(siblings.length, Math.trunc(params.targetIndex)));
  const created: GraphNode = {
    ...structuredClone(params.node),
    parentId: targetParentId,
    slotName,
    order: idx,
  };
  nextDoc.nodes[created.id] = created;
  siblings.splice(idx, 0, created);
  siblings.forEach((n, i) => {
    n.order = i;
  });
  if (targetParentId === null) {
    nextDoc.rootNodeIds = siblings.map((n) => n.id);
  }
  const route = Object.values(next.routes).find((r) => r.documentId === params.documentId);
  if (route) route.initializedBlank = false;

  return makeCommandResult(
    `Insert ${created.name}`,
    params.documentId,
    graph,
    next,
    [created.id],
    [params.documentId],
    null,
    created.id,
  );
}

export function executeDeleteNode(
  graph: SiteGraphDocument,
  params: { documentId: string; nodeId: string; salvageChildren?: boolean; reason?: string },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const target = doc?.nodes[params.nodeId];
  if (!doc || !target) {
    return { ok: false, graph, selectedNodeId: null, error: "Component not found." };
  }
  if (target.locked) {
    return {
      ok: false,
      graph,
      selectedNodeId: target.id,
      error: target.lockReason || "Protected component is locked and cannot be deleted.",
    };
  }
  const fallbackFocus = computeFallbackFocusNodeId(doc, target);
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const subtreeIds = collectSubtreeIds(nextDoc, params.nodeId);

  if (params.salvageChildren) {
    for (const childId of subtreeIds) {
      if (childId === params.nodeId) continue;
      const child = nextDoc.nodes[childId];
      if (!child) continue;
      nextDoc.salvagedNodes[child.id] = {
        node: structuredClone(child),
        removedFromParentId: child.parentId,
        removedFromSlot: child.slotName,
        removedAt: Date.now(),
        reason: params.reason || `Salvaged from removed "${target.name}"`,
      };
    }
  }

  for (const id of subtreeIds) {
    delete nextDoc.nodes[id];
  }
  normalizeSiblingOrders(nextDoc, target.parentId, target.slotName);
  normalizeSiblingOrders(nextDoc, null, "root");

  return makeCommandResult(
    `Delete ${target.name}`,
    params.documentId,
    graph,
    next,
    subtreeIds,
    [params.documentId],
    params.nodeId,
    fallbackFocus,
  );
}

export function executeWrapNodes(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    nodeIds: string[];
    wrapperId: string;
    wrapperKind?: GraphNode["kind"];
    wrapperName?: string;
  },
): CommandResult {
  const doc = graph.documents[params.documentId];
  if (!doc || params.nodeIds.length === 0) {
    return { ok: false, graph, selectedNodeId: null, error: "Select at least one node to wrap." };
  }
  const members = params.nodeIds.map((id) => doc.nodes[id]).filter(Boolean);
  if (members.length !== params.nodeIds.length) {
    return { ok: false, graph, selectedNodeId: null, error: "All wrapped nodes must exist." };
  }
  const firstParent = members[0].parentId;
  const firstSlot = members[0].slotName;
  if (members.some((m) => m.parentId !== firstParent || m.slotName !== firstSlot || m.locked)) {
    return {
      ok: false,
      graph,
      selectedNodeId: members[0].id,
      error: "Selected nodes must share the same parent container and be unlocked.",
    };
  }
  const siblings = Object.values(doc.nodes)
    .filter((n) => n.parentId === firstParent && n.slotName === firstSlot)
    .sort((a, b) => a.order - b.order);
  const selectedIndices = members.map((m) => siblings.findIndex((s) => s.id === m.id)).sort((a, b) => a - b);
  for (let i = 1; i < selectedIndices.length; i++) {
    if (selectedIndices[i] !== selectedIndices[i - 1] + 1) {
      return {
        ok: false,
        graph,
        selectedNodeId: members[0].id,
        error: "Only contiguous siblings inside the same slot can be grouped cleanly.",
      };
    }
  }

  const wrapper: GraphNode = {
    id: params.wrapperId,
    kind: params.wrapperKind || "stack",
    name: params.wrapperName || "Group Container",
    parentId: firstParent,
    slotName: firstSlot,
    order: 0,
    disposition: "authored",
    props: {},
    originTag: "authored",
  };
  const wrapperPlacement = validatePlacement({
    graph,
    documentId: params.documentId,
    targetParentId: firstParent,
    targetSlotName: firstSlot,
    incomingRootNodes: [wrapper],
    candidateSubtreeNodes: [wrapper, ...members],
    ignoreExistingNodeIds: params.nodeIds,
  });
  if (!wrapperPlacement.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: members[0].id,
      error: wrapperPlacement.error || "Cannot wrap elements cleanly in target container.",
    };
  }

  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const minOrder = siblings[selectedIndices[0]].order;
  wrapper.order = minOrder;
  nextDoc.nodes[wrapper.id] = wrapper;
  selectedIndices.forEach((sibIdx, idx) => {
    const child = nextDoc.nodes[siblings[sibIdx].id];
    child.parentId = wrapper.id;
    child.slotName = "default";
    child.order = idx;
  });
  normalizeSiblingOrders(nextDoc, firstParent, firstSlot);
  normalizeSiblingOrders(nextDoc, null, "root");

  return makeCommandResult(
    `Group ${members.length} items into ${wrapper.name}`,
    params.documentId,
    graph,
    next,
    [wrapper.id, ...params.nodeIds],
    [params.documentId],
    members[0].id,
    wrapper.id,
  );
}

export function executeUnwrapNode(
  graph: SiteGraphDocument,
  params: { documentId: string; wrapperNodeId: string },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const wrapper = doc?.nodes[params.wrapperNodeId];
  if (!doc || !wrapper) {
    return { ok: false, graph, selectedNodeId: null, error: "Wrapper container not found." };
  }
  if (wrapper.locked) {
    return { ok: false, graph, selectedNodeId: wrapper.id, error: "Wrapper is locked." };
  }
  const children = Object.values(doc.nodes)
    .filter((n) => n.parentId === wrapper.id)
    .sort((a, b) => a.order - b.order);

  if (children.length > 0) {
    const childSubtree: GraphNode[] = [];
    for (const c of children) {
      for (const id of collectSubtreeIds(doc, c.id)) {
        if (doc.nodes[id]) childSubtree.push(doc.nodes[id]);
      }
    }
    const unwrapCheck = validatePlacement({
      graph,
      documentId: params.documentId,
      targetParentId: wrapper.parentId,
      targetSlotName: wrapper.slotName,
      incomingRootNodes: children,
      candidateSubtreeNodes: childSubtree,
      ignoreExistingNodeIds: [wrapper.id],
    });
    if (!unwrapCheck.valid) {
      return {
        ok: false,
        graph,
        selectedNodeId: wrapper.id,
        error: unwrapCheck.error || "Cannot unwrap container into parent slot.",
      };
    }
  }

  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const targetParent = wrapper.parentId;
  const targetSlot = wrapper.slotName;
  const siblings = Object.values(nextDoc.nodes)
    .filter((n) => n.id !== wrapper.id && n.parentId === targetParent && n.slotName === targetSlot)
    .sort((a, b) => a.order - b.order);
  const insertAt = siblings.filter((n) => n.order < wrapper.order).length;
  const movedChildren = children.map((c) => {
    const node = nextDoc.nodes[c.id];
    node.parentId = targetParent;
    node.slotName = targetSlot;
    return node;
  });
  siblings.splice(insertAt, 0, ...movedChildren);
  siblings.forEach((n, idx) => {
    n.order = idx;
  });
  delete nextDoc.nodes[wrapper.id];
  if (targetParent === null) {
    nextDoc.rootNodeIds = siblings.map((n) => n.id);
  }

  return makeCommandResult(
    `Unwrap ${wrapper.name}`,
    params.documentId,
    graph,
    next,
    [wrapper.id, ...movedChildren.map((c) => c.id)],
    [params.documentId],
    wrapper.id,
    movedChildren[0]?.id ?? targetParent ?? nextDoc.rootNodeIds[0] ?? null,
  );
}

export function executeExtractDefinition(
  graph: SiteGraphDocument,
  params: { documentId: string; nodeId: string; definitionId: string; name: string },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const root = doc?.nodes[params.nodeId];
  if (!doc || !root) {
    return { ok: false, graph, selectedNodeId: null, error: "Source component not found." };
  }
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const subtreeIds = collectSubtreeIds(nextDoc, params.nodeId);
  const defNodes: Record<string, GraphNode> = {};
  for (const id of subtreeIds) {
    const copy = structuredClone(nextDoc.nodes[id]);
    if (id === params.nodeId) {
      copy.parentId = null;
      copy.slotName = "root";
      copy.order = 0;
    }
    defNodes[id] = copy;
  }
  next.definitions[params.definitionId] = {
    id: params.definitionId,
    version: 1,
    name: params.name,
    category: "user",
    slots: [{ name: "default", label: "Content" }],
    rootNodeIds: [params.nodeId],
    nodes: defNodes,
  };
  if (definitionContainsCycle(next.definitions, params.definitionId)) {
    return {
      ok: false,
      graph,
      selectedNodeId: root.id,
      error: "Cannot create a reusable definition that references itself.",
    };
  }
  nextDoc.nodes[params.nodeId].definitionRef = {
    definitionId: params.definitionId,
    version: 1,
  };
  return makeCommandResult(
    `Convert ${root.name} to reusable component`,
    `Definition: ${params.name}`,
    graph,
    next,
    [params.nodeId],
    [params.documentId],
    params.nodeId,
    params.nodeId,
  );
}

export function executeDetachInstance(
  graph: SiteGraphDocument,
  params: { documentId: string; nodeId: string },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const instance = doc?.nodes[params.nodeId];
  if (!doc || !instance || !instance.definitionRef) {
    return { ok: false, graph, selectedNodeId: params.nodeId, error: "Node is not a component instance." };
  }
  const def = graph.definitions[instance.definitionRef.definitionId];
  const mat = materializeDetachedSubtree({
    graph,
    doc,
    instanceNode: instance,
  });
  if (!mat.ok || !mat.updatedInstance) {
    return {
      ok: false,
      graph,
      selectedNodeId: instance.id,
      error: mat.error || "Failed to detach component instance.",
    };
  }
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  nextDoc.nodes[params.nodeId] = mat.updatedInstance;
  for (const child of mat.createdNodes) {
    nextDoc.nodes[child.id] = child;
  }

  return makeCommandResult(
    `Detach ${instance.name} from ${def?.name || instance.definitionRef.definitionId}`,
    params.documentId,
    graph,
    next,
    [mat.updatedInstance.id, ...mat.createdNodes.map((n) => n.id)],
    [params.documentId],
    instance.id,
    mat.updatedInstance.id,
  );
}

export function executeCrossDocumentMove(
  graph: SiteGraphDocument,
  params: {
    sourceDocumentId: string;
    nodeId: string;
    targetDocumentId: string;
    targetParentId: string | null;
    targetSlotName?: string;
    targetIndex?: number;
  },
): CommandResult {
  const srcDoc = graph.documents[params.sourceDocumentId];
  const dstDoc = graph.documents[params.targetDocumentId];
  const srcNode = srcDoc?.nodes[params.nodeId];
  if (!srcDoc || !dstDoc || !srcNode) {
    return { ok: false, graph, selectedNodeId: null, error: "Source or destination document missing." };
  }
  if (srcNode.locked) {
    return { ok: false, graph, selectedNodeId: srcNode.id, error: "Source node is locked." };
  }
  const dstSlot = params.targetParentId === null ? "root" : params.targetSlotName || "default";
  const subtree = collectSubtreeIds(srcDoc, params.nodeId);
  const subtreeNodes = subtree.map((id) => srcDoc.nodes[id]).filter(Boolean);
  const crossCheck = validatePlacement({
    graph,
    documentId: params.targetDocumentId,
    targetParentId: params.targetParentId,
    targetSlotName: dstSlot,
    incomingRootNodes: [srcNode],
    candidateSubtreeNodes: subtreeNodes,
    checkTargetLocked: true,
  });
  if (!crossCheck.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: srcNode.id,
      error: crossCheck.error || "Cross-document move rejected by destination slot policy.",
    };
  }
  const fallbackFocus = computeFallbackFocusNodeId(srcDoc, srcNode);
  const next = cloneGraph(graph);
  const nextSrc = next.documents[params.sourceDocumentId];
  const nextDst = next.documents[params.targetDocumentId];

  for (const id of subtree) {
    const moved = structuredClone(nextSrc.nodes[id]);
    if (id === params.nodeId) {
      moved.parentId = params.targetParentId;
      moved.slotName = params.targetParentId === null ? "root" : params.targetSlotName || "default";
    }
    nextDst.nodes[id] = moved;
    delete nextSrc.nodes[id];
  }
  normalizeSiblingOrders(nextSrc, srcNode.parentId, srcNode.slotName);
  normalizeSiblingOrders(nextSrc, null, "root");
  normalizeSiblingOrders(
    nextDst,
    params.targetParentId,
    params.targetParentId === null ? "root" : params.targetSlotName || "default",
  );
  if (params.targetParentId === null) {
    nextDst.rootNodeIds = Object.values(nextDst.nodes)
      .filter((n) => n.parentId === null)
      .sort((a, b) => a.order - b.order)
      .map((n) => n.id);
  }

  return makeCommandResult(
    `Move ${srcNode.name} across pages`,
    `${params.sourceDocumentId} → ${params.targetDocumentId}`,
    graph,
    next,
    subtree,
    [params.sourceDocumentId, params.targetDocumentId],
    params.nodeId,
    params.nodeId || fallbackFocus,
  );
}

export function pasteFragmentWithRemap(
  graph: SiteGraphDocument,
  params: {
    targetDocumentId: string;
    fragmentNodes: GraphNode[];
    targetParentId: string | null;
    targetSlotName?: string;
    idPrefix: string;
  },
): CommandResult & { remappedIds: Record<string, string>; unresolvedLinks: string[] } {
  const dstDoc = graph.documents[params.targetDocumentId];
  if (!dstDoc || params.fragmentNodes.length === 0) {
    return {
      ok: false,
      graph,
      selectedNodeId: null,
      error: "Target document or clipboard fragment missing.",
      remappedIds: {},
      unresolvedLinks: [],
    };
  }
  const remappedIds: Record<string, string> = {};
  const unresolvedLinks: string[] = [];
  for (const n of params.fragmentNodes) {
    remappedIds[n.id] = `${params.idPrefix}-${n.id}`;
  }
  const fragmentIdSet = new Set(params.fragmentNodes.map((n) => n.id));
  const incomingRoots = params.fragmentNodes.filter(
    (n) => !n.parentId || !fragmentIdSet.has(n.parentId),
  );
  const slotName = params.targetParentId === null ? "root" : params.targetSlotName || "default";
  const pasteCheck = validatePlacement({
    graph,
    documentId: params.targetDocumentId,
    targetParentId: params.targetParentId,
    targetSlotName: slotName,
    incomingRootNodes: incomingRoots.length > 0 ? incomingRoots : [params.fragmentNodes[0]],
    candidateSubtreeNodes: params.fragmentNodes,
    checkTargetLocked: true,
  });
  if (!pasteCheck.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: null,
      error: pasteCheck.error || "Paste rejected by destination slot policy.",
      remappedIds: {},
      unresolvedLinks: [],
    };
  }

  const next = cloneGraph(graph);
  const nextDst = next.documents[params.targetDocumentId];

  let firstPastedId: string | null = null;
  for (const original of params.fragmentNodes) {
    const copy = structuredClone(original);
    const newId = remappedIds[original.id];
    copy.id = newId;
    if (!firstPastedId) firstPastedId = newId;
    if (original.parentId && fragmentIdSet.has(original.parentId)) {
      copy.parentId = remappedIds[original.parentId];
    } else {
      copy.parentId = params.targetParentId;
      copy.slotName = slotName;
    }
    // Remap internal #anchor href targets pointing to copied headings
    const href = typeof copy.props.href === "string" ? copy.props.href : "";
    if (href.startsWith("#")) {
      const targetAnchorId = href.slice(1);
      if (remappedIds[targetAnchorId]) {
        copy.props.href = `#${remappedIds[targetAnchorId]}`;
      } else if (!dstDoc.nodes[targetAnchorId]) {
        unresolvedLinks.push(`Link "${copy.name}" references missing local anchor "#${targetAnchorId}".`);
      }
    }
    nextDst.nodes[newId] = copy;
  }
  normalizeSiblingOrders(nextDst, params.targetParentId, slotName);
  normalizeSiblingOrders(nextDst, null, "root");

  const res = makeCommandResult(
    `Paste ${params.fragmentNodes.length} element(s)`,
    params.targetDocumentId,
    graph,
    next,
    Object.values(remappedIds),
    [params.targetDocumentId],
    null,
    firstPastedId,
    unresolvedLinks,
  );
  return { ...res, remappedIds, unresolvedLinks };
}

export function executeUpdateNode(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    nodeId: string;
    label?: string;
    patchProps?: Record<string, unknown>;
    patchStyles?: Partial<NodeStyleDeclaration>;
    patchFields?: Partial<
      Pick<
        GraphNode,
        | "name"
        | "disposition"
        | "locked"
        | "lockReason"
        | "headingLevel"
        | "decorative"
        | "altText"
        | "visibleAudiences"
        | "binding"
        | "action"
        | "containerRules"
        | "responsiveStyles"
        | "localNotes"
        | "variantId"
        | "sharedClassIds"
        | "tokenContextId"
      >
    >;
  },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const node = doc?.nodes[params.nodeId];
  if (!doc || !node) {
    return { ok: false, graph, selectedNodeId: null, error: "Node not found." };
  }
  const next = cloneGraph(graph);
  const nextNode = next.documents[params.documentId].nodes[params.nodeId];
  if (params.patchProps) {
    nextNode.props = { ...nextNode.props, ...params.patchProps };
  }
  if (params.patchStyles) {
    nextNode.styles = { ...(nextNode.styles || {}), ...params.patchStyles };
  }
  if (params.patchFields) {
    Object.assign(nextNode, params.patchFields);
  }
  return makeCommandResult(
    params.label || `Edit ${node.name}`,
    params.documentId,
    graph,
    next,
    [node.id],
    [params.documentId],
    node.id,
    node.id,
  );
}

export function executeSetSlotOverride(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    nodeId: string;
    slotName: string;
    mode: SlotOverrideMode;
    disposition?: ValueDisposition;
  },
): CommandResult {
  const doc = graph.documents[params.documentId];
  const node = doc?.nodes[params.nodeId];
  if (!doc || !node) {
    return { ok: false, graph, selectedNodeId: null, error: "Component instance not found." };
  }
  const next = cloneGraph(graph);
  const nextNode = next.documents[params.documentId].nodes[params.nodeId];
  nextNode.slotOverrides = {
    ...(nextNode.slotOverrides || {}),
    [params.slotName]: {
      mode: params.mode,
      disposition:
        params.disposition ||
        (params.mode === "blank"
          ? "explicit_blank"
          : params.mode === "inherit"
            ? "inherited"
            : "authored"),
    },
  };
  return makeCommandResult(
    `Set slot ${params.slotName} to ${params.mode}`,
    params.documentId,
    graph,
    next,
    [node.id],
    [params.documentId],
    node.id,
    node.id,
  );
}

export function executeScopedFindReplace(
  graph: SiteGraphDocument,
  params: {
    searchText: string;
    replaceText: string;
    targetNodeIds: string[];
    documentId?: string;
    caseSensitive?: boolean;
  },
): CommandResult {
  if (!params.searchText) {
    return { ok: false, graph, selectedNodeId: null, error: "Enter text to search." };
  }
  const next = cloneGraph(graph);
  const frozenSet = new Set(params.targetNodeIds);
  const docIds = params.documentId
    ? [params.documentId]
    : Object.keys(next.documents);
  const affected: string[] = [];
  const affectedDocs = new Set<string>();
  const escaped = params.searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(escaped, params.caseSensitive ? "g" : "gi");

  for (const docId of docIds) {
    const doc = next.documents[docId];
    if (!doc) continue;
    for (const node of Object.values(doc.nodes)) {
      if (!frozenSet.has(node.id) || node.locked) continue;
      let changed = false;
      for (const [k, v] of Object.entries(node.props)) {
        if (typeof v === "string" && regex.test(v)) {
          regex.lastIndex = 0;
          node.props[k] = v.replace(regex, params.replaceText);
          changed = true;
        }
      }
      if (changed) {
        affected.push(node.id);
        affectedDocs.add(docId);
      }
    }
  }

  if (affected.length === 0) {
    return { ok: false, graph, selectedNodeId: null, error: "No matching unlocked nodes found." };
  }

  return makeCommandResult(
    `Replace "${params.searchText}" (${affected.length})`,
    params.documentId || "Multi-page selection",
    graph,
    next,
    affected,
    [...affectedDocs],
    affected[0],
    affected[0],
  );
}

export function executeRenameRoute(
  graph: SiteGraphDocument,
  params: { routeId: string; newPath: string; keepOldPathAsAlias: boolean },
): CommandResult {
  const route = graph.routes[params.routeId];
  if (!route) return { ok: false, graph, selectedNodeId: null, error: "Route not found." };
  const next = cloneGraph(graph);
  const nextRoute: RouteManifestEntry = next.routes[params.routeId];
  const oldPath = nextRoute.path;
  if (params.keepOldPathAsAlias && oldPath && oldPath !== params.newPath) {
    if (!nextRoute.aliases.includes(oldPath)) {
      nextRoute.aliases.push(oldPath);
    }
  }
  nextRoute.path = params.newPath;
  if (nextRoute.builtInKey === undefined && params.newPath.startsWith("/pages/")) {
    nextRoute.slug = params.newPath.slice("/pages/".length);
  }
  return makeCommandResult(
    `Rename route ${oldPath} → ${params.newPath}`,
    route.id,
    graph,
    next,
    [],
    [route.documentId],
    null,
    null,
  );
}
