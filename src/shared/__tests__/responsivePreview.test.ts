import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResponsivePreview } from "../../web/components/common/ResponsivePreview";

test("isolated preview declares viewport dimensions independently from its viewport fit and disallows scripts and forms", () => {
  const html = renderToStaticMarkup(createElement(ResponsivePreview, {
    width: 375, height: 812, scaleMode: "actual", isolated: true,
    children: "unmounted until the local frame is ready",
  }));
  assert.match(html, /sandbox="allow-same-origin"/);
  assert.match(html, /html,body\{margin:0;border:0;padding:0\}/);
  assert.match(html, /connect-src &#x27;none&#x27;/);
  assert.match(html, /form-action &#x27;none&#x27;/);
  assert.match(html, /title="Public page preview at 375 by 812px"/);
  assert.match(html, /width:375px;height:812px;transform:scale\(1\)/);
  assert.doesNotMatch(html, /allow-scripts|unmounted until/);
});

test("default preview avoids sandboxing existing callers and handles non-finite dimensions", () => {
  const html = renderToStaticMarkup(createElement(ResponsivePreview, { width: Number.NaN, height: -1, children: null }));
  assert.doesNotMatch(html, /sandbox=|srcDoc=/i);
  assert.match(html, /width:768px;height:640px;transform:scale\(1\)/);
});
