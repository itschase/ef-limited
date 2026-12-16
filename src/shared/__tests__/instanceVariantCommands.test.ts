import assert from "node:assert/strict";
import test from "node:test";
import { executeExtractDefinition, executeSetInstanceVariant } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

function fixture() {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-home"];
  const nodeId = doc.rootNodeIds.find((id) => !doc.nodes[id].locked)!;
  const extracted = executeExtractDefinition(graph, {
    documentId: doc.id, nodeId, definitionId: "variant-test", name: "Preset test",
  });
  assert.equal(extracted.ok, true);
  const current = extracted.graph.definitions["variant-test"];
  current.versions = { 1: { ...structuredClone(current), variantPresets: [{ id: "old", label: "Old", styles: {} }] } };
  current.version = 2;
  current.variantPresets = [{ id: "new", label: "New", styles: {} }];
  return { graph: extracted.graph, documentId: doc.id, nodeId };
}

test("select and clear only the instance preset against the archived pinned revision", () => {
  const { graph, documentId, nodeId } = fixture();
  const before = graph.documents[documentId].nodes[nodeId];
  const chosen = executeSetInstanceVariant(graph, { documentId, nodeId, variantId: "old" });
  assert.equal(chosen.ok, true);
  assert.deepEqual(chosen.graph.documents[documentId].nodes[nodeId], { ...before, variantId: "old" });
  assert.equal(before.variantId, undefined);
  assert.ok(chosen.historyEntry);
  assert.equal(chosen.selectedNodeId, nodeId);
  const cleared = executeSetInstanceVariant(chosen.graph, { documentId, nodeId, variantId: null });
  assert.equal(cleared.ok, true);
  assert.deepEqual(cleared.graph.documents[documentId].nodes[nodeId], before);
  assert.ok(cleared.historyEntry);
  const alreadyClear = executeSetInstanceVariant(cleared.graph, { documentId, nodeId, variantId: null });
  assert.equal(alreadyClear.graph, cleared.graph);
  assert.equal(alreadyClear.historyEntry, undefined);
});

test("latest-only preset, empty preset, and missing pinned definition do not mutate the graph", () => {
  const { graph, documentId, nodeId } = fixture();
  for (const variantId of ["new", ""]) {
    const rejected = executeSetInstanceVariant(graph, { documentId, nodeId, variantId });
    assert.equal(rejected.ok, false);
    assert.equal(rejected.graph, graph);
    assert.equal(rejected.historyEntry, undefined);
  }
  delete graph.definitions["variant-test"].versions;
  const result = executeSetInstanceVariant(graph, { documentId, nodeId, variantId: "old" });
  assert.equal(result.ok, false);
  assert.equal(result.graph, graph);
});
