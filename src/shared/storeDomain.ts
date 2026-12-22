export const STORE_DOMAINS = ["store.everfallcommunity.com", "everfall.tebex.io"] as const;
export type StoreDomain = (typeof STORE_DOMAINS)[number];
export const DEFAULT_STORE_DOMAIN: StoreDomain = "store.everfallcommunity.com";

export function parseStoreDomain(value: string | null | undefined): StoreDomain | null {
  const normalized = value?.trim().toLowerCase();
  return STORE_DOMAINS.find(domain => domain === normalized) ?? null;
}

export function storeOrigin(domain: StoreDomain = DEFAULT_STORE_DOMAIN): string {
  return `https://${domain}`;
}

export function storeDomainFromUrl(value: string): StoreDomain | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? parseStoreDomain(url.hostname) : null;
  } catch {
    return null;
  }
}
