import type { CommandHistoryEntry } from "./graphCommands";
import type { SiteGraphDocument } from "./pageGraph";
import { validateSiteGraph } from "./pageGraphValidation";

export interface RecoveryPayload {
  baseRevision?: number;
  routeId: string;
  undo: CommandHistoryEntry[];
  redo: CommandHistoryEntry[];
  documentRevision: number;
  savedAt: number;
  graph: SiteGraphDocument;
}

export type RecoveryEntry = { key: string; payload: RecoveryPayload };
type RecoveryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
export const recoveryLimit = 8;
export const recoveryPrefix = (accountId: string) => "ef-studio-recovery-v4:" + encodeURIComponent(accountId) + ":";
const legacyKey = (accountId: string) => "ef-studio-recovery-v3:" + accountId;
const ownKey = (accountId: string, key: string) => key === legacyKey(accountId) || key.startsWith(recoveryPrefix(accountId));

function keys(storage: RecoveryStorage, accountId: string) {
  return Array.from({ length: storage.length }, (_, i) => storage.key(i))
    .filter((key): key is string => Boolean(key?.startsWith(recoveryPrefix(accountId))));
}

export function listStudioRecovery(storage: RecoveryStorage, accountId: string): RecoveryEntry[] {
  return [...keys(storage, accountId), legacyKey(accountId)].flatMap(key => {
    try {
      const raw = storage.getItem(key);
      if (!raw) return [];
      const p = JSON.parse(raw) as RecoveryPayload;
      if (!p?.graph?.routes?.[p.routeId] || p.graph.documentRevision !== p.documentRevision ||
          !Number.isSafeInteger(p.documentRevision) || !Number.isFinite(p.savedAt) ||
          (p.baseRevision !== undefined && !Number.isSafeInteger(p.baseRevision)) ||
          !Array.isArray(p.undo) || !Array.isArray(p.redo) ||
          p.undo.length > 8 || p.redo.length > 8 ||
          ![p.graph, ...[...p.undo, ...p.redo].flatMap(e => [e.beforeGraph, e.afterGraph])].every(g =>
            g?.schemaVersion === 2 && !g.isSyntheticSandbox &&
            !validateSiteGraph(g).some(i => i.severity === "error"))) return [];
      return [{ key, payload: p }];
    } catch { return []; }
  }).sort((a, b) => b.payload.savedAt - a.payload.savedAt || a.key.localeCompare(b.key));
}

export function saveStudioRecovery(storage: RecoveryStorage, accountId: string, sessionId: string, payload: RecoveryPayload) {
  if (payload.graph.isSyntheticSandbox) return "sandbox";
  const key = recoveryPrefix(accountId) + sessionId;
  if (storage.getItem(key) === null && keys(storage, accountId).length >= recoveryLimit) return "limit";
  storage.setItem(key, JSON.stringify(payload));
  return "saved";
}

export function discardStudioRecovery(storage: RecoveryStorage, accountId: string, selectedKey: string) {
  if (!ownKey(accountId, selectedKey)) return false;
  storage.removeItem(selectedKey);
  return true;
}
