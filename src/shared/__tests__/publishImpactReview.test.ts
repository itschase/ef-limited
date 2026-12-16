import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PublishImpactReview } from "../../web/features/admin/PublishImpactReview";

test("publish impact tells live fields, draft-only edits, and unverified edits apart", () => {
  const view = renderToStaticMarkup(createElement(PublishImpactReview, { impact: {
    routes: [{ routeId: "route-home", path: "/", projectedChanges: 2, nonPublishedChanges: 1, unverifiedChanges: 3,
      examples: ["Section spacing"] }], truncated: true,
  } }));
  assert.match(view, /aria-label="Publish impact"/);
  assert.match(view, /<dt>Live fields<\/dt><dd>2<\/dd>/);
  assert.match(view, /<dt>Draft only<\/dt><dd>1<\/dd>/);
  assert.match(view, /<dt>Not verified<\/dt><dd>3<\/dd>/);
  assert.match(view, /Examples to review: Section spacing/);
  assert.match(view, /This is a partial list/);
});

test("missing impact data does not imply that no changes will publish", () => {
  assert.equal(renderToStaticMarkup(createElement(PublishImpactReview, {})), "");
  const empty = renderToStaticMarkup(createElement(PublishImpactReview, { impact: { routes: [], truncated: false } }));
  assert.match(empty, /No changed Studio fields were identified in this review/);
  assert.doesNotMatch(empty, /Nothing will publish/);
});
