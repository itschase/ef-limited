import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { applyStudioShellEdit } from "../../web/features/admin/StudioShellControls";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("shared chrome label edits retain navigation identity, destination, audience and exact neighboring copy", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const shell = graph.shells["shell-public"];
  const navbar = shell.headerNodeIds.map((id) => shell.nodes[id]).find((n) => n.kind === "navbar")!;
  const links = navbar.props.links as Array<{ id: string; label: string; url: string }>;
  const first = links[0];
  const edit = {
    type: "link-label" as const, nodeId: navbar.id, property: "links" as const,
    linkId: first.id, expectedLabel: first.label, label: "Browse  the archive & media",
  };
  const updated = applyStudioShellEdit(shell, edit);
  assert.notEqual(updated, shell);
  assert.deepEqual(updated.nodes[navbar.id].props.links, [{ ...first, label: edit.label }, ...links.slice(1)]);
  assert.equal((navbar.props.links as typeof links)[0].label, first.label);
  assert.equal(applyStudioShellEdit(updated, edit), updated);
  assert.equal(applyStudioShellEdit(shell, { ...edit, label: "   " }), shell);
  const html = renderToStaticMarkup(createElement(GraphRenderer, {
    document: graph.documents["doc-home"], graph, shell: updated, renderShellChrome: true, previewMode: true,
  }));
  assert.match(html, /<button[^>]*>Browse  the archive &amp; media<\/button>/);
  assert.doesNotMatch(html, /<a[^>]*href=/);
});

test("label edit fails closed for action links and ambiguous IDs", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const shell = graph.shells["shell-public"];
  const navbar = shell.headerNodeIds.map((id) => shell.nodes[id]).find((n) => n.kind === "navbar")!;
  const link = { id: "test", label: "Current", url: "/history", action: "logout" };
  const edit = { type: "link-label" as const, nodeId: navbar.id, property: "links" as const,
    linkId: link.id, expectedLabel: link.label, label: "New" };
  const withLinks = (links: unknown[]) => ({ ...shell, nodes: { ...shell.nodes, [navbar.id]: { ...navbar, props: { ...navbar.props, links } } } });
  const action = withLinks([link]);
  assert.equal(applyStudioShellEdit(action, edit), action);
  const duplicates = withLinks([{ ...link, action: undefined }, { ...link, action: undefined }]);
  assert.equal(applyStudioShellEdit(duplicates, edit), duplicates);
});
