import { useQuery } from "@tanstack/react-query";
import { apiFetch, type AdminOverviewResponse, type SessionResponse } from "@/lib/api";
import { useSession } from "@/features/auth/useAuthActions";

export const ADMIN_OVERVIEW_KEY = ["admin-overview"] as const;

export function adminOverviewScope(session?: SessionResponse) {
  const accountId = session?.authenticated && session.user?.isAdmin ? session.user.id : null;
  return { accountId, queryKey: [...ADMIN_OVERVIEW_KEY, accountId] as const };
}

export function useAdminOverviewScope() {
  const { data: session, isError } = useSession();
  return adminOverviewScope(isError ? undefined : session);
}

export function useAdminOverview() {
  const { accountId, queryKey } = useAdminOverviewScope();
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => {
      if (!accountId) throw new Error("Admin overview requires an authorized session.");
      return apiFetch<AdminOverviewResponse>("/api/admin/overview", { signal });
    },
    enabled: Boolean(accountId),
    staleTime: 120_000,
    refetchInterval: 300_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });
  return { ...query, overviewKey: queryKey, overviewAccountId: accountId };
}
