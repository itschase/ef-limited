import type { PublicationGraphImpact } from "./publicationGraphImpact";

export type WebsiteReviewBinding = { accountId: string; revision: number };

export function confirmWebsiteReview(input: {
  reviewed: WebsiteReviewBinding | null;
  current: WebsiteReviewBinding;
  unsaved: boolean;
  impact?: PublicationGraphImpact;
  nativeReviewAcknowledged: boolean;
}): "stale" | "acknowledgment-required" | "ready" {
  const { reviewed, current, unsaved, impact, nativeReviewAcknowledged } = input;
  if (!reviewed || unsaved || reviewed.accountId !== current.accountId ||
      !Number.isSafeInteger(reviewed.revision) || reviewed.revision !== current.revision) return "stale";
  if (!nativeReviewAcknowledged && (impact?.truncated ||
    impact?.routes.some(route => route.unverifiedChanges > 0))) return "acknowledgment-required";
  return "ready";
}
