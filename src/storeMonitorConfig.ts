import { getD1Database, getMonitorStateValue, setMonitorStateValue } from "./d1";
import { DEFAULT_STORE_DOMAIN, parseStoreDomain, type StoreDomain } from "./shared/storeDomain";

const KEY = "monitor:scrapling_store_domain";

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
