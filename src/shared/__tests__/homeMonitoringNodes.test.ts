import assert from "node:assert/strict";
import { test } from "node:test";
import { executeAdoptNativeHomeMonitoringDefaults, executeMoveNode, executeSetNativeHomeMonitoringInstances } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { HOME_MONITORING_CODEC, homeMonitoringNodeId } from "../homeMonitoringNodes";
import { projectNativeHomePresentationProps, resolveNativeHomeMonitoring } from "../nativeHomePresentation";
import { defaultMonitoringInstances, hasMonitoringAt } from "../nativeMonitoring";
import { createDefaultPresentationConfig } from "../presentation";

test("versioned Home monitoring projects old config through real children, does not write two authorities", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const anchor = graph.documents["doc-home"].nodes["home-telemetry"];
  assert.equal(hasMonitoringAt(resolveNativeHomeMonitoring(graph)?.instances, "telemetry", false, false), true);
  const cards = [{ id: "fixture", kind: "status", placement: "end", hidden: true, showPending: true }] as const;
  anchor.props.nativeHomeMonitoring = { layout: "inline", instances: cards };
  assert.deepEqual(resolveNativeHomeMonitoring(graph)?.instances, cards);
  const result = executeSetNativeHomeMonitoringInstances(graph, { instances: [...cards] });
  assert.equal(result.ok, true);
  const nodes = result.graph.documents["doc-home"].nodes;
  const node = nodes["home-telemetry"];
  assert.equal(node.props[HOME_MONITORING_CODEC], 1);
  assert.deepEqual(node.props.nativeHomeMonitoring, { layout: "inline" });
  assert.equal(nodes[homeMonitoringNodeId("fixture")].slotName, "end");
  assert.deepEqual(projectNativeHomePresentationProps(result.graph, node),
    { nativeHomeMonitoring: { layout: "inline", instances: cards } });
  const empty = executeSetNativeHomeMonitoringInstances(result.graph, { instances: [], selectedNodeId: homeMonitoringNodeId("fixture") });
  assert.equal(empty.selectedNodeId, node.id);
  assert.deepEqual(resolveNativeHomeMonitoring(empty.graph)?.instances, []);
  assert.deepEqual(resolveNativeHomeMonitoring(result.graph)?.instances, cards);
  const reset = executeSetNativeHomeMonitoringInstances(empty.graph, { instances: null });
  assert.deepEqual(resolveNativeHomeMonitoring(reset.graph), { layout: "inline" });
  assert.equal(hasMonitoringAt(resolveNativeHomeMonitoring(reset.graph)?.instances, "telemetry", false, false), true);
});

test("a future node codec cannot be replaced by older authoring or fall through to concurrent legacy edits", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const anchor = graph.documents["doc-home"].nodes["home-telemetry"];
  anchor.props[HOME_MONITORING_CODEC] = 99;
  anchor.props.nativeHomeMonitoring = { layout: "inline", instances: [] };
  assert.deepEqual(resolveNativeHomeMonitoring(graph), { layout: "inline" });
  const edit = executeSetNativeHomeMonitoringInstances(graph, { instances: [] });
  assert.equal(edit.ok, false);
  assert.equal(edit.graph, graph);
});

test("monitoring codec rejects synthetic, incorrectly keyed, privileged and reference-backed nodes", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const result = executeSetNativeHomeMonitoringInstances(graph, { instances: [{ id: "fixture", kind: "status", placement: "end" }] });
  const id = homeMonitoringNodeId("fixture");
  const doc = result.graph.documents["doc-home"];
  const node = doc.nodes[id];
  for (const patch of [
    { originTag: "synthetic_fixture" }, { visibleAudiences: ["owner"] },
    { action: { kind: "untrusted" } }, { binding: { providerId: "member_history" } },
    { definitionRef: { definitionId: "example", version: 1 } },
  ]) {
    doc.nodes[id] = { ...node, ...patch } as typeof node;
    assert.deepEqual(resolveNativeHomeMonitoring(result.graph)?.instances, []);
  }
  doc.nodes.wrong_key = node;
  delete doc.nodes[id];
  assert.deepEqual(resolveNativeHomeMonitoring(result.graph)?.instances, []);
});


test("semantic move changes only structural monitoring placement and preserves original graph", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const card = { id: "fixture", kind: "status", placement: "end", label: "Fixture" } as const;
  const authored = executeSetNativeHomeMonitoringInstances(graph, { instances: [card] }).graph;
  const base = { documentId: "doc-home", nodeId: homeMonitoringNodeId(card.id), targetIndex: 0 };
  const denied = executeMoveNode(authored, { ...base, targetParentId: null });
  assert.equal(denied.ok, false);
  const placed = executeMoveNode(authored, { ...base, targetParentId: "home-telemetry", targetSlotName: "beforeListings", inputSource: "keyboard" });
  assert.equal(placed.ok, true);
  assert.equal(placed.selectedNodeId, base.nodeId);
  assert.deepEqual(resolveNativeHomeMonitoring(placed.graph)?.instances, [{ ...card, placement: "beforeListings" }]);
  assert.deepEqual(resolveNativeHomeMonitoring(authored)?.instances, [card]);
});

test("malformed node rows preserve valid siblings and never revive inherited defaults", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const first = { id: "first", kind: "status", placement: "end" } as const;
  const second = { id: "second", kind: "schedule", placement: "end" } as const;
  const third = { id: "third", kind: "status", placement: "beforeListings" } as const;
  const authored = executeSetNativeHomeMonitoringInstances(graph, { instances: [first, second, third] }).graph;
  const moved = executeMoveNode(authored, { documentId:"doc-home", nodeId:homeMonitoringNodeId(third.id),
    targetParentId:"home-telemetry", targetSlotName:"end", targetIndex:1 });
  assert.equal(moved.ok, true);
  assert.deepEqual(resolveNativeHomeMonitoring(moved.graph)?.instances, [first, { ...third, placement:"end" }, second]);
  const nodes = moved.graph.documents["doc-home"].nodes;
  nodes[homeMonitoringNodeId("first")].slotName = "unknown_slot";
  nodes[homeMonitoringNodeId("second")].props.nativeHomeMonitoringItem = { id:"second", kind:"invalid" };
  assert.deepEqual(resolveNativeHomeMonitoring(moved.graph)?.instances, [{ ...third, placement:"end" }]);
  nodes[homeMonitoringNodeId("third")].props.nativeHomeMonitoringItem = { id:"wrong" };
  assert.deepEqual(resolveNativeHomeMonitoring(moved.graph)?.instances, []);
});

test("explicit adoption is reversible and preserves inherited topology until the ordered defaults change", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const defaults = defaultMonitoringInstances();
  const docId = "doc-home", parentId = "home-telemetry";
  const result = executeAdoptNativeHomeMonitoringDefaults(graph, { selectedNodeId: parentId });
  assert.equal(result.ok, true);
  assert.equal(result.graph.documentRevision, graph.documentRevision + 1);
  assert.equal(result.selectedNodeId, parentId);
  const adopted: typeof graph = JSON.parse(JSON.stringify(result.graph));
  for (const card of defaults) assert.equal(adopted.documents[docId].nodes[homeMonitoringNodeId(card.id)].parentId, parentId);
  assert.equal(hasMonitoringAt(resolveNativeHomeMonitoring(adopted)?.instances, "telemetry", false, false), true);
  const anchor = adopted.documents[docId].nodes[parentId];
  assert.deepEqual(projectNativeHomePresentationProps(adopted, anchor), {});
  const move = (g: typeof graph, slot: string, index: number) => executeMoveNode(g, {
    documentId:docId, nodeId:homeMonitoringNodeId(defaults[0].id), targetParentId:parentId,
    targetSlotName:slot, targetIndex:index,
  }).graph;
  const end = move(adopted,"end",0);
  assert.deepEqual(resolveNativeHomeMonitoring(end)?.instances?.find(row => row.id === defaults[0].id)?.placement,"end");
  assert.equal(hasMonitoringAt(resolveNativeHomeMonitoring(end)?.instances, "telemetry", false, false), false);
  const reordered = move(end,"telemetry",1);
  assert.deepEqual(resolveNativeHomeMonitoring(reordered)?.instances,[defaults[1],defaults[0]]);
  const restored = move(reordered,"telemetry",0);
  assert.equal(resolveNativeHomeMonitoring(restored)?.instances,undefined);
  const explicit = executeSetNativeHomeMonitoringInstances(adopted,{instances:defaults}).graph;
  assert.deepEqual(resolveNativeHomeMonitoring(explicit)?.instances,defaults);
  assert.equal(executeAdoptNativeHomeMonitoringDefaults(explicit).ok,false);
  const reset = executeSetNativeHomeMonitoringInstances(explicit,{instances:null}).graph;
  assert.equal(resolveNativeHomeMonitoring(reset)?.instances,undefined);
  assert.ok(defaults.every(card => !reset.documents[docId].nodes[homeMonitoringNodeId(card.id)]));
  assert.equal(executeAdoptNativeHomeMonitoringDefaults(reset).ok,true);
  const old = structuredClone(graph);
  old.documents[docId].nodes[parentId].props.nativeHomeMonitoring={instances:[]};
  assert.equal(executeAdoptNativeHomeMonitoringDefaults(old).ok,false);
  assert.deepEqual(resolveNativeHomeMonitoring(old)?.instances,[]);
});
