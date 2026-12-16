import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryR2 } from "../../localR2";
import { readSiteState, ensureSiteState, publicationSummary, publishSite, readPublishedSite, reviewPublicationGraphImpact, saveSiteDraft, publicSiteView, editorBundle } from "../../publicSitePublication";
import { handleApiRequest } from "../../api";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeSetNativeFeaturesAppearance, executeSetNativeHomePresentation, executeSetNativeHomeSections } from "../graphCommands";

function storage() {
  const state = new Map<string, { value: ArrayBuffer; metadata: unknown }>();
  return createMemoryR2({
    async getWithMetadata(key: string) {
      const entry = state.get(key);
      return { value: entry?.value.slice(0) ?? null, metadata: entry?.metadata ?? null };
    },
    async put(key: string, value: ArrayBuffer, options?: { metadata?: unknown }) {
      state.set(key, { value: value.slice(0), metadata: options?.metadata });
    },
    async delete(key: string) { state.delete(key); },
  } as unknown as KVNamespace);
}

test("a newly migrated graph scaffold does not register as a set of non-publishing edits", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const { state } = await ensureSiteState(env, async () => bundle);
  const migrated = migratePresentationToGraph(state.published);
  migrated.documentRevision++;
  const saved = await saveSiteDraft(env, state.revision, { graph: migrated });
  assert.deepEqual(reviewPublicationGraphImpact(saved), { routes: [], truncated: false });
  assert.equal(publicationSummary(saved, false).graphImpact, undefined);
  assert.equal((await readPublishedSite(env))?.graph, undefined);
});

test("publish review distinguishes native accepted and editor-only fields on the same route", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const initial = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph: initial }));
  const home = executeSetNativeHomePresentation(initial, { group: "hero", field: "fontSizePreset", value: "display" });
  assert.ok(home.ok);
  const features = executeSetNativeFeaturesAppearance(home.graph, { section: "galleries", field: "spacing", value: "spacious" });
  assert.ok(features.ok);
  const mixed = structuredClone(features.graph);
  mixed.documentRevision++;
  const hero = mixed.documents["doc-home"].nodes["home-hero"];
  hero.styles = { ...hero.styles, color: "#123456" };
  hero.props.unusedPrivateCopy = "Fixture sensitive ignored value";
  const saved = await saveSiteDraft(env, state.revision, { graph: mixed });
  const review = publicationSummary(saved).graphImpact;
  assert.ok(review);
  const homeImpact = review.routes.find(route => route.routeId === "route-home");
  assert.equal(homeImpact?.projectedChanges, 1);
  assert.equal(homeImpact?.nonPublishedChanges, 2);
  assert.equal(homeImpact?.unverifiedChanges, 0);
  assert.deepEqual(homeImpact.examples, ["nodes.home-hero.props.unusedPrivateCopy", "nodes.home-hero.styles"]);
  assert.equal(review.routes.find(route => route.routeId === "route-features")?.projectedChanges, 1);
  assert.ok(!JSON.stringify(review).includes("Fixture sensitive ignored value"));
  assert.ok(!JSON.stringify(review).includes("#123456"));
  assert.equal(publicationSummary(saved, false).graphImpact, undefined);
  assert.deepEqual(await readPublishedSite(env), state.published);

  const url = new URL("https://example.test/api/public/presentation");
  const publicResponse = await handleApiRequest(new Request(url), env, url);
  assert.equal(publicResponse?.status, 200);
  assert.equal(Object.hasOwn(await publicResponse!.json() as object, "graphImpact"),false);

  const activated = await publishSite(env, saved.revision);
  assert.equal(publicationSummary(activated).graphImpact, undefined);
  assert.equal(activated.published.graph?.documents["doc-home"].nodes["home-hero"].props.unusedPrivateCopy, "Fixture sensitive ignored value");
});

test("review fails conservative on shared and route structure, while rejecting disallowed leaves inside native appearance", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph }));
  const authored = structuredClone(graph);
  authored.documentRevision++;
  authored.documents["doc-features"].nodes["features-galleries"].props.nativeFeaturesAppearance = {
    width: "narrow",
    redirect: "Fixture blocked destination",
  };
  authored.routes["route-history"].description = "Fixture route metadata";
  const shared = Object.values(authored.sharedClasses)[0];
  if (shared) shared.name = "Fixture private editor class";
  const saved = await saveSiteDraft(env,state.revision,{ graph: authored });
  const report = reviewPublicationGraphImpact(saved);
  const feature = report?.routes.find(item => item.routeId === "route-features");
  assert.equal(feature?.projectedChanges,1);
  assert.equal(feature?.nonPublishedChanges,1);
  const history = report?.routes.find(item => item.routeId === "route-history");
  assert.equal(history?.projectedChanges,0);
  assert.equal(history?.unverifiedChanges,1);
  if (shared) assert.equal(report?.routes.find(item => item.routeId === "shared")?.unverifiedChanges,1);
  assert.ok(!JSON.stringify(report).includes("Fixture "));
});

test("Home section changes remain private until publish and review counts only valid public layout changes", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const initial = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph: initial }));
  const edit = executeSetNativeHomeSections(initial, {
    sections: { order: ["listings", "hero"], hidden: ["telemetry", "extra:stale"] },
  });
  assert.ok(edit.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: edit.graph });
  const review = reviewPublicationGraphImpact(saved);
  assert.ok(review);
  const route = review.routes.find(item => item.routeId === "route-home");
  assert.equal(route?.projectedChanges, 1);
  assert.equal(route?.nonPublishedChanges, 0);
  assert.equal(route?.unverifiedChanges, 0);
  assert.equal((await readPublishedSite(env))?.graph?.documents["doc-home"]?.nativeHomeSections, undefined);
  assert.deepEqual(saved.draft?.graph?.documents["doc-home"]?.nativeHomeSections?.hidden, ["telemetry", "extra:stale"]);
  const reopened = (await readSiteState(env))?.state;
  assert.equal(reopened?.revision, saved.revision);
  assert.deepEqual(reopened?.draft?.graph?.documents["doc-home"]?.nativeHomeSections?.hidden, ["telemetry", "extra:stale"]);
  const published = await publishSite(env, saved.revision);
  const active = publicSiteView(published.published);
  assert.deepEqual(active.graph?.documents["doc-home"]?.nativeHomeSections, {
    order: ["listings", "hero"], hidden: ["telemetry"],
  });
  const pendingEdit = executeSetNativeHomeSections(published.published.graph!, {
    sections: { hidden: ["community"] },
  });
  assert.ok(pendingEdit.ok);
  const pending = await saveSiteDraft(env, published.revision, { graph: pendingEdit.graph });
  const rolledBack = await publishSite(env, pending.revision, state.active.id);
  assert.equal(publicSiteView(rolledBack.published).graph?.documents["doc-home"]?.nativeHomeSections, undefined);
  const afterRollback = (await readSiteState(env))?.state;
  assert.deepEqual(afterRollback?.draft?.graph?.documents["doc-home"]?.nativeHomeSections, { hidden: ["community"] });
});

test("History archive spacing is projected only to the browse route", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const initial = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph: initial }));
  const draft = structuredClone(initial);
  draft.documentRevision++;
  const props = draft.documents["doc-history"].nodes["history-collection"].props;
  props.historyGridGap = "tight";
  props.historyNative_historyGridGap = true;
  const saved = await saveSiteDraft(env, state.revision, { graph: draft });
  const review = reviewPublicationGraphImpact(saved);
  assert.ok(review);
  // Review counts changed properties: the choice and its explicit-authorship marker.
  assert.equal(review.routes.find(route => route.routeId === "route-history")?.projectedChanges, 2);
  assert.ok(!review.routes.some(route => route.routeId === "route-history-detail"));
  assert.equal((await readPublishedSite(env))?.graph?.documents["doc-history"].nodes["history-collection"].props.historyGridGap, undefined);
  const published = await publishSite(env, saved.revision);
  assert.equal(publicSiteView(published.published).graph?.documents["doc-history"].nodes["history-collection"].props.historyGridGap, "tight");
});

test("editorial contact banner appearance is isolated from other routes and the active snapshot", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  bundle.pages.terms.showContact = true;
  const initial = migratePresentationToGraph(bundle);
  const { state } = await ensureSiteState(env, async () => ({ ...bundle, graph: initial }));
  const draft = structuredClone(initial);
  draft.documentRevision++;
  draft.documents["doc-terms"].nodes["terms-contact"].props.nativeContactBannerHeight = "compact";
  const saved = await saveSiteDraft(env, state.revision, { graph: draft });
  const impact = reviewPublicationGraphImpact(saved);
  assert.ok(impact);
  assert.deepEqual(impact.routes.map(route => [route.routeId, route.projectedChanges]), [["route-terms", 1]]);
  assert.equal((await readPublishedSite(env))?.graph?.documents["doc-terms"].nodes["terms-contact"].props.nativeContactBannerHeight, undefined);
  const publish = await publishSite(env, saved.revision);
  const active = publicSiteView(publish.published);
  assert.equal(active.graph?.documents["doc-terms"].nodes["terms-contact"].props.nativeContactBannerHeight, "compact");
  assert.deepEqual(active.pages.terms, state.published.pages.terms);
});

test("Changelog Studio heading override reviews, publishes, and rolls back only the existing copy projection", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const { state } = await ensureSiteState(env, async () => bundle);
  const graph = migratePresentationToGraph(state.published);
  assert.ok(bundle.pages);
  const baseline = state.published.pages.site.changelogHeading;
  graph.documents["doc-changelog"].nodes["changelog-header"].props.nativeChangelogTitle = "Authored heading fixture";
  graph.documents["doc-changelog"].nodes["changelog-feed"].props.text = "Private fixture diagnostic";
  graph.documentRevision++;
  const saved = await saveSiteDraft(env, state.revision, { graph });
  assert.equal(publicSiteView(saved.published).pages.site.changelogHeading, baseline);
  const impact = reviewPublicationGraphImpact(saved)?.routes.find(route => route.routeId === "route-changelog");
  assert.equal(impact?.projectedChanges, 1);
  assert.equal(impact?.nonPublishedChanges, 1);
  const activated = await publishSite(env, saved.revision);
  const publicView = publicSiteView(activated.published);
  assert.equal(publicView.pages.site.changelogHeading, "Authored heading fixture");
  assert.equal(publicView.pages.site.changelogDescription, bundle.pages.site.changelogDescription);
  assert.equal(publicView.graph?.documents["doc-changelog"], undefined);
  assert.equal(JSON.stringify(publicView).includes("Private fixture diagnostic"), false);
  const url = new URL("https://changelog-public-copy.invalid/api/public/presentation");
  const response = await handleApiRequest(new Request(url), env, url);
  assert.equal(response?.status, 200, "public website settings are readable without a session");
  const notesUrl = new URL("/api/changelog", url);
  assert.equal((await handleApiRequest(new Request(notesUrl), env, notesUrl))?.status, 401, "anonymous cannot read the member release notes");
  const payload = await response!.json() as typeof publicView;
  assert.equal(payload.pages.site.changelogHeading, "Authored heading fixture");
  assert.equal(payload.pages.site.changelogDescription, bundle.pages.site.changelogDescription);
  assert.equal(payload.graph?.documents["doc-changelog"], undefined);
  assert.equal(JSON.stringify(payload).includes("Private fixture diagnostic"), false);
  const rolledBack = await publishSite(env, activated.revision, state.active.id);
  assert.equal(publicSiteView(rolledBack.published).pages.site.changelogHeading, baseline);
});
test("unchanged first Studio publication keeps native legacy custom routes on their original renderer", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.site.customPages = [{ id: "fixture", slug: "fixture", title: "Fixture",
    description: "Existing route", enabled: true, sections: [] }];
  const { state } = await ensureSiteState(env, async () => bundle);
  const migrated = migratePresentationToGraph(state.published);
  migrated.documentRevision++;
  const saved = await saveSiteDraft(env, state.revision, { graph: migrated });
  assert.deepEqual(reviewPublicationGraphImpact(saved), { routes: [], truncated: false });
  const published = await publishSite(env, saved.revision);
  const active = publicSiteView(published.published);
  assert.deepEqual(active.pages, publicSiteView(state.published).pages);
  assert.equal(active.graph, undefined);
});

test("first Studio publication still activates a deliberately edited migration graph", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  const { state } = await ensureSiteState(env, async () => bundle);
  const graph = migratePresentationToGraph(state.published);
  const changed = executeSetNativeHomePresentation(graph, { group: "hero", field: "badgeText", value: "Deliberate edit" });
  assert.ok(changed.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: changed.graph });
  const published = await publishSite(env, saved.revision);
  assert.ok(published.published.graph);
  assert.match(JSON.stringify(published.published.graph), /Deliberate edit/);
});

test("mixed first publication retains only untouched legacy layouts, even after rollback and a newer private draft", async () => {
  const env = { MEDIA_BUCKET: storage() };
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.site.customPages = [{ id: "fixture", slug: "fixture", title: "Fixture",
    description: "Existing route", enabled: true, sections: [] }];
  const { state } = await ensureSiteState(env, async () => bundle);
  const graph = migratePresentationToGraph(state.published);
  const change = executeSetNativeHomePresentation(graph, { group: "hero", field: "badgeText", value: "Home edit" });
  assert.ok(change.ok);
  const saved = await saveSiteDraft(env, state.revision, { graph: change.graph });
  const routes = reviewPublicationGraphImpact(saved)?.routes ?? [];
  assert.ok(routes.some(route => route.path === "/" && route.projectedChanges > 0));
  assert.equal(routes.find(route => route.path === "/pages/fixture"), undefined);
  assert.equal((await readPublishedSite(env))?.graph, undefined);
  assert.deepEqual(editorBundle(saved).legacyCustomRouteIds, ["route-custom-fixture"]);
  const first = await publishSite(env, saved.revision);
  assert.deepEqual(publicSiteView(first.published).legacyCustomRouteIds, ["route-custom-fixture"]);
  assert.ok(publicSiteView(first.published).graph?.routes["route-custom-fixture"]);
  assert.deepEqual(publicSiteView(first.published).pages.site.customPages, state.published.pages.site.customPages);
  const legacyEditPages = structuredClone(first.draft.pages);
  legacyEditPages.site.customPages[0].description = "Still native after editing legacy page fields";
  const legacyDraft = await saveSiteDraft(env, first.revision, { pages: { site: legacyEditPages.site } });
  assert.deepEqual(editorBundle(legacyDraft).legacyCustomRouteIds, ["route-custom-fixture"]);
  const legacyEdit = await publishSite(env, legacyDraft.revision);
  assert.deepEqual(legacyEdit.published.legacyCustomRouteIds, ["route-custom-fixture"]);
  assert.equal(legacyEdit.published.pages.site.customPages[0].description, "Still native after editing legacy page fields");
  const next = structuredClone(legacyEdit.published.graph!);
  next.documents["doc-custom-fixture"].nodes["custom-fixture-title"].props.text = "Edited in Studio";
  const nextDraft = await saveSiteDraft(env, legacyEdit.revision, { graph: next });
  assert.equal(editorBundle(nextDraft).legacyCustomRouteIds, undefined);
  assert.ok(reviewPublicationGraphImpact(nextDraft)?.routes.some(route =>
    route.path === "/pages/fixture" && route.examples.includes("legacyCustomRenderer")));
  // A client-supplied top-level field cannot control the active renderer.
  const forgedDraft = await saveSiteDraft(env, nextDraft.revision, {
    graph: next, legacyCustomRouteIds: ["route-custom-fixture"],
  } as Parameters<typeof saveSiteDraft>[2]);
  const second = await publishSite(env, forgedDraft.revision);
  assert.equal(second.published.legacyCustomRouteIds, undefined);
  assert.equal((await readPublishedSite(env))?.legacyCustomRouteIds, undefined);
  const later = structuredClone(second.published.graph!);
  later.documents["doc-custom-fixture"].nodes["custom-fixture-title"].props.text = "New private draft";
  const laterSaved = await saveSiteDraft(env, second.revision, { graph: later });
  const rollback = await publishSite(env, laterSaved.revision, first.active.id);
  assert.deepEqual(rollback.published.legacyCustomRouteIds, ["route-custom-fixture"]);
  assert.equal(rollback.draft.graph?.documents["doc-custom-fixture"].nodes["custom-fixture-title"].props.text, "New private draft");
  assert.equal(editorBundle(rollback).legacyCustomRouteIds, undefined);
  const graphless = await publishSite(env, rollback.revision, state.active.id);
  assert.equal(graphless.published.graph, undefined);
  assert.equal(graphless.published.legacyCustomRouteIds, undefined);
});
