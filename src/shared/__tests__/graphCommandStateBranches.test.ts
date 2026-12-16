import assert from "node:assert/strict";
import test from "node:test";
import { executeCrossDocumentMove, executeDeleteNode, executeInsertNode, executeMoveNode } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

function fixture() {
  const base = migratePresentationToGraph(createDefaultPresentationConfig());
  const documentId = "doc-home";
  const newNode = (id: string, kind: "section" | "text") => ({
    id, kind, name: id, parentId: null, slotName: "root", order: 0,
    disposition: "authored" as const, props: {},
  });
  const withParent = executeInsertNode(base, { documentId, node: newNode("test-parent", "section"), targetParentId: null });
  const withState = executeInsertNode(withParent.graph, { documentId, node: newNode("test-state", "text"), targetParentId: null });
  assert.equal(withState.ok, true);
  const graph = withState.graph;
  graph.documents[documentId].stateBranches = { loading: ["test-state"], denied: ["test-parent"], stale: [] };
  return graph;
}

test("deleting or moving a state root removes only its references and preserves explicit blank", () => {
  for (const run of [
    (graph: ReturnType<typeof fixture>) => executeDeleteNode(graph, { documentId: "doc-home", nodeId: "test-state" }),
    (graph: ReturnType<typeof fixture>) => executeMoveNode(graph, { documentId: "doc-home", nodeId: "test-state", targetParentId: "test-parent", targetIndex: 0 }),
    (graph: ReturnType<typeof fixture>) => executeCrossDocumentMove(graph, { sourceDocumentId: "doc-home", targetDocumentId: "doc-about", nodeId: "test-state", targetParentId: null }),
  ]) {
    const graph = fixture();
    const result = run(graph);
    assert.equal(result.ok, true, result.error ?? "Expected command to succeed");
    assert.deepEqual(result.graph.documents["doc-home"].stateBranches, {
      loading: [], denied: ["test-parent"], stale: [],
    });
    assert.deepEqual(result.historyEntry?.beforeGraph.documents["doc-home"].stateBranches?.loading, ["test-state"]);
    assert.deepEqual(graph.documents["doc-home"].stateBranches?.loading, ["test-state"]);
  }
});

test("reordering a root does not clear it from a state branch", () => {
  const graph = fixture();
  const result = executeMoveNode(graph, { documentId: "doc-home", nodeId: "test-state", targetParentId: null, targetIndex: 0 });
  assert.equal(result.ok, true, result.error ?? "Expected command to succeed");
  assert.deepEqual(result.graph.documents["doc-home"].stateBranches, graph.documents["doc-home"].stateBranches);
});
