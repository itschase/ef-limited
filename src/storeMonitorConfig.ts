import { getD1Database, getMonitorStateValue, setMonitorStateValue } from "./d1";
import { DEFAULT_STORE_DOMAIN, parseStoreDomain, type StoreDomain } from "./shared/storeDomain";

const KEY = "monitor:scrapling_store_domain";
const WINDOWS_ENABLED_KEY = "monitor:windows_store_scan_enabled";
const WINDOWS_LAST_ACCEPTED_KEY = "monitor:windows_store_scan_last_accepted";

export async function getScraplingStoreDomain(env: unknown): Promise<StoreDomain> {
  const db = getD1Database(env);
  if (!db) throw new Error("Store domain storage is unavailable.");
  const value = await getMonitorStateValue<string>(db, KEY);
  return parseStoreDomain(value) ?? DEFAULT_STORE_DOMAIN;
}

export async function setScraplingStoreDomain(env: unknown, domain: StoreDomain): Promise<StoreDomain> {
  const db = getD1Database(env);
  if (!db) throw new Error("Store domain storage is unavailable.");
  if (!parseStoreDomain(domain)) throw new Error("Invalid store domain.");
  await setMonitorStateValue(db, KEY, domain);
  return domain;
}

export async function getWindowsStoreScanEnabled(env: unknown): Promise<boolean> {
  const db = getD1Database(env);
  if (!db) throw new Error("Store monitor storage is unavailable.");
  return (await getMonitorStateValue<boolean>(db, WINDOWS_ENABLED_KEY)) === true;
}

export async function setWindowsStoreScanEnabled(env: unknown, enabled: boolean): Promise<boolean> {
  const db = getD1Database(env);
  if (!db) throw new Error("Store monitor storage is unavailable.");
  await setMonitorStateValue(db, WINDOWS_ENABLED_KEY, enabled);
  return enabled;
}

export async function claimWindowsStoreScan(env: unknown, manual = false, now = Date.now()): Promise<boolean> {
  const db = getD1Database(env);
  if (!db) throw new Error("Store monitor storage is unavailable.");
  const result = await db.prepare(`
    INSERT INTO monitor_state (key, updated_at, value_json) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET updated_at = excluded.updated_at, value_json = excluded.value_json
    WHERE monitor_state.updated_at <= ?
  `).bind(WINDOWS_LAST_ACCEPTED_KEY, now, JSON.stringify(now), now - (manual ? 60_000 : 5 * 60_000)).run();
  return Number(result.meta?.changes ?? 0) === 1;
}
