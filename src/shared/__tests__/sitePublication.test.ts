import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryR2 } from "../../localR2";
import { buildDiscordTemplateSavePayload, createDefaultPresentationConfig, normalizeHeroAppearance, DEFAULT_HERO_APPEARANCE } from "../presentation";
import { editorBundle, ensureSiteState, saveSiteDraft, publishSite, readPublishedSite, readSiteState, SITE_STATE_KEY, SiteEditorError } from "../../publicSitePublication";
import { createLocalD1 } from "../../localD1";
import { createSessionToken } from "../../admin";
import { handleApiRequest } from "../../api";
import { DEFAULT_WEBSITE_LINKS, normalizeWebsiteLinks, visibleWebsiteLinks } from "../website";
import { orderedPageSections } from "../pageSections";
import { websitePublicationErrors } from "../websiteValidation";
import { getPresentationConfig, savePresentationPages } from "../../kv";
import { syncPublishedSiteTemplates } from "../../publicSitePublication";
import { retainPublishedSite } from "../../web/lib/publishedSiteCache";

function storage() {
  const store = new Map<string, { value: ArrayBuffer; metadata: any }>();
  const kv = {
    async getWithMetadata(key: string) { const saved = store.get(key); return { value: saved?.value.slice(0) ?? null, metadata: saved?.metadata ?? null }; },
    async put(key: string, value: ArrayBuffer, options: any) { store.set(key, { value: value.slice(0), metadata: options?.metadata }); },
    async delete(key: string) { store.delete(key); },
  } as unknown as KVNamespace;
  return { bucket: createMemoryR2(kv), store };
}

test("drafts remain private, blank and hidden content survives, and publish/rollback use verified revisions", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  const initial = createDefaultPresentationConfig(); initial.pages!.home.sectionTitle = "Owner-approved title";
  const first = await ensureSiteState(env, async () => initial);
  const original = first.state.active.id;
  const home = { ...first.state.draft.pages.home, sectionTitle: "Private draft", sectionSubtitle: "", showFeaturesSection: false };
  const draft = await saveSiteDraft(env, first.state.revision, { pages: { home } });
  assert.equal((await readPublishedSite(env))?.pages.home.sectionTitle, "Owner-approved title");
  const published = await publishSite(env, draft.revision);
  assert.equal(published.published.pages.home.sectionTitle, "Private draft");
  assert.equal(published.published.pages.home.sectionSubtitle, "");
  assert.equal(published.published.pages.home.showFeaturesSection, false);
  assert.equal(published.history.length, 2);
  const restored = await publishSite(env, published.revision, original);
  assert.equal(restored.published.pages.home.sectionTitle, "Owner-approved title");
  assert.ok(restored.published.version > published.published.version);
});

test("hero colors and motion persist through publishing without rewriting older verified revisions", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  const legacy = await readPublishedSite(env);
  assert.ok(legacy);
  assert.equal(legacy.hero.appearance, undefined);
  assert.deepEqual(normalizeHeroAppearance(legacy.hero.appearance), DEFAULT_HERO_APPEARANCE);
  const hero = {
    ...state.draft.hero,
    animationStyle: "none" as const,
    delayMs: 0,
    appearance: {
      gradientStart: "#45A387",
      gradientEnd: "url(https://example.test/unsafe)",
      gradientAngle: 900,
      backgroundMotion: "drift" as const,
      textWeight: "semibold" as const,
      highlightColor: "#f1eaf6",
    },
  };
  const saved = await saveSiteDraft(env, state.revision, { hero });
  const expected = {
    gradientStart: "#45a387",
    gradientEnd: DEFAULT_HERO_APPEARANCE.gradientEnd,
    gradientAngle: 360,
    backgroundMotion: "drift",
    textWeight: "semibold",
    highlightColor: "#f1eaf6",
  };
  assert.deepEqual(saved.draft.hero.appearance, expected);
  assert.equal((await readPublishedSite(env))?.hero.appearance, undefined);
  const published = await publishSite(env, saved.revision);
  const reloaded = await readPublishedSite(env);
  assert.deepEqual(reloaded?.hero.appearance, expected);
  assert.equal(reloaded?.hero.animationStyle, "none");
  assert.equal(reloaded?.hero.delayMs, 0);
  await publishSite(env, published.revision, state.active.id);
  assert.deepEqual((await readPublishedSite(env))?.hero, legacy.hero);
});

test("simultaneous saves cannot overwrite another editor and stale publication cannot activate", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  const results = await Promise.allSettled(["First", "Second"].map(title => saveSiteDraft(env, state.revision, { pages: { home: { ...state.draft.pages.home, sectionTitle: title } } })));
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  assert.equal(results.filter(result => result.status === "rejected").length, 1);
  await assert.rejects(() => publishSite(env, state.revision), SiteEditorError);
  assert.equal((await readPublishedSite(env))?.pages.home.sectionTitle, state.published.pages.home.sectionTitle);
});

test("failed activation preserves the publication; ambiguous committed writes are reconciled", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  const draft = await saveSiteDraft(env, state.revision, { pages: { home: { ...state.draft.pages.home, sectionTitle: "Ready" } } });
  const originalPut = bucket.put.bind(bucket);
  bucket.put = async (key, value, options) => { if (key === SITE_STATE_KEY) throw new Error("offline"); return originalPut(key, value, options); };
  await assert.rejects(() => publishSite(env, draft.revision), /could not be confirmed/);
  assert.equal((await readPublishedSite(env))?.version, state.published.version);
  bucket.put = async (key, value, options) => { const result = await originalPut(key, value, options); if (key === SITE_STATE_KEY) throw new Error("response lost"); return result; };
  const published = await publishSite(env, draft.revision);
  assert.equal(published.published.pages.home.sectionTitle, "Ready");
});

test("corrupt published content is rejected and a failed bootstrap cannot approve factory defaults", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  await assert.rejects(() => ensureSiteState(env, async () => { throw new Error("D1 exhausted"); }), /D1 exhausted/);
  assert.equal(await bucket.get(SITE_STATE_KEY), null);
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  state.published.pages.home.sectionTitle = "Corrupted";
  await bucket.put(SITE_STATE_KEY, JSON.stringify(state));
  await assert.rejects(() => readSiteState(env), /could not be verified/);
});

test("cold public reads use saved publication without touching D1 or exposing private drafts", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("D1 must not be read"); } } };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  await saveSiteDraft(env, state.revision, { pages: { home: { ...state.draft.pages.home, sectionTitle: "SECRET_UNPUBLISHED_DRAFT" } } });
  const url = new URL("https://example.test/api/public/presentation");
  const response = await handleApiRequest(new Request(url), env, url);
  assert.equal(response?.status, 200);
  const text = await response!.text();
  assert.ok(!text.includes("SECRET_UNPUBLISHED_DRAFT"));
  assert.equal(JSON.parse(text).source, "published");
  assert.ok(!Object.hasOwn(JSON.parse(text), "draft"));
});

test("packaged approved copy remains available when D1 and publication storage fail", async () => {
  const url = new URL("https://example.test/api/public/presentation");
  const response = await handleApiRequest(new Request(url), { DB: { prepare() { throw new Error("unavailable"); } }, MEDIA_BUCKET: { get() { throw new Error("unavailable"); } } }, url);
  const body = await response!.json() as any;
  assert.equal(body.source, "packaged"); assert.equal(body.pages.home.sectionTitle, "Recent Release");
});

test("admin draft and publication API enforce authorization, keep writes private and never call Discord", async () => {
  const { bucket } = storage(); const db = createLocalD1(":memory:");
  const secret = "fixture-editor-secret";
  const env = { DB: db, MEDIA_BUCKET: bucket, DISCORD_CLIENT_SECRET: secret, DISCORD_PRIMARY_ADMINISTRATOR: "123456789012345678" };
  const token = await createSessionToken(env.DISCORD_PRIMARY_ADMINISTRATOR, "Owner", "", secret);
  const oldFetch = globalThis.fetch; globalThis.fetch = (async () => { throw new Error("No external calls allowed"); }) as typeof fetch;
  const send = (method: string, body?: unknown, cookie = true, origin = "https://example.test") => {
    const url = new URL("https://example.test/api/admin/pages-editor");
    return handleApiRequest(new Request(url, { method, headers: { "Content-Type": "application/json", Origin: origin, ...(cookie ? { Cookie: `everfall_session=${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), env, url);
  };
  try {
    assert.equal((await send("GET", undefined, false))?.status, 401);
    const first = await (await send("GET"))!.json() as any;
    const draftBody = { expectedRevision: first.publication.revision, pages: { home: { ...first.bundle.pages.home, sectionTitle: "Only after publishing" } } };
    assert.equal((await send("PUT", draftBody, true, "https://unrelated.test"))?.status, 403);
    const saved = await (await send("PUT", draftBody))!.json() as any;
    assert.equal(saved.bundle.pages.home.sectionTitle, "Only after publishing");
    assert.deepEqual(saved.activeBundle, first.activeBundle);
    assert.notEqual(saved.activeBundle.pages.home.sectionTitle, saved.bundle.pages.home.sectionTitle);
    assert.notEqual((await getPresentationConfig(env)).pages!.home.sectionTitle, "Only after publishing");
    assert.notEqual((await readPublishedSite(env))?.pages.home.sectionTitle, "Only after publishing");
    assert.equal((await send("PUT", draftBody))?.status, 409);
    const result = await send("POST", { action: "publish", expectedRevision: saved.publication.revision });
    assert.equal(result?.status, 200);
    assert.equal((await getPresentationConfig(env)).pages!.home.sectionTitle, "Only after publishing");
    assert.equal((await readPublishedSite(env))?.pages.home.sectionTitle, "Only after publishing");
    const summaryUrl = new URL("https://example.test/api/admin/pages-editor?summary=1");
    const summary = await (await handleApiRequest(new Request(summaryUrl, { headers: { Cookie: `everfall_session=${token}` } }), env, summaryUrl))!.json() as any;
    assert.equal(summary.bundle, undefined);
    assert.equal(summary.activeBundle, undefined);
  } finally { globalThis.fetch = oldFetch; db.close(); }
});

test("navigation scopes, legal footer links and logout remain safe; modules can appear among built-ins", () => {
  const links = normalizeWebsiteLinks([{ ...DEFAULT_WEBSITE_LINKS[0], url: "/admin/pages", audience: "everyone" }]);
  assert.equal(visibleWebsiteLinks(links, "header", null).length, 0);
  assert.ok(visibleWebsiteLinks(links, "header", { isAdmin: true }).length);
  assert.equal(visibleWebsiteLinks(links, "footer", null).length, 2);
  assert.ok(visibleWebsiteLinks(links, "account", {}).some(item => item.action === "logout"));
  assert.deepEqual(normalizeWebsiteLinks(links), links);
  const section = { id: "middle", after: "hero" } as any;
  assert.deepEqual(orderedPageSections(["hero", "listings"], [section]), ["hero", "extra:middle", "listings"]);
  const pages = createDefaultPresentationConfig().pages!;
  pages.site.monitoring.copy.title = "Unsupported {secret_token}";
  assert.ok(websitePublicationErrors(pages).some(error => error.includes("secret_token")));
});

test("template saves update public previews without leaking a draft, and old template saves cannot win", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  const bundle = createDefaultPresentationConfig();
  const { state } = await ensureSiteState(env, async () => bundle);
  await saveSiteDraft(env, state.revision, { pages: { home: { ...state.draft.pages.home, sectionTitle: "Still private" } } });
  const changed = { ...bundle, version: bundle.version + 3, announcements: { ...bundle.announcements, inStock: { ...bundle.announcements.inStock, titlePrefix: "New template" } } };
  await syncPublishedSiteTemplates(env, changed);
  assert.equal((await readPublishedSite(env))?.announcements.inStock.titlePrefix, "New template");
  assert.notEqual((await readPublishedSite(env))?.pages.home.sectionTitle, "Still private");
  assert.equal((await readSiteState(env))?.state.draft.pages.home.sectionTitle, "Still private");
  await syncPublishedSiteTemplates(env, { ...bundle, version: bundle.version + 2 });
  assert.equal((await readPublishedSite(env))?.announcements.inStock.titlePrefix, "New template");
});

test("Embed Manager saves announcements and widget templates while a Pages draft is active", async () => {
  const { bucket } = storage();
  const db = createLocalD1(":memory:");
  const secret = "fixture-embed-secret";
  const env = { DB: db, MEDIA_BUCKET: bucket, DISCORD_CLIENT_SECRET: secret, DISCORD_PRIMARY_ADMINISTRATOR: "123456789012345678" };
  const token = await createSessionToken(env.DISCORD_PRIMARY_ADMINISTRATOR, "Owner", "", secret);
  const url = new URL("https://example.test/api/admin/presentation");
  const save = (body: unknown) => handleApiRequest(new Request(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Origin: url.origin, Cookie: `everfall_session=${token}` },
    body: JSON.stringify(body),
  }), env, url);
  try {
    const bundle = await getPresentationConfig(env);
    const { state } = await ensureSiteState(env, async () => bundle);
    const activePages = structuredClone(state.published.pages);
    const activeHero = structuredClone(state.published.hero);
    const draftPages = structuredClone(state.draft.pages);
    draftPages.home.sectionTitle = "Private website draft";
    const draftHero = { ...state.draft.hero, durationMs: 900 };
    await saveSiteDraft(env, state.revision, { pages: draftPages, hero: draftHero });
    const beforeSave = await readSiteState(env);

    const edited = structuredClone(bundle);
    edited.announcements.soldOut.titlePrefix = "Sold out template edited in Embed Manager";
    edited.announcements.inStock.titlePrefix = "In stock template edited in Embed Manager";
    edited.widgetDefault.title = "Updated widget";
    edited.widgetTemplates = [{ ...edited.widgetDefault, id: "custom-test", name: "Custom", title: "Custom widget" }];
    assert.equal((await save(edited))?.status, 409, "the Pages guard must still reject the old mixed request");
    const payload = buildDiscordTemplateSavePayload(edited, false);
    assert.deepEqual(Object.keys(payload).sort(), ["announcements", "recentEmojis", "refreshWidgets", "widgetDefault", "widgetTemplates"]);
    assert.equal(buildDiscordTemplateSavePayload(edited, true).refreshWidgets, true);
    const result = await save(payload);
    assert.equal(result?.status, 200);
    assert.equal((await result!.json() as { widgetRefresh: unknown }).widgetRefresh, null);

    const saved = await getPresentationConfig(env);
    assert.equal(saved.announcements.soldOut.titlePrefix, edited.announcements.soldOut.titlePrefix);
    assert.equal(saved.announcements.inStock.titlePrefix, edited.announcements.inStock.titlePrefix);
    assert.equal(saved.widgetDefault.title, edited.widgetDefault.title);
    assert.equal(saved.widgetTemplates[0]?.title, edited.widgetTemplates[0].title);
    const publicSite = await readPublishedSite(env);
    assert.equal(publicSite?.announcements.soldOut.titlePrefix, edited.announcements.soldOut.titlePrefix);
    assert.deepEqual(publicSite?.pages, activePages);
    assert.deepEqual(publicSite?.hero, activeHero);
    assert.deepEqual((await readSiteState(env))?.state.draft, beforeSave?.state.draft);
  } finally {
    db.close();
  }
});

test("an already loaded publication is retained when an older packaged response arrives", () => {
  const current = { ...createDefaultPresentationConfig(), version: 200, source: "published" };
  assert.equal(retainPublishedSite(current, { ...current, version: 180, source: "packaged" }), current);
  assert.equal(retainPublishedSite(current, { ...current, version: 200, source: "packaged" }), current);
  const newer = { ...current, version: 201 };
  assert.equal(retainPublishedSite(current, newer), newer);
});

test("incomplete legal drafts persist privately but cannot publish, and invalid links are rejected without truncation", async () => {
  const { bucket } = storage(); const env = { MEDIA_BUCKET: bucket };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  const pages = structuredClone(state.draft.pages);
  pages.privacy.sections[0].body = "";
  const draft = await saveSiteDraft(env, state.revision, { pages });
  assert.equal(draft.draft.pages.privacy.sections[0].body, "");
  await assert.rejects(() => publishSite(env, draft.revision), /visible clauses/);
  const badSite = { ...draft.draft.pages.site, navigation: [{ ...DEFAULT_WEBSITE_LINKS[0], url: "javascript:alert(1)" }] };
  await assert.rejects(() => saveSiteDraft(env, draft.revision, { pages: { site: badSite } }), /HTTPS/);
  assert.equal((await readSiteState(env))?.state.revision, draft.revision);
});

test("a delayed older publication cannot revert service settings synchronized by a newer publication", async () => {
  const db = createLocalD1(":memory:"); const env = { DB: db };
  try {
    const current = await getPresentationConfig(env);
    await savePresentationPages(env, { site: { ...current.pages!.site, storeCheckIntervalMinutes: 7 } }, undefined, 300);
    await savePresentationPages(env, { site: { ...current.pages!.site, storeCheckIntervalMinutes: 40 } }, undefined, 200);
    assert.equal((await getPresentationConfig(env)).pages!.site.storeCheckIntervalMinutes, 7);
    await savePresentationPages(env, { site: { ...current.pages!.site, storeCheckIntervalMinutes: 12 } }, undefined, 400);
    assert.equal((await getPresentationConfig(env)).pages!.site.storeCheckIntervalMinutes, 12);
  } finally { db.close(); }
});

test("homepage community invites publish separately and can be reset to the generated invite", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket };
  const original = createDefaultPresentationConfig();
  delete original.pages!.home.communityCtaUrl; // Shape of a revision published before the dedicated field.
  original.pages!.home.primaryCtaUrl = "https://discord.gg/previous-community";
  const first = await ensureSiteState(env, async () => original);
  const home = first.state.draft.pages.home;
  assert.equal(home.communityCtaUrl, "https://discord.gg/previous-community");
  await assert.rejects(saveSiteDraft(env, first.state.revision, { pages: { home: {
    ...home, communityCtaUrl: "not-a-url",
  } } }), /valid HTTPS URL/);
  const update = "https://dsc.gg/eflimited";
  const draft = await saveSiteDraft(env, first.state.revision, { pages: { home: { ...home, communityCtaUrl: update } } });
  assert.equal((await readPublishedSite(env))?.pages.home.communityCtaUrl, "https://discord.gg/previous-community");
  const published = await publishSite(env, draft.revision);
  assert.equal((await readPublishedSite(env))?.pages.home.communityCtaUrl, update);
  assert.deepEqual(websitePublicationErrors({
    ...published.published.pages, home: { ...home, communityCtaUrl: "https://links.example.test/community?from=home" },
  }), []);
  const cleared = await saveSiteDraft(env, published.revision, { pages: { home: { ...home, communityCtaUrl: "" } } });
  const restored = await publishSite(env, cleared.revision);
  assert.equal(restored.published.pages.home.communityCtaUrl, "");
});

test("long About copy and custom page bodies survive draft save, publish, and reload", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket };
  const { state } = await ensureSiteState(env, async () => createDefaultPresentationConfig());
  const narrative = "The first drop was a surprise. ".repeat(150) + "\n\nThe last paragraph stays.";
  const about = {
    ...state.draft.pages.about,
    missionBody: narrative,
    architectureBody: narrative,
    disclaimerBody: narrative,
    sectionText: { ...state.draft.pages.about.sectionText, customNote: narrative },
    extraSections: [{
      id: "extended-story", title: "Origin story", body: narrative, icon: "none" as const,
      enabled: true, buttonLabel: "", buttonUrl: "", style: "subtle" as const,
      alignment: "left" as const, spacing: "standard" as const,
    }],
  };
  const site = {
    ...state.draft.pages.site,
    customPages: [{ id: "long-story", slug: "long-story", title: "Long story",
      description: "A longer story", enabled: true, sections: about.extraSections }],
  };
  const draft = await saveSiteDraft(env, state.revision, { pages: { about, site } });
  assert.equal(draft.draft.pages.about.missionBody, narrative);
  assert.notEqual((await readPublishedSite(env))?.pages.about.missionBody, narrative);
  await publishSite(env, draft.revision);
  const published = await readPublishedSite(env);
  assert.equal(published?.pages.about.missionBody, narrative);
  assert.equal(published?.pages.about.architectureBody, narrative);
  assert.equal(published?.pages.about.disclaimerBody, narrative);
  assert.equal(published?.pages.about.sectionText?.customNote, narrative);
  assert.equal(published?.pages.about.extraSections?.[0]?.body, narrative);
  assert.equal(published?.pages.site.customPages[0]?.sections[0]?.body, narrative);
});

async function graphFixture(activate = false) {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const bundle = createDefaultPresentationConfig();
  const { state } = await ensureSiteState(env, async () => bundle);
  const draftGraph = migratePresentationToGraph(bundle);
  draftGraph.documentRevision++;
  if (activate) draftGraph.documents['doc-about'].nodes['about-header'].name = 'Fixture: authored navigator label';
  return { state, env, draftGraph };
}

test("synthetic graphs cannot become server drafts", async () => {
    const { state, env, draftGraph } = await graphFixture();
    // Synthetic graph rejection on server save & publish
    const synthGraph = structuredClone(draftGraph);
    synthGraph.isSyntheticSandbox = true;
    await assert.rejects(
      () => saveSiteDraft(env, state.revision, { graph: synthGraph }),
      /Synthetic sandbox/i,
    );

});

test("graph-only drafts change the receipt without modifying the active version", async () => {
  const { publicationSummary } = await import("../../publicSitePublication");
  const { state, env, draftGraph } = await graphFixture();
  assert.equal(publicationSummary(state).hasDraft, false);
  const saved = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  assert.equal(publicationSummary(saved).hasDraft, true);
  assert.deepEqual(publicationSummary(saved).changedPages, []);
  assert.deepEqual(saved.published, state.published);
  const published = await publishSite(env, saved.revision);
  assert.equal(publicationSummary(published).hasDraft, false);
});

test("publicSiteView strips private notes and disabled documents", async () => {
    const { publicSiteView } = await import("../../publicSitePublication");
    const { state, env, draftGraph } = await graphFixture();
    draftGraph.routes["route-disabled-secret"] = {
      id: "route-disabled-secret",
      slug: "secret-hidden",
      path: "/pages/secret-hidden",
      aliases: [],
      locale: "en-US",
      folderId: "folder-public",
      order: 99,
      shellId: "shell-public",
      documentId: "doc-secret-hidden",
      title: "Secret Disabled Draft Page",
      description: "Private",
      robots: "noindex,nofollow",
      canonicalMode: "self",
      minAudience: "anonymous",
      enabled: false,
    };
    draftGraph.documents["doc-secret-hidden"] = {
      id: "doc-secret-hidden",
      routeId: "route-disabled-secret",
      rootNodeIds: ["secret-note-node"],
      salvagedNodes: {},
      nodes: {
        "secret-note-node": {
          id: "secret-note-node",
          kind: "text",
          name: "Private Text",
          parentId: null,
          slotName: "root",
          order: 0,
          disposition: "authored",
          props: { text: "INTERNAL_UNPUBLISHED_BODY" },
        },
      },
    };
    draftGraph.documents["doc-home"].nodes["home-hero"].localNotes = [
      {
        id: "n-priv",
        authorId: "admin",
        text: "INTERNAL_AUTHOR_NOTE",
        state: "default",
        resolved: false,
        createdAt: Date.now(),
      },
    ];

    const saved = await saveSiteDraft(env, state.revision, { graph: draftGraph });
    const pub = await publishSite(env, saved.revision);
    const pubView = publicSiteView(pub.published);
    const serializedPub = JSON.stringify(pubView);
    assert.equal(serializedPub.includes("INTERNAL_AUTHOR_NOTE"), false);
    assert.equal(serializedPub.includes("INTERNAL_UNPUBLISHED_BODY"), false);
    assert.equal(Boolean(pubView.graph?.shells["shell-workspace"]), false);
    assert.equal(Boolean(pubView.graph?.routes["route-admin"]), false);

});

test("collection rejects unsupported parameters and private sorts before storage", async () => {
    const env = {};
    // 2. GET /api/public/collection: read-only, validates query params, rejects guest price sort BEFORE touching DB, masks price
    const badLimitUrl = new URL("https://example.test/api/public/collection?limit=999");
    assert.equal((await handleApiRequest(new Request(badLimitUrl), env, badLimitUrl))?.status, 400);

    const badSortUrl = new URL("https://example.test/api/public/collection?sortDir=sideways");
    assert.equal((await handleApiRequest(new Request(badSortUrl), env, badSortUrl))?.status, 400);

    const badFilterUrl = new URL("https://example.test/api/public/collection?filterField=name&filterOp=regex&filterValue=x");
    assert.equal((await handleApiRequest(new Request(badFilterUrl), env, badFilterUrl))?.status, 400);

    let dbPrepared = false;
    const guardEnv = {
      ...env,
      DB: {
        prepare() {
          dbPrepared = true;
          throw new Error("DB must not be hit on denied guest price sort");
        },
      },
    };
    const guestPriceSortUrl = new URL("https://example.test/api/public/collection?sortKey=price");
    const deniedResp = await handleApiRequest(new Request(guestPriceSortUrl), guardEnv, guestPriceSortUrl);
    assert.equal(deniedResp?.status, 403);
    assert.equal(dbPrepared, false);

});

test("collection returns anonymous records with no member price or writes", async () => {
  const db = createLocalD1();
  const env = { DB: db };
  try {
    const { upsertListingRecord, getListingOverridesMap } = await import("../../kv");
    await upsertListingRecord(env, "7815813", {
      name: "Brutus EV", description: "Limited EV drop", images: [],
      price: { amount: 49.99, currency: "USD" },
    }, true, { observedAt: 1796000001000, lastHttpStatus: 200 });
    await getListingOverridesMap(env);
    await db.prepare("PRAGMA query_only = ON").run();
    const okUrl = new URL("https://example.test/api/public/collection?limit=3&sortKey=detectedAt&sortDir=desc");
    const okResp = await handleApiRequest(new Request(okUrl), env, okUrl);
    assert.equal(okResp?.status, 200);
    const okBody = (await okResp!.json()) as { items: Array<Record<string, unknown>>; audience: string };
    assert.equal(okBody.audience, "anonymous");
    assert.deepEqual(okBody.items.map(item => item.id), ["7815813"]);
    assert.equal("price" in okBody.items[0], false);
    assert.equal("priceAmount" in okBody.items[0], false);
    const secret = "collection-fixture-only";
    const token = await createSessionToken("555555555555555555", "member", "", secret);
    const request = new Request(okUrl, { headers: { Cookie: "everfall_session=" + token } });
    const response = await handleApiRequest(request, { ...env, DISCORD_CLIENT_SECRET: secret }, okUrl);
    const member = await response!.json() as typeof okBody;
    assert.equal(member.audience, "member");
    assert.equal(member.items[0].price, 49.99);
  } finally {
    db.close();
  }
});


test("live restore preserves newer legacy and graph drafts", async () => {
  const { state, env, draftGraph } = await graphFixture(true);
  const graph = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const published = await publishSite(env, graph.revision);
  assert.ok(published.published.graph);
  const nextGraph = structuredClone(draftGraph);
  nextGraph.documentRevision++;
  const pending = await saveSiteDraft(env, published.revision, {
    graph: nextGraph,
    pages: { about: { ...published.draft.pages.about, heading: "New private About copy" } },
  });
  assert.notDeepEqual(pending.draft.pages.about, published.draft.pages.about);
  const restored = await publishSite(env, pending.revision, state.active.id);
  assert.equal(restored.published.graph, undefined);
  assert.deepEqual(restored.published.pages, state.published.pages);
  assert.equal(JSON.stringify((await readSiteState(env))?.state.draft), JSON.stringify(pending.draft));
  assert.equal(restored.draftUpdatedAt, pending.draftUpdatedAt);
  await assert.rejects(() => publishSite(env, pending.revision, published.active.id), SiteEditorError);
  const graphRestored = await publishSite(env, restored.revision, published.active.id);
  assert.equal(JSON.stringify(graphRestored.published.graph), JSON.stringify(published.published.graph));
  assert.equal(JSON.stringify(graphRestored.draft), JSON.stringify(pending.draft));
});

test("shared shell and linked section roundtrip privately with stale writer rejection", async () => {
  const { executeExtractDefinition } = await import("../graphCommands");
  const { state, env, draftGraph } = await graphFixture();
  const originalActive = JSON.stringify(state.active);
  const originalPublic = JSON.stringify(await readPublishedSite(env));
  const originalLegacyDraft = JSON.stringify({ pages: state.draft.pages, hero: state.draft.hero });
  const untouched = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const extracted = executeExtractDefinition(draftGraph, {
    documentId: "doc-about",
    nodeId: "about-mission",
    definitionId: "def-private-fixture-mission",
    name: "Fixture mission section",
  });
  assert.ok(extracted.ok, "The fixture can extract a reusable section");
  const candidate = extracted.graph;
  const footer = candidate.shells["shell-public"].nodes["shell-public-footer"];
  footer.name = "Fixture footer label";
  const saved = await saveSiteDraft(env, untouched.revision, { graph: candidate });
  const persisted = (await readSiteState(env))?.state;
  assert.ok(persisted?.draft.graph);
  assert.equal(JSON.stringify(persisted.draft.graph), JSON.stringify(saved.draft.graph));
  assert.equal(persisted.draft.graph.shells["shell-public"].nodes["shell-public-footer"].name, "Fixture footer label");
  const instance = persisted.draft.graph.documents["doc-about"].nodes["about-mission"];
  assert.deepEqual(instance.definitionRef, { definitionId: "def-private-fixture-mission", version: 1 });
  assert.ok(persisted.draft.graph.definitions[instance.definitionRef!.definitionId]);
  assert.equal(JSON.stringify({ pages: persisted.draft.pages, hero: persisted.draft.hero }), originalLegacyDraft);
  await assert.rejects(() => saveSiteDraft(env, untouched.revision, { graph: draftGraph }), SiteEditorError);
  assert.equal(JSON.stringify((await readSiteState(env))?.state.active), originalActive);
  assert.equal(JSON.stringify(await readPublishedSite(env)), originalPublic);
  assert.equal(JSON.stringify((await readSiteState(env))?.state.draft), JSON.stringify(persisted.draft));
});

test("saved linked variant and explicit document state branches never alter public snapshot", async () => {
  const { executeExtractDefinition } = await import("../graphCommands");
  const { state, env, draftGraph } = await graphFixture();
  const publicDigest = state.active.hash;
  const before = JSON.stringify(await readPublishedSite(env));
  const extracted = executeExtractDefinition(draftGraph, {
    documentId: "doc-about",
    nodeId: "about-mission",
    definitionId: "def-variant-fixture",
    name: "Fixture mission variant",
  });
  assert.ok(extracted.ok);
  const { graph } = extracted;
  const about = graph.documents["doc-about"];
  graph.definitions["def-variant-fixture"].variantPresets = [
    { id: "fixture-compact", label: "Compact", styles: { gap: "0.5rem" } },
  ];
  about.nodes["about-mission"].variantId = "fixture-compact";
  const branch = about.rootNodeIds.slice(0, 2).reverse();
  assert.equal(branch.length, 2);
  about.stateBranches = { empty: [], unavailable: branch };
  const saved = await saveSiteDraft(env, state.revision, { graph });
  const reloaded = (await readSiteState(env))?.state;
  assert.ok(reloaded?.draft.graph);
  const stored = reloaded.draft.graph;
  assert.equal(stored.documents["doc-about"].nodes["about-mission"].variantId, "fixture-compact");
  assert.deepEqual(stored.definitions["def-variant-fixture"].variantPresets, graph.definitions["def-variant-fixture"].variantPresets);
  assert.deepEqual(stored.documents["doc-about"].stateBranches, { empty: [], unavailable: branch });
  assert.equal(Object.hasOwn(stored.documents["doc-about"].stateBranches!, "loading"), false);
  assert.equal(reloaded.active.hash, publicDigest);
  assert.equal(JSON.stringify(await readPublishedSite(env)), before);
  await assert.rejects(() => saveSiteDraft(env, state.revision, { graph: draftGraph }), SiteEditorError);
  assert.equal((await readSiteState(env))?.state.revision, saved.revision);
  assert.equal(JSON.stringify((await readSiteState(env))?.state.draft.pages), JSON.stringify(state.draft.pages));
});

test("state-only roots and exact updated component pins persist in private drafts", async () => {
  const { executeExtractDefinition } = await import("../graphCommands");
  const { publicSiteView } = await import("../../publicSitePublication");
  const { state, env, draftGraph } = await graphFixture();
  const extracted = executeExtractDefinition(draftGraph, {
    documentId: "doc-about", nodeId: "about-mission", definitionId: "def-restore-fixture", name: "Private versioned fixture",
  });
  assert.ok(extracted.ok);
  const { graph } = extracted;
  const about = graph.documents["doc-about"];
  const definition = graph.definitions["def-restore-fixture"];
  const original = structuredClone(definition);
  graph.definitions[definition.id] = { ...definition, version: 2, versions: { 1: original } };
  about.nodes["about-mission"].definitionRef = { definitionId: definition.id, version: 2 };
  about.nodes["fixture-unavailable"] = {
    id: "fixture-unavailable", name: "Unavailable information", kind: "text", parentId: null,
    slotName: "state-only:unavailable", order: 0, disposition: "authored", props: { text: "Try again later." },
  };
  about.stateBranches = { unavailable: ["fixture-unavailable"], empty: [] };
  const baselinePublic = JSON.stringify(publicSiteView(state.published));
  const saved = await saveSiteDraft(env, state.revision, { graph });
  const reloaded = (await readSiteState(env))?.state;
  assert.ok(reloaded?.draft.graph);
  const nextDoc = reloaded.draft.graph.documents["doc-about"];
  assert.deepEqual(nextDoc.stateBranches, { unavailable: ["fixture-unavailable"], empty: [] });
  assert.ok(!nextDoc.rootNodeIds.includes("fixture-unavailable"));
  assert.equal(nextDoc.nodes["about-mission"].definitionRef?.version, 2);
  assert.equal(reloaded.draft.graph.definitions[definition.id].versions?.[1]?.version, 1);
  assert.equal(JSON.stringify(reloaded.draft.graph), JSON.stringify(saved.draft.graph));
  assert.equal(reloaded.active.hash, state.active.hash);
  assert.equal(JSON.stringify(publicSiteView(reloaded.published)), baselinePublic);

  // In-memory projection probe only. A nested node must not skip traversal of
  // its restricted parent by appearing in a document-level branch.
  const candidateOnly = structuredClone(graph);
  const doc = candidateOnly.documents["doc-about"];
  doc.nodes["fixture-hidden-parent"] = {
    id: "fixture-hidden-parent", name: "Manager only", kind: "stack", parentId: null,
    visibleAudiences: ["manager"], slotName: "root", order: 1, disposition: "authored", props: {},
  };
  doc.nodes["fixture-child"] = {
    ...about.nodes["fixture-unavailable"], id: "fixture-child", parentId: "fixture-hidden-parent",
    slotName: "default", props: { text: "Synthetic private test marker" },
  };
  doc.nodes["fixture-bad-default"] = {
    ...about.nodes["fixture-unavailable"], id: "fixture-bad-default",
  };
  doc.rootNodeIds.push("fixture-hidden-parent", "fixture-bad-default");
  doc.stateBranches!.unavailable!.push("fixture-bad-default");
  doc.stateBranches!.loading = ["fixture-unavailable"];
  doc.stateBranches!.unavailable!.push("fixture-child");
  const projected = publicSiteView({ ...state.published, graph: candidateOnly }).graph?.documents["doc-about"];
  assert.ok(projected);
  assert.deepEqual(projected.stateBranches?.unavailable, ["fixture-unavailable"]);
  assert.deepEqual(projected.stateBranches?.empty, []);
  assert.equal(projected.nodes["fixture-child"], undefined);
  assert.equal(projected.nodes["fixture-hidden-parent"], undefined);
  assert.equal(projected.nodes["fixture-bad-default"], undefined);
  assert.deepEqual(projected.stateBranches?.loading, []);
  assert.ok(!projected.rootNodeIds.includes("fixture-bad-default"));
});

test("recovery after rejected layout keeps migrated legal and operational drafts private", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const legal = Object.values(draftGraph.routes).find((route) => route.builtInKey === "terms");
  const operational = Object.values(draftGraph.routes).find((route) => route.builtInKey === "server_settings");
  assert.ok(legal && operational);
  assert.equal(operational.minAudience, "manager");
  const first = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const originalLegacy = JSON.stringify(first.draft.pages);
  const firstStored = JSON.stringify((await readSiteState(env))?.state.draft);
  const bad = structuredClone(draftGraph);
  const home = bad.routes["route-home"];
  home.canonicalMode = "custom";
  home.canonicalCustom = "not a valid URL";
  await assert.rejects(() => saveSiteDraft(env, first.revision, { graph: bad }), SiteEditorError);
  assert.equal(JSON.stringify((await readSiteState(env))?.state.draft), firstStored);
  assert.equal((await readSiteState(env))?.state.revision, first.revision);

  const next = structuredClone(draftGraph);
  const about = next.documents["doc-about"];
  const node = about.nodes[about.rootNodeIds[0]];
  node.name = "Private recovery fixture";
  const edited = await saveSiteDraft(env, first.revision, { graph: next });
  // Undo after saving is a new private correction based on the current revision,
  // not a rollback of the shared pointer or a second write on the stale base.
  const undone = await saveSiteDraft(env, edited.revision, { graph: draftGraph });
  assert.ok(undone.revision > edited.revision);
  assert.equal(JSON.stringify(undone.draft.graph), JSON.stringify(first.draft.graph));
  assert.equal(JSON.stringify(undone.draft.pages), originalLegacy);
  assert.equal(undone.active.hash, state.active.hash);
  assert.equal(JSON.stringify(await readPublishedSite(env)), JSON.stringify(state.published));
});

test("custom alias and distinct route error overrides roundtrip without changing active routing", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const route = Object.values(draftGraph.routes).find((item) => item.builtInKey === "about");
  assert.ok(route);
  const missing = draftGraph.errorVariants.not_found;
  const outage = draftGraph.errorVariants.unavailable;
  const denied = draftGraph.errorVariants.denied;
  assert.ok(missing.documentId && outage.documentId && denied.documentId);
  assert.equal(new Set([missing.documentId, outage.documentId, denied.documentId]).size, 3);
  route.aliases = [...route.aliases, "/about-fixture-alias"];
  route.errorDocs = { notFoundId: missing.documentId, unavailableId: outage.documentId, deniedId: denied.documentId };

  const saved = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const stored = (await readSiteState(env))?.state;
  assert.ok(stored?.draft.graph);
  const draft = stored.draft.graph;
  const reloaded = draft.routes[route.id];
  assert.ok(reloaded.aliases.includes("/about-fixture-alias"));
  assert.equal(reloaded.path, route.path);
  assert.deepEqual(reloaded.errorDocs, route.errorDocs);
  assert.deepEqual([
    draft.errorVariants.not_found.httpStatus,
    draft.errorVariants.unavailable.httpStatus,
    draft.errorVariants.denied.httpStatus,
  ], [404, 503, 403]);
  for (const id of [missing.documentId, outage.documentId, denied.documentId]) {
    assert.ok(draft.documents[id]?.rootNodeIds.length);
  }
  assert.equal(stored.revision, saved.revision);
  assert.deepEqual(stored.active, state.active);
  assert.equal(JSON.stringify(await readPublishedSite(env)), JSON.stringify(state.published));
  assert.equal(JSON.stringify(stored.draft.pages), JSON.stringify(state.draft.pages));
});

test("Features tabs and widget publish only scoped fields and rollback preserves pending private edits", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("D1 must not be read"); } } };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const bundle = createDefaultPresentationConfig();
  const baselineGraph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph: baselineGraph }));
  const readPublic = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as {
      source: string; pages: typeof state.published.pages; hero: typeof state.published.hero;
      graph: typeof baselineGraph;
    };
  };
  const widget = "features-widget_showcase-widget";
  const tabs = {
    "features-previews-in_stock": "Fixture stock example",
    "features-previews-sold_out": "Fixture sold example",
    "features-previews-widget": "Fixture tab widget",
  } as const;
  const outsideScope = "features-header";
  const original = await readPublic();
  assert.equal(original.source, "published");
  const edited = structuredClone(baselineGraph);
  edited.documentRevision++;
  const props = edited.documents["doc-features"].nodes;
  props[widget].props.exampleTitle = "Fixture scoped public widget";
  for (const [id, title] of Object.entries(tabs)) props[id].props.exampleTitle = title;
  props[outsideScope].props.exampleTitle = "Fixture unrelated override";
  props["features-previews-widget"].props.outsidePreview = "Fixture never exported";
  const saved = await saveSiteDraft(env, state.revision, { graph: edited });
  assert.deepEqual(await readPublic(), original);

  const { executeDeleteNode } = await import("../graphCommands");
  const removed = executeDeleteNode(edited, { documentId: "doc-features", nodeId: "features-previews-sold_out" });
  assert.ok(removed.ok);
  const savedRemoval = await saveSiteDraft(env, saved.revision, { graph: removed.graph });
  assert.deepEqual(await readPublic(), original);
  const published = await publishSite(env, savedRemoval.revision);
  const active = await readPublic();
  assert.equal(active.graph.documents["doc-features"].nodes[widget].props.exampleTitle, "Fixture scoped public widget");
  const activeNodes = active.graph.documents["doc-features"].nodes;
  assert.equal(activeNodes["features-previews-in_stock"].props.exampleTitle, tabs["features-previews-in_stock"]);
  assert.equal(activeNodes["features-previews-widget"].props.exampleTitle, tabs["features-previews-widget"]);
  assert.equal(activeNodes["features-previews-widget"].props.outsidePreview, undefined);
  assert.equal(activeNodes[outsideScope].props.exampleTitle, undefined);
  assert.equal(activeNodes["features-previews-sold_out"], undefined);
  assert.equal(activeNodes["features-previews"].props.featuresSoldOutPreviewRemoved, true);
  assert.deepEqual(active.pages, original.pages);
  assert.deepEqual(active.hero, original.hero);
  assert.deepEqual(published.published.announcements, state.published.announcements);
  assert.deepEqual(published.published.widgetDefault, state.published.widgetDefault);
  assert.deepEqual(active.graph.documents["doc-home"], original.graph.documents["doc-home"]);

  const pending = structuredClone(edited);
  pending.documentRevision++;
  pending.documents["doc-features"].nodes[widget].props.exampleTitle = "Fixture private edit awaiting review";
  const savedPending = await saveSiteDraft(env, published.revision, { graph: pending });
  assert.deepEqual(await readPublic(), active);
  const restored = await publishSite(env, savedPending.revision, state.active.id);
  const restoredPublic = await readPublic();
  assert.deepEqual(restoredPublic.graph, original.graph);
  assert.deepEqual(restoredPublic.pages, original.pages);
  assert.deepEqual(restoredPublic.hero, original.hero);
  assert.equal(restored.draft.graph?.documents["doc-features"].nodes[widget].props.exampleTitle, "Fixture private edit awaiting review");
  assert.equal(restored.history.some(item => item.id === published.active.id), true);
});

test("Home release-card publication stays scoped and rollback restores the native layout without discarding a draft", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("Home presentation must not read D1"); } } };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { resolveHomeReleasePresentation } = await import("../homeReleasePresentation");
  const { executeDeleteNode } = await import("../graphCommands");
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph }));
  async function readPublic() {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as {
      source: string; graph: typeof graph; pages: typeof state.published.pages;
    };
  }
  const resolve = (result: Awaited<ReturnType<typeof readPublic>>) =>
    resolveHomeReleasePresentation(result.source, result.graph);
  const baseline = await readPublic();
  assert.equal(resolve(baseline)?.copy?.sectionTitle, undefined);
  assert.equal(resolve(baseline)?.limit, undefined);

  const edited = structuredClone(graph);
  edited.documentRevision++;
  const nodes = edited.documents["doc-home"].nodes;
  const section = nodes["home-listings-section"];
  section.props.sectionTitle = "Fixture release heading only";
  section.props.homeReleaseTitleAuthored = true;
  const feed = nodes["home-listings-collection"];
  assert.ok(feed.binding);
  feed.props.homeReleaseCountAuthored = true;
  feed.binding.limit = 2;
  const deletedSummary = executeDeleteNode(edited, {
    documentId: "doc-home", nodeId: "home-listings-card-desc",
  });
  assert.ok(deletedSummary.ok);
  const deletedMetadata = executeDeleteNode(deletedSummary.graph, {
    documentId: "doc-home", nodeId: "home-listings-card-metadata",
  });
  assert.ok(deletedMetadata.ok);
  const deletedPrice = executeDeleteNode(deletedMetadata.graph, {
    documentId: "doc-home", nodeId: "home-listings-card-price",
  });
  assert.ok(deletedPrice.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: deletedPrice.graph });
  assert.deepEqual(await readPublic(), baseline);

  const published = await publishSite(env, saved.revision);
  const current = await readPublic();
  assert.equal(resolve(current)?.copy?.sectionTitle, "Fixture release heading only");
  assert.equal(resolve(current)?.limit, 2);
  assert.deepEqual(resolve(current)?.cardFields, { summary: false, metadata: false, price: false });
  assert.equal(current.graph.documents["doc-home"].nodes["home-listings-card-metadata"], undefined);
  assert.equal(current.graph.documents["doc-home"].nodes["home-listings-card-price"], undefined);
  assert.equal(resolve(current)?.hideCards, undefined);
  assert.deepEqual(current.pages, baseline.pages);
  assert.deepEqual(current.graph.documents["doc-features"], baseline.graph.documents["doc-features"]);

  const deletedTemplate = executeDeleteNode(deletedSummary.graph, {
    documentId: "doc-home", nodeId: "home-listings-item-template",
  });
  assert.ok(deletedTemplate.ok);
  const savedBlank = await saveSiteDraft(env, published.revision, { graph: deletedTemplate.graph });
  assert.deepEqual(await readPublic(), current);
  const publishedBlank = await publishSite(env, savedBlank.revision);
  assert.equal(resolve(await readPublic())?.hideCards, true);

  const pending = structuredClone(deletedSummary.graph);
  pending.documentRevision++;
  pending.documents["doc-home"].nodes["home-listings-section"].props.sectionTitle = "Fixture pending release heading";
  const pendingDraft = await saveSiteDraft(env, publishedBlank.revision, { graph: pending });
  assert.equal(resolve(await readPublic())?.hideCards, true);
  const restored = await publishSite(env, pendingDraft.revision, state.active.id);
  const after = await readPublic();
  assert.deepEqual(after.graph, baseline.graph);
  assert.deepEqual(after.pages, baseline.pages);
  assert.equal(restored.draft.graph?.documents["doc-home"].nodes["home-listings-section"].props.sectionTitle, "Fixture pending release heading");
});

test("History browse and detail publish independently and restore without exposing a saved draft or member price", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("History presentation must not read D1"); } } };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { historyNativeMarker } = await import("../historyNativePresentation");
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph }));
  const readPublic = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as {
      source: string; graph: typeof graph; pages: typeof state.published.pages;
    };
  };
  const baseline = await readPublic();
  const edit = structuredClone(graph);
  edit.documentRevision++;
  const browseId = "doc-history";
  const detailId = "doc-history-detail";
  const browse = edit.documents[browseId].nodes;
  const detail = edit.documents[detailId].nodes;
  Object.assign(browse["history-header"].props, { text: "Fixture public history header", [historyNativeMarker("text")]: true });
  Object.assign(detail["history-detail-back"].props, { label: "Fixture vehicle back label", [historyNativeMarker("label")]: true });
  Object.assign(detail["history-detail-member-price"].props, { label: "Fixture private price label", [historyNativeMarker("label")]: true });
  const saved = await saveSiteDraft(env, state.revision, { graph: edit });
  assert.deepEqual(await readPublic(), baseline);
  const published = await publishSite(env, saved.revision);
  const active = await readPublic();
  assert.equal(active.graph.documents[browseId].nodes["history-header"].props[historyNativeMarker("text")], true);
  assert.equal(active.graph.documents[browseId].nodes["history-header"].props.text, "Fixture public history header");
  assert.equal(active.graph.documents[detailId].nodes["history-detail-back"].props[historyNativeMarker("label")], true);
  assert.equal(active.graph.documents[detailId].nodes["history-detail-back"].props.label, "Fixture vehicle back label");
  assert.equal(active.graph.documents[detailId].nodes["history-detail-member-price"], undefined);
  assert.deepEqual(active.graph.documents["doc-home"], baseline.graph.documents["doc-home"]);
  assert.deepEqual(active.graph.documents["doc-features"], baseline.graph.documents["doc-features"]);
  assert.deepEqual(active.pages, baseline.pages);
  const pending = structuredClone(edit);
  pending.documentRevision++;
  pending.documents[browseId].nodes["history-header"].props.text = "Fixture newer private text";
  const savedPending = await saveSiteDraft(env, published.revision, { graph: pending });
  assert.deepEqual(await readPublic(), active);
  const restored = await publishSite(env, savedPending.revision, state.active.id);
  const rolledBack = await readPublic();
  assert.deepEqual(rolledBack.graph, baseline.graph);
  assert.deepEqual(rolledBack.pages, baseline.pages);
  assert.equal(restored.draft.graph?.documents[browseId].nodes["history-header"].props.text, "Fixture newer private text");
});

test("shared public chrome publishes scoped layout and link copy, with native destinations and independent rollback", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("Public chrome must not read D1"); } } };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { resolveNativePublicShell } = await import("../nativePublicShell");
  const { applyStudioShellEdit } = await import("../../web/features/admin/StudioShellControls");
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph }));
  const getView = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    const result = await response!.json() as {
      source: string; graph: typeof graph; pages: typeof state.published.pages;
    };
    return { result, shell: resolveNativePublicShell(result.source, result.graph, result.pages.site.navigation) };
  };
  const baseline = await getView();
  assert.equal(baseline.shell.mobile, undefined);
  const next = structuredClone(graph);
  const id = "shell-public";
  const navbar = "shell-public-navbar";
  const footer = "shell-public-footer";
  let authored = applyStudioShellEdit(next.shells[id], { type: "mobile", value: "drawer" });
  authored = applyStudioShellEdit(authored, { type: "width", value: "full" });
  const headerHome = (authored.nodes[navbar].props.links as Array<{id:string;label:string}>).find(row => row.id === "home");
  const footerHistory = (authored.nodes[footer].props.links as Array<{id:string;label:string}>).find(row => row.id === "history");
  assert.ok(headerHome && footerHistory);
  authored = applyStudioShellEdit(authored, { type: "link-label", nodeId: navbar, property: "links", linkId: "home", expectedLabel: headerHome.label, label: "Fixture home header" });
  authored = applyStudioShellEdit(authored, { type: "link-label", nodeId: footer, property: "links", linkId: "history", expectedLabel: footerHistory.label, label: "Fixture archive footer" });
  next.shells[id] = authored;
  next.documentRevision++;
  const saved = await saveSiteDraft(env, state.revision, { graph: next });
  assert.deepEqual(await getView(), baseline);
  const published = await publishSite(env, saved.revision);
  const publicView = await getView();
  assert.equal(publicView.shell.mobile, "drawer");
  assert.equal(publicView.shell.width, "full");
  assert.equal(publicView.shell.headerLinks.find(item => item.id === "home")?.label, "Fixture home header");
  assert.equal(publicView.shell.footerLinks.find(item => item.id === "history")?.label, "Fixture archive footer");
  for (const collection of [publicView.shell.headerLinks, publicView.shell.mobileLinks, publicView.shell.footerLinks]) {
    assert.deepEqual(collection.map(({ id, url, audience, action, placements }) => ({ id, url, audience, action, placements })),
      baseline.result.pages.site.navigation.map(({ id, url, audience, action, placements }) => ({ id, url, audience, action, placements })));
  }
  assert.deepEqual(publicView.result.pages, baseline.result.pages);
  const pending = structuredClone(next);
  pending.documentRevision++;
  pending.shells[id].maxWidth = "wide";
  const savedPending = await saveSiteDraft(env, published.revision, { graph: pending });
  assert.deepEqual(await getView(), publicView);
  const rolledBack = await publishSite(env, savedPending.revision, state.active.id);
  const restored = await getView();
  assert.deepEqual(restored.shell, baseline.shell);
  assert.deepEqual(restored.result.graph, baseline.result.graph);
  assert.deepEqual(restored.result.pages, baseline.result.pages);
  assert.ok(rolledBack.published.version > published.published.version);
  assert.equal(rolledBack.draft.graph?.shells[id].maxWidth, "wide");
});

test("editorial layout commands leave policy copy locked and roll back independently of newer saved edits", async () => {
  const { bucket } = storage();
  const env = { MEDIA_BUCKET: bucket, DB: { prepare() { throw new Error("Public editorial layout must not read D1"); } } };
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { resolveNativeEditorialLayout } = await import("../nativeEditorialLayout");
  const { executeSetNativeEditorialLayout, executeUpdateNode } = await import("../graphCommands");
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph }));
  const readPublic = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph: typeof graph; pages: typeof state.published.pages };
  };
  const baseline = await readPublic();
  const terms = graph.documents["doc-terms"].nodes["terms-header"];
  assert.equal(terms.locked, true);
  assert.equal(executeUpdateNode(graph, { documentId: "doc-terms", nodeId: terms.id, patchProps: { text: "Unapproved rewrite" } }).ok, false);
  assert.equal(executeSetNativeEditorialLayout(graph, { documentId: "doc-terms", field: "width", value: "100vw" }).ok, false);
  assert.equal(executeSetNativeEditorialLayout(graph, { documentId: "doc-home", field: "width", value: "wide" }).ok, false);
  const edit = executeSetNativeEditorialLayout(graph, { documentId: "doc-terms", field: "width", value: "wide" });
  assert.ok(edit.ok && edit.historyEntry);
  const authored = edit.graph.documents["doc-terms"].nodes[terms.id];
  assert.equal(authored.locked, true);
  assert.deepEqual(authored.props, { ...terms.props, nativeEditorialLayout: { width: "wide" } });
  assert.deepEqual(edit.historyEntry.beforeGraph, graph);
  const reset = executeSetNativeEditorialLayout(edit.graph, { documentId: "doc-terms", field: "width", value: null });
  assert.ok(reset.ok);
  assert.deepEqual(reset.graph.documents["doc-terms"].nodes[terms.id].props, terms.props);
  const scope = executeSetNativeEditorialLayout(edit.graph, { documentId: "doc-about", field: "spacing", value: "compact" });
  assert.ok(scope.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: scope.graph });
  assert.deepEqual(await readPublic(), baseline);
  const published = await publishSite(env, saved.revision);
  const active = await readPublic();
  assert.deepEqual(resolveNativeEditorialLayout(active.source, active.graph, "terms"), { width: "wide" });
  assert.deepEqual(resolveNativeEditorialLayout(active.source, active.graph, "about"), { spacing: "compact" });
  assert.equal(resolveNativeEditorialLayout(active.source, active.graph, "privacy"), undefined);
  assert.deepEqual(active.pages, baseline.pages);
  const pending = executeSetNativeEditorialLayout(scope.graph, { documentId: "doc-privacy", field: "surface", value: "subtle" });
  assert.ok(pending.ok);
  const savedPending = await saveSiteDraft(env, published.revision, { graph: pending.graph });
  assert.deepEqual(await readPublic(), active);
  const restored = await publishSite(env, savedPending.revision, state.active.id);
  const current = await readPublic();
  assert.deepEqual(current.graph, baseline.graph);
  assert.deepEqual(current.pages, baseline.pages);
  assert.deepEqual(restored.draft.graph?.documents["doc-privacy"].nodes["privacy-header"].props.nativeEditorialLayout, { surface: "subtle" });
});

test("native error appearance stays scoped and public only after publish and rolls back without dropping a draft", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { resolveNativeErrorLayout, nativeErrorLayoutVariants } = await import("../nativeErrorLayout");
  const { executeSetNativeErrorLayout } = await import("../graphCommands");
  const { resolveDocumentHttpPolicy } = await import("../routePolicy");
  const readPublic = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages };
  };
  const baseline = await readPublic();
  const kind = "not_found";
  const { documentId, nodeId } = nativeErrorLayoutVariants[kind];
  const anchor = draftGraph.documents[documentId].nodes[nodeId];
  assert.equal(executeSetNativeErrorLayout(draftGraph, { kind, documentId: "doc-about", field: "width", value: "wide" }).ok, false);
  assert.equal(executeSetNativeErrorLayout(draftGraph, { kind, documentId, field: "width", value: "100vw" }).ok, false);
  const edit = executeSetNativeErrorLayout(draftGraph, { kind, documentId, field: "width", value: "wide" });
  assert.ok(edit.ok && edit.historyEntry);
  assert.deepEqual(edit.historyEntry.beforeGraph, draftGraph);
  assert.deepEqual(edit.graph.errorVariants, draftGraph.errorVariants);
  assert.deepEqual(edit.graph.routes, draftGraph.routes);
  assert.deepEqual(edit.graph.documents[documentId].nodes[nodeId].props, { ...anchor.props, nativeErrorLayout: { width: "wide" } });
  const reset = executeSetNativeErrorLayout(edit.graph, { kind, documentId, field: "width", value: null });
  assert.ok(reset.ok);
  assert.deepEqual(reset.graph.documents[documentId].nodes[nodeId].props, anchor.props);

  const saved = await saveSiteDraft(env, state.revision, { graph: edit.graph });
  assert.deepEqual(await readPublic(), baseline);
  const published = await publishSite(env, saved.revision);
  const active = await readPublic();
  assert.deepEqual(resolveNativeErrorLayout(active.source, active.graph, kind), { width: "wide" });
  assert.equal(resolveNativeErrorLayout(active.source, active.graph, "denied"), undefined);
  assert.equal(resolveNativeErrorLayout(active.source, active.graph, "unavailable"), undefined);
  assert.deepEqual(active.pages, baseline.pages);
  const beforePolicy = { graph: draftGraph };
  const afterPolicy = { graph: edit.graph };
  for (const path of ["/_errors/403", "/_errors/404", "/_errors/503", "/no-such-page", "/admin/pages"]) {
    assert.deepEqual(resolveDocumentHttpPolicy(path, afterPolicy), resolveDocumentHttpPolicy(path, beforePolicy));
  }

  const pending = executeSetNativeErrorLayout(edit.graph, { kind: "denied", documentId: nativeErrorLayoutVariants.denied.documentId,
    field: "surface", value: "subtle" });
  assert.ok(pending.ok);
  const savedPending = await saveSiteDraft(env, published.revision, { graph: pending.graph });
  assert.deepEqual(await readPublic(), active);
  const restored = await publishSite(env, savedPending.revision, state.active.id);
  const current = await readPublic();
  assert.deepEqual(current.graph, baseline.graph);
  assert.deepEqual(current.pages, baseline.pages);
  assert.deepEqual(resolveNativeErrorLayout("published", restored.draft.graph, "denied"), { surface: "subtle" });
});

test("native Home hero, monitoring, and cards publish only explicit settings and roll back together", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeSetNativeHomePresentation, executeSetNativeHomeMonitoringInstances } = await import("../graphCommands");
  const { resolveNativeHomePresentation } = await import("../nativeHomePresentation");
  const { resolveHomeReleasePresentation } = await import("../homeReleasePresentation");
  const wrong = executeSetNativeHomePresentation(draftGraph, { group: "monitoring", field: "intervalMs", value: 30 });
  assert.equal(wrong.ok, false);
  assert.equal(executeSetNativeHomePresentation(draftGraph, { group: "hero", field: "gradientStart", value: "url(/a)" }).ok, false);
  assert.equal(executeSetNativeHomePresentation(draftGraph, { group: "cards", field: "homeReleaseMediaFit", value: "stretch" }).ok, false);
  const hero = executeSetNativeHomePresentation(draftGraph, { group: "hero", field: "fontSizePreset", value: "display" });
  assert.ok(hero.ok && hero.historyEntry);
  assert.deepEqual(hero.historyEntry.beforeGraph, draftGraph);
  const monitoring = executeSetNativeHomePresentation(hero.graph, { group: "monitoring", field: "scheduledLabel", value: "Fixture next check" });
  assert.ok(monitoring.ok);
  const cards = executeSetNativeHomePresentation(monitoring.graph, { group: "cards", field: "homeReleaseMediaFit", value: "contain" });
  assert.ok(cards.ok);
  assert.deepEqual(cards.graph.routes, draftGraph.routes);
  const cleared = executeSetNativeHomePresentation(cards.graph, { group: "cards", field: "homeReleaseMediaFit", value: null });
  assert.ok(cleared.ok);
  assert.deepEqual(resolveHomeReleasePresentation("published", cleared.graph)?.cardStyle, undefined);
  const { defaultMonitoringInstances } = await import("../nativeMonitoring");
  const [schedule, status] = defaultMonitoringInstances();
  const instances = [
    { ...schedule, placement: "afterListings" as const, timeZone: "UTC" as const },
    { ...status, showLastVerified: false },
  ];
  const placed = executeSetNativeHomeMonitoringInstances(cards.graph, { instances });
  assert.ok(placed.ok && placed.historyEntry);
  assert.deepEqual(placed.historyEntry.beforeGraph, cards.graph);
  const count = executeSetNativeHomePresentation(placed.graph, { group: "cards", field: "homeReleaseCount", value: 6 });
  assert.ok(count.ok);
  const badge = executeSetNativeHomePresentation(count.graph, { group: "cards", field: "homeReleaseBadgePlacement", value: "after-title" });
  assert.ok(badge.ok);
  assert.equal(badge.graph.documents["doc-home"].nodes["home-listings-card-badge"].slotName, "availability-after-title");
  assert.equal(badge.graph.documents["doc-home"].nodes["home-listings-item-template"].props.homeReleaseBadgePlacement, undefined);
  const saved = await saveSiteDraft(env, state.revision, { graph: badge.graph });

  const reloaded = await readSiteState(env);
  assert.equal(reloaded?.state.draft.graph?.documents["doc-home"].nodes["home-listings-card-badge"].slotName, "availability-after-title");

  const publicRead = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages; hero: typeof state.published.hero };
  };
  const before = await publicRead();
  assert.equal(resolveNativeHomePresentation(before.source, before.graph), undefined);
  assert.equal(resolveHomeReleasePresentation(before.source, before.graph)?.cardStyle, undefined);
  assert.equal(resolveHomeReleasePresentation(before.source, before.graph)?.cardSlots?.badge, undefined);
  const activated = await publishSite(env, saved.revision);
  const after = await publicRead();
  assert.deepEqual(resolveNativeHomePresentation(after.source, after.graph), {
    hero: {fontSizePreset:"display"}, monitoring: {scheduledLabel:"Fixture next check", instances},
  });
  const publishedRelease = resolveHomeReleasePresentation(after.source, after.graph);
  assert.deepEqual(publishedRelease?.cardStyle, {mediaFit:"contain"});
  assert.deepEqual(publishedRelease?.cardSlots, {badge:"after-title"});
  assert.equal(publishedRelease?.limit, 6);
  assert.deepEqual(after.pages, before.pages);
  assert.deepEqual(after.hero, before.hero);
  const newerBadge = executeSetNativeHomePresentation(badge.graph, { group: "cards", field: "homeReleaseBadgePlacement", value: "hidden" });
  assert.ok(newerBadge.ok);
  const newer = await saveSiteDraft(env, activated.revision, { graph: newerBadge.graph });
  assert.deepEqual((await publicRead()).graph, after.graph);
  await publishSite(env, newer.revision, state.active.id);
  assert.deepEqual((await publicRead()).graph, before.graph);
  const stillPrivate = (await readSiteState(env))?.state.draft.graph;
  assert.equal(stillPrivate?.documents["doc-home"].nodes["home-listings-card-badge"].slotName, "availability-hidden");
  assert.equal(resolveHomeReleasePresentation("published", stillPrivate)?.cardSlots?.badge, "hidden");
});

test("Features appearance remains private until publication, preserves core content, and rolls back", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeSetNativeFeaturesAppearance: edit } = await import("../graphCommands");
  const { resolveNativeFeaturesPresentation: resolve } = await import("../nativeFeaturesPresentation");

  assert.equal(edit(draftGraph, { section: "metadata_demo", field: "surface", value: "url(/hidden)" }).ok, false);
  const width = edit(draftGraph, { section: "metadata_demo", field: "width", value: "narrow" });
  assert.ok(width.ok && width.historyEntry);
  assert.deepEqual(width.historyEntry.beforeGraph, draftGraph);
  const spacing = edit(width.graph, { section: "galleries", field: "spacing", value: "spacious" });
  assert.ok(spacing.ok);
  assert.deepEqual(spacing.graph.routes, draftGraph.routes);
  assert.deepEqual(spacing.graph.documents["doc-features"].rootNodeIds, draftGraph.documents["doc-features"].rootNodeIds);
  assert.deepEqual(resolve("published", edit(spacing.graph, { section: "metadata_demo", field: "width", value: null }).graph),
    { galleries: { spacing: "spacious" } });
  const saved = await saveSiteDraft(env, state.revision, { graph: spacing.graph });
  const publicRead = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages; hero: typeof state.published.hero };
  };
  const before = await publicRead();
  assert.equal(resolve(before.source, before.graph), undefined);
  const activated = await publishSite(env, saved.revision);
  const after = await publicRead();
  assert.deepEqual(resolve(after.source, after.graph), { metadata_demo: { width: "narrow" }, galleries: { spacing: "spacious" } });
  assert.deepEqual(after.pages, before.pages);
  assert.deepEqual(after.hero, before.hero);
  await publishSite(env, activated.revision, state.active.id);
  const restored = await publicRead();
  assert.deepEqual(restored.graph, before.graph);
  assert.deepEqual(restored.pages, before.pages);
  assert.deepEqual(restored.hero, before.hero);
  assert.equal(restored.source, before.source);
});

test("public metadata never brings back a legacy page shadowed by a hidden graph route", async () => {
  const { publicSiteView, projectPublicSite } = await import("../../publicSitePublication");
  const { migratePresentationToGraph } = await import("../graphMigration");
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.site.customPages = ["allowed", "legacy-only", "disabled", "restricted", "ambiguous"].map(slug => ({
    id: slug, slug, enabled: true, title: "Fixture " + slug, description: "Fixture body " + slug, sections: [],
  }));
  const graph = migratePresentationToGraph(bundle);
  delete graph.routes["route-custom-legacy-only"];
  graph.routes["route-custom-restricted"].minAudience = "member";
  graph.routes["route-custom-disabled"].enabled = false;
  graph.routes["route-custom-ambiguous-twin"] = {
    ...graph.routes["route-custom-ambiguous"], id: "route-custom-ambiguous-twin", path: "/PAGES/ambiguous/",
  };
  const original = projectPublicSite({ ...bundle, graph });
  const baseCopy = JSON.stringify(original.pages.site.customPages);
  const view = publicSiteView(original);
  assert.deepEqual(view.pages.site.customPages.map(page => page.slug), ["allowed", "legacy-only"]);
  assert.equal(JSON.stringify(original.pages.site.customPages), baseCopy);
  assert.equal(JSON.stringify(view).includes("Fixture body restricted"), false);
  assert.equal(JSON.stringify(view).includes("Fixture body disabled"), false);
  assert.deepEqual(publicSiteView(projectPublicSite(bundle)).pages.site.customPages, bundle.pages!.site.customPages);
});

test("public presentation and legacy status agree on active custom-page visibility", async () => {
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { bucket } = storage();
  const db = createLocalD1();
  try {
    const env = { DB: db, MEDIA_BUCKET: bucket };
    const bundle = createDefaultPresentationConfig();
    bundle.pages!.site.customPages = ["visible", "hidden"].map(slug => ({
      id: slug, slug, enabled: true, title: "Custom " + slug, description: "Body " + slug, sections: [],
    }));
    const graph = migratePresentationToGraph(bundle);
    graph.routes["route-custom-hidden"].enabled = false;
    await ensureSiteState(env, async () => ({ ...bundle, graph }));
    for (const path of ["/api/public/presentation", "/api/public/status"]) {
      const url = new URL("https://example.test" + path);
      const response = await handleApiRequest(new Request(url), env, url);
      assert.equal(response?.status, 200);
      const body = await response!.json() as { pages: { site: { customPages: { slug: string }[] } } };
      assert.deepEqual(body.pages.site.customPages.map(page => page.slug), ["visible"]);
    }
  } finally {
    db.close();
  }
});

test("minimum error shell stays chrome-free without repairing a legacy orphan into visible content", async () => {
  const { projectPublicSite, publicSiteView } = await import("../../publicSitePublication");
  const { migratePresentationToGraph } = await import("../graphMigration");
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const shell = graph.shells["shell-minimal"];
  assert.equal(shell.kind, "minimal");
  assert.deepEqual(shell.headerNodeIds, []);
  assert.deepEqual(shell.footerNodeIds, []);
  assert.deepEqual(shell.nodes, {});
  const nativeRoutes = Object.values(graph.routes).filter(route => route.builtInKey?.startsWith("error_"));
  assert.equal(nativeRoutes.length, 3);
  assert.ok(nativeRoutes.every(route => route.shellId === "shell-minimal"));
  const legacy = structuredClone(graph);
  legacy.shells["shell-minimal"].footerNodeIds = ["shell-public-footer"];
  legacy.shells["shell-minimal"].nodes["shell-minimal-footer"] = structuredClone(
    legacy.shells["shell-public"].nodes["shell-public-footer"],
  );
  const next = publicSiteView(projectPublicSite({ ...bundle, graph })).graph;
  const old = publicSiteView(projectPublicSite({ ...bundle, graph: legacy })).graph;
  assert.deepEqual(next?.shells["shell-minimal"], old?.shells["shell-minimal"]);
  assert.deepEqual(next?.errorVariants, old?.errorVariants);
  assert.deepEqual(legacy.shells["shell-minimal"].footerNodeIds, ["shell-public-footer"]);
});

test("publication review recognizes a real Home badge move without treating legacy storage as visual change", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeMoveNode } = await import("../graphCommands");
  const { reviewPublicationGraphImpact } = await import("../../publicSitePublication");
  const anchored = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, anchored.revision);
  const moved = executeMoveNode(draftGraph, { documentId: "doc-home", nodeId: "home-listings-card-badge",
    targetParentId: "home-listings-item-template", targetSlotName: "availability-after-title", targetIndex: 0 });
  assert.ok(moved.ok);
  const pending = await saveSiteDraft(env, baseline.revision, { graph: moved.graph });
  const home = reviewPublicationGraphImpact(pending)?.routes.find(route => route.path === "/");
  assert.equal(home?.projectedChanges, 1);
  assert.equal(home?.unverifiedChanges, 0);

  const legacy = structuredClone(draftGraph);
  legacy.documents["doc-home"].nodes["home-listings-item-template"].props.homeReleaseBadgePlacement = "after-title";
  const older = await saveSiteDraft(env, pending.revision, { graph: legacy });
  const legacyActive = await publishSite(env, older.revision);
  const equivalent = await saveSiteDraft(env, legacyActive.revision, { graph: moved.graph });
  const same = reviewPublicationGraphImpact(equivalent)?.routes.find(route => route.path === "/");
  assert.equal(same, undefined);
  const actualMove = executeMoveNode(legacy, { documentId: "doc-home", nodeId: "home-listings-card-badge",
    targetParentId: "home-listings-item-template", targetSlotName: "availability-before-title", targetIndex: 0 });
  assert.ok(actualMove.ok);
  const liveChange = await saveSiteDraft(env, equivalent.revision, { graph: actualMove.graph });
  const changed = reviewPublicationGraphImpact(liveChange)?.routes.find(route => route.path === "/");
  assert.equal(changed?.projectedChanges, 1);
  assert.equal(changed?.nonPublishedChanges, 0);
  assert.equal(changed?.unverifiedChanges, 0);
});

test("Home monitoring nodes survive save and activation without changing copy or losing a newer draft on rollback", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeMoveNode, executeSetNativeHomeMonitoringInstances } = await import("../graphCommands");
  const { resolveNativeHomeMonitoring } = await import("../nativeHomePresentation");
  const { defaultMonitoringInstances } = await import("../nativeMonitoring");
  const { homeMonitoringNodeId } = await import("../homeMonitoringNodes");
  const anchored = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, anchored.revision);
  const publicRead = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { graph: typeof draftGraph; pages: object };
  };
  const original = await publicRead();
  const instances = defaultMonitoringInstances();
  const authored = executeSetNativeHomeMonitoringInstances(draftGraph, { instances });
  assert.equal(authored.ok, true);
  const id = homeMonitoringNodeId(instances[0].id);
  const moved = executeMoveNode(authored.graph, { documentId: "doc-home", nodeId: id,
    targetParentId: "home-telemetry", targetSlotName: "afterListings", targetIndex: 0 });
  assert.equal(moved.ok, true, moved.error ?? "monitoring move failed");
  const saved = await saveSiteDraft(env, baseline.revision, { graph: moved.graph });
  const reopened = await readSiteState(env);
  assert.equal(reopened?.state.draft.graph?.documents["doc-home"].nodes[id].slotName, "afterListings");
  assert.deepEqual(await publicRead(), original);
  const activated = await publishSite(env, saved.revision);
  const published = await publicRead();
  assert.equal(resolveNativeHomeMonitoring(published.graph)?.instances?.find(card => card.id === instances[0].id)?.placement, "afterListings");
  assert.deepEqual(published.pages, original.pages);
  const removed = executeSetNativeHomeMonitoringInstances(moved.graph, { instances: [] });
  assert.equal(removed.ok, true);
  const newer = await saveSiteDraft(env, activated.revision, { graph: removed.graph });
  await publishSite(env, newer.revision, baseline.active.id);
  const restored = await publicRead();
  assert.deepEqual(restored.graph, original.graph);
  assert.deepEqual(restored.pages, original.pages);
  assert.deepEqual(resolveNativeHomeMonitoring((await readSiteState(env))?.state.draft.graph)?.instances, []);
});

test("Home empty archive copy publishes only after activation and rolls back without losing the next draft", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeUpdateNode } = await import("../graphCommands");
  const { resolveHomeReleasePresentation } = await import("../homeReleasePresentation");
  const { reviewPublicationGraphImpact } = await import("../../publicSitePublication");
  const seed = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, seed.revision);
  const read = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages };
  };
  const before = await read();
  const explicit = executeUpdateNode(draftGraph, {
    documentId: "doc-home", nodeId: "home-listings-section",
    patchProps: {
      archiveEmptyTitle: "Fixture: a quiet archive", archiveEmptyDescription: "Fixture: no releases to show.",
      homeReleaseEmptyTitleAuthored: true, homeReleaseEmptyDescriptionAuthored: true,
    },
  });
  assert.ok(explicit.ok);
  const staged = await saveSiteDraft(env, baseline.revision, { graph: explicit.graph });
  const impact = reviewPublicationGraphImpact(staged)?.routes.find(route => route.path === "/");
  assert.equal(impact?.projectedChanges, 4); // Two copy values and their two explicit authoring markers.
  assert.equal(impact?.nonPublishedChanges, 0);
  assert.equal(impact?.unverifiedChanges, 0);
  assert.deepEqual(await read(), before);

  const active = await publishSite(env, staged.revision);
  const after = await read();
  assert.deepEqual(resolveHomeReleasePresentation(after.source, after.graph)?.copy, {
    archiveEmptyTitle: "Fixture: a quiet archive", archiveEmptyDescription: "Fixture: no releases to show.",
  });
  assert.deepEqual(after.pages, before.pages);
  const nextEdit = executeUpdateNode(explicit.graph, {
    documentId: "doc-home", nodeId: "home-listings-section",
    patchProps: { archiveEmptyTitle: "Fixture: the next draft" },
  });
  assert.ok(nextEdit.ok);
  const newer = await saveSiteDraft(env, active.revision, { graph: nextEdit.graph });
  await publishSite(env, newer.revision, baseline.active.id);
  const rolledBack = await read();
  assert.deepEqual(rolledBack.graph, before.graph);
  assert.deepEqual(rolledBack.pages, before.pages);
  assert.equal((await readSiteState(env))?.state.draft.graph?.documents["doc-home"].nodes["home-listings-section"].props.archiveEmptyTitle,
    "Fixture: the next draft");
});
test("publication review distinguishes equivalent Home monitoring adoption from a visible move", async () => {
  const { state, env, draftGraph } = await graphFixture(true);
  const { executeAdoptNativeHomeMonitoringDefaults, executeMoveNode, executeSetNativeHomeMonitoringInstances } = await import("../graphCommands");
  const { publicSiteView, reviewPublicationGraphImpact } = await import("../../publicSitePublication");
  const seed = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, seed.revision);
  const adoption = executeAdoptNativeHomeMonitoringDefaults(draftGraph, {});
  assert.equal(adoption.ok, true);
  const staged = await saveSiteDraft(env, baseline.revision, { graph: adoption.graph });
  assert.deepEqual(reviewPublicationGraphImpact(staged)?.routes, []);
  const initialPublic = publicSiteView(baseline.published);
  const published = await publishSite(env, staged.revision);
  assert.deepEqual(publicSiteView(published.published).graph?.documents["doc-home"].nodes,
    initialPublic.graph?.documents["doc-home"].nodes);
  const moved = executeMoveNode(adoption.graph, { documentId: "doc-home", nodeId: "home-monitoring-card--home-scheduled-store-check",
    targetParentId: "home-telemetry", targetSlotName: "afterListings", targetIndex: 0 });
  assert.equal(moved.ok, true);
  const moveDraft = await saveSiteDraft(env, published.revision, { graph: moved.graph });
  const home = reviewPublicationGraphImpact(moveDraft)?.routes.find(route => route.path === "/");
  assert.deepEqual([home?.projectedChanges, home?.nonPublishedChanges, home?.unverifiedChanges], [1,0,0]);
  const movedActive = await publishSite(env, moveDraft.revision);
  const explicit = executeSetNativeHomeMonitoringInstances(moved.graph, { instances: [
    { id: "home-store-monitoring", kind: "status", placement: "telemetry" },
    { id: "home-scheduled-store-check", kind: "schedule", placement: "afterListings" },
  ] });
  assert.equal(explicit.ok, true);
  const reordered = await saveSiteDraft(env, movedActive.revision, { graph: explicit.graph });
  assert.deepEqual(reviewPublicationGraphImpact(reordered)?.routes, []);
});

test("native footer impact counts only independently verified consumers, retaining unknowns", async () => {
  const { bucket } = storage();
  const { migratePresentationToGraph } = await import("../graphMigration");
  const { reviewPublicationGraphImpact } = await import("../../publicSitePublication");
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  bundle.pages.site.navigation = [
    { id: "fixture-link", label: "Example", url: "/about", enabled: true, audience: "everyone", icon: "none", placements: ["footer", "header"], group: "default" },
    { id: "protected", label: "Protected", url: "/dashboard", enabled: true, audience: "everyone", icon: "none", placements: ["footer"], group: "default" },
  ];
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState({ MEDIA_BUCKET: bucket }, async () => ({ ...bundle, graph }));
  function review(ids: string[], mutate?: (draft: typeof graph) => void) {
    const draft = structuredClone(graph);
    draft.shells["shell-public"].nodes["shell-public-footer"].props.publicShellFooterHidden = ids;
    mutate?.(draft);
    return reviewPublicationGraphImpact({ ...state, draft: { ...state.draft, graph: draft } })!.routes;
  }
  assert.deepEqual(review(["fixture-link"]).filter(row => row.routeId !== "shared").map(row => [row.path, row.projectedChanges, row.unverifiedChanges]), [
    ["/", 1, 0], ["/features", 1, 0], ["/about", 1, 0],
  ]);
  assert.deepEqual(review(["fixture-link"]).find(row => row.routeId === "shared")?.examples, ["Other public footer consumers"]);
  assert.ok(review(["fixture-link"]).find(row => row.routeId === "route-home")?.examples.includes("Shared footer link visibility"));
  assert.deepEqual(review([]), []);
  assert.deepEqual(review(["protected"]), []);
  const mixed = review(["fixture-link"], draft => { draft.shells["shell-minimal"].name = "Changed"; });
  assert.equal(mixed.filter(row => row.projectedChanges === 1).length, 3);
  assert.deepEqual(mixed.find(row => row.routeId === "shared")?.examples, ["Other public footer consumers", "shells"]);
  const nonNative = review(["fixture-link"], draft => { draft.routes["route-about"].shellId = "shell-minimal"; });
  assert.equal(nonNative.find(row => row.routeId === "route-about")?.projectedChanges, 0);
  const malformed = review(["fixture-link","fixture-link"]);
  assert.equal(malformed.filter(row => row.projectedChanges).length, 0);
  assert.deepEqual(malformed.find(row => row.routeId === "shared")?.examples, ["shells"]);
});
test("native History card slot edits remain private until publication and roll back without affecting site copy", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeUpdateNode } = await import("../graphCommands");
  const { HISTORY_BROWSE_DOC, HISTORY_BROWSE_CARD_TEMPLATE, historyNativeMarker, resolveHistoryNativePresentation } = await import("../historyNativePresentation");
  const { publicSiteView } = await import("../../publicSitePublication");
  const original = publicSiteView(state.published);
  const edit = executeUpdateNode(draftGraph, {
    documentId: HISTORY_BROWSE_DOC, nodeId: HISTORY_BROWSE_CARD_TEMPLATE,
    patchProps: { historyCardBadgePlacement: "after-title", [historyNativeMarker("historyCardBadgePlacement")]: true },
  });
  assert.ok(edit.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: edit.graph });
  assert.deepEqual(publicSiteView((await readPublishedSite(env))!), original);
  const published = await publishSite(env, saved.revision);
  const next = publicSiteView(published.published);
  assert.equal(resolveHistoryNativePresentation("published", next.graph).cardSlots?.badge, "after-title");
  assert.deepEqual(next.pages, original.pages);
  const restored = await publishSite(env, published.revision, state.active.id);
  const old = publicSiteView(restored.published);
  assert.deepEqual(old.graph, original.graph);
  assert.deepEqual(old.pages, original.pages);
});

test("native History canvas field uses the same search copy before and after explicit publication", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { executeUpdateNode } = await import("../graphCommands");
  const { HISTORY_BROWSE_DOC, historyNativeMarker, resolveHistoryNativePresentation } = await import("../historyNativePresentation");
  const { projectVisitorGraph } = await import("../publicGraphProjection");
  const { reviewPublicationGraphImpact } = await import("../../publicSitePublication");
  const field = "searchPlaceholder";
  const nodeId = "history-filter-bar";
  const read = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const response = await handleApiRequest(new Request(url), env, url);
    assert.equal(response?.status, 200);
    return await response!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages };
  };
  const seed = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, seed.revision);
  const original = await read();
  const edit = executeUpdateNode(draftGraph, { documentId: HISTORY_BROWSE_DOC, nodeId,
    patchProps: { [field]: "Fixture: search by title", [historyNativeMarker(field)]: true },
  });
  assert.ok(edit.ok);
  const preview = resolveHistoryNativePresentation("published", projectVisitorGraph(edit.graph, original.pages.home));
  assert.equal(preview.browse(nodeId, field), "Fixture: search by title");
  const saved = await saveSiteDraft(env, baseline.revision, { graph: edit.graph });
  assert.deepEqual(await read(), original);
  const impact = reviewPublicationGraphImpact(saved)?.routes.find(route => route.path === "/history");
  assert.ok(impact && impact.projectedChanges > 0);
  assert.equal(impact.unverifiedChanges, 0);
  const activated = await publishSite(env, saved.revision);
  const after = await read();
  assert.equal(resolveHistoryNativePresentation(after.source, after.graph).browse(nodeId, field), preview.browse(nodeId, field));
  assert.deepEqual(after.pages, original.pages);
  await publishSite(env, activated.revision, baseline.active.id);
  const restored = await read();
  assert.deepEqual(restored.graph, original.graph);
  assert.deepEqual(restored.pages, original.pages);
});
test("native History gallery art direction stays private until activation and rolls back without changing content", async () => {
  const { state, env, draftGraph } = await graphFixture();
  const { HISTORY_DETAIL_DOC, resolveHistoryNativePresentation } = await import("../historyNativePresentation");
  const { executeUpdateNode } = await import("../graphCommands");
  const read = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const res = await handleApiRequest(new Request(url), env, url);
    assert.equal(res?.status, 200);
    return await res!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages };
  };
  const appearance = (view: Awaited<ReturnType<typeof read>>) =>
    resolveHistoryNativePresentation(view.source, view.graph).galleryStyle;
  const before = await read();
  const edit = executeUpdateNode(draftGraph, { documentId: HISTORY_DETAIL_DOC, nodeId: "history-detail-gallery", patchProps: {
    historyGalleryFit: "contain", historyNative_historyGalleryFit: true,
    historyGalleryFocus: "top", historyNative_historyGalleryFocus: true,
    historyThumbnailFit: "contain", historyNative_historyThumbnailFit: true,
  } });
  assert.ok(edit.ok && edit.historyEntry);
  const draft = await saveSiteDraft(env, state.revision, { graph: edit.graph });
  assert.deepEqual(appearance(await read()), appearance(before));
  const published = await publishSite(env, draft.revision);
  const after = await read();
  assert.deepEqual(appearance(after), { containImage: true, imagePosition: "50% 0%", containThumbnail: true });
  assert.deepEqual(after.pages, before.pages);
  const projectedDetail = after.graph?.documents[HISTORY_DETAIL_DOC];
  assert.ok(projectedDetail);
  assert.equal(projectedDetail.nodes["history-detail-gallery"].binding?.providerId,
    draftGraph.documents[HISTORY_DETAIL_DOC].nodes["history-detail-gallery"].binding?.providerId);
  await publishSite(env, published.revision, state.active.id);
  assert.deepEqual(appearance(await read()), appearance(before));
});

test("R17 Home and Features framing are independent across active revisions and rollback", async () => {
  const { env, state, draftGraph } = await graphFixture();
  const { executeSetNativeHomePresentation, executeSetNativeFeaturesAppearance } = await import("../graphCommands");
  const { resolveHomeReleasePresentation } = await import("../homeReleasePresentation");
  const { resolveNativeFeaturesPresentation } = await import("../nativeFeaturesPresentation");
  const read = async () => {
    const url = new URL("https://example.test/api/public/presentation");
    const res = await handleApiRequest(new Request(url), env, url);
    assert.equal(res?.status, 200);
    return await res!.json() as { source: string; graph?: typeof draftGraph; pages: typeof state.published.pages; widgetDefault: typeof state.published.widgetDefault };
  };
  const framing = (r: Awaited<ReturnType<typeof read>>) => [
    resolveHomeReleasePresentation(r.source, r.graph)?.cardStyle?.mediaFocus,
    resolveNativeFeaturesPresentation(r.source, r.graph)?.galleries?.galleryImageFocus,
  ];
  const baseline = await read();
  const home = executeSetNativeHomePresentation(draftGraph, { group: "cards", field: "homeReleaseMediaFocus", value: "right" });
  assert.ok(home.ok && home.historyEntry);
  const features = executeSetNativeFeaturesAppearance(home.graph, { section: "galleries", field: "galleryImageFocus", value: "top" });
  assert.ok(features.ok && features.historyEntry);
  const draft = await saveSiteDraft(env, state.revision, { graph: features.graph });
  assert.deepEqual(framing(await read()), framing(baseline));
  const active = await publishSite(env, draft.revision);
  const published = await read();
  assert.deepEqual(framing(published), ["right", "top"]);
  assert.deepEqual(published.pages, baseline.pages);
  assert.deepEqual(published.widgetDefault, baseline.widgetDefault);

  const edit = executeSetNativeFeaturesAppearance(features.graph, { section: "galleries", field: "galleryImageFocus", value: "bottom" });
  assert.ok(edit.ok && edit.historyEntry);
  const newer = await saveSiteDraft(env, active.revision, { graph: edit.graph });
  assert.deepEqual(framing(await read()), ["right", "top"]);
  const rollback = await publishSite(env, newer.revision, state.active.id);
  assert.deepEqual(framing(await read()), framing(baseline));
  assert.equal(resolveNativeFeaturesPresentation("published", rollback.draft.graph)?.galleries?.galleryImageFocus, "bottom");
});

test("R21 interrupted rollback to a graphless revision preserves active and newer draft", async () => {
  const { env, state, draftGraph } = await graphFixture(true);
  const baseline = await readPublishedSite(env);
  assert.ok(baseline);
  assert.equal(baseline.graph, undefined);
  const draft = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const active = await publishSite(env, draft.revision);
  assert.ok(active.published.graph);
  const home = { ...active.draft.pages.home, sectionSubtitle: "", showFeaturesSection: false };
  const newer = await saveSiteDraft(env, active.revision, { pages: { home } });

  const bucket = env.MEDIA_BUCKET;
  const put = bucket.put.bind(bucket);
  bucket.put = async (key, value, options) => {
    if (key === SITE_STATE_KEY) throw new Error("simulated interrupted rollback");
    return put(key, value, options);
  };
  try {
    await assert.rejects(() => publishSite(env, newer.revision, state.active.id), /could not be confirmed/);
    const afterFailure = await readSiteState(env);
    assert.deepEqual(afterFailure?.state.active, active.active);
    assert.deepEqual(afterFailure?.state.draft, newer.draft);
    assert.equal(afterFailure?.state.revision, newer.revision);
  } finally {
    bucket.put = put;
  }

  const restored = await publishSite(env, newer.revision, state.active.id);
  assert.deepEqual(restored.draft, newer.draft);
  const publicContent = await readPublishedSite(env);
  assert.ok(publicContent);
  assert.equal(publicContent.graph, undefined);
  assert.deepEqual(publicContent.pages, baseline.pages);
  assert.deepEqual(publicContent.hero, baseline.hero);
  assert.ok(publicContent.version > active.published.version);
});

test("R21 saved legacy and active graph are separate editor sources", async () => {
  const { env, state, draftGraph } = await graphFixture(true);
  const graphDraft = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const active = await publishSite(env, graphDraft.revision);

  // A mixed-version state can have a legacy-only saved source and a graph-backed active one.
  const { graph: _graph, ...legacy } = active.draft;
  legacy.pages = { ...legacy.pages, home: { ...legacy.pages.home, sectionTitle: "Saved legacy source", sectionSubtitle: "" } };
  const bundle = editorBundle({ ...active, draft: legacy });
  assert.equal(Object.hasOwn(bundle, "graph"), false);
  assert.equal(bundle.pages?.home.sectionTitle, "Saved legacy source");
  assert.equal(bundle.pages?.home.sectionSubtitle, "");
  assert.ok(active.published.graph);
  assert.notEqual(active.published.pages.home.sectionTitle, bundle.pages?.home.sectionTitle);
  assert.deepEqual(editorBundle(active).graph, active.draft.graph);
});


test("R22 reviewed Home and hero publish is scoped, revision-bound, and reversible", async () => {
  const { prepareScopedHomePublish, publishScopedHome } = await import("../../publicSitePublication");
  const { env, state, draftGraph } = await graphFixture(true);
  const anchored = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, anchored.revision);
  const home = { ...baseline.draft.pages.home, sectionTitle: "Reviewed Home", sectionSubtitle: "" };
  const about = { ...baseline.draft.pages.about, missionBody: "Unrelated saved About draft" };
  const hero = { ...baseline.draft.hero, animationStyle: "none" as const, delayMs: 0 };
  const { executeSetNativeFeaturesAppearance } = await import("../graphCommands");
  const graphEdit = executeSetNativeFeaturesAppearance(baseline.draft.graph!, {
    section: "galleries", field: "galleryImageFocus", value: "bottom",
  });
  assert.equal(graphEdit.ok, true);
  const saved = await saveSiteDraft(env, baseline.revision, { pages: { home, about }, hero, graph: graphEdit.graph });
  const review = await prepareScopedHomePublish(saved);
  assert.ok(review);
  const newer = await saveSiteDraft(env, saved.revision, { pages: { about: { ...about, missionBody: "Newer private About draft" } } });
  await assert.rejects(() => publishScopedHome(env, review.revision, review.digest), SiteEditorError);
  await assert.rejects(() => publishScopedHome(env, newer.revision, "unreviewed"), SiteEditorError);
  const afterRejected = await readSiteState(env);
  assert.deepEqual(afterRejected?.state.active, baseline.active);
  assert.deepEqual(afterRejected?.state.draft, newer.draft);

  const renewed = await prepareScopedHomePublish(newer);
  assert.ok(renewed);
  const active = await publishScopedHome(env, renewed.revision, renewed.digest);
  const delivered = await readPublishedSite(env);
  assert.ok(delivered);
  assert.deepEqual(delivered.pages.home, newer.draft.pages.home);
  assert.deepEqual(delivered.hero, newer.draft.hero);
  assert.deepEqual(delivered.pages.about, baseline.published.pages.about);
  assert.deepEqual(delivered.pages.site, baseline.published.pages.site);
  assert.deepEqual(delivered.widgetDefault, baseline.published.widgetDefault);
  assert.deepEqual(delivered.graph, baseline.published.graph);
  assert.deepEqual(active.draft, newer.draft);

  const rollback = await publishSite(env, active.revision, baseline.active.id);
  assert.deepEqual(rollback.draft, newer.draft);
  const restored = await readPublishedSite(env);
  assert.ok(restored);
  assert.deepEqual(restored.pages, baseline.published.pages);
  assert.deepEqual(restored.hero, baseline.published.hero);
  assert.deepEqual(restored.graph, baseline.published.graph);
});


test("R22 Home review refuses a saved Home graph edit or no effective Home changes", async () => {
  const { prepareScopedHomePublish } = await import("../../publicSitePublication");
  const { env, state, draftGraph } = await graphFixture(true);
  const staged = await saveSiteDraft(env, state.revision, { graph: draftGraph });
  const baseline = await publishSite(env, staged.revision);
  await assert.rejects(() => prepareScopedHomePublish(baseline), /no saved Home or Hero changes/i);

  const { executeSetNativeHomePresentation } = await import("../graphCommands");
  const graphEdit = executeSetNativeHomePresentation(baseline.draft.graph!, {
    group: "cards", field: "homeReleaseBadgePlacement", value: "after-title",
  });
  assert.equal(graphEdit.ok, true);
  const saved = await saveSiteDraft(env, baseline.revision, {
    pages: { home: { ...baseline.draft.pages.home, sectionTitle: "Mixed authority" } },
    graph: graphEdit.graph,
  });
  await assert.rejects(() => prepareScopedHomePublish(saved), /shared graph dependencies have pending changes/i);
  const current = await readSiteState(env);
  assert.deepEqual(current?.state.active, baseline.active);
  assert.deepEqual(current?.state.draft, saved.draft);
});


test("R22 real HTTP scope checks admin, revision, private edits and legacy storage", async () => {
  const { bucket, store } = storage();
  const db = createLocalD1(":memory:");
  const secret = "fixture-scoped-editor-secret";
  const env = { DB: db, MEDIA_BUCKET: bucket, DISCORD_CLIENT_SECRET: secret, DISCORD_PRIMARY_ADMINISTRATOR: "123456789012345678" };
  const admin = await createSessionToken(env.DISCORD_PRIMARY_ADMINISTRATOR, "Owner", "", secret);
  const member = await createSessionToken("555555555555555555", "Member", "", secret);
  const network: string[] = [];
  const oldFetch = globalThis.fetch;
  globalThis.fetch = (async (input) => { network.push(String(input)); throw new Error("No external calls allowed"); }) as typeof fetch;
  const send = (method: string, path: string, cookie?: string, body?: unknown) => {
    const url = new URL(path, "https://example.test");
    return handleApiRequest(new Request(url, {
      method, headers: { "Content-Type": "application/json", Origin: url.origin, ...(cookie ? { Cookie: "everfall_session=" + cookie } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }), env, url);
  };
  const editor = "/api/admin/pages-editor";
  const scope = editor + "?scope=home";
  try {
    assert.equal((await send("GET", scope))?.status, 401);
    assert.equal((await send("GET", scope, member))?.status, 403);
    assert.equal((await send("GET", scope, admin))?.status, 409);
    assert.equal(await readSiteState(env), null, "review does not bootstrap storage");
    const cold = { action: "publish-home", expectedRevision: 1, scopeDigest: "0".repeat(64) };
    assert.equal((await send("POST", editor, member, cold))?.status, 403);
    assert.equal((await send("POST", editor, admin, { ...cold, scopeDigest: "invalid" }))?.status, 400);
    assert.equal((await send("POST", editor, admin, { ...cold, expectedRevision: "1" }))?.status, 409);
    assert.equal((await send("POST", editor, admin, cold))?.status, 409);
    assert.equal(await readSiteState(env), null, "rejected scoped activation cannot bootstrap storage");
    assert.equal(store.size, 0, "no revision or pointer was created");
    const current = await getPresentationConfig(env);
    const { state } = await ensureSiteState(env, async () => current);
    const draft = await saveSiteDraft(env, state.revision, { pages: {
      home: { ...state.draft.pages.home, sectionTitle: "Scoped Home test", sectionSubtitle: "" },
      site: { ...state.draft.pages.site, storeCheckIntervalMinutes: 77 },
      about: { ...state.draft.pages.about, missionHeading: "Still private About" },
    } });
    const reviewResponse = await send("GET", scope, admin);
    assert.equal(reviewResponse?.status, 200);
    assert.match(reviewResponse?.headers.get("Cache-Control") ?? "", /no-store/);
    const review = await reviewResponse!.json() as { digest: string; revision: number; homeChanged: boolean; heroChanged: boolean };
    assert.equal(review.revision, draft.revision);
    assert.equal(review.homeChanged, true);
    assert.equal(review.heroChanged, false);
    assert.deepEqual((await readSiteState(env))?.state, draft, "review is read-only");
    const request = { action: "publish-home", expectedRevision: review.revision, scopeDigest: review.digest };
    assert.equal((await send("POST", editor, member, request))?.status, 403);
    assert.equal((await send("POST", editor, admin, { ...request, expectedRevision: review.revision - 1 }))?.status, 409);
    const result = await send("POST", editor, admin, request);
    assert.equal(result?.status, 200);
    assert.equal((await send("POST", editor, admin, request))?.status, 409, "a committed review cannot replay");
    const active = await readPublishedSite(env);
    assert.equal(active?.pages.home.sectionTitle, "Scoped Home test");
    assert.equal(active?.pages.home.sectionSubtitle, "");
    assert.deepEqual(active?.pages.site, state.published.pages.site);
    assert.deepEqual(active?.pages.about, state.published.pages.about);
    assert.deepEqual((await readSiteState(env))?.state.draft, draft.draft);
    assert.deepEqual((await getPresentationConfig(env)).pages, current.pages, "scoped publish must not write D1");
    assert.deepEqual(network, []);
  } finally { globalThis.fetch = oldFetch; db.close(); }
});
