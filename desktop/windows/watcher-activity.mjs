import { createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join as joinPath } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { createConnection } from "node:net";

export const POLL_MS = 120_000;
const STORE_SCAN_MS = 300_000;
const HIDDEN = { status: "invisible", activities: [], since: null, afk: false };
const STORE_STATE_FILE = "windows-store-state.json";
const STORE_DOMAINS = ["store.everfallcommunity.com", "everfall.tebex.io"];
const EMPTY_CATEGORY = /no packages to display in this category|no packages in this category|this category is empty|no products in this category/i;
const API_ORIGIN = "https://everfall-limited-watcher.itschase.workers.dev";
const ACTIVITY_PATH = "/api/bot/discord-activity";
const STORE_SETTINGS_PATH = "/api/bot/windows-store-scan";
const STORE_RESULT_PATH = "/api/bot/windows-store-result";

function validStoreIds(ids) {
  return Array.isArray(ids) && ids.length <= 1000 &&
    ids.every(id => typeof id === "string" && /^[0-9]{1,20}$/.test(id));
}

export async function readLocalStoreState(stateDirectory) {
  if (typeof stateDirectory !== "string" || !stateDirectory) return null;
  try {
    const file = joinPath(stateDirectory, STORE_STATE_FILE);
    const text = await readFile(file, "utf8");
    if (Buffer.byteLength(text, "utf8") > 1024 * 1024) return null;
    const state = JSON.parse(text);
    if (state?.verified !== true || !Number.isSafeInteger(state.checkedAt) || state.checkedAt <= 0 ||
        !validStoreIds(state.ids)) return null;
    return state;
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function saveLocalStoreState(stateDirectory, payload, previous = null, now = Date.now()) {
  if (typeof stateDirectory !== "string" || !stateDirectory) throw new Error("Local store state directory is unavailable.");
  if (payload?.verifiedStoreSync !== true || payload?.source !== "windows-app" ||
      payload?.authoritative !== true || !STORE_DOMAINS.includes(new URL(payload.targetUrl).hostname) ||
      !Array.isArray(payload.listings) || payload.listings.length > 200 ||
      !payload.listings.every(item => item && typeof item.id === "string" && /^[0-9]{1,20}$/.test(item.id)) ||
      !Array.isArray(payload.confirmedSoldOutIds) || payload.confirmedSoldOutIds.length > 1000 ||
      !payload.confirmedSoldOutIds.every(id => typeof id === "string" && /^[0-9]{1,20}$/.test(id))) {
    throw new Error("The store scan was not a verified Windows browser result.");
  }
  const ids = [...new Set(payload.listings.map(item => item.id))];
  const checkedAt = Number.isSafeInteger(payload.observedAt) && payload.observedAt > 0 ? payload.observedAt : now;
  const state = {
    verified: true,
    checkedAt,
    ids,
    firstDetectedAt: ids.length ? (previous?.ids?.length ? previous.firstDetectedAt ?? previous.checkedAt : checkedAt) : null,
    soldOut: ids.length === 0 && previous?.ids?.length
      ? { at: checkedAt, count: previous.ids.length }
      : null,
  };
  await mkdir(stateDirectory, { recursive: true });
  const file = joinPath(stateDirectory, STORE_STATE_FILE);
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    await writeFile(temporary, JSON.stringify(state), { encoding: "utf8", flag: "wx" });
    await rename(temporary, file);
  } finally {
    await unlink(temporary).catch(error => { if (error?.code !== "ENOENT") throw error; });
  }
  return state;
}

function signedApiRequest(token, method, path, fetcher, body, now, signal) {
  const issued = Math.floor(now / 1000);
  const proof = createHmac("sha256", token)
    .update(`ef-limited-presence:bot:${method}:${path}:${issued}`).digest("hex");
  const timeout = AbortSignal.timeout(method === "GET" ? 8_000 : 30_000);
  return fetcher(API_ORIGIN + path, {
    method,
    redirect: "error",
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: {
      Accept: "application/json",
      Authorization: `PresenceRelayBot ${issued}.${proof}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export async function readWebsitePresence(token, fetcher = fetch, now = Date.now(), onRead = () => {}, signal) {
  const response = await signedApiRequest(token, "GET", ACTIVITY_PATH, fetcher, undefined, now, signal);
  if (response.status === 401) throw new Error("The website rejected the bot activity request.");
  if (!response.ok || !(response.headers.get("content-type") ?? "").includes("application/json")) {
    throw new Error("Website activity is temporarily unavailable.");
  }
  const body = await response.json();
  const presence = body?.presence;
  if (body?.ok !== true || !["online", "idle", "dnd", "invisible"].includes(presence?.status) ||
      presence.since !== null || presence.afk !== false || !Array.isArray(presence.activities) ||
      presence.activities.length > 1 ||
      !presence.activities.every(activity => activity && typeof activity.name === "string" &&
        activity.name.length > 0 && activity.name.length <= 128 &&
        Number.isInteger(activity.type) && activity.type >= 0 && activity.type <= 5 &&
        (activity.state === undefined || (typeof activity.state === "string" && activity.state.length <= 128)) &&
        (activity.url === undefined || (typeof activity.url === "string" && activity.url.startsWith("https://"))) &&
        Object.keys(activity).every(key => ["name", "type", "state", "url"].includes(key)))) {
    throw new Error("Website activity response was invalid.");
  }
  onRead(Number.isSafeInteger(body.lastCheckedAt) ? body.lastCheckedAt : null);
  return { status: presence.status, activities: presence.activities, since: presence.since, afk: presence.afk };
}

export async function readWindowsStoreSettings(token, fetcher = fetch, now = Date.now(), signal) {
  const response = await signedApiRequest(token, "GET", STORE_SETTINGS_PATH, fetcher, undefined, now, signal);
  if (response.status === 401) throw new Error("The website rejected the store settings request.");
  if (!response.ok || !(response.headers.get("content-type") ?? "").includes("application/json")) {
    throw new Error("Store settings are temporarily unavailable.");
  }
  const settings = await response.json();
  if (settings?.enabled !== true || !STORE_DOMAINS.includes(settings.domain)) {
    throw new Error("The website returned invalid store settings.");
  }
  return {
    domain: settings.domain,
    knownIds: validStoreIds(settings.knownIds) ? [...new Set(settings.knownIds)] : [],
  };
}

export async function submitWindowsStoreResult(token, payload, fetcher = fetch, now = Date.now()) {
  try {
    const response = await signedApiRequest(token, "POST", STORE_RESULT_PATH, fetcher,
      { ...payload, mode: "desktop-result" }, now);
    const detail = await response.json().catch(() => ({}));
    if (!response.ok || detail?.ok !== true || detail?.authoritative !== true) {
      return { accepted: false, message: detail.error || "The website did not accept the verified store result." };
    }
    return { accepted: true, listingCount: Number(detail.listingCount) || 0 };
  } catch {
    return { accepted: false, message: "The website could not be reached to receive the verified store result." };
  }
}

export async function submitWindowsBrowserStoreScan(stateDirectory, payload, token, fetcher = fetch, onSiteUpdated = () => {}, now = Date.now()) {
  try {
    const previous = await readLocalStoreState(stateDirectory);
    const saved = await saveLocalStoreState(stateDirectory, payload, previous, now);
    const synced = await submitWindowsStoreResult(token, payload, fetcher, now);
    if (synced.accepted) onSiteUpdated();
    return {
      state: "verified", siteSynced: synced.accepted,
      message: synced.accepted
        ? `Verified ${saved.ids.length} store listing${saved.ids.length === 1 ? "" : "s"} and updated the website.`
        : `Verified ${saved.ids.length} store listing${saved.ids.length === 1 ? "" : "s"} locally; the website update will retry with the next check.`,
      at: saved.checkedAt, storeUrl: payload.targetUrl,
    };
  } catch {
    return { state: "upload-error", message: "The in-app browser result could not be saved on this PC.", at: now };
  }
}

function decodeHtml(value) {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").trim();
}

function tagContent(html, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']*)`, "i"))?.[1]
    ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"))?.[1] ?? "";
}

export async function scanWindowsStore(config, fetcher = fetch, now = Date.now(), knownIds = []) {
  const domain = config?.domain;
  if (config?.enabled === false || !STORE_DOMAINS.includes(domain)) return { state: "disabled", message: "Store checks are turned off or the selected domain is unavailable." };
  const targetUrl = `https://${domain}/category/limited-cars`;
  const started = Date.now();
  let response, html;
  try {
    response = await fetcher(targetUrl, { redirect: "error", signal: AbortSignal.timeout(25_000), headers: { Accept: "text/html" } });
    html = await response.text();
  } catch { return { state: "network-error", message: "The store category could not be reached." }; }
  const challenge = response.status === 403 || response.headers.get("cf-mitigated") === "challenge" || /Just a moment|cf-chl-|challenge-platform/i.test(html.slice(0, 4000));
  const attempts = [{ url: targetUrl, httpStatus: response.status, cloudflareChallenge: challenge, responseLength: html.length, durationMs: Date.now() - started,
    note: challenge ? "Cloudflare challenge" : response.ok ? "Category response" : `HTTP ${response.status}` }];
  const basePayload = { verifiedStoreSync: true, source: "windows-app", scanId: randomUUID(), observedAt: now,
    targetUrl, httpStatus: response.status, cloudflareChallenge: challenge, responseLength: html.length, durationMs: Date.now() - started,
    runner: "EF Limited Presence (Windows)", attempts, listings: [], confirmedSoldOutIds: [] };
  if (!response.ok || challenge) return { state: challenge ? "cloudflare-challenge" : `http-${response.status}`, message: challenge ? "Cloudflare challenge; verified history was preserved." : `Store returned HTTP ${response.status}; verified history was preserved.`, payload: { ...basePayload, authoritative: false, notice: challenge ? "Windows app received a Cloudflare challenge." : `Windows app received HTTP ${response.status}.` } };
  const ids = [...new Set([...html.matchAll(/href\s*=\s*["'](?:https?:\/\/[a-z0-9.-]+)?\/package\/(\d+)(?:[/?#][^"']*)?["']/gi)].map(match => match[1]))];
  const isCategory = html.length > 200 && (/limited\s+cars/i.test(html) || ids.length > 0) &&
    (/tebex|everfall/i.test(html) || ids.length > 0) && (ids.length > 0 || EMPTY_CATEGORY.test(decodeHtml(html)));
  if (!isCategory) return { state: "unverified", message: "Store page did not match the expected category; prior history was preserved.", payload: { ...basePayload, authoritative: false, notice: "Windows app could not confirm Limited Cars category markup." } };
  const listings = [];
  for (const id of ids) {
    const url = `https://${domain}/package/${id}`;
    let detailResponse, detail;
    try { detailResponse = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(20_000), headers: { Accept: "text/html" } }); detail = await detailResponse.text(); }
    catch { return { state: "partial", message: `Package ${id} could not be reached; prior history was preserved.`, payload: { ...basePayload, authoritative: false, notice: `Windows app package ${id} request failed.` } }; }
    const blocked = detailResponse.status === 403 || detailResponse.headers.get("cf-mitigated") === "challenge" || /Just a moment|cf-chl-|challenge-platform/i.test(detail.slice(0, 4000));
    attempts.push({ url, httpStatus: detailResponse.status, cloudflareChallenge: blocked, responseLength: detail.length, durationMs: 0, note: blocked ? "Cloudflare challenge" : `HTTP ${detailResponse.status}` });
    if (!detailResponse.ok || blocked) return { state: blocked ? "cloudflare-challenge" : "partial", message: `Package ${id} could not be verified; prior history was preserved.`, payload: { ...basePayload, attempts, authoritative: false, cloudflareChallenge: blocked, notice: `Windows app could not verify package ${id}.` } };
    const rawName = tagContent(detail, "og:title") || decodeHtml(detail.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
    const name = decodeHtml(rawName).replace(/\s*[|\-–]\s*Everfall.*$/i, "").slice(0, 140) || `Limited Vehicle #${id}`;
    const description = decodeHtml(tagContent(detail, "og:description") || tagContent(detail, "description")).slice(0, 2500);
    const images = [...new Set([tagContent(detail, "og:image"), ...[...detail.matchAll(/https:\/\/dunb17ur4ymx4\.cloudfront\.net\/(?:packages\/images|wysiwyg)\/[^\s"'<>]+/gi)].map(x => x[0])].filter(x => /^https:\/\//i.test(x)))].slice(0, 10);
    const priceRaw = decodeHtml(detail.match(/(?:price|amount)[^\d]{0,24}(\d[\d,.]*\s*(?:USD|EUR|GBP|\$|€|£)?)/i)?.[1]);
    listings.push({ id, name, description, url, images, ...(priceRaw ? { price: priceRaw } : {}) });
  }
  const confirmedSoldOutIds = [];
  try {
    for (const id of validStoreIds(knownIds) ? knownIds : []) {
      if (ids.includes(String(id))) continue;
      const url = `https://${domain}/package/${id}`;
      try {
        const missing = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(15_000), headers: { Accept: "text/html" } });
        const detail = await missing.text();
        const blocked = missing.status === 403 || missing.headers.get("cf-mitigated") === "challenge" || /Just a moment|cf-chl-|challenge-platform/i.test(detail.slice(0, 4000));
        attempts.push({ url, httpStatus: missing.status, cloudflareChallenge: blocked, responseLength: detail.length, durationMs: 0, note: blocked ? "Cloudflare challenge" : `HTTP ${missing.status}` });
        if (blocked) return { state: "cloudflare-challenge", message: `Package ${id} verification was challenged; prior history was preserved.`, payload: { ...basePayload, attempts, authoritative: false, cloudflareChallenge: true, notice: `Windows app could not verify package ${id}.` } };
        if (missing.status === 404 || missing.status === 410) confirmedSoldOutIds.push(String(id));
        else if (!missing.ok) return { state: "partial", message: `Package ${id} could not be verified; prior history was preserved.`, payload: { ...basePayload, attempts, authoritative: false, notice: `Windows app could not verify package ${id}.` } };
      } catch { return { state: "partial", message: `Package ${id} could not be reached; prior history was preserved.`, payload: { ...basePayload, attempts, authoritative: false, notice: `Windows app package ${id} request failed.` } }; }
    }
  } catch { /* An unavailable previous-ID snapshot cannot confirm any sellouts. */ }
  const payload = { ...basePayload, attempts, listings, confirmedSoldOutIds, authoritative: true, notice: undefined, durationMs: Date.now() - started };
  return { state: "verified", message: `Verified ${listings.length} store listing${listings.length === 1 ? "" : "s"}.`, payload };
}

export function createStoreCheckControl(signal) {
  let pending = false, wake = null;
  return {
    request() { if (signal.aborted) return false; pending = true; wake?.(); return true; },
    take() { const result = pending; pending = false; return result; },
    wait(ms) {
      return new Promise(resolve => {
        if (pending || signal.aborted) return resolve(pending);
        const finish = () => { clearTimeout(timer); signal.removeEventListener("abort", abort); wake = null; resolve(pending); };
        const abort = () => finish();
        const timer = setTimeout(finish, ms);
        signal.addEventListener("abort", abort, { once: true });
        wake = finish;
      });
    },
  };
}

export async function runWindowsStoreChecks(signal, report, fetcher = fetch, controls = createStoreCheckControl(signal), stateDirectory,
  { token, onSiteUpdated = () => {} } = {}) {
  while (!signal.aborted) {
    const manual = controls.take();
    report({ kind: "store-scan", state: "checking", background: !manual,
      message: manual ? "Checking both storefronts..." : "Checking store in background...", at: Date.now() });
    try {
      const previous = await readLocalStoreState(stateDirectory);
      let settings = null;
      if (token) {
        try { settings = await readWindowsStoreSettings(token, fetcher, Date.now(), signal); }
        catch { report({ kind: "website-error", message: "The website settings could not be read; using the saved local store state." }); }
      }
      const knownIds = [...new Set([...(previous?.ids ?? []), ...(settings?.knownIds ?? [])])];
      const domains = settings?.domain ? [settings.domain, ...STORE_DOMAINS.filter(domain => domain !== settings.domain)] : STORE_DOMAINS;
      let finalResult = null, challengeUrl = null, challengeDetected = false;
      for (let retry = 0; retry <= 10 && !signal.aborted; retry++) {
        let roundHadChallenge = false;
        for (const domain of domains) {
          const result = await scanWindowsStore({ enabled: true, domain }, fetcher, Date.now(), knownIds);
          if (result.state === "verified") {
            const state = await saveLocalStoreState(stateDirectory, result.payload, previous);
            const synced = token ? await submitWindowsStoreResult(token, result.payload, fetcher) : null;
            if (synced?.accepted) onSiteUpdated();
            finalResult = { state: "verified",
              siteSynced: token ? synced?.accepted === true : undefined,
              message: synced?.accepted
                ? `Verified ${state.ids.length} store listing${state.ids.length === 1 ? "" : "s"} and updated the website.`
                : token
                  ? `Verified ${state.ids.length} store listing${state.ids.length === 1 ? "" : "s"} locally; the website update will retry with the next check.`
                  : `Verified ${state.ids.length} store listing${state.ids.length === 1 ? "" : "s"} and saved results on this PC.`,
              storeUrl: result.payload.targetUrl };
            break;
          }
          if (result.state === "cloudflare-challenge") {
            challengeDetected = true;
            roundHadChallenge = true;
            challengeUrl ??= result.payload?.targetUrl;
          } else {
            finalResult = { state: ["partial", "network-error"].includes(result.state) ? result.state : "unverified",
              message: result.message, storeUrl: result.payload?.targetUrl };
          }
        }
        if (finalResult?.state === "verified" || !roundHadChallenge || retry === 10) break;
        await sleep(500, undefined, { signal }).catch(() => {});
      }
      if (finalResult?.state === "verified") report({ kind: "store-scan", ...finalResult, at: Date.now() });
      else if (challengeDetected) report({ kind: "store-scan", state: "cloudflare-challenge",
        message: "Storefront verification still failed after 10 retry rounds per domain; opening the in-app browser.",
        at: Date.now(), storeUrl: challengeUrl });
      else if (finalResult) report({ kind: "store-scan", ...finalResult, at: Date.now() });
      else report({ kind: "store-scan", state: "network-error", message: "Neither storefront could be reached.", at: Date.now() });
    } catch (error) {
      report({ kind: "store-scan", state: "network-error", message: error?.message || "Local store state could not be read or saved.", at: Date.now() });
    }
    try { await controls.wait(STORE_SCAN_MS); } catch { break; }
  }
}

export function createActivityFeed({ reader, notify = () => {}, schedule = setTimeout, cancel = clearTimeout } = {}) {
  let payload = HIDDEN, key = JSON.stringify(payload), failures = 0, refreshTimer = null, refreshing = null, closed = false;
  const listeners = new Set();
  const feed = {
    snapshot: () => payload,
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    refresh() {
      if (refreshing) return refreshing;
      refreshing = (async () => {
      let next;
      try {
        next = await reader();
        if (failures) notify("Website activity updates restored.");
        failures = 0;
      } catch (e) {
        failures += 1;
        if (failures === 1) notify("Website activity couldn't be read. Retrying.");
        if (failures === 2) notify("Website activity is unavailable; hiding stale text.");
        next = failures < 2 ? payload : HIDDEN;
      }
      const nextKey = JSON.stringify(next);
      if (nextKey !== key) {
        key = nextKey; payload = next;
        if (!failures) notify("Website activity updated.");
        for (const listener of listeners) listener(next);
      }
      return failures ? Math.min(600_000, POLL_MS * 2 ** Math.min(failures, 3)) : POLL_MS;
      })().finally(() => { refreshing = null; });
      return refreshing;
    },
    scheduleRefresh(delay = 10_000) {
      if (closed) return;
      if (refreshTimer !== null) cancel(refreshTimer);
      refreshTimer = schedule(() => {
        refreshTimer = null;
        if (!closed) void feed.refresh();
      }, Math.max(0, delay));
      refreshTimer?.unref?.();
    },
    close() {
      closed = true;
      if (refreshTimer !== null) cancel(refreshTimer);
      refreshTimer = null;
      listeners.clear();
    },
  };
  return feed;
}

export async function syncActivity(feed, signal, { initialDelay = 0 } = {}) {
  let firstDelay = initialDelay;
  while (!signal.aborted) {
    if (firstDelay) {
      try { await sleep(firstDelay, undefined, { signal }); }
      catch (e) { if (e?.name !== "AbortError") throw e; }
      firstDelay = 0;
      if (signal.aborted) break;
    }
    const delay = await feed.refresh();
    try { await sleep(delay, undefined, { signal }); }
    catch (e) { if (e?.name !== "AbortError") throw e; }
  }
}

const RPC_PAYLOAD_LIMIT = 64 * 1024;
const PERSONAL_STALE_MS = 15 * 60_000;
const PERSONAL_RECOVERY_DELAYS = [5_000, 15_000, 30_000];
export const SOLD_OUT_HOLD_MS = 5 * 60 * 60_000;
export const soldOutDurationMs = layout => Number.isFinite(layout?.soldOutHours) && layout.soldOutHours >= 0 && layout.soldOutHours <= 8760
  ? Math.round(layout.soldOutHours * 3600_000) : SOLD_OUT_HOLD_MS;

export async function readPersonalDropSnapshot(stateDirectory = process.env.EF_PRESENCE_STATE_DIR, now = Date.now()) {
  const data = await readLocalStoreState(stateDirectory);
  if (!data || now - data.checkedAt > PERSONAL_STALE_MS || data.checkedAt > now + 60_000) return null;
  const count = new Set(data.ids).size;
  const firstDetectedAt = Number.isSafeInteger(data.firstDetectedAt) && data.firstDetectedAt > 0 &&
    data.firstDetectedAt <= data.checkedAt && count > 0 ? data.firstDetectedAt : null;
  const sale = data.soldOut;
  const soldOut = count === 0 && validUnixMs(sale?.at) && sale.at <= data.checkedAt &&
    Number.isSafeInteger(sale.count) && sale.count > 0 && sale.count <= 1000 ? sale : null;
  return { count, checkedAt: data.checkedAt, firstDetectedAt, ...(soldOut ? { soldOut } : {}) };
}

export async function readPersonalDropCount(stateDirectory = process.env.EF_PRESENCE_STATE_DIR, now = Date.now()) {
  return (await readPersonalDropSnapshot(stateDirectory, now))?.count ?? null;
}

const PERSONAL_LAYOUT = Object.freeze({
  type: 3, details: "{fire} {count} NEW {limited_word}", state: "{store}",
  watcherButton: true, watcherLabel: "EF Limited Watcher", watcherUrl: "https://github.com/itschase/ef-limited",
  storeButton: true, storeLabel: "Everfall Store", storeUrl: "https://store.everfallcommunity.com/category/limited-cars",
});

const PERSONAL_TOKENS = /\{(count|quantity|fire|store|website|watcher|limited_word|first_detected|first_detected_time|first_detected_utc|last_checked|last_checked_time|last_checked_utc|sold_out_word|sold_out_lower|release_verb)\}/g;
const validUnixMs = value => Number.isSafeInteger(value) && value > 0 && value <= 8_640_000_000_000_000;
function formatPersonalTime(timestamp, format) {
  if (!validUnixMs(timestamp)) return "Unavailable";
  const date = new Date(timestamp);
  const utc = format === "utc";
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric", minute: "2-digit", hour12: true,
    ...(format !== "clock" ? { month: "short", day: "numeric" } : {}),
    ...(utc ? { timeZone: "UTC" } : {}),
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const clock = p.hour + ":" + p.minute + " " + p.dayPeriod;
  return format === "clock" ? clock : p.month + " " + p.day + ", " + clock + (utc ? " UTC" : "");
}

function expandPersonalTemplate(template, count, timing = {}) {
  const variables = { count, quantity: count, limited_word: count === 1 ? "LIMITED" : "LIMITEDS",
    sold_out_word: count === 1 ? "Limited" : "Limiteds", sold_out_lower: count === 1 ? "limited" : "limiteds",
    release_verb: count === 1 ? "releases" : "release", fire: "\u{1F525}", store: "store.everfallcommunity.com",
    website: "github.com/itschase/ef-limited", watcher: "EF Limited Watcher" };
  return template.replace(/(\{(?:count|quantity)\}[ \t]+NEW[ \t]+)LIMITEDS?\b/g, "$1{limited_word}").replace(PERSONAL_TOKENS, (_, key) => {
    if (key.startsWith("first_") || key.startsWith("last_")) {
      const source = key.startsWith("first_") ? timing.firstDetectedAt : timing.checkedAt;
      return formatPersonalTime(source, key.endsWith("_utc") ? "utc" : key.endsWith("_time") ? "clock" : "date");
    }
    return variables[key];
  }).trim();

}

function personalLayout(value, fallback = PERSONAL_LAYOUT) {
  function validText(text) {
    return typeof text === "string" && text.length <= 128 && !/[\x00-\x1f\x7f]/.test(text) &&
      !/[{}]/.test(text.replace(PERSONAL_TOKENS, "")) &&
      expandPersonalTemplate(text, 1000, { checkedAt: 1797263940000, firstDetectedAt: 1797263940000 }).length <= 128;
  }
  function validLink(use, name, url) {
    if (use === false) return true;
    if (use !== true || typeof name !== "string" || !name.trim() || name.length > 32 || /[\x00-\x1f\x7f]/.test(name) ||
        typeof url !== "string" || url.length > 512 || /[\s\\]/.test(url) || !/^https:\/\//i.test(url)) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" && parsed.hostname.includes(".") && !parsed.username && !parsed.password;
    } catch { return false; }
  }
  return value && [0, 2, 3, 5].includes(value.type) && validText(value.details) && value.details.trim() &&
    validText(value.state) && validLink(value.watcherButton, value.watcherLabel, value.watcherUrl) &&
    validLink(value.storeButton, value.storeLabel, value.storeUrl) ? value : fallback;
}

export function personalDropActivity(count, layout, timing = {}) {
  if (!Number.isSafeInteger(count) || count <= 0 || count > 1000) return null;
  const value = personalLayout(layout);
  const details = expandPersonalTemplate(value.details, count, timing);
  const state = expandPersonalTemplate(value.state, count, timing);
  const buttons = [
    ...(value.watcherButton ? [{ label: value.watcherLabel, url: value.watcherUrl }] : []),
    ...(value.storeButton ? [{ label: value.storeLabel, url: value.storeUrl }] : []),
  ];
  const anchor = value.timer === "first" ? timing.firstDetectedAt : value.timer === "last" ? timing.checkedAt : null;
  return { type: value.type, details, ...(state ? { state } : {}), status_display_type: 2, ...(buttons.length ? { buttons } : {}),
    ...(validUnixMs(anchor) ? { timestamps: { start: Math.floor(anchor / 1000) } } : {}),
  };
}

export function personalSoldOutActivity(sale, layout, now = Date.now(), timing = {}) {
  if (!validUnixMs(sale?.at) || sale.at > now || now - sale.at >= soldOutDurationMs(layout) ||
      !Number.isSafeInteger(sale.count) || sale.count < 1 || sale.count > 1000) return null;
  const fallback = { ...personalLayout(layout), timer: "none", details: "{sold_out_word} Sold Out!",
    state: "Get notified when the next {sold_out_lower} {release_verb}!" };
  const value = personalLayout(layout?.soldOut, fallback);
  return personalDropActivity(sale.count, value, { firstDetectedAt: sale.at, checkedAt: timing.checkedAt ?? sale.at });
}

function frameRPC(op, data) {
  const value = Buffer.isBuffer(data) ? data : Buffer.from(JSON.stringify(data));
  const header = Buffer.alloc(8);
  header.writeUInt32LE(op, 0);
  header.writeUInt32LE(value.length, 4);
  return Buffer.concat([header, value]);
}

// Documented Discord desktop IPC. No user token, browser, Gateway or OAuth.
export function openPersonalDiscordPipe(path, clientId, signal, connect = createConnection) {
  return new Promise((resolve, reject) => {
    const socket = connect(path);
    let buffer = Buffer.alloc(0), ready = false, closed = false, pending = null;
    const timer = setTimeout(() => fail(), 900);
    function fail() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", fail);
      if (!ready) reject(new Error("Discord Desktop IPC unavailable."));
      if (pending) {
        clearTimeout(pending.timer);
        pending.reject(new Error("Discord activity was not confirmed."));
        pending = null;
      }
      socket.destroy();
    }
    const api = {
      get closed() { return closed; },
      close: fail,
      setActivity(activity) {
        return new Promise((accept, decline) => {
          if (closed || pending) return decline(new Error("Discord desktop is not ready."));
          const nonce = randomUUID();
          pending = { nonce, resolve: accept, reject: decline, timer: setTimeout(fail, 1800) };
          socket.write(frameRPC(1, { cmd: "SET_ACTIVITY", args: { pid: process.pid, activity }, nonce }));
        });
      },
    };
    signal?.addEventListener("abort", fail, { once: true });
    socket.once("connect", () => socket.write(frameRPC(0, { v: 1, client_id: clientId })));
    socket.on("error", fail);
    socket.once("close", fail);
    socket.on("data", chunk => {
      if (closed) return;
      if (buffer.length + chunk.length > RPC_PAYLOAD_LIMIT * 2) return fail();
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 8) {
        const op = buffer.readUInt32LE(0), length = buffer.readUInt32LE(4);
        if (length > RPC_PAYLOAD_LIMIT) return fail();
        if (buffer.length < length + 8) return;
        const payload = buffer.subarray(8, length + 8);
        buffer = buffer.subarray(length + 8);
        if (op === 2) return fail();
        if (op === 3) { socket.write(frameRPC(4, payload)); continue; }
        if (op !== 1) continue;
        let data;
        try { data = JSON.parse(payload.toString("utf8")); } catch { return fail(); }
        if (!ready && data?.cmd === "DISPATCH" && data.evt === "READY") {
          ready = true;
          clearTimeout(timer);
          resolve(api);
        } else if (!ready && data?.evt === "ERROR") return fail();
        else if (pending && data?.nonce === pending.nonce && (data.cmd === "SET_ACTIVITY" || data.evt === "ERROR")) {
          const current = pending;
          pending = null;
          clearTimeout(current.timer);
          if (data.evt === "ERROR") current.reject(new Error("Discord did not accept the activity."));
          else current.resolve();
        }
      }
    });
    if (signal?.aborted) fail();
  });
}

async function connectPersonalDiscord(clientId, signal) {
  for (let i = 0; i < 10 && !signal.aborted; i++) {
    try { return await openPersonalDiscordPipe("\\\\?\\pipe\\discord-ipc-" + i, clientId, signal); }
    catch {}
  }
  return null;
}

export function createPersonalCheckQueue(signal) {
  let request = null, wake = null;
  return {
    submit(id) {
      if (signal.aborted || !/^[0-9a-f]{32}$/.test(id) || request !== null) return false;
      request = id;
      wake?.();
      return true;
    },
    take() { const id = request; request = null; return id; },
    wait(ms) {
      return new Promise(resolve => {
        if (request !== null || signal.aborted) return resolve();
        const done = () => { clearTimeout(timer); signal.removeEventListener("abort", done); wake = null; resolve(); };
        const timer = setTimeout(done, ms);
        signal.addEventListener("abort", done, { once: true });
        wake = done;
      });
    },
  };
}

// Keep personal IPC independent from the longer-running bot relay. Closing a
// generation before starting the next prevents an old Discord pipe from
// clearing a new activity during a quick off/on toggle.
export function createPersonalPresenceControl({
  signal, clientId, run = runPersonalDropPresence, onError = () => {},
}) {
  let wanted = false, active = null, deferredCheck = null, stopping = null;
  function start() {
    if (!wanted || signal.aborted || active || stopping) return;
    const controller = new AbortController();
    const local = AbortSignal.any([signal, controller.signal]);
    const checks = createPersonalCheckQueue(local);
    const job = { controller, checks, completion: null };
    active = job;
    if (deferredCheck !== null) { checks.submit(deferredCheck); deferredCheck = null; }
    job.completion = Promise.resolve().then(() => run(local, clientId, { checks })).catch(() => {
      if (!local.aborted) onError();
    }).finally(() => {
      if (active === job) active = null;
    });
  }
  function stop() {
    if (!active) return stopping;
    const job = active;
    active = null;
    job.controller.abort();
    stopping = job.completion.finally(() => { stopping = null; start(); });
    return stopping;
  }
  return {
    setEnabled(enabled) {
      if (signal.aborted || wanted === enabled) return;
      wanted = enabled;
      if (enabled) start();
      else { deferredCheck = null; stop(); }
    },
    check(id) {
      if (!wanted || signal.aborted || !/^[0-9a-f]{32}$/.test(id)) return false;
      if (active) return active.checks.submit(id);
      if (stopping && deferredCheck === null) { deferredCheck = id; return true; }
      return false;
    },
    async close() { wanted = false; deferredCheck = null; await stop(); },
  };
}

export async function runPersonalDropPresence(signal, clientId, {
  reader = () => readPersonalDropSnapshot(process.env.EF_PRESENCE_STATE_DIR),
  layout = async () => null,
  connector = () => connectPersonalDiscord(clientId, signal),
  checks = null,
  pause = ms => checks ? checks.wait(ms) : sleep(ms, undefined, { signal }),
  report = () => {},
  now = Date.now,
  initialSellout = null,
  saveSellout = async () => {},
} = {}) {
  let session = null, shown = null, count = 0, lastVerified = null, sale = initialSellout;
  let stockFailures = 0, discordFailures = 0;
  try {
    while (!signal.aborted) {
      const request = checks?.take() ?? null;
      let next = null;
      try { next = await reader(); } catch {}
      if (signal.aborted) break;
      const timing = next && typeof next === "object" ? next : {};
      const currentCount = typeof next === "number" ? next : timing.count;
      const verified = Number.isSafeInteger(currentCount) && currentCount >= 0 && currentCount <= 1000;
      if (verified) {
        count = currentCount;
        const confirmed = count === 0 ? timing.soldOut ?? null : null;
        if (sale?.at !== confirmed?.at || sale?.count !== confirmed?.count) {
          try { await saveSellout(confirmed); } catch {}
        }
        sale = confirmed;
        lastVerified = now();
      } else if (lastVerified !== null && now() - lastVerified >= PERSONAL_STALE_MS) {
        count = 0;
      }
      if (session?.closed) { session = null; shown = null; }
      let draft = null;
      if ((count > 0 && verified) || sale) {
        try { draft = await layout(); } catch {}
      }
      const soldOutActivity = count === 0 ? personalSoldOutActivity(sale, draft, now(), timing) : null;
      const holding = soldOutActivity !== null;
      if ((count > 0 || holding) && !session) {
        try { session = await connector(); } catch {}
      }
      let unavailable = (count > 0 || holding) && !session;
      const activity = holding ? soldOutActivity : count === 0 ? null : verified ? personalDropActivity(count, draft, timing) : undefined;
      const signature = activity ? JSON.stringify(activity) : null;
      if (session && !signal.aborted && activity !== undefined && (signature !== shown || (verified && request && (count > 0 || holding)))) {
        try {
          await session.setActivity(activity);
          shown = signature;
        } catch {
          unavailable = true;
          session.close();
          session = null;
          shown = null;
        }
      }
      if (session && count === 0 && !activity) { session.close(); session = null; shown = null; }
      if (!signal.aborted) {
        report({ request, state: !verified ? "unverified" : unavailable ? "discord-unavailable" : count > 0 ? "active" : activity ? "sold-out" : "clear", count, ...(verified && validUnixMs(timing.checkedAt) ? { checkedAt: timing.checkedAt, firstDetectedAt: timing.firstDetectedAt } : {}) });
      }
      const nextFailure = streak => Math.min(streak + 1, PERSONAL_RECOVERY_DELAYS.length + 1);
      stockFailures = verified ? 0 : nextFailure(stockFailures);
      // Don't increment or reset the Discord streak while stock itself is unknown.
      if (verified) discordFailures = unavailable ? nextFailure(discordFailures) : 0;
      const pollingDelay = PERSONAL_RECOVERY_DELAYS[(verified ? discordFailures : stockFailures) - 1] ?? POLL_MS;
      const untilExpiry = holding ? sale.at + soldOutDurationMs(draft) - now() : Infinity;
      try { await pause(Math.max(1, Math.min(pollingDelay, untilExpiry))); }
      catch (error) { if (error?.name !== "AbortError") throw error; }
    }
  } finally {
    // Discord clears this process's activity when its IPC connection closes.
    session?.close();
  }
}
