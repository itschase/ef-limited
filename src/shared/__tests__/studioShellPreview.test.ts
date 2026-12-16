import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import type { ShellTemplate, ViewportBreakpoint } from "../pageGraph";

test("Studio shell preview responds to mode, navigation style, width and sticky controls only within preview", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const document = graph.documents["doc-home"];
  const original = graph.shells["shell-public"];
  const render = (shell: ShellTemplate, breakpoint: ViewportBreakpoint, previewMode = true) =>
    renderToStaticMarkup(createElement(GraphRenderer, { document, graph, shell, breakpoint, renderShellChrome: true, previewMode }));
  const edited: ShellTemplate = { ...original, navigationStyle: "pills", mobileNavMode: "drawer", stickyHeader: true, maxWidth: "wide" };
  const mobile = render(edited, "mobile");
  assert.match(mobile, /<details data-ef-shell-mobile-menu/);
  assert.match(mobile, /aria-label="Primary navigation"/);
  assert.match(mobile, /rounded-full border border-border px-2.5/);
  assert.match(mobile, /class="sticky top-0 z-20 bg-background"/);
  assert.match(mobile, /max-w-7xl/);
  assert.doesNotMatch(mobile, /<a[^>]*href=/);
  const hidden = render({ ...edited, mobileNavMode: "none" }, "mobile");
  assert.doesNotMatch(hidden, /Primary navigation|data-ef-shell-mobile-menu/);
  assert.match(hidden, /Footer navigation/);
  const inline = render({ ...edited, mobileNavMode: "inline", maxWidth: "standard" }, "mobile");
  assert.match(inline, /Primary navigation/);
  assert.doesNotMatch(inline, /data-ef-shell-mobile-menu/);
  assert.match(inline, /max-w-5xl/);
  const desktop = render({ ...edited, mobileNavMode: "none" }, "desktop");
  assert.match(desktop, /Primary navigation/);
  const notPreview = render(edited, "mobile", false);
  assert.doesNotMatch(notPreview, /data-ef-shell-mobile-menu|sticky top-0 z-20|rounded-full border border-border px-2.5/);
  assert.equal(original, graph.shells["shell-public"]);
});
