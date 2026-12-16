/** Native item-template placement. No provider settings or item values cross this boundary. */
export const releaseBadgeSlots = ["media", "before-title", "after-title", "after-times", "hidden"] as const;
export const releaseMetadataSlots = ["before-times", "before-summary", "after-summary", "hidden"] as const;

export interface NativeReleaseSlots {
  badge?: typeof releaseBadgeSlots[number];
  metadata?: typeof releaseMetadataSlots[number];
}

/** Missing or unsupported placements inherit the native layout independently. */
export function readNativeReleaseSlots(value: unknown): NativeReleaseSlots | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const slots: NativeReleaseSlots = {};
  if (Object.hasOwn(value, "badge") && "badge" in value) {
    const badge = releaseBadgeSlots.find(slot => slot === value.badge);
    if (badge) slots.badge = badge;
  }
  if (Object.hasOwn(value, "metadata") && "metadata" in value) {
    const metadata = releaseMetadataSlots.find(slot => slot === value.metadata);
    if (metadata) slots.metadata = metadata;
  }
  return slots.badge || slots.metadata ? slots : undefined;
}
