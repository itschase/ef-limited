import assert from "node:assert/strict";
import test from "node:test";
import { adminOverviewScope, ADMIN_OVERVIEW_KEY } from "../../web/features/admin/useAdminOverview";
import type { SessionResponse } from "../../web/lib/api";

const session = (id: string, isAdmin: boolean, authenticated = true): SessionResponse =>
  ({ authenticated, user: { id, isAdmin } } as SessionResponse);

test("admin overview only enables confirmed admin identities and partitions the cache", () => {
  for (const viewer of [undefined, session("user", false), session("old-admin", true, false)]) {
    assert.deepEqual(adminOverviewScope(viewer), { accountId: null, queryKey: [...ADMIN_OVERVIEW_KEY, null] });
  }
  const first = adminOverviewScope(session("admin-a", true));
  const second = adminOverviewScope(session("admin-b", true));
  assert.deepEqual(first.queryKey, [...ADMIN_OVERVIEW_KEY, "admin-a"]);
  assert.notDeepEqual(first.queryKey, second.queryKey);
});
