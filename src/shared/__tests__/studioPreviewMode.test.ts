import assert from "node:assert/strict";
import test from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { resolveStudioHomeCanvas, resolveStudioPreviewMode, studioRouteCoverage, studioLiveWorkspacePath } from "../studioPreviewMode";

test("the native default, simulation and experimental composition are distinct", () => {
  const home = { componentComparison: false, sandbox: false, native: true, nativeAvailable: true,
    builtIn: true, explicitComposition: false, runtimeState: "default" as const };
  assert.equal(resolveStudioPreviewMode(home), "native");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, runtimeState: "loading" }), "simulation");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, explicitComposition: true }), "experimental");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, nativeAvailable: false }), "composition");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, nativeAvailable: false, builtIn: false }), "custom");
  assert.equal(resolveStudioPreviewMode({ ...home, native: false, sandbox: true, runtimeState: "loading" }), "sandbox");
});

test("route inventory separates native site pages from operational workspaces and private routes", () => {
  const studio = createDefaultPresentationConfig();
  studio.pages!.site.customPages = [{ id: "visitor", slug: "visitor", title: "Visitor", description: "", enabled: true, sections: [] }];
  const graph = migratePresentationToGraph(studio);
  const byPath = (path: string) => Object.values(graph.routes).find(route => route.path === path)!;
  for (const path of ["/", "/features", "/history", "/history/:packageId", "/about", "/terms-of-service", "/privacy-policy", "/changelog",
    "/_errors/not_found", "/_errors/denied", "/_errors/unavailable"]) {
    assert.equal(studioRouteCoverage(graph, byPath(path)), "native", path);
    assert.equal(studioLiveWorkspacePath(graph, byPath(path)), undefined, path);
  }
  const operational = Object.values(graph.routes).filter(route => route.path === "/dashboard" || route.path.startsWith("/admin"));
  assert.ok(operational.length > 10);
  for (const route of operational) {
    assert.equal(studioRouteCoverage(graph, route), route.path === "/dashboard" ? "workspace-body" : "structure", route.path);
    assert.equal(studioLiveWorkspacePath(graph, route), route.path);
    assert.equal(studioLiveWorkspacePath(graph, { ...route, path: "https://example.invalid/" }), undefined);
  }
  const custom = byPath("/pages/visitor");
  assert.equal(studioRouteCoverage(graph, custom), "custom");
  assert.equal(studioRouteCoverage(graph, { ...custom, minAudience: "member" }), "structure");
  assert.equal(studioRouteCoverage(graph, { ...custom, enabled: false }), "unavailable");
  assert.equal(studioRouteCoverage({ ...graph, isSyntheticSandbox: true }, custom), "unavailable");
  assert.equal(studioLiveWorkspacePath(graph, byPath("/dashboard/servers/:serverId/settings")), undefined);
});
test("Home diagnostics never displace the authoritative visitor rendering", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const base = { route: graph.routes["route-home"], audience: "anonymous" as const, runtimeState: "default" as const,
    sandbox: false, diagnosticsRequested: false, standalone: false, componentComparison: false };

  assert.deepEqual(resolveStudioHomeCanvas(base), {
    primaryNative: true, diagnosticsAvailable: true, showDiagnostics: false,
  });
  assert.deepEqual(resolveStudioHomeCanvas({ ...base, diagnosticsRequested: true }), {
    primaryNative: true, diagnosticsAvailable: true, showDiagnostics: true,
  });
  for (const extra of [{ standalone: true }, { componentComparison: true }]) {
    assert.deepEqual(resolveStudioHomeCanvas({ ...base, diagnosticsRequested: true, ...extra }), {
      primaryNative: true, diagnosticsAvailable: false, showDiagnostics: false,
    });
  }
  for (const invalid of [
    { runtimeState: "loading" as const },
    { sandbox: true },
    { route: { ...base.route, enabled: false } },
    { route: { ...base.route, isSyntheticFixture: true } },
    { route: { ...base.route, minAudience: "member" as const } },
    { route: { ...base.route, documentId: "doc-about" } },
  ]) {
    assert.deepEqual(resolveStudioHomeCanvas({ ...base, diagnosticsRequested: true, ...invalid }), {
      primaryNative: false, diagnosticsAvailable: false, showDiagnostics: false,
    });
  }
});
