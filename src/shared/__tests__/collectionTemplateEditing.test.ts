import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { executeDeleteNode, executeInsertNode, executeMoveNode, executeSetSlotOverride } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("deleting the last Home card is explicit, survives serialization, and undo restores the original template", () => {
  const base = migratePresentationToGraph(createDefaultPresentationConfig());
  const docId = "doc-home";
  const doc = base.documents[docId];
  const template = Object.values(doc.nodes).find(
    (node) => node.slotName === "itemTemplate" && node.parentId && doc.nodes[node.parentId]?.kind === "collection",
  );
  assert.ok(template?.parentId);
  const parentId = template.parentId;
  const render = (graph: typeof base) => renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: graph.documents[docId], audience: "anonymous",
    records: [{ id: "fixture-1", name: "Fixture vehicle", isAvailable: true }],
  }));
  const original = render(base);
  assert.match(original, /data-ef-collection-template="authored"/);
  const moved = executeMoveNode(base, { documentId: docId, nodeId: template.id, targetParentId: null, targetIndex: 0 });
  assert.ok(moved.ok);
  assert.match(render(moved.graph), /data-ef-collection-template="blank"/);
  const deleted = executeDeleteNode(base, { documentId: docId, nodeId: template.id });
  assert.ok(deleted.ok && deleted.historyEntry);
  const persisted: typeof base = JSON.parse(JSON.stringify(deleted.graph));
  assert.equal(persisted.documents[docId].nodes[parentId].slotOverrides?.itemTemplate?.mode, "replace");
  const blank = render(persisted);
  assert.match(blank, /data-ef-collection-template="blank"/);
  assert.doesNotMatch(blank, /Fixture vehicle/);
  assert.equal(render(deleted.historyEntry.beforeGraph), original);
  const inserted = executeInsertNode(persisted, {
    documentId: docId, targetParentId: parentId, targetSlotName: "itemTemplate",
    node: { ...template, id: "new-card-template", kind: "text", props: { text: "New intentional template" } },
  });
  assert.ok(inserted.ok);
  assert.match(render(inserted.graph), /New intentional template/);
  const reset = executeSetSlotOverride(persisted, {
    documentId: docId, nodeId: parentId, slotName: "itemTemplate", mode: "inherit",
  });
  assert.ok(reset.ok);
  assert.match(render(reset.graph), /Fixture vehicle/);

  delete persisted.documents[docId].nodes[parentId].slotOverrides?.itemTemplate;
  assert.match(render(persisted), /Fixture vehicle/);
});
