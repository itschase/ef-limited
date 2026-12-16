import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ChangelogStudioReference } from "../../web/features/changelog/ChangelogPage";
import { DEFAULT_SITE_CONTENT } from "../siteContent";
import type { AudienceRole } from "../pageGraph";

test("Changelog preview separates authenticated viewers and renders the native gate without cached member notes", () => {
  const client = new QueryClient();
  const user = { id: "123456789012345678", username: "Fixture", isAdmin: true };
  const site = { ...DEFAULT_SITE_CONTENT, changelogHeading: "Fixture heading", changelogDescription: "Fixture description" };
  const entry = { version: "0.0.1-fixture", title: "Visible member note", date: "2026-01-01", summary: "Approved fixture release summary",
    published: true, highlights: ["Fixture highlight"], additions: [], improvements: [], fixes: [] };
  client.setQueryData(["session"], { authenticated: true, user });
  client.setQueryData(["studio-release-notes", user.id], { entries: [entry] });
  client.setQueryData(["release-notes"], { entries: [{ ...entry, title: "Different native cache entry" }] });
  const render = (audience: AudienceRole) => renderToStaticMarkup(createElement(QueryClientProvider, { client },
    createElement(ChangelogStudioReference, { site, audience })));

  const owner = render("member");
  assert.match(owner, /Fixture heading/);
  assert.match(owner, /Fixture description/);
  assert.match(owner, /Visible member note/);
  assert.match(owner, /Fixture highlight/);
  assert.match(owner, /Refresh Changelog/);
  assert.doesNotMatch(owner, /Manage Release Notes|Different native cache entry/);
  const guest = render("anonymous");
  assert.match(guest, /Sign In to Continue/);
  assert.match(guest, /aria-disabled="true"/);
  assert.doesNotMatch(guest, /Visible member note|Different native cache entry|Refresh Changelog/);

  client.setQueryData(["session"], { authenticated: false, user });
  assert.match(render("member"), /Sign In to Continue/, "a user object alone is not a verified preview session");
  client.setQueryData(["session"], { authenticated: false, user: null });
  const noSession = render("member");
  assert.match(noSession, /Sign In to Continue/);
  assert.doesNotMatch(noSession, /Visible member note/);
  client.clear();
});
