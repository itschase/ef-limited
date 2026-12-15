import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_SITE_PAGES_CONFIG, normalizeSitePagesConfig } from "../presentation";
import { LEGACY_LEGAL_CONTENT } from "../legacyLegalContent";
import { DEFAULT_LEGAL_CONTENT, LEGAL_ADDITIONAL_COPY, LEGAL_BODY_LIMIT, legalContentErrors } from "../legalContent";
import { LegalPageSections } from "../../web/features/legal/LegalPageSections";
import { createLocalD1 } from "../../localD1";
import { createSessionToken } from "../../admin";
import { handleApiRequest } from "../../api";
import { getPresentationConfig, savePresentationPages } from "../../kv";
import { editorBundle, projectPublicSite, publicSiteView, type SiteEditorState } from "../../publicSitePublication";
import { createDefaultPresentationConfig } from "../presentation";

test("legal migration upgrades exact built-ins and preserves customized documents idempotently", () => {
  const upgraded = normalizeSitePagesConfig({ privacy: LEGACY_LEGAL_CONTENT.privacy, terms: LEGACY_LEGAL_CONTENT.terms });
  assert.deepEqual(upgraded.privacy.sections, DEFAULT_LEGAL_CONTENT.privacy.sections);
  assert.equal(upgraded.privacy.operatorName, "Chase");
  assert.equal(upgraded.privacy.operatorCountry, "United States");
  assert.equal(upgraded.privacy.sections.some(section => section.locked), false);
  const custom = { ...LEGACY_LEGAL_CONTENT.privacy, operatorName: "Owner alias", contactEmail: "custom@example.test", sections: [{ ...LEGACY_LEGAL_CONTENT.privacy.sections[0], body: "Owner-authored privacy terms", heading: "Custom heading" }] };
  const migrated = normalizeSitePagesConfig({ privacy: custom });
  assert.equal(migrated.privacy.sections[0].body, custom.sections[0].body);
  assert.equal(migrated.privacy.operatorName, "Owner alias");
  assert.equal(migrated.privacy.contactEmail, "custom@example.test");
  assert.equal(migrated.privacy.sections.length, 1);
  assert.deepEqual(normalizeSitePagesConfig(migrated), migrated);
});

test("blank editorial text, hidden sections, and formerly required clause edits survive normalization", () => {
  const source = structuredClone(DEFAULT_SITE_PAGES_CONFIG);
  source.privacy.sections[0].heading = "Our revised policy";
  source.privacy.sections[0].body = "Our revised data practices";
  source.privacy.sections[1].enabled = false;
  source.home.sectionSubtitle = "";
  source.features.sectionText = { ...source.features.sectionText, "features-text-14": "" };
  source.site.footerText = "";
  const normalized = normalizeSitePagesConfig(source);
  assert.equal(normalized.privacy.sections[0].body, "Our revised data practices");
  assert.equal(normalized.privacy.sections[1].enabled, false);
  assert.equal(normalized.home.sectionSubtitle, "");
  assert.equal(normalized.features.sectionText?.["features-text-14"], "");
  assert.equal(normalized.site.footerText, "");
});

test("legal preview renders every visible saved clause without restoring hardcoded prose or noreply mailto", () => {
  const config = structuredClone(DEFAULT_SITE_PAGES_CONFIG.privacy);
  config.sections = [{ id: "priv-1", heading: "Edited heading", body: "Only this saved clause is visible.", enabled: true }, { id: "hidden", heading: "Hidden heading", body: "Hidden clause", enabled: false }];
  const html = renderToStaticMarkup(createElement(LegalPageSections, { kind: "privacy", config, previewMode: true }));
  assert.match(html, /Only this saved clause is visible/);
  assert.doesNotMatch(html, /Hidden clause|Discord Bot Presence|Workspace appearance preferences|mailto:.*users\.noreply/);
  assert.match(html, /United States/);
  assert.match(html, /https:\/\/github.com\/itschase/);
});

test("publication validation rejects malformed, empty, hidden, oversized and unreachable-contact policies", () => {
  assert.deepEqual(legalContentErrors({ privacy: DEFAULT_LEGAL_CONTENT.privacy, terms: DEFAULT_LEGAL_CONTENT.terms }), []);
  for (const patch of [null, { sections: null }, { sections: [null] }, { heading: 14 }, { sections: [] }, { showSections: false }, { contactUrl: "javascript:alert(1)", contactEmail: "" }, { sections: [{ id: "x", heading: "Clause", body: "a".repeat(LEGAL_BODY_LIMIT + 1) }] }]) {
    const page = patch === null ? null : { ...DEFAULT_LEGAL_CONTENT.privacy, ...patch };
    assert.ok(legalContentErrors({ privacy: page }).length > 0);
  }
});


test("new legal pages render unified copy and a selectable contact", () => {
  for (const kind of ["privacy", "terms"] as const) {
    const html = renderToStaticMarkup(createElement(LegalPageSections, { kind, config: DEFAULT_LEGAL_CONTENT[kind], previewMode: true,
      creator: { username: "itschase", id: "123456789012345678", avatarUrl: "https://example.test/avatar.png", profileUrl: "https://discord.com/users/123456789012345678" } }));
    assert.match(html, /privacy@itschase\.net/);
    assert.match(html, /Select email address/);
    assert.match(html, /Contact Chase/);
    assert.match(html, /Everfall/);
    assert.doesNotMatch(html, /mailto:|Effective December 2, 2026|Effective December 3, 2026/);
    if (kind === "privacy") assert.match(html, /<ul[\s\S]*?<strong>Discord sign-in\.<\/strong>/);
  }
});

test("v3 migration preserves owner-written edits, folds custom notices into clauses, and runs once", () => {
  const pages = structuredClone(DEFAULT_SITE_PAGES_CONFIG);
  pages.privacy.contentVersion = 3;
  pages.privacy.sections[0].body = "Our edited disclosures";
  pages.privacy.notificationHeading = "Our role controls";
  pages.privacy.notificationNotice = "Owner notification disclosure.";
  pages.privacy.notificationSourceNotice = LEGAL_ADDITIONAL_COPY.privacy.notificationSourceNotice;
  const normalized = normalizeSitePagesConfig(pages);
  assert.equal(normalized.privacy.sections[0].body, "Our edited disclosures");
  assert.equal(normalized.privacy.sections.at(-1)?.heading, "Our role controls");
  assert.equal(normalized.privacy.sections.at(-1)?.body, "Owner notification disclosure.");
  assert.equal(normalized.privacy.notificationNotice, undefined);
  assert.deepEqual(normalizeSitePagesConfig(normalized), normalized);
});

test("D1 page saves round-trip edited legal/shared copy without touching other pages", async () => {
  const db = createLocalD1(":memory:");
  const env = { DB: db };
  try {
    const initial = await getPresentationConfig(env);
    const privacy = { ...initial.pages!.privacy, sections: initial.pages!.privacy.sections.map((section, i) => i === 0 ? { ...section, body: "Published owner-authored clause" } : section) };
    await savePresentationPages(env, { privacy, site: { ...initial.pages!.site, footerText: "Owner footer" } });
    const saved = await getPresentationConfig(env);
    assert.equal(saved.pages!.privacy.sections[0].body, "Published owner-authored clause");
    assert.equal(saved.pages!.site.footerText, "Owner footer");
    assert.deepEqual(saved.pages!.terms, initial.pages!.terms);
    assert.equal((await savePresentationPages(env, { privacy })).version, saved.version);
  } finally { db.close(); }
});

test("admin publication rejects truncated legal content before any write and never sends Discord messages", async () => {
  const db = createLocalD1(":memory:");
  const secret = "test-only-legal-secret";
  const env = { DB: db, DISCORD_CLIENT_SECRET: secret, DISCORD_PRIMARY_ADMINISTRATOR: "123456789012345678" };
  const token = await createSessionToken(env.DISCORD_PRIMARY_ADMINISTRATOR, "Chase", "", secret);
  const beforeFetch = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error("Editorial publication must not contact Discord"); }) as typeof fetch;
  try {
    const send = (body: unknown, cookie = true) => {
      const request = new Request("https://example.test/api/admin/presentation", { method: "PUT", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: `everfall_session=${token}` } : {}) }, body: JSON.stringify(body) });
      return handleApiRequest(request, env, new URL(request.url));
    };
    assert.equal((await send({ pages: { privacy: DEFAULT_LEGAL_CONTENT.privacy } }, false))?.status, 401);
    const first = await getPresentationConfig(env);
    const bad = { ...DEFAULT_LEGAL_CONTENT.privacy, sections: [{ id: "x", heading: "Clause", body: "x".repeat(LEGAL_BODY_LIMIT + 1) }] };
    assert.equal((await send({ pages: { privacy: bad } }))?.status, 400);
    assert.equal((await getPresentationConfig(env)).version, first.version);
    const res = await send({ pages: { privacy: DEFAULT_LEGAL_CONTENT.privacy, site: { ...DEFAULT_SITE_PAGES_CONFIG.site, footerText: "Published test footer" } } });
    assert.equal(res?.status, 200);
    assert.equal((await getPresentationConfig(env)).pages!.site.footerText, "Published test footer");
  } finally { globalThis.fetch = beforeFetch; db.close(); }
});

test("approved legal defaults update verified public snapshots without publishing or overwriting drafts", () => {
  const prior = projectPublicSite(createDefaultPresentationConfig());
  prior.pages.terms = structuredClone(LEGACY_LEGAL_CONTENT.terms);
  prior.pages.privacy = structuredClone(LEGACY_LEGAL_CONTENT.privacy);
  const draftPages = structuredClone(prior.pages);
  draftPages.privacy.sections[0].body = "Unpublished owner-authored detail";
  const state = { published: prior, draft: { pages: draftPages, hero: prior.hero } } as SiteEditorState;
  const view = publicSiteView(prior);
  assert.equal(view.pages.privacy.contactEmail, "privacy@itschase.net");
  assert.deepEqual(view.pages.terms.sections, DEFAULT_LEGAL_CONTENT.terms.sections);
  assert.equal(prior.pages.privacy.contactEmail, LEGACY_LEGAL_CONTENT.privacy.contactEmail);
  assert.deepEqual(view.pages.about, prior.pages.about);
  assert.equal(editorBundle(state).pages!.privacy.sections[0].body, "Unpublished owner-authored detail");
  assert.notEqual(view.pages.privacy.sections[0].body, "Unpublished owner-authored detail");
});
