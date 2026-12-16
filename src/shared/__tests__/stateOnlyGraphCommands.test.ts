import assert from "node:assert/strict";
import test from "node:test";
import {
  executeCrossDocumentMove, executeDeleteNode, executeInsertNode, executeInsertStateOnlyNode, executeMoveNode,
} from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { getStateOnlyRootState } from "../pageGraph";
import { createDefaultPresentationConfig } from "../presentation";

const docId = "doc-home";
const node = {
  id: "fixture-loading", name: "Loading state only", kind: "section" as const,
  props: {}, disposition: "authored" as const, slotName: "root", parentId: null, order: 0,
};

test("adding a state-only node preserves default and explicit branch scopes through undo", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const before = graph.documents[docId];
  before.stateBranches = { loading: [], empty: [] };
  const result = executeInsertStateOnlyNode(graph, { documentId: docId, node, state: "loading" });
  assert.equal(result.ok, true, result.error ?? "Expected command to succeed");
  const doc = result.graph.documents[docId];
  assert.deepEqual(doc.rootNodeIds, before.rootNodeIds);
  assert.deepEqual(doc.stateBranches, { loading: [node.id], empty: [] });
  assert.equal(getStateOnlyRootState(doc.nodes[node.id]), "loading");
  assert.equal(result.selectedNodeId, node.id);
  assert.deepEqual(result.historyEntry?.beforeGraph.documents[docId].stateBranches?.loading, []);
  const deleted = executeDeleteNode(result.graph, { documentId: docId, nodeId: node.id });
  assert.equal(deleted.ok, true, deleted.error ?? "Expected command to succeed");
  assert.deepEqual(deleted.graph.documents[docId].stateBranches?.loading, []);
  assert.deepEqual(deleted.graph.documents[docId].rootNodeIds, before.rootNodeIds);
});

test("state-only roots and descendants cannot unintentionally move into default or another document", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const inserted = executeInsertStateOnlyNode(graph, { documentId: docId, node, state: "loading" });
  assert.equal(inserted.ok, true, inserted.error ?? "Expected command to succeed");
  const withChild = executeInsertNode(inserted.graph, {
    documentId: docId, node: { ...node, id: "fixture-copy", kind: "text" }, targetParentId: node.id,
  });
  assert.equal(withChild.ok, true, withChild.error ?? "Expected command to succeed");
  assert.equal(executeMoveNode(withChild.graph, { documentId: docId, nodeId: node.id, targetParentId: null, targetIndex: 0 }).ok, false);
  assert.equal(executeMoveNode(withChild.graph, { documentId: docId, nodeId: "fixture-copy", targetParentId: null, targetIndex: 0 }).ok, false);
  const cross = executeCrossDocumentMove(withChild.graph, {
    sourceDocumentId: docId, targetDocumentId: "doc-about", nodeId: node.id, targetParentId: null,
  });
  assert.equal(cross.ok, false);
  assert.equal(cross.graph, withChild.graph);
  assert.deepEqual(withChild.graph.documents[docId].stateBranches?.loading, [...graph.documents[docId].rootNodeIds, node.id]);
});

test("moving an ordinary root into a document does not promote its existing state-only roots", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const inserted = executeInsertStateOnlyNode(graph, { documentId: docId, node, state: "loading" });
  assert.equal(inserted.ok, true, inserted.error ?? "Expected command to succeed");
  const about = inserted.graph.documents["doc-about"];
  const moving = about.rootNodeIds.find(id => !about.nodes[id].locked)!;
  const cross = executeCrossDocumentMove(inserted.graph, {
    targetDocumentId: docId, sourceDocumentId: "doc-about", nodeId: moving, targetParentId: null,
  });
  assert.equal(cross.ok, true, cross.error ?? "Expected command to succeed");
  assert.ok(cross.graph.documents[docId].rootNodeIds.includes(moving));
  assert.ok(!cross.graph.documents[docId].rootNodeIds.includes(node.id));
});
