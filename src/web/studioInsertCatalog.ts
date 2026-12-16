import type { RouteManifestEntry } from "../shared/pageGraph";

export function studioInsertScope(
  route: Pick<RouteManifestEntry, "builtInKey" | "enabled" | "minAudience" | "isSyntheticFixture"> | undefined,
  sandbox: boolean | undefined,
) {
  if (!route || sandbox || route.isSyntheticFixture) return "preview-only" as const;
  if (route.builtInKey) return "native-draft" as const;
  if (!route.enabled || route.minAudience !== "anonymous") return "custom-gated" as const;
  return "custom-visitor" as const;
}

export const studioInsertScopeDescription = {
  "preview-only": "Preview only. This composition is not a visitor page.",
  "native-draft": "Draft only. Generic elements do not appear on the native page. Use Experimental composition where available.",
  "custom-gated": "Custom page. This route is disabled or restricted; insertion does not grant visitor access.",
  "custom-visitor": "Custom page draft. Save to keep changes, then review publication to verify what visitors will see.",
} as const;
