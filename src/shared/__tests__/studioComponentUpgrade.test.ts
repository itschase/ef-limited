import assert from "node:assert/strict";
import test from "node:test";
import type { ComponentDefinition, GraphNode, SiteGraphDocument } from "../pageGraph";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeStudioComponentUpgrade, planStudioComponentUpgrade } from "../studioComponentUpgrade";

const target = { documentId: "upgrade-doc", nodeId: "upgrade-instance" };
function fixture() {
  const graph: SiteGraphDocument = migratePresentationToGraph(createDefaultPresentationConfig());
  const root: GraphNode = { id: "root", kind: "text", name: "Title", parentId: null, slotName: "root",
    order: 0, disposition: "authored", props: { text: "Exact copy ñ", href: "/history?x=a&b=z" }, styles: { gap: "1rem" } };
  const v1: ComponentDefinition = { id: "demo", version: 1, name: "Demo", category: "user",
    slots: [{ name: "details", label: "Details" }], rootNodeIds: [root.id], nodes: { [root.id]: root },
    variantPresets: [{ id: "compact", label: "Compact", styles: { gap: "0.25rem" } }] };
  graph.definitions.demo = { ...v1, version: 2, versions: { 1: v1 },
    nodes: { root: { ...root, styles: { gap: "2rem" } } } };
  const instance: GraphNode = { id: target.nodeId, kind: "component_instance", name: "Local instance",
    parentId: null, slotName: "root", order: 0, disposition: "authored", props: { text: "Local override" },
    styles: { gap: "3rem" }, variantId: "compact", definitionRef: { definitionId: "demo", version: 1 },
    slotOverrides: { details: { mode: "blank" } } };
  graph.documents[target.documentId] = {
    id: target.documentId, routeId: "upgrade-test-route", rootNodeIds: [instance.id], salvagedNodes: {},
    nodes: { [instance.id]: instance },
  };
  return graph;
}

test("style-only upgrade retargets exactly one linked instance and leaves local state immutable", () => {
  const graph = fixture();
  const plan = planStudioComponentUpgrade(graph, target);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.changedStyleLocations, ["Element Title (root)"]);
  const result = executeStudioComponentUpgrade(graph, { ...target,
    expectedFromVersion: 1, expectedToVersion: 2, expectedReceipt: plan.receipt! });
  assert.equal(result.ok, true);
  const before = graph.documents[target.documentId].nodes[target.nodeId];
  const after = result.graph.documents[target.documentId].nodes[target.nodeId];
  assert.deepEqual(after, { ...before, definitionRef: { definitionId: "demo", version: 2 } });
  assert.equal(before.definitionRef?.version, 1);
  assert.equal(result.graph.definitions, graph.definitions);
  assert.equal(result.historyEntry?.beforeGraph, graph);
  assert.deepEqual(result.receipt?.affectedNodeIds, [target.nodeId]);
});

test("upgrade blocks changed copy, removed selected variant, missing slot, and definition cycles", () => {
  const cases: Array<[RegExp, (graph: SiteGraphDocument) => void]> = [
    [/authored copy/, (g) => { g.definitions.demo.nodes.root.props = { text: "changed" }; }],
    [/selected variant/, (g) => { g.definitions.demo.variantPresets = []; }],
    [/override targets a slot/, (g) => { g.definitions.demo.slots = []; }],
    [/cycle/, (g) => { g.definitions.demo.nodes.root.definitionRef = { definitionId: "demo", version: 2 }; }],
  ];
  for (const [reason, modify] of cases) {
    const graph = fixture();
    modify(graph);
    const plan = planStudioComponentUpgrade(graph, target);
    assert.equal(plan.ok, false);
    assert.match(plan.reason ?? "", reason);
  }
});

test("changed exact patch, revision, lock or synthetic mode cannot use an earlier confirmation", () => {
  const graph = fixture();
  const plan = planStudioComponentUpgrade(graph, target);
  const confirmation = { ...target, expectedFromVersion: 1, expectedToVersion: 2, expectedReceipt: plan.receipt! };
  graph.definitions.demo.nodes.root.styles = { gap: "4rem" };
  assert.equal(executeStudioComponentUpgrade(graph, confirmation).ok, false);
  graph.definitions.demo.nodes.root.styles = { gap: "2rem" };
  graph.documentRevision++;
  assert.equal(executeStudioComponentUpgrade(graph, confirmation).ok, false);
  assert.match(planStudioComponentUpgrade(graph, { ...target, synthetic: true }).reason ?? "", /synthetic/);
  graph.documents[target.documentId].nodes[target.nodeId].locked = true;
  assert.match(planStudioComponentUpgrade(graph, target).reason ?? "", /Unlock/);
});

test("appended presets are reviewable upgrades but never selected implicitly", () => {
  const graph = fixture();
  const next = graph.definitions.demo;
  next.variantPresets = [...(next.variantPresets ?? []), { id: "roomy", label: "Roomy", styles: { gap: "3rem" } }];
  const plan = planStudioComponentUpgrade(graph, target);
  assert.ok(plan.ok);
  assert.ok(plan.changedStyleLocations.includes("New variant Roomy (roomy)"));
  const upgraded = executeStudioComponentUpgrade(graph, { ...target, expectedFromVersion: 1, expectedToVersion: 2, expectedReceipt: plan.receipt! });
  assert.ok(upgraded.ok);
  assert.equal(upgraded.graph.documents[target.documentId].nodes[target.nodeId].variantId, "compact");
  next.variantPresets.reverse();
  assert.equal(planStudioComponentUpgrade(graph, target).ok, false);
  next.variantPresets.reverse();
  next.variantPresets[0] = { ...next.variantPresets[0], label: "Renamed" };
  assert.equal(planStudioComponentUpgrade(graph, target).ok, false);
});

test("receipt is deterministic and oversized comparison fails without changing the pin", () => {
  const graph = fixture();
  const receipt = planStudioComponentUpgrade(graph, target).receipt;
  assert.equal(planStudioComponentUpgrade(graph, { ...target, synthetic: false }).receipt, receipt);
  const old = graph.definitions.demo.nodes.root.props;
  graph.definitions.demo.nodes.root.props = { href: old.href, text: old.text };
  assert.equal(planStudioComponentUpgrade(graph, target).receipt, receipt);
  const huge = "a".repeat(520_000);
  graph.definitions.demo.versions![1].nodes.root.props = { text: huge };
  graph.definitions.demo.nodes.root.props = { text: huge };
  const blocked = planStudioComponentUpgrade(graph, target);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason ?? "", /comparison budget/);
  assert.equal(graph.documents[target.documentId].nodes[target.nodeId].definitionRef?.version, 1);
});
