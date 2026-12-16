import { resolveComponentDefinition } from "./graphResolution";
import type { GraphNode, NodeStyleDeclaration, SiteGraphDocument, ViewportBreakpoint } from "./pageGraph";
import type { CompiledNodeStyleResult } from "./styleCompiler";

export interface SharedClassImpactSummary {
  classId: string;
  name: string;
  instanceCount: number;
  routes: Array<{ routeId: string; path: string; title: string }>;
  usedInShells: number;
  usedInDefinitions: number;
}

export interface DefinitionImpactSummary {
  definitionId: string;
  name: string;
  version: number;
  instanceCount: number;
  routes: Array<{ routeId: string; path: string; title: string }>;
  usedInShells: number;
}

export function countSharedClassImpact(graph: SiteGraphDocument, classId: string): SharedClassImpactSummary {
  const cls = graph.sharedClasses[classId];
  let instanceCount = 0;
  let usedInShells = 0;
  let usedInDefinitions = 0;
  const routes: Array<{ routeId: string; path: string; title: string }> = [];

  for (const route of Object.values(graph.routes)) {
    if (route.isSyntheticFixture) continue;
    const doc = graph.documents[route.documentId];
    if (!doc) continue;
    let routeMatches = 0;
    for (const node of Object.values(doc.nodes)) {
      if (node.originTag === "synthetic_fixture") continue;
      if (node.sharedClassIds?.includes(classId)) routeMatches += 1;
    }
    if (routeMatches > 0) {
      instanceCount += routeMatches;
      routes.push({ routeId: route.id, path: route.path, title: route.title });
    }
  }

  for (const shell of Object.values(graph.shells)) {
    for (const node of Object.values(shell.nodes)) {
      if (node.sharedClassIds?.includes(classId)) {
        usedInShells += 1;
        instanceCount += 1;
      }
    }
  }

  for (const def of Object.values(graph.definitions)) {
    let defHit = false;
    for (const node of Object.values(def.nodes)) {
      if (node.sharedClassIds?.includes(classId)) {
        defHit = true;
        instanceCount += 1;
      }
    }
    if (defHit) usedInDefinitions += 1;
  }

  return {
    classId,
    name: cls?.name || classId,
    instanceCount,
    routes,
    usedInShells,
    usedInDefinitions,
  };
}

export function countDefinitionImpact(graph: SiteGraphDocument, definitionId: string): DefinitionImpactSummary {
  const def = graph.definitions[definitionId];
  let instanceCount = 0;
  let usedInShells = 0;
  const routes: Array<{ routeId: string; path: string; title: string }> = [];

  for (const route of Object.values(graph.routes)) {
    if (route.isSyntheticFixture) continue;
    const doc = graph.documents[route.documentId];
    if (!doc) continue;
    let routeMatches = 0;
    for (const node of Object.values(doc.nodes)) {
      if (node.originTag === "synthetic_fixture") continue;
      if (node.definitionRef?.definitionId === definitionId) routeMatches += 1;
    }
    if (routeMatches > 0) {
      instanceCount += routeMatches;
      routes.push({ routeId: route.id, path: route.path, title: route.title });
    }
  }

  for (const shell of Object.values(graph.shells)) {
    for (const node of Object.values(shell.nodes)) {
      if (node.definitionRef?.definitionId === definitionId) {
        usedInShells += 1;
        instanceCount += 1;
      }
    }
  }

  return {
    definitionId,
    name: def?.name || definitionId,
    version: def?.version ?? 1,
    instanceCount,
    routes,
    usedInShells,
  };
}

export type StyleOriginKind = "local" | "responsive" | "state" | "inherited" | "default";

export interface StylePropertyOriginInfo {
  origin: StyleOriginKind;
  sourceLabel: string;
}

export function resolveStylePropertyOrigin(
  node: GraphNode,
  property: keyof NodeStyleDeclaration,
  options: {
    breakpoint: ViewportBreakpoint;
    interactionState?: "default" | "hover" | "focusVisible";
    compiled?: CompiledNodeStyleResult;
    graph?: SiteGraphDocument;
  },
): StylePropertyOriginInfo {
  const state = options.interactionState ?? "default";
  if (state === "hover" && node.interactionStyles?.hover?.[property] !== undefined) {
    return { origin: "state", sourceLabel: "Local :hover override" };
  }
  if (state === "focusVisible" && node.interactionStyles?.focusVisible?.[property] !== undefined) {
    return { origin: "state", sourceLabel: "Local :focus-visible override" };
  }
  if (options.breakpoint !== "desktop" && node.responsiveStyles?.[options.breakpoint]?.[property] !== undefined) {
    return { origin: "responsive", sourceLabel: `Local ${options.breakpoint} override` };
  }
  if (node.styles?.[property] !== undefined) {
    return {
      origin: options.breakpoint !== "desktop" || state !== "default" ? "inherited" : "local",
      sourceLabel: options.breakpoint !== "desktop" || state !== "default" ? "Inherited from desktop base" : "Local override",
    };
  }
  if (options.graph) {
    for (const classId of node.sharedClassIds ?? []) {
      const cls = options.graph.sharedClasses[classId];
      if (!cls) continue;
      if (state === "hover" && cls.interaction?.hover?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Class "${cls.name}" (:hover)` };
      }
      if (state === "focusVisible" && cls.interaction?.focusVisible?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Class "${cls.name}" (:focus-visible)` };
      }
      if (options.breakpoint !== "desktop" && cls.responsive?.[options.breakpoint]?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Class "${cls.name}" (${options.breakpoint})` };
      }
      if (cls.styles?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Class "${cls.name}"` };
      }
    }
    if (node.definitionRef) {
      const def = resolveComponentDefinition(options.graph, node.definitionRef).definition;
      const rootNode = def?.rootNodeIds[0] ? def.nodes[def.rootNodeIds[0]] : undefined;
      if (rootNode?.styles?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Component "${def?.name || node.definitionRef.definitionId}"` };
      }
      const preset = def?.variantPresets?.find((item) => item.id === node.variantId);
      if (preset?.styles?.[property] !== undefined) {
        return { origin: "inherited", sourceLabel: `Variant "${preset.label}"` };
      }
    }
  }
  const traceHit = options.compiled?.trace.find((entry) => entry.property === String(property));
  if (traceHit && traceHit.layer !== "instance_local" && traceHit.layer !== "responsive" && traceHit.layer !== "interaction_state") {
    return { origin: "inherited", sourceLabel: `Inherited (${traceHit.sourceLabel})` };
  }
  return { origin: "default", sourceLabel: "Default" };
}
