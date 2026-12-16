import { applyStudioShellEdit } from "../../web/features/admin/StudioShellControls";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { projectPublicNativeShellProps, resolveNativePublicShell } from "../nativePublicShell";
import type { WebsiteLink } from "../website";

const link = (id: string, url: string, audience: WebsiteLink["audience"] = "everyone"): WebsiteLink => ({
  id, url, audience, label: id, enabled: true, icon: "none", placements: ["header","footer"], group: "default",
});
const setup = () => {
  const full = createDefaultPresentationConfig();
  const base = [link("a","/about"), link("admin","/admin/pages","admin"), link("b","/features"),
    link("protected","/dashboard"), link("c","/history")];
  assert.ok(full.pages);
  full.pages.site.navigation = base;
  const graph = migratePresentationToGraph(full);
  const shell = graph.shells["shell-public"];
  const navbar = shell.nodes["shell-public-navbar"];
  const footer = shell.nodes["shell-public-footer"];
  return { base, graph, shell, navbar, footer };
};

test("ordinary migration keeps all original shell settings, including inline mobile", () => {
  const { base, graph, shell } = setup();
  assert.equal(shell.mobileNavMode,"drawer");
  const view = resolveNativePublicShell("published",graph,base);
  assert.deepEqual(view,{ headerLinks: base, mobileLinks: base, footerLinks: base });
  assert.equal(view.headerLinks,base);
});

test("only deliberate published chrome markers affect layout and public label/order", () => {
  const { base, graph, shell, navbar, footer } = setup();
  shell.mobileNavMode = "none";
  shell.stickyHeader = true;
  shell.navigationStyle = "pills";
  shell.maxWidth = "wide";
  Object.assign(navbar.props, {
    publicShellMobileAuthored: true, publicShellStickyAuthored: true,
    publicShellNavigationAuthored: true, publicShellWidthAuthored: true,
    publicShellOrderAuthored: true, publicShellLabelEdits: ["a","admin","protected","b"],
    links: [base[4], { ...base[1], label:"Bad admin" }, { ...base[3], label:"Bad dashboard" },
      { ...base[2], url:"/evil", label:"Bad redirect" }, { ...base[0], label:"New about" }],
  });
  footer.props.publicShellLabelEdits = ["a"];
  footer.props.links = [{ ...base[0], label:"Footer about" }];
  const view = resolveNativePublicShell("published",graph,base);
  assert.deepEqual(view.headerLinks.map(({id,label,url})=>[id,label,url]),[
    ["c","c","/history"],["admin","admin","/admin/pages"],["b","b","/features"],
    ["protected","protected","/dashboard"],["a","New about","/about"],
  ]);
  assert.deepEqual(view.mobileLinks.map(entry=>entry.id),["admin","protected"]);
  assert.equal(view.footerLinks[0].label,"Footer about");
  assert.equal(view.style,"pills");
  assert.equal(view.sticky,true);
  assert.equal(view.width,"wide");
  assert.equal(resolveNativePublicShell("current",graph,base).mobile,undefined);
});

test("scope, locked and duplicate candidates do not leak or bind; unrelated account chrome unchanged", () => {
  const { base, shell, navbar } = setup();
  navbar.props.links = [{ ...base[0], locked:true }, base[2], base[2],
    { ...base[4], privateSecret:"discard", label:"Verified" }];
  navbar.props.publicShellLabelEdits = ["a","b","c"];
  assert.deepEqual(projectPublicNativeShellProps(shell,navbar), {
    publicShellLabelEdits: ["a","b","c"],
    publicShellLinkCandidates: [{ id:"c", url:"/history", audience:"everyone", label:"Verified" }],
  });
  const account = shell.nodes["shell-public-account"];
  account.props.publicShellMobileAuthored = true;
  assert.deepEqual(projectPublicNativeShellProps(shell,account),{});
});

test("typed public footer visibility hides a single placement and reverses without rewriting links", () => {
  const { base, graph, shell, footer } = setup();
  const edit = { type: "footer-link-visibility" as const, nodeId: footer.id, linkId: "a", expectedUrl: "/about", hidden: true };
  const edited = applyStudioShellEdit(shell, edit);
  assert.notEqual(edited, shell);
  assert.equal(edited.nodes[footer.id].props.links, footer.props.links);
  assert.equal(applyStudioShellEdit(edited, edit), edited);
  const next = { ...graph, shells: { ...graph.shells, [shell.id]: edited } };
  const editedFooter = edited.nodes[footer.id];
  const projectedFooter = { ...editedFooter, props: projectPublicNativeShellProps(edited, editedFooter) };
  const projected = { ...next, shells: { ...next.shells, [shell.id]: { ...edited, nodes: { ...edited.nodes, [footer.id]: projectedFooter } } } };
  const view = resolveNativePublicShell("published", projected, base);
  assert.equal(view.headerLinks, base);
  assert.equal(view.mobileLinks, base);
  assert.deepEqual(view.footerLinks, base.slice(1));
  assert.equal(resolveNativePublicShell("draft", next, base).footerLinks, base);
  assert.equal(resolveNativePublicShell("published", projected, [{ ...base[0], url: "/changed" }, ...base.slice(1)]).footerLinks.length, base.length);
  for (const bad of [
    { ...edit, nodeId: "shell-public-navbar" },
    { ...edit, expectedUrl: "/elsewhere" },
    { ...edit, linkId: "admin", expectedUrl: "/admin/pages" },
    { ...edit, linkId: "protected", expectedUrl: "/dashboard" },
  ]) assert.equal(applyStudioShellEdit(shell, bad), shell);
  const restored = applyStudioShellEdit(edited, { ...edit, hidden: false });
  assert.deepEqual(restored, shell);
  const undo = { ...next, shells: { ...next.shells, [shell.id]: shell } };
  assert.deepEqual(resolveNativePublicShell("published", undo, base), resolveNativePublicShell("published", graph, base));
});
test("footer visibility cannot hide required legal links or project unknown marker IDs", () => {
  const { shell, footer, graph, base } = setup();
  const required = { ...base[0], id: "custom-privacy-link", url: "/privacy-policy" };
  const source = { ...shell, nodes: { ...shell.nodes, [footer.id]: { ...footer, props: {
    ...footer.props, links: [required, ...base], publicShellFooterHidden: [required.id, "unknown-id"],
  } } } };
  assert.equal(applyStudioShellEdit(source, { type: "footer-link-visibility", nodeId: footer.id,
    linkId: required.id, expectedUrl: required.url, hidden: true }), source);
  assert.equal(projectPublicNativeShellProps(source, source.nodes[footer.id]).publicShellFooterHidden, undefined);
  const resolved = resolveNativePublicShell("published", { ...graph, shells: { ...graph.shells, [source.id]: source } }, [required, ...base]);
  assert.equal(resolved.footerLinks[0], required);
});
