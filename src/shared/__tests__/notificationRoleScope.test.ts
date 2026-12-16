import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NotificationRoleControl, notificationRoleQueryKey } from "../../web/components/common/NotificationRoleControl";
import { SESSION_QUERY_KEY } from "../../web/features/auth/useAuthActions";

test("notification roles never reuse another account, guild, or scope's cached settings", () => {
  const query = new QueryClient();
  const first = "1001", second = "1002", guild = "9001";
  query.setQueryData(notificationRoleQueryKey(first, "dashboard", guild), {
    mode: "existing", roles: [{ id: "1", name: "Fixture manager role" }], roleIds: ["1"],
  });
  query.setQueryData(notificationRoleQueryKey(first, "admin", guild), { mode: "existing", roles: [{ id: "2", name: "Fixture admin role" }], roleIds: ["2"] });
  const html = (id: string | undefined, scope: "admin" | "dashboard", guildId: string, isAdmin = false) => {
    query.setQueryData(SESSION_QUERY_KEY, { authenticated: !!id, user: id ? { id, isAdmin } : null });
    return renderToStaticMarkup(createElement(QueryClientProvider, { client: query },
      createElement(NotificationRoleControl, { scope, guildId })));
  };
  assert.match(html(first, "dashboard", guild), /Fixture manager role/);
  assert.doesNotMatch(html(second, "dashboard", guild), /Fixture manager role/);
  assert.equal(html(first, "admin", guild), "");
  assert.match(html(first, "admin", guild, true), /Fixture admin role/);
  assert.doesNotMatch(html(first, "dashboard", "9002"), /Fixture manager role/);
  assert.equal(html(undefined, "dashboard", guild), "");
});
