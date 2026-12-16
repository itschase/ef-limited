import assert from "node:assert/strict";
import test from "node:test";
import type { GraphNode, SiteGraphDocument } from "../pageGraph";
import { collectChildSlotNames, createScopeChildrenIndex, resolveSlotChildren } from "../graphResolution";

test("renderer slot index retains authored order and avoids repeated whole-document scans", () => {
  const graph = { definitions: {} } as SiteGraphDocument;
  const node = (id: string, parentId: string | null, order: number, slotName = "default"): GraphNode =>
    ({ id, name: id, kind: "container", parentId, slotName, order, disposition: "authored", props: {} });
  const nodes: Record<string, GraphNode> = {};
  for (let i = 0; i < 200; i++) {
    const parent = node("parent-" + i, null, i, "root");
    nodes[parent.id] = parent;
    for (const [name, sort, slot] of [["tie-a", 3, "body"], ["lead", 1, "body"], ["aside", 0, "aside"], ["tie-b", 3, "body"]] as const) {
      const child = node(parent.id + "-" + name, parent.id, sort, slot);
      nodes[child.id] = child;
    }
  }
  let scans = 0;
  const scopeNodesById = new Proxy(nodes, { ownKeys(target) { scans++; return Reflect.ownKeys(target); } });
  const createWitness = (childrenInScope?: ReturnType<typeof createScopeChildrenIndex>) =>
    Array.from({ length: 200 }, (_, i) => {
      const parentId = "parent-" + i;
      const shared = { graph, scopeNodesById, childrenInScope };
      return {
        slots: collectChildSlotNames({ ...shared, parentNode: nodes[parentId] }),
        children: resolveSlotChildren({ ...shared, parentId, slotName: "body" }).children.map(entry => entry.node.id),
      };
    });
  const legacy = createWitness();
  assert.equal(scans, 400);
  scans = 0;
  const indexed = createWitness(createScopeChildrenIndex());
  assert.equal(scans, 1);
  assert.deepEqual(indexed, legacy);
  assert.deepEqual(indexed[0], { slots: ["body", "aside"], children: ["parent-0-lead", "parent-0-tie-a", "parent-0-tie-b"] });
  nodes.new = node("new", "parent-0", 0, "body");
  assert.equal(createWitness(createScopeChildrenIndex())[0].children[0], "new");
});
