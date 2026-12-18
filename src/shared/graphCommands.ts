import { getNativeErrorLayoutAnchor, sanitizeNativeErrorLayout, type NativeErrorLayout } from "./nativeErrorLayout";
import type { ErrorDocVariant } from "./pageGraph";
import { getNativeEditorialLayoutAnchor, nativeEditorialLayoutRoutes, sanitizeNativeEditorialLayout, type NativeEditorialLayout, type NativeEditorialLayoutPage } from "./nativeEditorialLayout";
import { HISTORY_DETAIL_DOC, historyDetailDeletionMarker } from "./historyNativePresentation";
import { HOME_RELEASE_BADGE_NODE, HOME_RELEASE_TEMPLATE, homeReleaseBadgeSlotForPlacement, isCanonicalHomeReleaseBadge, HOME_RELEASE_COLLECTION, HOME_RELEASE_DOCUMENT, getHomeReleaseCardCountOverride, homeReleaseDeletionMarker, getHomeReleaseCardTemplate, sanitizeHomeReleaseCardStyleProps } from "./homeReleasePresentation";
import { getNativeFeaturesPresentationAnchor, nativeFeaturesGalleryFields, sanitizeNativeFeaturesSectionAppearance, type NativeFeaturesPresentationKind, type NativeFeaturesSectionAppearance } from "./nativeFeaturesPresentation";
import { getNativeHomePresentationAnchor, nativeHomePresentationAnchors, sanitizeNativeHomeHero, sanitizeNativeHomeMonitoring } from "./nativeHomePresentation";
import { getNativeHomeSectionDocument, sanitizeNativeHomeSections, type NativeHomeSections } from "./nativeHomeSections";
import { HOME_MONITORING_CODEC, HOME_MONITORING_INHERITED_TOPOLOGY, homeMonitoringNodeId, isHomeMonitoringCard, makeHomeMonitoringCard } from "./homeMonitoringNodes";
import { defaultMonitoringInstances, sanitizeMonitoringInstances, type NativeMonitoringInstance } from "./nativeMonitoring";
import { FEATURES_WIDGET_DOCUMENT, featuresPreviewDeletionMarker } from "./featuresWidgetPresentation";
import { getStateOnlyRootState, STATE_ONLY_ROOT_SLOT, type RuntimeViewState } from "./pageGraph";
import type {
  GraphNode,
  NodeStyleDeclaration,
  PageGraphDocument,
  RouteManifestEntry,
  SiteGraphDocument,
  SlotOverrideMode,
  ValueDisposition,
} from "./pageGraph";
import { BUILTIN_FIXED_PATHS, hasDefinitionCycle, isReservedSystemPath, normalizeRoutePath, validatePlacement, validateSiteGraph } from "./pageGraphValidation";
import { materializeDetachedSubtree, resolveComponentDefinition } from "./graphResolution";
import { buildCustomPageNodesFromStarter, parseCustomRouteCreationInput, type StudioStarterTemplateId } from "./studioStarters";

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
  errorCode?: string;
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

function placeSiblingBlock(
  doc: PageGraphDocument, parentId: string | null, slotName: string, ids: string[], index?: number,
) {
  const inserted = new Set(ids);
  const siblings = getChildIdsInSlot(doc, parentId, slotName).filter(id => !inserted.has(id));
  const at = index !== undefined && Number.isFinite(index)
    ? Math.max(0, Math.min(siblings.length, Math.trunc(index)))
    : siblings.length;
  siblings.splice(at, 0, ...ids);
  siblings.forEach((id, order) => { doc.nodes[id].order = order; });
  if (parentId === null) doc.rootNodeIds = siblings;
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
  for (const docId of new Set(affectedDocumentIds)) {
    const previous = beforeGraph.documents[docId];
    const current = nextGraph.documents[docId];
    if (!previous || !current) continue;
    // When authoring removes the last template root, don't fall back to the
    // generic cards reserved for older collections that never had a template.
    const remainingTemplates = new Set(Object.values(current.nodes)
      .filter((node) => node.parentId && node.slotName === "itemTemplate")
      .map((node) => node.parentId));
    for (const oldChild of Object.values(previous.nodes)) {
      if (!oldChild.parentId || oldChild.slotName !== "itemTemplate" || remainingTemplates.has(oldChild.parentId)) continue;
      const parent = current.nodes[oldChild.parentId];
      if (parent?.kind !== "collection" || parent.definitionRef || parent.slotOverrides?.itemTemplate) continue;
      // Empty replacement allows inserting a visible template without toggling modes.
      parent.slotOverrides = { ...parent.slotOverrides, itemTemplate: { mode: "replace", disposition: "authored" } };
      if (!affectedNodeIds.includes(parent.id)) affectedNodeIds.push(parent.id);
    }
    if (!current.stateBranches) continue;
    // Only clear roots retired by this transaction. Leave pre-existing
    // malformed references visible for validation instead of masking them.
    for (const [state, roots] of Object.entries(current.stateBranches)) {
      if (!roots) continue;
      const stillRoot = roots.filter((id) => {
        const beforeNode = previous.nodes[id];
        const afterNode = current.nodes[id];
        const wasRoot = beforeNode?.parentId === null && (beforeNode.slotName === "root" || getStateOnlyRootState(beforeNode) !== null);
        return !wasRoot || (afterNode?.parentId === null && afterNode.slotName === beforeNode.slotName);
      });
      if (stillRoot.length !== roots.length) Object.assign(current.stateBranches, { [state]: stillRoot });
    }
  }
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

function isStateOnlyRoot(node: GraphNode | undefined): boolean {
  return getStateOnlyRootState(node) !== null;
}

function findStateOnlyAncestor(doc: PageGraphDocument, nodeId: string | null): string | null {
  const seen = new Set<string>();
  while (nodeId && !seen.has(nodeId)) {
    seen.add(nodeId);
    const node = doc.nodes[nodeId];
    if (!node) return null;
    if (isStateOnlyRoot(node)) return node.id;
    nodeId = node.parentId;
  }
  return null;
}

export function executeInsertStateOnlyNode(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    state: Exclude<RuntimeViewState, "default">;
    node: GraphNode;
    targetIndex?: number;
  },
): CommandResult {
  const doc = graph.documents[params.documentId];
  if (!doc || !["loading", "empty", "stale", "unavailable", "denied"].includes(params.state)) {
    return { ok: false, graph, selectedNodeId: null, error: "Select a valid non-default page state." };
  }
  if (!params.node.id || params.node.id in doc.nodes) {
    return { ok: false, graph, selectedNodeId: null, errorCode: "DUPLICATE_ID", error: "Choose a new component ID." };
  }
  const placement = validatePlacement({
    graph,
    documentId: params.documentId,
    targetParentId: null,
    targetSlotName: "root",
    incomingRootNodes: [params.node],
  });
  if (!placement.valid) {
    return { ok: false, graph, selectedNodeId: null, errorCode: placement.code, error: placement.error };
  }
  const next = cloneGraph(graph);
  const nextDoc = next.documents[params.documentId];
  const stateBranches = (nextDoc.stateBranches ??= {});
  const roots = [...(stateBranches[params.state] ?? nextDoc.rootNodeIds)];
  const index = Number.isFinite(params.targetIndex) && params.targetIndex !== undefined
    ? Math.max(0, Math.min(roots.length, Math.trunc(params.targetIndex)))
    : roots.length;
  const node = {
    ...structuredClone(params.node),
    parentId: null,
    slotName: STATE_ONLY_ROOT_SLOT + ":" + params.state,
    order: Object.values(nextDoc.nodes).filter(isStateOnlyRoot).length,
  };
  nextDoc.nodes[node.id] = node;
  roots.splice(index, 0, node.id);
  stateBranches[params.state] = roots;
  return makeCommandResult(`Insert ${node.name} in ${params.state} state`, params.documentId, graph, next,
    [node.id], [params.documentId], null, node.id);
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
      errorCode: placement.code,
      error: placement.error ?? "Move rejected by slot placement policy.",
    };
  }
  const stateScope = findStateOnlyAncestor(doc, node.id);
  if (stateScope && (stateScope === node.id || stateScope !== findStateOnlyAncestor(doc, targetParentId))) {
    return { ok: false, graph, selectedNodeId: node.id, errorCode: "STATE_ONLY_SCOPE",
      error: "State-only components can only move within their state-only section." };
  }
  const nativeBadge = params.documentId === HOME_RELEASE_DOCUMENT && isCanonicalHomeReleaseBadge(node) &&
    targetParentId === HOME_RELEASE_TEMPLATE;
  if (nativeBadge && node.slotName === slotName) return { ok: true, graph, selectedNodeId: node.id };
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
  if (nativeBadge) delete nextDoc.nodes[HOME_RELEASE_TEMPLATE].props.homeReleaseBadgePlacement;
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
    nativeBadge ? [node.id, HOME_RELEASE_TEMPLATE] : [node.id],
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
  if (!params.node.id || params.node.id in doc.nodes) {
    return { ok: false, graph, selectedNodeId: null, errorCode: "DUPLICATE_ID", error: "Choose a new component ID." };
  }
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
      errorCode: placement.code,
      error: placement.error ?? "Insert rejected by slot placement policy.",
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

/** Insert one locally selectable instance, while its slots remain owned by the pinned definition. */
export function executeInsertLinkedDefinition(
  graph: SiteGraphDocument,
  params: {
    documentId: string;
    definitionId: string;
    instanceId: string;
    targetParentId: string | null;
    targetSlotName?: string;
    targetIndex?: number;
  },
): CommandResult {
  const reject = (error: string): CommandResult => ({
    ok: false,
    graph,
    selectedNodeId: null,
    error,
  });
  const definition = graph.definitions[params.definitionId];
  if (!definition || !Number.isSafeInteger(definition.version) || definition.version < 1) {
    return reject("Choose an available, versioned reusable component.");
  }
  if (definition.rootNodeIds.length !== 1) {
    return reject("This reusable component must have one root before it can be inserted.");
  }
  const root = definition.nodes[definition.rootNodeIds[0]];
  if (!root || root.parentId !== null || root.definitionRef || definitionContainsCycle(graph.definitions, definition.id)) {
    return reject("Repair this reusable component's root or definition links before inserting it.");
  }

  const node = structuredClone(root);
  node.id = params.instanceId;
  node.name = definition.name;
  node.originTag = "authored";
  delete node.legacySourceKey;
  delete node.localNotes;
  // Definition props/styles already resolve at runtime. Do not turn them
  // into local overrides, or copy IDs owned by the definition into the document.
  node.props = {};
  delete node.styles;
  delete node.stateBranches;
  node.slotOverrides = Object.fromEntries(
    Object.entries(root.slotOverrides ?? {})
      .filter(([, policy]) => policy.mode === "blank")
      .map(([name]) => [name, { mode: "blank" as const }]),
  );
  node.definitionRef = { definitionId: definition.id, version: definition.version };
  return executeInsertNode(graph, { ...params, node });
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

  const previewOwner = (params.documentId === FEATURES_WIDGET_DOCUMENT || params.documentId === HOME_RELEASE_DOCUMENT || params.documentId === HISTORY_DETAIL_DOC) && target.parentId
    ? nextDoc.nodes[target.parentId] : undefined;
  const previewMarker = params.documentId === HOME_RELEASE_DOCUMENT
    ? homeReleaseDeletionMarker(target, previewOwner) : params.documentId === HISTORY_DETAIL_DOC
      ? historyDetailDeletionMarker(params.documentId, target, previewOwner) : featuresPreviewDeletionMarker(target, previewOwner);
  if (previewMarker && previewOwner) {
    previewOwner.props = { ...previewOwner.props, [previewMarker]: true };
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
    previewMarker && previewOwner ? [...subtreeIds, previewOwner.id] : subtreeIds,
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
  if (!params.wrapperId || params.wrapperId in doc.nodes || new Set(params.nodeIds).size !== params.nodeIds.length) {
    return { ok: false, graph, selectedNodeId: null, errorCode: "DUPLICATE_ID", error: "Group IDs must be unique." };
  }
  const members = params.nodeIds.map((id) => doc.nodes[id]).filter(Boolean);
  if (members.length !== params.nodeIds.length) {
    return { ok: false, graph, selectedNodeId: null, error: "All wrapped nodes must exist." };
  }
  if (members.some(isStateOnlyRoot)) {
    return { ok: false, graph, selectedNodeId: members[0].id, errorCode: "STATE_ONLY_SCOPE",
      error: "Use the state outline to arrange state-only roots." };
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
    candidateSubtreeNodes: [
      wrapper,
      ...members.flatMap((member) => collectSubtreeIds(doc, member.id).map((id) =>
        id === member.id ? { ...member, parentId: wrapper.id } : doc.nodes[id],
      )),
    ],
    ignoreExistingNodeIds: params.nodeIds,
  });
  if (!wrapperPlacement.valid) {
    return {
      ok: false,
      graph,
      selectedNodeId: members[0].id,
      errorCode: wrapperPlacement.code,
      error: wrapperPlacement.error ?? "Cannot wrap elements cleanly in target container.",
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
  if (isStateOnlyRoot(wrapper)) {
    return { ok: false, graph, selectedNodeId: wrapper.id, errorCode: "STATE_ONLY_SCOPE",
      error: "A state-only root cannot be unwrapped into the default page." };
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
        errorCode: unwrapCheck.code,
        error: unwrapCheck.error ?? "Cannot unwrap container into parent slot.",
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
  if (!params.definitionId || params.definitionId in graph.definitions || root.definitionRef || root.locked) {
    return { ok: false, graph, selectedNodeId: root.id, error: "Choose an unlocked local component and unused definition ID." };
  }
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
    slots: Array.from(new Set(["default", ...Object.values(defNodes)
      .filter((node) => node.parentId === root.id).map((node) => node.slotName)]),
      (name) => ({ name, label: name === "default" ? "Content" : name })),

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
  // Descendants are now owned by the definition. Keeping copies in the
  // document would mask subsequent definition edits as local overrides.
  for (const id of subtreeIds) if (id !== root.id) delete nextDoc.nodes[id];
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
  if (instance.locked) return { ok: false, graph, selectedNodeId: instance.id, error: "Instance is locked." };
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
  // An explicit inherit can mask a previous local replacement. Preserve
  // it for recovery without showing both copies once the pin is gone.
  for (const child of Object.values(doc.nodes)) {
    if (child.parentId !== instance.id || instance.slotOverrides?.[child.slotName]?.mode !== "inherit") continue;
    for (const id of collectSubtreeIds(doc, child.id)) {
      const saved = nextDoc.nodes[id];
      nextDoc.salvagedNodes[id] = {
        node: saved, removedFromParentId: saved.parentId, removedFromSlot: saved.slotName,
        removedAt: Date.now(), reason: "Inactive local replacement retained after detach",
      };
      delete nextDoc.nodes[id];
    }
  }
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
  if (findStateOnlyAncestor(srcDoc, srcNode.id)) {
    return { ok: false, graph, selectedNodeId: srcNode.id, errorCode: "STATE_ONLY_SCOPE",
      error: "State-only components cannot move into another document." };
  }
  if (srcNode.locked) {
    return { ok: false, graph, selectedNodeId: srcNode.id, error: "Source node is locked." };
  }
  const dstSlot = params.targetParentId === null ? "root" : params.targetSlotName || "default";
  const subtree = collectSubtreeIds(srcDoc, params.nodeId);
  const subtreeNodes = subtree.map((id) => srcDoc.nodes[id]).filter(Boolean);
  if (subtreeNodes.some(node => node.locked)) {
    return { ok: false, graph, selectedNodeId: srcNode.id, error: "This subtree contains a locked element." };
  }
  if (srcDoc === dstDoc || subtree.some((id) => id in dstDoc.nodes)) {
    return { ok: false, graph, selectedNodeId: srcNode.id, errorCode: "DUPLICATE_ID", error: "Destination already contains a moved ID." };
  }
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
      errorCode: crossCheck.code,
      error: crossCheck.error ?? "Cross-document move rejected by destination slot policy.",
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
  placeSiblingBlock(nextDst, params.targetParentId, dstSlot, [params.nodeId], params.targetIndex);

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
    afterSiblingId?: string;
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
  if (params.fragmentNodes.some(isStateOnlyRoot)) {
    return { ok: false, graph, selectedNodeId: null, errorCode: "STATE_ONLY_SCOPE",
      error: "Create a new state-only component in the state outline instead.", remappedIds: {}, unresolvedLinks: [] };
  }
  const remappedIds: Record<string, string> = Object.create(null);
  const unresolvedLinks: string[] = [];
  const fragmentIdSet = new Set(params.fragmentNodes.map((n) => n.id));
  const parents = new Map(params.fragmentNodes.map((n) => [n.id, n.parentId]));
  const reserved = new Set(Object.keys(dstDoc.nodes));
  for (const n of params.fragmentNodes) {
    const seen = new Set([n.id]);
    let parent = n.parentId;
    while (parent && parents.has(parent) && !seen.has(parent)) {
      seen.add(parent);
      parent = parents.get(parent) ?? null;
    }
    if (!n.id || fragmentIdSet.size !== params.fragmentNodes.length || (parent && seen.has(parent))) {
      return {
        ok: false, graph, selectedNodeId: null, error: "Copied fragment has duplicate IDs or a parent cycle.",
        errorCode: "INVALID_FRAGMENT", remappedIds: {}, unresolvedLinks: [],
      };
    }
    const base = params.idPrefix + "-" + n.id;
    let candidate = base;
    let suffix = 2;
    while (reserved.has(candidate)) candidate = base + "-" + suffix++;
    reserved.add(candidate);
    remappedIds[n.id] = candidate;
  }
  const incomingRoots = params.fragmentNodes.filter(
    (n) => !n.parentId || !fragmentIdSet.has(n.parentId),
  ).sort((a, b) => a.order - b.order);
  const slotName = params.targetParentId === null ? "root" : params.targetSlotName || "default";
  const siblings = getChildIdsInSlot(dstDoc, params.targetParentId, slotName);
  const anchorIndex = params.afterSiblingId === undefined ? -1 : siblings.indexOf(params.afterSiblingId);
  if (params.afterSiblingId !== undefined && anchorIndex < 0) {
    return { ok: false, graph, selectedNodeId: null, errorCode: "INVALID_FRAGMENT_DESTINATION",
      error: "The selected paste position is no longer in that slot.", remappedIds: {}, unresolvedLinks: [] };
  }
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
      errorCode: pasteCheck.code,
      error: pasteCheck.error ?? "Paste rejected by destination slot policy.",
      remappedIds: {},
      unresolvedLinks: [],
    };
  }

  const next = cloneGraph(graph);
  const nextDst = next.documents[params.targetDocumentId];

  const pastedRoots = incomingRoots.map(node => remappedIds[node.id]);
  const firstPastedId = pastedRoots[0] ?? null;
  for (const original of params.fragmentNodes) {
    const copy = structuredClone(original);
    const newId = remappedIds[original.id];
    copy.id = newId;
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
  placeSiblingBlock(nextDst, params.targetParentId, slotName, pastedRoots, anchorIndex < 0 ? undefined : anchorIndex + 1);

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

/** The only policy-header edit that is intentionally allowed while it is locked. */
export function executeSetNativeEditorialLayout(
  graph: SiteGraphDocument,
  params: { documentId: string; field: keyof NativeEditorialLayout; value: string | null; selectedNodeId?: string | null },
): CommandResult {
  const { documentId, field, value, selectedNodeId = null } = params;
  const page = (Object.keys(nativeEditorialLayoutRoutes) as NativeEditorialLayoutPage[])
    .find(kind => nativeEditorialLayoutRoutes[kind].documentId === documentId);
  const anchor = page && getNativeEditorialLayoutAnchor(graph, page);
  if (!anchor || !["width", "spacing", "alignment", "surface"].includes(field)) {
    return { ok: false, graph, selectedNodeId, error: "No supported editorial layout is available for this document." };
  }
  const current = sanitizeNativeEditorialLayout(anchor.props.nativeEditorialLayout) ?? {};
  const single = value === null ? undefined : sanitizeNativeEditorialLayout({ [field]: value });
  if (value !== null && single?.[field] !== value) {
    return { ok: false, graph, selectedNodeId, error: "Unsupported editorial layout value." };
  }
  if ((value ?? undefined) === current[field]) return { ok: true, graph, selectedNodeId };
  const updated = { ...current };
  if (value === null) delete updated[field];
  else Object.assign(updated, single);
  const next = cloneGraph(graph);
  const node = next.documents[documentId].nodes[anchor.id];
  if (Object.keys(updated).length) node.props.nativeEditorialLayout = updated;
  else delete node.props.nativeEditorialLayout;
  return makeCommandResult("Edit " + page + " page layout", documentId, graph, next, [node.id], [documentId], selectedNodeId, selectedNodeId);
}
/** Set appearance on the canonical fallback only; never mutate status, routing, or copy. */
export function executeSetNativeErrorLayout(
  graph: SiteGraphDocument,
  params: { kind: ErrorDocVariant["kind"]; documentId: string; field: keyof NativeErrorLayout; value: string | null; selectedNodeId?: string | null },
): CommandResult {
  const { kind, documentId, field, value, selectedNodeId = null } = params;
  const anchor = getNativeErrorLayoutAnchor(graph, kind);
  if (!anchor || graph.errorVariants[kind]?.documentId !== documentId ||
      !["width", "spacing", "alignment", "surface"].includes(field)) {
    return { ok: false, graph, selectedNodeId, error: "No supported fallback layout is available for this document." };
  }
  const current = sanitizeNativeErrorLayout(anchor.props.nativeErrorLayout) ?? {};
  const single = value === null ? undefined : sanitizeNativeErrorLayout({ [field]: value });
  if (value !== null && single?.[field] !== value) {
    return { ok: false, graph, selectedNodeId, error: "Unsupported fallback layout value." };
  }
  if ((value ?? undefined) === current[field]) return { ok: true, graph, selectedNodeId };
  const updated = { ...current };
  if (value === null) delete updated[field];
  else Object.assign(updated, single);
  const next = cloneGraph(graph);
  const node = next.documents[documentId].nodes[anchor.id];
  if (Object.keys(updated).length) node.props.nativeErrorLayout = updated;
  else delete node.props.nativeErrorLayout;
  return makeCommandResult("Edit HTTP " + graph.errorVariants[kind].httpStatus + " fallback layout", documentId, graph, next,
    [node.id], [documentId], selectedNodeId, selectedNodeId);
}

export function getStudioNativeHomeAnchor(graph: SiteGraphDocument, group: "hero" | "monitoring" | "cards") {
  return group === "cards" ? getHomeReleaseCardTemplate(graph) : getNativeHomePresentationAnchor(graph, group);
}

const nativeHomeFields = {
  hero: ["actionOrder", "badgeText", "badgeStyle", "fontSizePreset", "gradientStart", "gradientEnd", "gradientAngle", "textWeight", "highlightColor", "alignment", "spacing"],
  monitoring: ["layout", "title", "scheduledLabel", "healthy", "blocked", "stale", "waiting", "loading", "refreshing", "noCheck"],
  cards: [
    "homeReleaseMediaFocus", "homeReleaseMediaFit", "homeReleaseCardDensity", "homeReleaseMobileCardDensity", "homeReleaseCardSurface",
    "homeReleaseBadgePlacement", "homeReleaseMetadataPlacement", "homeReleaseCount",
    "homeReleaseGridColumns", "homeReleaseMobileLayout", "homeReleaseGridGap",
    "homeReleaseMediaAspect", "homeReleaseMediaRadius", "homeReleaseMediaBorder",
    "homeReleaseActionsAlign", "homeReleaseBadgeVariant",
    "homeReleaseHideTimestamps", "homeReleaseHidePrice", "homeReleaseHideViewHistory",
  ],
} as const;

/** A layout command scoped to the existing public Home owners; never changes content ownership or actions. */
export function executeSetNativeHomePresentation(graph: SiteGraphDocument, params: {
  group: keyof typeof nativeHomeFields;
  field: string;
  value: string | number | boolean | null;
  selectedNodeId?: string | null;
  inheritedReleaseCount?: number;
}): CommandResult {
  const { group, field, value, selectedNodeId = null } = params;
  if (!Object.hasOwn(nativeHomeFields, group) || !(nativeHomeFields[group] as readonly string[]).includes(field)) {
    return { ok: false, graph, selectedNodeId, error: "Unsupported Home presentation field." };
  }
  const anchor = getStudioNativeHomeAnchor(graph, group);
  if (!anchor) return { ok: false, graph, selectedNodeId, error: "The native Home element is not available in this draft." };
  if (group === "cards" && field === "homeReleaseBadgePlacement") {
    const badge = graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_BADGE_NODE];
    const slot = homeReleaseBadgeSlotForPlacement(value ?? "media");
    if (!slot || !isCanonicalHomeReleaseBadge(badge)) {
      return { ok: false, graph, selectedNodeId, error: "Choose an available placement for the existing Home badge." };
    }
    if (badge.slotName === slot && !Object.hasOwn(anchor.props, "homeReleaseBadgePlacement"))
      return { ok: true, graph, selectedNodeId };
    return executeMoveNode(graph, { documentId: HOME_RELEASE_DOCUMENT, nodeId: badge.id,
      targetParentId: anchor.id, targetSlotName: slot, targetIndex: 0, expectedRevision: graph.documentRevision });
  }
  if (group === "cards" && field === "homeReleaseCount") {
    const feed = graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION];
    if (feed.binding?.providerId !== "releases" || feed.binding.requiredAudience !== "anonymous") {
      return { ok: false, graph, selectedNodeId, error: "The native Home release feed is not available." };
    }
    if (value !== null && (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 10)) {
      return { ok: false, graph, selectedNodeId, error: "Choose a whole count from 1 to 10." };
    }
    if (getHomeReleaseCardCountOverride(graph) === (value ?? undefined)) return { ok: true, graph, selectedNodeId };
    const next = cloneGraph(graph);
    const target = next.documents[HOME_RELEASE_DOCUMENT].nodes[feed.id];
    if (value === null) {
      const raw = target.props.homeReleaseInheritedCount;
      const inherited = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : undefined;
      if (inherited) {
        if (typeof inherited.itemLimit === "number") target.props.itemLimit = inherited.itemLimit;
        else delete target.props.itemLimit;
        target.binding = { ...feed.binding };
        if (typeof inherited.bindingLimit === "number") target.binding.limit = inherited.bindingLimit;
        else delete target.binding.limit;
      }
      else if (typeof params.inheritedReleaseCount === "number" && Number.isInteger(params.inheritedReleaseCount) &&
          params.inheritedReleaseCount >= 0 && params.inheritedReleaseCount <= 12) {
        // Older Studio drafts set a limit without recording the pre-edit binding.
        target.props.itemLimit = params.inheritedReleaseCount;
        target.binding = { ...feed.binding, limit: params.inheritedReleaseCount };
      }
      delete target.props.homeReleaseInheritedCount;
      delete target.props.homeReleaseCountAuthored;
    } else {
      if (getHomeReleaseCardCountOverride(graph) === undefined) {
        target.props.homeReleaseInheritedCount = {
          ...(typeof feed.props.itemLimit === "number" ? { itemLimit: feed.props.itemLimit } : {}),
          ...(typeof feed.binding.limit === "number" ? { bindingLimit: feed.binding.limit } : {}),
        };
      }
      target.props.homeReleaseCountAuthored = true;
      target.props.itemLimit = value;
      target.binding = { ...feed.binding, limit: value };
    }
    return makeCommandResult(value === null ? "Restore inherited Home release card count" : "Set Home release card count", HOME_RELEASE_DOCUMENT, graph, next,
      [feed.id], [HOME_RELEASE_DOCUMENT], selectedNodeId, selectedNodeId);
  }
  const prop = group === "cards" ? undefined : nativeHomePresentationAnchors[group].prop;
  const sanitizer = (input: unknown): Record<string, unknown> => ({
    ...(group === "hero" ? sanitizeNativeHomeHero(input)
      : group === "monitoring" ? sanitizeNativeHomeMonitoring(input)
        : sanitizeHomeReleaseCardStyleProps(input && typeof input === "object" && !Array.isArray(input) ? input as GraphNode["props"] : {})),
  });
  const current = sanitizer(prop ? anchor.props[prop] : anchor.props);
  const edited = value === null ? {} : sanitizer({ [field]: value });
  if (value !== null && !Object.hasOwn(edited, field)) {
    return { ok: false, graph, selectedNodeId, error: "Choose a supported Home presentation value." };
  }
  if (current[field] === edited[field]) return { ok: true, graph, selectedNodeId };
  const next = cloneGraph(graph);
  const node = next.documents[HOME_RELEASE_DOCUMENT].nodes[anchor.id];
  if (!prop) {
    if (value === null) delete node.props[field];
    else node.props[field] = edited[field];
  } else {
    const patch = { ...current, ...edited };
    if (value === null) delete patch[field];
    if (Object.keys(patch).length) node.props[prop] = patch;
    else delete node.props[prop];
  }
  return makeCommandResult("Edit Home " + group + " appearance", HOME_RELEASE_DOCUMENT, graph, next,
    [anchor.id], [HOME_RELEASE_DOCUMENT], selectedNodeId, selectedNodeId);
}

export function executeSetNativeHomeMonitoringInstances(graph: SiteGraphDocument, params: {
  instances: NativeMonitoringInstance[] | null;
  selectedNodeId?: string | null;
}): CommandResult {
  const { instances, selectedNodeId = null } = params;
  const anchor = getNativeHomePresentationAnchor(graph, "monitoring");
  if (!anchor) {
    return { ok: false, graph, selectedNodeId, error: "The native Home monitoring area is unavailable in this draft." };
  }
  const prop = nativeHomePresentationAnchors.monitoring.prop;
  const current = sanitizeNativeHomeMonitoring(anchor.props[prop]) ?? {};
  const authored = instances === null ? undefined : sanitizeMonitoringInstances(instances);
  if (instances !== null && authored === undefined) {
    return { ok: false, graph, selectedNodeId, error: "Choose valid monitoring card placements." };
  }
  const doc = graph.documents[HOME_RELEASE_DOCUMENT];
  const owned = Object.values(doc.nodes).filter(isHomeMonitoringCard);
  if (Object.hasOwn(anchor.props, HOME_MONITORING_CODEC) && anchor.props[HOME_MONITORING_CODEC] !== 1)
    return { ok: false, graph, selectedNodeId, error: "This monitoring layout requires a newer editor." };
  if (authored === undefined && !Object.hasOwn(anchor.props, HOME_MONITORING_CODEC) && current.instances === undefined)
    return { ok: true, graph, selectedNodeId };
  const ids = (authored ?? []).map(card => homeMonitoringNodeId(card.id));
  if (ids.some(id => Object.hasOwn(doc.nodes, id) && !isHomeMonitoringCard(doc.nodes[id])))
    return { ok: false, graph, selectedNodeId, error: "A monitoring card identity is already in use." };
  const next = cloneGraph(graph);
  const nodes = next.documents[HOME_RELEASE_DOCUMENT].nodes;
  const node = nodes[anchor.id];
  for (const old of owned) delete nodes[old.id];
  delete current.instances;
  delete node.props[HOME_MONITORING_INHERITED_TOPOLOGY];
  if (authored === undefined) delete node.props[HOME_MONITORING_CODEC];
  else {
    node.props[HOME_MONITORING_CODEC] = 1;
    authored.forEach((card, order) => { nodes[ids[order]] = makeHomeMonitoringCard(card, order); });
  }
  if (Object.keys(current).length) node.props[prop] = current;
  else delete node.props[prop];
  const selection = selectedNodeId && owned.some(old => old.id === selectedNodeId) && !ids.includes(selectedNodeId)
    ? node.id : selectedNodeId;
  return makeCommandResult("Edit Home monitoring cards", HOME_RELEASE_DOCUMENT, graph, next,
    [node.id, ...new Set([...owned.map(old => old.id), ...ids])], [HOME_RELEASE_DOCUMENT], selectedNodeId, selection);
}

/** Opt-in only: structural nodes represent inherited defaults without changing native output. */
export function executeAdoptNativeHomeMonitoringDefaults(graph: SiteGraphDocument, params: {
  selectedNodeId?: string | null;
} = {}): CommandResult {
  const { selectedNodeId = null } = params;
  const anchor = getNativeHomePresentationAnchor(graph, "monitoring");
  if (!anchor || Object.hasOwn(anchor.props, HOME_MONITORING_CODEC) ||
      sanitizeNativeHomeMonitoring(anchor.props.nativeHomeMonitoring)?.instances !== undefined) {
    return { ok: false, graph, selectedNodeId, error: "Only inherited Home monitoring cards can be adopted." };
  }
  const materialized = executeSetNativeHomeMonitoringInstances(graph, {
    instances: defaultMonitoringInstances(), selectedNodeId,
  });
  if (!materialized.ok) return materialized;
  materialized.graph.documents[HOME_RELEASE_DOCUMENT].nodes[anchor.id].props[HOME_MONITORING_INHERITED_TOPOLOGY] = 1;
  return makeCommandResult("Make default Home monitoring cards movable", HOME_RELEASE_DOCUMENT, graph, materialized.graph,
    [anchor.id, ...defaultMonitoringInstances().map(card => homeMonitoringNodeId(card.id))], [HOME_RELEASE_DOCUMENT],
    selectedNodeId, materialized.selectedNodeId);
}

export function executeSetNativeHomeSections(graph: SiteGraphDocument, params: {
  sections: NativeHomeSections | null;
  selectedNodeId?: string | null;
}): CommandResult {
  const { sections, selectedNodeId = null } = params;
  const doc = getNativeHomeSectionDocument(graph);
  if (!doc) return { ok: false, graph, selectedNodeId, error: "The native Home layout is unavailable in this draft." };
  const authored = sections === null ? undefined : sanitizeNativeHomeSections(sections);
  if (sections !== null && !authored) {
    return { ok: false, graph, selectedNodeId, error: "Choose a valid Home section layout." };
  }
  if (JSON.stringify(doc.nativeHomeSections) === JSON.stringify(authored)) return { ok: true, graph, selectedNodeId };
  const next = cloneGraph(graph);
  if (authored) next.documents[doc.id].nativeHomeSections = authored;
  else delete next.documents[doc.id].nativeHomeSections;
  return makeCommandResult("Edit Home section layout", doc.id, graph, next,
    [], [doc.id], selectedNodeId, selectedNodeId);
}

/** A scoped visual edit; native Features remains the owner of copy and all interactions. */
export function executeSetNativeFeaturesAppearance(graph: SiteGraphDocument, params: {
  section: NativeFeaturesPresentationKind;
  field: keyof NativeFeaturesSectionAppearance;
  value: string | null;
  selectedNodeId?: string | null;
}): CommandResult {
  const { section, field, value, selectedNodeId = null } = params;
  if (!(field === "width" || field === "spacing" || field === "surface" ||
    (section === "galleries" && Object.hasOwn(nativeFeaturesGalleryFields, field)))) {
    return { ok: false, graph, selectedNodeId, error: "Unsupported Features appearance field." };
  }
  const anchor = getNativeFeaturesPresentationAnchor(graph, section);
  if (!anchor) return { ok: false, graph, selectedNodeId, error: "The native Features section is not available in this draft." };
  const current = sanitizeNativeFeaturesSectionAppearance(anchor.props.nativeFeaturesAppearance, section) ?? {};
  const edited = value === null ? {} : sanitizeNativeFeaturesSectionAppearance({ [field]: value }, section);
  if (value !== null && !Object.hasOwn(edited ?? {}, field)) {
    return { ok: false, graph, selectedNodeId, error: "Choose a supported Features appearance value." };
  }
  if (current[field] === edited?.[field]) return { ok: true, graph, selectedNodeId };
  const next = cloneGraph(graph);
  const patch = { ...current, ...edited };
  if (value === null) delete patch[field];
  const target = next.documents["doc-features"].nodes[anchor.id];
  if (Object.keys(patch).length) target.props.nativeFeaturesAppearance = patch;
  else delete target.props.nativeFeaturesAppearance;
  return makeCommandResult("Edit Features section appearance", "doc-features", graph, next,
    [anchor.id], ["doc-features"], selectedNodeId, selectedNodeId);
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
  const unlocking = params.patchFields?.locked === false && !params.patchProps && !params.patchStyles &&
    Object.keys(params.patchFields).every((key) => key === "locked" || key === "lockReason");
  if (node.locked && !unlocking) {
    return { ok: false, graph, selectedNodeId: node.id, error: node.lockReason || "Component is locked." };
  }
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

/** Changes only the local preset selection; the linked definition stays pinned. */
export function executeSetInstanceVariant(
  graph: SiteGraphDocument,
  { documentId, nodeId, variantId }: { documentId: string; nodeId: string; variantId: string | null },
): CommandResult {
  const node = graph.documents[documentId]?.nodes[nodeId];
  const reject = (error: string): CommandResult => ({
    ok: false, graph, selectedNodeId: node?.id ?? null, error,
  });
  if (!node?.definitionRef) return reject("Select a linked component instance.");
  if (node.locked) return reject(node.lockReason || "Component is locked.");
  const { definition } = resolveComponentDefinition(graph, node.definitionRef);
  if (!definition) return reject("The pinned component revision is unavailable.");
  const preset = variantId === null
    ? undefined
    : definition.variantPresets?.find(({ id }) => id === variantId);
  if (variantId !== null && (!variantId || !preset)) {
    return reject("The preset is unavailable in this component revision.");
  }
  if (node.variantId === (variantId ?? undefined)) {
    return { ok: true, graph, selectedNodeId: nodeId };
  }
  const next = cloneGraph(graph);
  const instance = next.documents[documentId].nodes[nodeId];
  if (variantId === null) delete instance.variantId;
  else instance.variantId = variantId;
  return makeCommandResult(
    preset ? `Select ${preset.label} preset` : "Clear component preset",
    documentId, graph, next, [nodeId], [documentId], nodeId, nodeId,
  );
}
/** Save only the linked instance's base style overrides into a new library revision. */
export function executeCaptureInstanceVariant(
  graph: SiteGraphDocument,
  { documentId, nodeId, label }: { documentId: string; nodeId: string; label: string },
): CommandResult {
  const node = graph.documents[documentId]?.nodes[nodeId];
  const reject = (error: string): CommandResult => ({
    ok: false, graph, selectedNodeId: node?.id ?? null, error,
  });
  const name = label.trim();
  if (graph.isSyntheticSandbox) return reject("Library revisions can only be saved in a real draft.");
  if (!name || name.length > 80) return reject("Use a variant name between 1 and 80 characters.");
  if (!node?.definitionRef || node.locked) return reject("Select an editable linked component.");
  const latest = graph.definitions[node.definitionRef.definitionId];
  const { definition } = resolveComponentDefinition(graph, node.definitionRef);
  if (!definition || latest?.category !== "user" || latest.lockedByPolicy || definition.lockedByPolicy) {
    return reject("The component revision is unavailable or not editable.");
  }
  if (!node.styles || !Object.values(node.styles).some(value => value !== undefined)) {
    return reject("Set at least one base style on this instance first.");
  }
  if (latest.variantPresets?.some(preset => preset.label.trim().toLowerCase() === name.toLowerCase())) {
    return reject("A variant already has that name in the library.");
  }
  const nextVersion = latest.version + 1;
  if (!Number.isSafeInteger(nextVersion) || latest.versions?.[nextVersion]) {
    return reject("The next library revision is unavailable.");
  }
  const presets = latest.variantPresets ?? [];
  let index = 1;
  while (presets.some(preset => preset.id === "preset-" + index)) index++;
  const next = cloneGraph(graph);
  const { versions, ...archive } = next.definitions[latest.id];
  next.definitions[latest.id] = {
    ...archive,
    version: nextVersion,
    versions: { ...versions, [archive.version]: structuredClone(archive) },
    variantPresets: [...(archive.variantPresets ?? []), {
      id: "preset-" + index, label: name, styles: structuredClone(node.styles),
    }],
  };
  return makeCommandResult(
    "Save library style variant", documentId, graph, next, [nodeId], [documentId], nodeId, nodeId,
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
  if (node.locked) return { ok: false, graph, selectedNodeId: node.id, error: node.lockReason || "Component is locked." };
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

/** Same-origin directory path, with no ambiguous encodings, query, or fragment. */
export function isStudioCustomPagePath(path: string): boolean {
  return path.length <= 180 && /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path) &&
    !isReservedSystemPath(path) && !BUILTIN_FIXED_PATHS.includes(path) &&
    !/^\/(?:history|dashboard|_errors|assets)(?:\/|$)/.test(path) && path !== "/pages";
}

const DUPLICATABLE_BUILTIN_KEYS = new Set<NonNullable<RouteManifestEntry["builtInKey"]>>([
  "home",
  "features",
  "about",
  "terms",
  "privacy",
  "history",
  "history_detail",
  "changelog",
  "error_not_found",
  "error_unavailable",
  "error_denied",
]);

export function getDuplicateRouteRestriction(
  graph: SiteGraphDocument,
  route: RouteManifestEntry | undefined,
): string | null {
  if (graph.isSyntheticSandbox) return "Exit synthetic sandbox before duplicating a page.";
  if (!route) return "Select a page to duplicate.";
  if (route.isSyntheticFixture) return "Synthetic fixture pages cannot be duplicated into the site.";
  if (!route.enabled) return "Disabled routes cannot be duplicated until enabled.";
  if (route.builtInKey && !DUPLICATABLE_BUILTIN_KEYS.has(route.builtInKey)) {
    return "Operational workspaces (Server Manager, server settings, and Admin tools) cannot be copied to custom URLs.";
  }
  if (!route.builtInKey && route.dynamicKey) {
    return "This dynamic route cannot be duplicated here.";
  }
  const document = graph.documents[route.documentId];
  if (!document || document.routeId !== route.id) return "The selected page document is missing or invalid.";
  if (!Object.hasOwn(graph.shells, route.shellId)) return "The selected page shell is missing.";
  return null;
}

export function canDuplicateStudioRoute(graph: SiteGraphDocument, route: RouteManifestEntry | undefined): boolean {
  return getDuplicateRouteRestriction(graph, route) === null;
}

export function executeDuplicateStudioRoute(graph: SiteGraphDocument, params: {
  routeId: string; newPath: string; title: string; selectedNodeId?: string | null; startPrivateDraft?: boolean;
}): CommandResult & { newRouteId?: string } {
  const fail = (error: string) => ({ ok: false, graph, selectedNodeId: params.selectedNodeId ?? null, error });
  const source = Object.hasOwn(graph.routes, params.routeId) ? graph.routes[params.routeId] : undefined;
  const restriction = getDuplicateRouteRestriction(graph, source);
  if (!source || restriction) return fail(restriction || "This page cannot be duplicated here.");
  const raw = params.newPath.trim();
  const path = raw.startsWith("/") ? raw : "/" + raw;
  if (!isStudioCustomPagePath(path)) return fail("Enter an unused path such as /showcase/spring/drop-one, using lowercase letters, digits, and hyphens.");
  const title = params.title.trim();
  if (!title || title.length > 150 || /[\x00-\x1f\x7f]/.test(title)) return fail("Enter a page name up to 150 characters.");
  if (Object.values(graph.routes).some(route => [route.path, ...(route.aliases ?? [])].some(value => normalizeRoutePath(value) === path)))
    return fail("That path is already used by a page or redirect.");
  const next = cloneGraph(graph);
  const seed = "copy-" + crypto.randomUUID();
  const newRouteId = "route-custom-" + seed;
  const newDocId = "doc-custom-" + seed;
  if (Object.hasOwn(next.routes, newRouteId) || Object.hasOwn(next.documents, newDocId)) return fail("Could not allocate a unique page. Try again.");
  const {
    canonicalCustom: _canonical,
    builtInKey: _builtIn,
    dynamicKey: _dynamic,
    ...routeTemplate
  } = next.routes[source.id];
  // Node IDs are local to their document. Keeping them preserves all within-page
  // references, state branch order, and pinned definitions without mutating the source.
  next.documents[newDocId] = { ...structuredClone(graph.documents[source.documentId]), id: newDocId, routeId: newRouteId, salvagedNodes: {} };
  next.routes[newRouteId] = {
    ...routeTemplate,
    id: newRouteId,
    documentId: newDocId,
    path,
    slug: path.split("/").at(-1)!,
    aliases: [],
    title,
    enabled: params.startPrivateDraft ? false : true,
    canonicalMode: "self",
    robots: "noindex,nofollow",
    order: Math.max(...Object.values(next.routes).map(route => route.order), 0) + 1,
  };
  if (validateSiteGraph(next).some(issue => issue.severity === "error" &&
      (issue.routeId === newRouteId || issue.documentId === newDocId)))
    return fail("The copy would contain invalid page structure.");
  return { ...makeCommandResult("Duplicate page", path, graph, next, [], [newDocId],
    params.selectedNodeId ?? null, null), newRouteId };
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

export function executeCreateCustomStudioRoute(
  graph: SiteGraphDocument,
  params: {
    rawPath: string;
    title: string;
    shellId: string;
    templateId: StudioStarterTemplateId;
    startPrivateDraft?: boolean;
  },
): CommandResult & { newRouteId?: string } {
  const fail = (error: string) => ({ ok: false, graph, selectedNodeId: null, error });
  const parsed = parseCustomRouteCreationInput(params.rawPath, graph.routes);
  if (!parsed.ok) return fail(parsed.error);
  const title = params.title.trim() || parsed.slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  if (!title || title.length > 150 || /[\x00-\x1f\x7f]/.test(title)) {
    return fail("Enter a page title up to 150 characters.");
  }
  const shellId = Object.hasOwn(graph.shells, params.shellId) ? params.shellId : "shell-public";
  const next = cloneGraph(graph);
  const suffix = crypto.randomUUID().slice(0, 8);
  const routeId = `route-custom-${parsed.slug}-${suffix}`;
  const documentId = `doc-custom-${parsed.slug}-${suffix}`;
  if (Object.hasOwn(next.routes, routeId) || Object.hasOwn(next.documents, documentId)) {
    return fail("Could not allocate a unique route ID. Try again.");
  }
  const starter = buildCustomPageNodesFromStarter(params.templateId, `node-${parsed.slug}-${suffix}`, title);
  next.documents[documentId] = {
    id: documentId,
    routeId,
    rootNodeIds: starter.rootNodeIds,
    nodes: starter.nodes,
    salvagedNodes: {},
  };
  next.routes[routeId] = {
    id: routeId,
    slug: parsed.slug,
    path: parsed.path,
    aliases: [],
    locale: "en-US",
    folderId: null,
    order: Math.max(...Object.values(next.routes).map((route) => route.order), 0) + 1,
    shellId,
    documentId,
    title,
    description: `${title} — custom Everfall Limited Watcher page.`,
    robots: "noindex,nofollow",
    canonicalMode: "self",
    minAudience: "anonymous",
    enabled: !params.startPrivateDraft,
    initializedBlank: starter.initializedBlank,
  };
  const firstError = validateSiteGraph(next).find(
    (issue) => issue.severity === "error" && (issue.routeId === routeId || issue.documentId === documentId),
  );
  if (firstError) return fail(firstError.message);
  const firstNodeId = starter.rootNodeIds[0] ?? null;
  return {
    ...makeCommandResult(
      `Create ${params.templateId === "blank" ? "blank" : "starter"} page ${parsed.path}`,
      routeId,
      graph,
      next,
      firstNodeId ? [firstNodeId] : [],
      [documentId],
      null,
      firstNodeId,
    ),
    newRouteId: routeId,
  };
}
