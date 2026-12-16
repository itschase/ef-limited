import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { applyStudioShellEdit } from "../../web/features/admin/StudioShellControls";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import type { ShellTemplate, ViewportBreakpoint } from "../pageGraph";

test("Studio shell preview responds to mode, navigation style, width and sticky controls only within preview", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const document = graph.documents["doc-home"];
  const original = graph.shells["shell-public"];
  const render = (shell: ShellTemplate, breakpoint: ViewportBreakpoint, previewMode = true) =>
    renderToStaticMarkup(createElement(GraphRenderer, { document, graph, shell, breakpoint, renderShellChrome: true, previewMode }));
  const navbar = original.nodes["shell-public-navbar"];
  const edited: ShellTemplate = { ...original, navigationStyle: "pills", mobileNavMode: "drawer", stickyHeader: true, maxWidth: "wide",
    nodes: { ...original.nodes, [navbar.id]: { ...navbar, props: { ...navbar.props, publicShellMobileAuthored: true, publicShellWidthAuthored: true } } } };
  assert.doesNotMatch(render(original, "mobile"), /data-ef-shell-mobile-menu/);
  const mobile = render(edited, "mobile");
  assert.match(mobile, /<details data-ef-shell-mobile-menu/);
  assert.match(mobile, /aria-label="Primary navigation"/);
  assert.match(mobile, /rounded-full border border-border px-2.5/);
  assert.match(mobile, /class="sticky top-0 z-20 bg-background"/);
  assert.match(mobile, /max-w-\[100rem\]/);
  assert.doesNotMatch(mobile, /<a[^>]*href=/);
  const hidden = render({ ...edited, mobileNavMode: "none" }, "mobile");
  assert.doesNotMatch(hidden, /Primary navigation|data-ef-shell-mobile-menu/);
  assert.match(hidden, /Footer navigation/);
  const inline = render({ ...edited, mobileNavMode: "inline", maxWidth: "standard" }, "mobile");
  assert.match(inline, /Primary navigation/);
  assert.doesNotMatch(inline, /data-ef-shell-mobile-menu/);
  assert.match(inline, /max-w-7xl/);
  const desktop = render({ ...edited, mobileNavMode: "none" }, "desktop");
  assert.match(desktop, /Primary navigation/);
  const notPreview = render(edited, "mobile", false);
  assert.doesNotMatch(notPreview, /data-ef-shell-mobile-menu|sticky top-0 z-20|rounded-full border border-border px-2.5/);
  assert.equal(original, graph.shells["shell-public"]);
});

test("an explicit mobile edit can select the migrated value and mobile labels preview independently", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const original = graph.shells["shell-public"];
  const headerId = "shell-public-navbar";
  const mobileId = "shell-public-mobile-menu";
  const drawer = applyStudioShellEdit(original, { type: "mobile", value: "drawer" });
  assert.equal(drawer.nodes[headerId].props.publicShellMobileAuthored, true);
  const reset = applyStudioShellEdit(drawer, { type: "inherit-mobile" });
  assert.equal(reset.nodes[headerId].props.publicShellMobileAuthored, undefined);
  const links = drawer.nodes[mobileId].props.links as Array<{ id: string; label: string; audience: string }>;
  const target = links.find(link => link.audience === "everyone")!;
  assert.ok(target);
  const edited = applyStudioShellEdit(drawer, { type: "link-label", nodeId: mobileId, property: "links",
    linkId: target.id, expectedLabel: target.label, label: "Override for narrow screens" });
  const render = (breakpoint: ViewportBreakpoint) => renderToStaticMarkup(createElement(GraphRenderer, {
    document: graph.documents["doc-home"], graph, shell: edited, breakpoint, renderShellChrome: true, previewMode: true,
  }));
  assert.match(render("mobile"), /Override for narrow screens/);
  assert.doesNotMatch(render("desktop"), /Override for narrow screens/);
});
