import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StudioFeaturesReference, scopeStudioFeaturesCopy } from "../../web/features/admin/StudioFeaturesReference";
import { DEFAULT_SITE_PAGES_CONFIG } from "../presentation";

test("Features reference focus filters native section order without restoring disabled or blank sections", () => {
  const copy = { ...DEFAULT_SITE_PAGES_CONFIG.features,
    sectionOrder: ["metadata_demo", "galleries", "widget_showcase"] as const,
    showGalleries: false, sectionText: { "features-text-18": "Exact  copy & markup." },
  };
  const input = { ...copy, sectionOrder: [...copy.sectionOrder] };
  const focused = scopeStudioFeaturesCopy(input, "widget_showcase");
  assert.deepEqual(focused.sectionOrder, ["widget_showcase"]);
  assert.equal(focused.sectionText, input.sectionText);
  assert.deepEqual(input.sectionOrder, ["metadata_demo", "galleries", "widget_showcase"]);
  assert.deepEqual(scopeStudioFeaturesCopy(input, "galleries").sectionOrder, []);
  assert.deepEqual(scopeStudioFeaturesCopy(input, "archive_showcase").sectionOrder, []);
  assert.deepEqual(scopeStudioFeaturesCopy({ ...input, initializedBlank: true, sectionOrder: [] }, "widget_showcase").sectionOrder, []);
  assert.equal(scopeStudioFeaturesCopy(input), input);
});

test("native Features reference is isolated and does not emit public copy outside the local preview frame", () => {
  const html = renderToStaticMarkup(createElement(StudioFeaturesReference, {
    featuresCopy: { ...DEFAULT_SITE_PAGES_CONFIG.features, heading: "Exact  native heading" },
    viewportWidth: 375, focusSection: "widget_showcase",
  }));
  assert.match(html, /sandbox="allow-same-origin"/);
  assert.match(html, /connect-src &#x27;none&#x27;/);
  assert.match(html, /img-src &#x27;self&#x27; data: blob:/);
  assert.doesNotMatch(html, /allow-scripts|allow-popups|Exact  native heading/);
});
