import assert from "node:assert/strict";
import test from "node:test";
import { executeCaptureInstanceVariant, executeExtractDefinition, executeInsertLinkedDefinition } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { resolveComponentDefinition } from "../graphResolution";
import { createDefaultPresentationConfig } from "../presentation";
import { planPageStateBranch } from "../studioPageStates";

const fresh = () => migratePresentationToGraph(createDefaultPresentationConfig());

test("alternate page branches distinguish inherited, blank, and ordered existing roots", () => {
  const doc = fresh().documents["doc-home"];
  const [first, second] = doc.rootNodeIds;
  const original = structuredClone(doc);
  assert.deepEqual(planPageStateBranch(doc, "loading", undefined), { ok: true, changed: false, branches: doc.stateBranches });
  const blank = planPageStateBranch(doc, "empty", []);
  assert.equal(blank.ok && blank.changed, true);
  if (!blank.ok) throw Error(blank.error);
  assert.deepEqual(blank.branches?.empty, []);
  const next = { ...doc, stateBranches: blank.branches };
  const reordered = planPageStateBranch(next, "loading", [second, first]);
  if (!reordered.ok) throw Error(reordered.error);
  assert.deepEqual(reordered.branches, { ...blank.branches, loading: [second, first] });
  const inherited = planPageStateBranch({ ...doc, stateBranches: reordered.branches }, "empty", undefined);
  if (!inherited.ok) throw Error(inherited.error);
  assert.equal(inherited.changed, true);
  assert.equal(Object.hasOwn(inherited.branches ?? {}, "empty"), false);
  assert.deepEqual(doc, original);
  const nested = Object.values(doc.nodes).find(node => node.parentId)?.id;
  for (const ids of [[first, first], ["does-not-exist"], ["__proto__"], ...(nested ? [[nested]] : [])]) {
    assert.equal(planPageStateBranch(doc, "loading", ids).ok, false);
  }
});

test("capturing base styles archives the live library revision without repinning any instance", () => {
  const initial = fresh();
  const doc = initial.documents["doc-home"];
  const sourceId = doc.rootNodeIds.find(id => !doc.nodes[id].locked)!;
  const extracted = executeExtractDefinition(initial, { documentId: doc.id, nodeId: sourceId, definitionId: "variants-test", name: "Reusable" });
  assert.equal(extracted.ok, true);
  const graph = extracted.graph;
  const source = graph.documents[doc.id].nodes[sourceId];
  source.styles = { color: "#fafafa", padding: { blockStart: "8px" } };
  const original = structuredClone(graph);
  const capture = executeCaptureInstanceVariant(graph, { documentId: doc.id, nodeId: sourceId, label: " Compact " });
  assert.equal(capture.ok, true, capture.error ?? "Expected command to succeed");
  const definition = capture.graph.definitions["variants-test"];
  assert.equal(definition.version, 2);
  assert.equal(definition.versions?.[1]?.version, 1);
  assert.equal(Object.hasOwn(definition.versions?.[1] ?? {}, "versions"), false);
  assert.deepEqual(definition.versions?.[1], original.definitions["variants-test"]);
  assert.deepEqual(definition.variantPresets?.[0].styles, source.styles);
  assert.notEqual(definition.variantPresets?.[0].styles, source.styles);
  assert.deepEqual(capture.graph.documents, original.documents);
  assert.deepEqual(graph, original);
  assert.equal(resolveComponentDefinition(capture.graph, source.definitionRef).definition?.variantPresets, undefined);
  assert.equal(capture.historyEntry?.beforeGraph, graph);

  const inserted = executeInsertLinkedDefinition(capture.graph, { documentId: doc.id, definitionId: "variants-test", instanceId: "new-variant-instance", targetParentId: null });
  assert.equal(inserted.ok, true, inserted.error ?? "Expected command to succeed");
  assert.equal(inserted.graph.documents[doc.id].nodes["new-variant-instance"].definitionRef?.version, 2);

  const duplicate = executeCaptureInstanceVariant(capture.graph, { documentId: doc.id, nodeId: sourceId, label: "compact" });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.graph, capture.graph);
});
