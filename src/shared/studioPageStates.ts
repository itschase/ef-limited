import { getStateOnlyRootState, type PageGraphDocument, type RuntimeViewState } from "./pageGraph";

export type AlternatePageState = Exclude<RuntimeViewState, "default">;

// Alternate states reference shared page roots and their own state-owned roots.
export function planPageStateBranch(
  document: PageGraphDocument,
  state: AlternatePageState,
  roots: readonly string[] | undefined,
): { ok: true; changed: boolean; branches: PageGraphDocument["stateBranches"] } | { ok: false; error: string } {
  const supported: readonly AlternatePageState[] = ["loading", "empty", "stale", "unavailable", "denied"];
  if (!supported.includes(state)) return { ok: false, error: "Select an alternate page state." };
  const defaultRoots = new Set(document.rootNodeIds);
  if (roots && (new Set(roots).size !== roots.length || roots.some(id => {
    const node = Object.hasOwn(document.nodes, id) ? document.nodes[id] : undefined;
    const priorLegacyRoot = node?.slotName === "root" && document.stateBranches?.[state]?.includes(id);
    return !node || node.parentId !== null || !(priorLegacyRoot || (defaultRoots.has(id) ? node.slotName === "root" : getStateOnlyRootState(node) === state));
  }))) return { ok: false, error: "Alternate layouts can only reference distinct top-level elements on this page." };

  const previous = document.stateBranches?.[state];
  if (roots === undefined ? previous === undefined :
    previous?.length === roots.length && roots.every((id, index) => previous[index] === id)) {
    return { ok: true, changed: false, branches: document.stateBranches };
  }
  const branches = { ...document.stateBranches };
  if (roots === undefined) delete branches[state];
  else branches[state] = [...roots];
  return { ok: true, changed: true, branches: Object.keys(branches).length ? branches : undefined };
}
