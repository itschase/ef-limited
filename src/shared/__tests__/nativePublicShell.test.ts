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
