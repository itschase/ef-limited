import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { HomeCommunityInviteContext } from "../../web/features/homepage/HomeCommunitySection";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";

test("Home community composition requires the same valid invite as native Home", () => {
  const source = createDefaultPresentationConfig();
  source.pages!.home.showCommunity = true;
  source.pages!.home.communityCtaUrl = "";
  const graph = migratePresentationToGraph(source);
  const document = graph.documents["doc-home"];
  const anchor = document.nodes["home-community"];
  assert.ok(anchor);
  const render = (url: string | null) => renderToStaticMarkup(createElement(HomeCommunityInviteContext.Provider, {
    value: url, children: createElement(GraphRenderer, { graph, document, previewMode: true }),
  }));
  for (const candidate of [null, "javascript:alert(1)", "http://not-approved.invalid"]) {
    const closed = render(candidate);
    assert.doesNotMatch(closed, /data-ef-node="home-community"/);
    assert.match(closed, /home-feature-/, "unrelated graph quotes remain");
  }
  const fallback = render("https://discord.gg/verified-fixture");
  assert.match(fallback, /<section[^>]*data-ef-node="home-community"/);
  assert.match(fallback, /<button[^>]*disabled=""/);
  assert.doesNotMatch(fallback, /href="https:\/\/discord\.gg\/verified-fixture"/);
  anchor.props.communityCtaUrl = "https://discord.gg/explicit-fixture";
  assert.match(render(null), /data-ef-node="home-community"/);
});

test("a restricted migrated community CTA stays absent from anonymous composition", () => {
  const source = createDefaultPresentationConfig();
  source.pages!.home.showCommunity = true;
  source.pages!.home.communityCtaUrl = "https://discord.gg/approved-fixture";
  const graph = migratePresentationToGraph(source);
  const document = graph.documents["doc-home"];
  const action = document.nodes["home-community-join"];
  action.props.label = "Restricted fixture label";
  action.visibleAudiences = ["admin"];
  const html = renderToStaticMarkup(createElement(GraphRenderer, { graph, document, previewMode: true }));
  assert.match(html, /data-ef-node="home-community"/);
  assert.doesNotMatch(html, /Restricted fixture label/);
});