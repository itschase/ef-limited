import assert from "node:assert/strict";
import test from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { discardStudioRecovery, listStudioRecovery, recoveryLimit, recoveryPrefix, saveStudioRecovery } from "../studioRecovery";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (i: number) => [...values.keys()][i] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

function payload() {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  return { graph, baseRevision: 3, routeId: "route-home", documentRevision: graph.documentRevision, savedAt: 1, undo: [], redo: [] };
}

test("session and account recovery records coexist; only the selected key is discarded", () => {
  const storage = memoryStorage();
  const backup = payload();
  assert.equal(saveStudioRecovery(storage, "account-a", "tab-a", backup), "saved");
  assert.equal(saveStudioRecovery(storage, "account-a", "tab-b", { ...backup, baseRevision: 12, savedAt: 2 }), "saved");
  assert.equal(saveStudioRecovery(storage, "account-b", "tab-a", { ...backup, baseRevision: 4 }), "saved");
  storage.setItem("ef-studio-recovery-v3:account-a", JSON.stringify({ ...backup, baseRevision: undefined, savedAt: 0 }));
  storage.setItem(recoveryPrefix("account-a") + "corrupt", "{");
  const listed = listStudioRecovery(storage, "account-a");
  assert.deepEqual(listed.map(entry => entry.payload.baseRevision), [12, 3, undefined]);
  assert.equal(discardStudioRecovery(storage, "account-b", listed[1].key), false);
  assert.equal(discardStudioRecovery(storage, "account-a", listed[1].key), true);
  assert.deepEqual(listStudioRecovery(storage, "account-a").map(entry => entry.payload.baseRevision), [12, undefined]);
  assert.deepEqual(listStudioRecovery(storage, "account-b").map(entry => entry.payload.baseRevision), [4]);
});

test("a new session hits the limit without eviction while an existing session can update", () => {
  const storage = memoryStorage();
  const backup = payload();
  for (let i = 0; i < recoveryLimit; i++) assert.equal(saveStudioRecovery(storage, "owner", String(i), backup), "saved");
  assert.equal(saveStudioRecovery(storage, "owner", "next", backup), "limit");
  assert.equal(saveStudioRecovery(storage, "owner", "0", { ...backup, savedAt: 2 }), "saved");
  assert.equal(saveStudioRecovery(storage, "owner", "sandbox", { ...backup, graph: { ...backup.graph, isSyntheticSandbox: true } }), "sandbox");
  assert.equal(storage.length, recoveryLimit);
  assert.equal(listStudioRecovery(storage, "owner")[0].key, recoveryPrefix("owner") + "0");
});
