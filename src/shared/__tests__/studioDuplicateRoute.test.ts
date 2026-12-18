import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import assert from "node:assert/strict";
import { test } from "node:test";
import { executeDuplicateStudioRoute } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { resolveDocumentHttpPolicy } from "../routePolicy";
import { createMemoryR2 } from "../../localR2";
import { ensureSiteState, publishSite, readPublishedSite, readSiteState, saveSiteDraft, publicSiteView, projectPublicSite } from "../../publicSitePublication";

function fixture() {
  const site = createDefaultPresentationConfig();
  site.pages!.site.customPages = [{
    id: "copy-source", slug: "copy-source", title: "Source content",
    description: "Exact fixture text.", enabled: true, sections: [],
  }];
  const graph = migratePresentationToGraph(site);
  const source = graph.routes["route-custom-copy-source"];
  return { site, graph, source };
}

test("a nested copy retains the page body and shared shell, but is an independent unpublished document", () => {
  const { graph, source, site } = fixture();
  source.aliases = ["/old-copy-source"];
  const result = executeDuplicateStudioRoute(graph, { routeId: source.id, newPath: "/showcase/spring/drop-one", title: "Campaign test" });
  assert.equal(result.ok, true);
  const copy = result.graph.routes[result.newRouteId!];
  const doc = result.graph.documents[copy.documentId];
  const original = result.graph.documents[source.documentId];
  assert.equal(copy.path, "/showcase/spring/drop-one");
  assert.equal(copy.shellId, source.shellId);
  assert.deepEqual(copy.aliases, []);
  assert.equal(copy.title, "Campaign test");
  assert.equal(copy.robots, "noindex,nofollow");
  assert.deepEqual(doc.nodes, original.nodes);
  assert.notEqual(doc.nodes, original.nodes);
  assert.notEqual(doc.nodes[doc.rootNodeIds[0]], original.nodes[original.rootNodeIds[0]]);
  assert.equal(doc.nodes[doc.rootNodeIds[0]].props.text, "Source content");
  assert.equal(result.historyEntry?.beforeGraph.routes[copy.id], undefined);
  assert.equal(resolveDocumentHttpPolicy(copy.path, { graph, pages: site.pages }).status, 404);
  const published = publicSiteView(projectPublicSite({ ...site, graph: result.graph }));
  assert.equal(resolveDocumentHttpPolicy(copy.path, published).status, 200);
  assert.equal(resolveDocumentHttpPolicy(source.path, published).status, 200);
  assert.equal(resolveDocumentHttpPolicy("/old-copy-source", published).redirectLocation, source.path);
});

test("duplication rejects collisions, system or unsafe paths, built-ins and sandbox; it does not lower the source audience", () => {
  const { graph, source, site } = fixture();
  source.aliases = ["/old-copy-source"];
  for (const newPath of ["/old-copy-source", "/pages/copy-source", "/features", "/api/private", "/history/item",
    "/assets/copy", "//external", "/path?q=1", "/%2felse", "/one//two", "/dashboard/custom"]) {
    const result = executeDuplicateStudioRoute(graph, { routeId: source.id, newPath, title: "Copy" });
    assert.equal(result.ok, false, newPath);
    assert.equal(result.graph, graph);
  }
  // Guarded operational workspaces and sandbox routes remain blocked.
  for (const guarded of ["route-dashboard", "route-server-settings", "route-admin"]) {
    assert.equal(executeDuplicateStudioRoute(graph, { routeId: guarded, newPath: "/ops-copy", title: "Copy" }).ok, false, guarded);
  }
  assert.equal(executeDuplicateStudioRoute({ ...graph, isSyntheticSandbox: true },
    { routeId: source.id, newPath: "/sandbox-copy", title: "Copy" }).ok, false);

  // Built-in public pages and the reusable history_detail template duplicate cleanly as independent custom pages.
  for (const [routeId, copyPath, copyTitle] of [
    ["route-home", "/showcase/home-copy", "Home Copy"],
    ["route-about", "/showcase/about-copy", "About Copy"],
    ["route-history-detail", "/showcase/vehicle-template", "Vehicle Template"],
  ] as const) {
    const builtIn = graph.routes[routeId];
    const dup = executeDuplicateStudioRoute(graph, { routeId, newPath: copyPath, title: copyTitle });
    assert.equal(dup.ok, true, routeId);
    assert.ok(dup.newRouteId);
    const copy = dup.graph.routes[dup.newRouteId];
    assert.equal(copy.builtInKey, undefined);
    assert.equal(copy.dynamicKey, undefined);
    assert.deepEqual(copy.aliases, []);
    assert.equal(copy.path, copyPath);
    assert.equal(copy.robots, "noindex,nofollow");
    assert.equal(copy.minAudience, builtIn.minAudience);
    assert.notEqual(copy.documentId, builtIn.documentId);
    assert.equal(dup.graph.routes[routeId].path, builtIn.path);
    const rendered = renderToStaticMarkup(createElement(GraphRenderer, {
      graph: dup.graph,
      document: dup.graph.documents[copy.documentId],
      audience: "anonymous",
      previewMode: true,
    }));
    assert.ok(rendered.length > 0, `Rendered ${routeId} copy should not be empty`);
  }

  // Member-gated built-in routes preserve minAudience and stay hidden from anonymous visitors.
  const changelogCopy = executeDuplicateStudioRoute(graph, {
    routeId: "route-changelog", newPath: "/members/changelog-copy", title: "Changelog Copy",
  });
  assert.equal(changelogCopy.ok, true);
  assert.equal(changelogCopy.graph.routes[changelogCopy.newRouteId!].minAudience, "member");
  assert.equal(resolveDocumentHttpPolicy("/members/changelog-copy", { graph: changelogCopy.graph, pages: site.pages }, "anonymous").status, 404);
  assert.equal(resolveDocumentHttpPolicy("/members/changelog-copy", { graph: changelogCopy.graph, pages: site.pages }, "member").status, 200);

  // Starting as a private draft disables the copy until enabled.
  const privateCopy = executeDuplicateStudioRoute(graph, {
    routeId: source.id, newPath: "/showcase/private-draft", title: "Private Draft", startPrivateDraft: true,
  });
  assert.equal(privateCopy.ok, true);
  assert.equal(privateCopy.graph.routes[privateCopy.newRouteId!].enabled, false);
  assert.equal(resolveDocumentHttpPolicy("/showcase/private-draft", { graph: privateCopy.graph, pages: site.pages }, "anonymous").status, 404);

  source.minAudience = "member";
  const result = executeDuplicateStudioRoute(graph, { routeId: source.id, newPath: "/member/test", title: "Copy" });
  assert.equal(result.ok, true);
  const publication = { graph: result.graph, pages: site.pages };
  assert.equal(resolveDocumentHttpPolicy("/member/test", publication, "anonymous").status, 404);
  assert.equal(resolveDocumentHttpPolicy("/member/test", publication, "member").status, 200);
  const anonymousProjection = publicSiteView(projectPublicSite({ ...site, graph: result.graph }));
  assert.equal(anonymousProjection.graph?.routes[result.newRouteId!], undefined);
});

test("the actual draft store persists a nested copy privately and rollback preserves a newer draft", async () => {
  const state = new Map<string, { value: ArrayBuffer; metadata: unknown }>();
  const env = { MEDIA_BUCKET: createMemoryR2({
    async getWithMetadata(key: string) { return { value: state.get(key)?.value.slice(0) ?? null, metadata: state.get(key)?.metadata ?? null }; },
    async put(key: string, value: ArrayBuffer, options?: { metadata?: unknown }) { state.set(key, { value: value.slice(0), metadata: options?.metadata }); },
    async delete(key: string) { state.delete(key); },
  } as unknown as KVNamespace) };
  const { graph, site, source } = fixture();
  const initial = (await ensureSiteState(env, async () => ({ ...site, graph }))).state;
  const first = executeDuplicateStudioRoute(graph, { routeId: source.id, newPath: "/showcase/spring/drop-one", title: "Campaign test" });
  assert.ok(first.ok && first.newRouteId);
  const saved = await saveSiteDraft(env, initial.revision, { graph: first.graph });
  const reopened = (await readSiteState(env))?.state;
  assert.equal(reopened?.draft?.graph?.routes[first.newRouteId].path, "/showcase/spring/drop-one");
  assert.equal((await readPublishedSite(env))?.graph?.routes[first.newRouteId], undefined);
  const published = await publishSite(env, saved.revision);
  assert.equal(resolveDocumentHttpPolicy("/showcase/spring/drop-one", publicSiteView(published.published)).status, 200);
  const next = executeDuplicateStudioRoute(first.graph, { routeId: source.id, newPath: "/showcase/spring/next", title: "Second experiment" });
  assert.ok(next.ok && next.newRouteId);
  const pending = await saveSiteDraft(env, published.revision, { graph: next.graph });
  const rolledBack = await publishSite(env, pending.revision, initial.active.id);
  assert.equal(resolveDocumentHttpPolicy("/showcase/spring/drop-one", publicSiteView(rolledBack.published)).status, 404);
  assert.equal(resolveDocumentHttpPolicy(source.path, publicSiteView(rolledBack.published)).status, 200);
  assert.equal((await readSiteState(env))?.state.draft?.graph?.routes[next.newRouteId].path, "/showcase/spring/next");
});
test("copied migrated sections render edited paragraphs identically in Studio and the public projection", () => {
  const { graph, site, source } = fixture();
  const doc = graph.documents[source.documentId];
  doc.rootNodeIds.push("custom-copy-source-extra-content");
  doc.nodes["custom-copy-source-extra-content"] = {
    id: "custom-copy-source-extra-content", name: "Section", kind: "section", parentId: null, slotName: "root",
    order: 1, originTag: "migrated_legacy", disposition: "authored", legacySourceKey: "extraSections.content",
    props: { legacySection: { title: "Fixture section", body: "Outdated paragraph" },
      heading: "Fixture section", body: "Current first paragraph." + String.fromCharCode(10,10) + "Current second paragraph." },
  };
  const result = executeDuplicateStudioRoute(graph, { routeId: source.id, newPath: "/campaign/drop-one", title: "Copy" });
  assert.ok(result.ok && result.newRouteId);
  const published = publicSiteView(projectPublicSite({ ...site, graph: result.graph })).graph!;
  for (const current of [result.graph, published]) {
    const route = current.routes[result.newRouteId];
    const html = renderToStaticMarkup(createElement(GraphRenderer, { graph: current,
      document: current.documents[route.documentId], audience: "anonymous", previewMode: current === result.graph }));
    assert.doesNotMatch(html, /Outdated paragraph/);
    assert.match(html, /Current first paragraph\.<\/p><p[^>]+>Current second paragraph\.<\/p>/);
  }
});