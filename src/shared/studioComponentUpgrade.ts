import type { CommandResult } from "./graphCommands";
import type { ComponentDefinition, GraphNode, SiteGraphDocument } from "./pageGraph";
import { resolveComponentDefinition } from "./graphResolution";

export interface StudioUpgradeTarget {
  documentId: string;
  nodeId: string;
  synthetic?: boolean;
}

export interface StudioComponentUpgradePlan {
  ok: boolean;
  reason?: string;
  definitionId?: string;
  fromVersion?: number;
  toVersion?: number;
  receipt?: string;
  changedStyleLocations: string[];
}

// This receipt is an exact, client-local optimistic comparison, not an authorization nonce.
class UpgradeReviewLimit extends Error {}

// Bound this synchronous review operation, not document authoring. Keep the
// receipt exact rather than relying on a collision-prone short client hash.
function canonical(value: unknown): string {
  const pieces: string[] = [];
  const ancestors = new Set<object>();
  let chars = 0;
  let visits = 0;
  const append = (piece: string) => {
    chars += piece.length;
    if (chars > 512 * 1024) throw new UpgradeReviewLimit();
    pieces.push(piece);
  };
  const encode = (item: unknown, depth: number) => {
    if (++visits > 65_536 || depth > 64) throw new UpgradeReviewLimit();
    if (item !== null && typeof item === "object") {
      if (ancestors.has(item)) throw new UpgradeReviewLimit();
      ancestors.add(item);
      if (Array.isArray(item)) {
        append("[");
        for (let i = 0; i < item.length; i++) {
          if (i > 0) append(",");
          encode(item[i], depth + 1);
        }
        append("]");
      } else {
        const entries = item as Record<string, unknown>;
        const keys = Object.keys(entries);
        if (keys.length > 65_536) throw new UpgradeReviewLimit();
        keys.sort();
        append("{");
        let first = true;
        for (const key of keys) {
          if (entries[key] === undefined) continue;
          if (!first) append(",");
          first = false;
          append(JSON.stringify(key));
          append(":");
          encode(entries[key], depth + 1);
        }
        append("}");
      }
      ancestors.delete(item);
    } else {
      if (typeof item === "string" && item.length > 512 * 1024) throw new UpgradeReviewLimit();
      append(JSON.stringify(item) ?? "null");
    }
  };
  encode(value, 0);
  return pieces.join("");
}

function nodeWithoutStyles(node: GraphNode) {
  const { styles, responsiveStyles, interactionStyles, containerRules, ...contract } = node;
  return { styles, responsiveStyles, interactionStyles, containerRules, contract };
}

function checkDefinitionTree(
  graph: SiteGraphDocument,
  initial: ComponentDefinition,
  dependencies: Map<string, ComponentDefinition>,
): boolean {
  const stack = new Set<string>();
  const seen = new Set<string>();
  const visit = (definition: ComponentDefinition): boolean => {
    const key = definition.id + "@" + definition.version;
    if (stack.size >= 64 || seen.size >= 1024) throw new UpgradeReviewLimit();
    if (stack.has(definition.id)) return false;
    if (seen.has(key)) return true;
    stack.add(definition.id);
    for (const node of Object.values(definition.nodes)) {
      if (!node.definitionRef) continue;
      const next = resolveComponentDefinition(graph, node.definitionRef).definition;
      if (!next || next.id !== node.definitionRef.definitionId || !visit(next)) return false;
    }
    stack.delete(definition.id);
    seen.add(key);
    dependencies.set(key, definition);
    return true;
  };
  return visit(initial);
}

function inspectStudioComponentUpgrade(
  graph: SiteGraphDocument,
  target: StudioUpgradeTarget,
): StudioComponentUpgradePlan {
  const doc = graph.documents[target.documentId];
  const node = doc?.nodes[target.nodeId];
  const blocked = (reason: string): StudioComponentUpgradePlan =>
    ({ ok: false, reason, changedStyleLocations: [] });
  if (target.synthetic || graph.isSyntheticSandbox || node?.originTag === "synthetic_fixture" ||
      Object.values(graph.routes).some((route) => route.documentId === target.documentId && route.isSyntheticFixture)) {
    return blocked("This upgrade is unavailable in a synthetic preview.");
  }
  if (node?.kind !== "component_instance" || !node.definitionRef || node.disposition !== "authored") {
    return blocked("Select an authored linked component.");
  }
  if (node.locked) return blocked("Unlock this instance before upgrading it.");
  const ref = node.definitionRef;
  const current = resolveComponentDefinition(graph, ref).definition;
  const latest = graph.definitions[ref.definitionId];
  if (!current || !latest || current.id !== ref.definitionId || latest.id !== ref.definitionId) {
    return blocked("The exact pinned or latest definition revision is unavailable.");
  }
  if (current.lockedByPolicy || latest.lockedByPolicy) return blocked("This definition is protected.");
  if (!Number.isSafeInteger(ref.version) || !Number.isSafeInteger(latest.version) || latest.version <= ref.version) {
    return blocked("This instance is already at the latest available revision.");
  }
  const dependencies = new Map<string, ComponentDefinition>();
  if (!checkDefinitionTree(graph, current, dependencies) ||
      !checkDefinitionTree(graph, latest, dependencies)) {
    return blocked("The linked definition contains a cycle or unavailable pinned dependency.");
  }
  const snapshots = Object.fromEntries(Array.from(dependencies, ([key, { versions, ...revision }]) => [key, revision]));
  const receipt = canonical({ graphRevision: graph.documentRevision, documentId: target.documentId, nodeId: target.nodeId, node, snapshots });
  const oldVariants = current.variantPresets ?? [];
  const newVariants = latest.variantPresets ?? [];
  if (node.variantId && (!oldVariants.some(({ id }) => id === node.variantId) ||
      !newVariants.some(({ id }) => id === node.variantId))) {
    return blocked("The selected variant is not available in both revisions.");
  }
  for (const slot of Object.keys(node.slotOverrides ?? {})) {
    if (!current.slots.some((item) => item.name === slot) || !latest.slots.some((item) => item.name === slot)) {
      return blocked("A local override targets a slot missing from one of the revisions.");
    }
  }

  const header = ({ version, versions, nodes, variantPresets, ...rest }: ComponentDefinition) => rest;
  if (canonical(header(current)) !== canonical(header(latest)) ||
      canonical(oldVariants.map(({ styles, ...rest }) => rest)) !== canonical(newVariants.slice(0, oldVariants.length).map(({ styles, ...rest }) => rest)) ||
      new Set(newVariants.map(({ id }) => id)).size !== newVariants.length) {
    return blocked("The new revision changes the component contract, slots, copy, or variants.");
  }
  if (canonical(Object.keys(current.nodes).sort()) !== canonical(Object.keys(latest.nodes).sort())) {
    return blocked("The new revision adds or removes authored elements.");
  }
  const changes: string[] = [];
  for (const [id, before] of Object.entries(current.nodes)) {
    const { contract: oldContract, ...oldStyles } = nodeWithoutStyles(before);
    const { contract: newContract, ...newStyles } = nodeWithoutStyles(latest.nodes[id]);
    if (canonical(oldContract) !== canonical(newContract)) {
      return blocked("The new revision changes authored copy, structure, or behavior.");
    }
    if (canonical(oldStyles) !== canonical(newStyles)) changes.push(`Element ${before.name} (${id})`);
  }
  oldVariants.forEach((preset, index) => {
    if (canonical(preset.styles) !== canonical(newVariants[index]?.styles)) {
      changes.push(`Variant ${preset.label} (${preset.id})`);
    }
  });
  for (const preset of newVariants.slice(oldVariants.length)) {
    changes.push(`New variant ${preset.label} (${preset.id})`);
  }
  return {
    ok: true,
    definitionId: ref.definitionId,
    fromVersion: ref.version,
    toVersion: latest.version,
    receipt,
    changedStyleLocations: changes.sort(),
  };
}

export function planStudioComponentUpgrade(
  graph: SiteGraphDocument,
  target: StudioUpgradeTarget,
): StudioComponentUpgradePlan {
  try {
    return inspectStudioComponentUpgrade(graph, target);
  } catch (error) {
    if (!(error instanceof UpgradeReviewLimit)) throw error;
    return { ok: false, reason: "These revisions exceed the safe interactive comparison budget. The instance remains pinned.", changedStyleLocations: [] };
  }
}

export function executeStudioComponentUpgrade(graph: SiteGraphDocument, target: StudioUpgradeTarget & {
  expectedFromVersion: number;
  expectedToVersion: number;
  expectedReceipt: string;
}): CommandResult {
  const plan = planStudioComponentUpgrade(graph, {
    documentId: target.documentId,
    nodeId: target.nodeId,
    synthetic: target.synthetic,
  });
  const failed = (error: string): CommandResult =>
    ({ ok: false, graph, selectedNodeId: target.nodeId, error, errorCode: "studio-upgrade-blocked" });
  if (!plan.ok || !plan.definitionId || plan.toVersion === undefined) {
    return failed(plan.reason ?? "The upgrade is unavailable.");
  }
  if (plan.fromVersion !== target.expectedFromVersion || plan.toVersion !== target.expectedToVersion ||
      plan.receipt !== target.expectedReceipt) {
    return failed("The upgrade is out of date. Review the current changes and confirm again.");
  }
  const revision = graph.documentRevision + 1;
  const source = graph.documents[target.documentId];
  const node = source.nodes[target.nodeId];
  const nextGraph = {
    ...graph,
    documentRevision: revision,
    documents: { ...graph.documents, [source.id]: {
      ...source, nodes: { ...source.nodes, [node.id]: {
        ...node, definitionRef: { definitionId: plan.definitionId, version: plan.toVersion },
      } },
    } },
  };
  const id = `cmd-upgrade-${revision}-${node.id}`;
  const label = "Upgrade linked component";
  const scopeLabel = "Selected instance";
  return {
    ok: true, graph: nextGraph, selectedNodeId: node.id,
    historyEntry: { id, label, scopeLabel, beforeGraph: graph, afterGraph: nextGraph, selectedBefore: node.id, selectedAfter: node.id },
    receipt: { commandId: id, label, scopeLabel, affectedNodeIds: [node.id], affectedDocumentIds: [source.id],
      baseRevision: graph.documentRevision, resultingRevision: revision, focusTargetNodeId: node.id,
      unresolvedRemaps: [], timestamp: Date.now() },
  };
}
