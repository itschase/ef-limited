import test from "node:test";
import assert from "node:assert/strict";
import { executeExtractDefinition, executeInsertLinkedDefinition } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { getEffectiveInstanceNode } from "../graphResolution";
import { createDefaultPresentationConfig } from "../presentation";

function fixture() {
  const base = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = base.documents["doc-home"];
  const nodeId = doc.rootNodeIds.find(id => !doc.nodes[id].locked)!;
  const extracted = executeExtractDefinition(base, {
    documentId: doc.id, nodeId, definitionId: "reuse-test", name: "Reusable Home section",
  });
  assert.equal(extracted.ok, true);
  return extracted.graph;
}

test("insert linked definition pins its revision and reuses normal insert history", () => {
  const graph = fixture();
  const result = executeInsertLinkedDefinition(graph, {
    documentId: "doc-home", definitionId: "reuse-test", instanceId: "new-instance",
    targetParentId: null, targetIndex: 0,
  });
  assert.equal(result.ok, true);
  const original = graph.documents["doc-home"];
  const doc = result.graph.documents["doc-home"];
  const node = doc.nodes["new-instance"];
  const definition = graph.definitions["reuse-test"];
  assert.deepEqual(node.definitionRef, { definitionId: "reuse-test", version: definition.version });
  assert.equal(doc.rootNodeIds[0], "new-instance");
  assert.equal(original.nodes["new-instance"], undefined);
  assert.deepEqual(node.props, {});
  assert.deepEqual(getEffectiveInstanceNode(result.graph, node).props, definition.nodes[definition.rootNodeIds[0]].props);
  assert.equal(result.selectedNodeId, "new-instance");
  assert.ok(result.historyEntry);
});

test("a missing definition, duplicate ID, or missing placement leaves the graph unchanged", () => {
  const graph = fixture();
  const args = { documentId: "doc-home", definitionId: "reuse-test", instanceId: "new-instance", targetParentId: null };
  for (const change of [
    { definitionId: "missing" },
    { instanceId: graph.documents["doc-home"].rootNodeIds[0] },
    { targetParentId: "missing-parent" },
  ]) {
    const rejected = executeInsertLinkedDefinition(graph, { ...args, ...change });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.graph, graph);
    assert.equal(rejected.historyEntry, undefined);
  }
});
