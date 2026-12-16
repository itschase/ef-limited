/** Admin-only report. Counts refer to changed graph fields, not visual diffs. */
export interface PublicationGraphImpact {
  routes: PublicationGraphImpactRoute[];
  truncated: boolean;
}
export interface PublicationGraphImpactRoute {
  routeId: string;
  path: string;
  projectedChanges: number;
  nonPublishedChanges: number;
  unverifiedChanges: number;
  /** Structural paths only, with no document values or notes. */
  examples: string[];
}
