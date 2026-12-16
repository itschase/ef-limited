export type AudienceRole = "anonymous" | "member" | "manager" | "admin";
export type ViewportBreakpoint = "desktop" | "tablet" | "mobile";
export type RuntimeViewState =
  | "default"
  | "loading"
  | "empty"
  | "stale"
  | "unavailable"
  | "denied";

export const STATE_ONLY_ROOT_SLOT = "state-only";

export function getStateOnlyRootState(node: Pick<GraphNode, "parentId" | "slotName"> | undefined): Exclude<RuntimeViewState, "default"> | null {
  if (node?.parentId !== null || typeof node.slotName !== "string" || !node.slotName.startsWith(STATE_ONLY_ROOT_SLOT + ":")) return null;
  const state = node.slotName.slice(STATE_ONLY_ROOT_SLOT.length + 1);
  switch (state) {
    case "loading":
    case "empty":
    case "stale":
    case "unavailable":
    case "denied":
      return state;
    default:
      return null;
  }
}

export type ValueDisposition =
  | "authored"
  | "explicit_blank"
  | "inherited"
  | "intentionally_deleted";

export type SlotOverrideMode = "inherit" | "blank" | "replace";

export type SemanticElementKind =
  // L01-L10 Layout & Geometry
  | "section"
  | "container"
  | "stack"
  | "cluster"
  | "grid"
  | "column"
  | "grid_item"
  | "overlay"
  | "sticky"
  | "divider"
  // T01-T08 Text & Status
  | "heading"
  | "text"
  | "rich_article"
  | "list"
  | "quote"
  | "code_snippet"
  | "metadata_pair"
  | "badge"
  // M01-M08 Media & Assets
  | "image"
  | "gallery"
  | "carousel_slide"
  | "lightbox"
  | "icon"
  | "avatar"
  | "video_preview"
  | "asset_placeholder"
  // A01-A12 Interactive & Navigation
  | "link"
  | "button"
  | "button_group"
  | "popover"
  | "menu"
  | "disclosure"
  | "tabs"
  | "dialog"
  | "tooltip"
  | "pagination"
  | "toast"
  | "skip_link"
  // R01-R09 Forms & Controls
  | "form"
  | "fieldset"
  | "field_label"
  | "input"
  | "textarea"
  | "select"
  | "checkbox"
  | "file_upload"
  | "validation_summary"
  // C01-C11 Collections & Records
  | "collection"
  | "record_scope"
  | "field_binding"
  | "conditional_group"
  | "filter_bar"
  | "data_table"
  | "timeline"
  | "counters"
  | "state_panel"
  | "release_card"
  | "vehicle_detail"
  // S01-S09 Site Shells & Recipes
  | "navbar"
  | "mobile_menu"
  | "footer"
  | "account_menu"
  | "hero_recipe"
  | "creator_contact"
  | "widget_preview"
  | "setup_panel"
  | "error_shell"
  | "component_instance";

export interface PaintLayer {
  id: string;
  kind: "solid" | "linear_gradient" | "image";
  color?: string;
  angleDeg?: number;
  stops?: Array<{ color: string; offsetPct: number }>;
  imageUrl?: string;
  size?: "cover" | "contain" | "auto";
  opacity?: number;
  blendMode?: "normal" | "multiply" | "screen" | "overlay";
}

export interface ShadowLayer {
  id: string;
  x: string;
  y: string;
  blur: string;
  spread?: string;
  color: string;
  inset?: boolean;
}

export interface LogicalEdgeSpacing {
  blockStart?: string;
  blockEnd?: string;
  inlineStart?: string;
  inlineEnd?: string;
}

export interface FluidScaleSpec {
  min: string;
  preferred: string;
  max: string;
}

export interface NodeStyleDeclaration {
  display?: "block" | "flex" | "grid" | "inline-flex" | "none";
  flexDirection?: "row" | "column";
  flexWrap?: "nowrap" | "wrap";
  alignItems?: "start" | "center" | "end" | "stretch" | "baseline";
  justifyContent?: "start" | "center" | "end" | "between" | "around";
  gap?: string;
  rowGap?: string;
  columnGap?: string;
  gridTemplateColumns?: string;
  subgridColumns?: boolean;
  subgridRows?: boolean;
  gridColumnSpan?: number;
  maxInlineSize?: string;
  minBlockSize?: string;
  viewportUnitFallback?: { preferred: string; fallback: string };
  containerType?: "normal" | "inline-size" | "size";
  containerName?: string;
  margin?: LogicalEdgeSpacing;
  padding?: LogicalEdgeSpacing;
  color?: string;
  backgroundLayers?: PaintLayer[];
  borderColor?: string;
  borderWidth?: string;
  borderRadius?: string;
  shadows?: ShadowLayer[];
  outline?: string;
  clipMask?: "none" | "rounded" | "fade-bottom" | "pill";
  fontSize?: string | FluidScaleSpec;
  fontWeight?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: "start" | "center" | "end";
  measureCh?: number;
  opacity?: number;
  zIndex?: number;
  position?: "static" | "relative" | "sticky" | "absolute";
  insetBlockStart?: string;
  overflow?: "visible" | "hidden" | "auto" | "clip";
  aspectRatio?: string;
  objectFit?: "cover" | "contain" | "fill";
  objectPosition?: string;
  transitionMs?: number;
}

export interface ContainerConditionRule {
  id: string;
  containerName: string;
  minWidthPx?: number;
  maxWidthPx?: number;
  styles: NodeStyleDeclaration;
}

export interface InteractionStyleMap {
  hover?: NodeStyleDeclaration;
  focusVisible?: NodeStyleDeclaration;
  forcedColors?: NodeStyleDeclaration;
  reducedMotion?: NodeStyleDeclaration;
  print?: NodeStyleDeclaration;
}

export interface StyleTokenSet {
  id: string;
  name: string;
  tokens: Record<string, string>;
}

export interface SharedStyleClass {
  id: string;
  name: string;
  description?: string;
  styles: NodeStyleDeclaration;
  responsive?: Partial<Record<ViewportBreakpoint, NodeStyleDeclaration>>;
  containerRules?: ContainerConditionRule[];
  interaction?: InteractionStyleMap;
}

export interface FieldFormatterSpec {
  kind: "date" | "duration" | "currency" | "number" | "plural" | "text";
  locale?: string;
  timeZone?: "local" | "America/New_York" | "UTC" | string;
  hourCycle?: "12h" | "24h";
  currency?: string;
  singularLabel?: string;
  pluralLabel?: string;
  emptyText?: string;
  zeroText?: string;
  omitWhenMissing?: boolean;
}

export interface CalculatedFieldSpec {
  id: string;
  label: string;
  op: "duration_between" | "count_items" | "concat_safe" | "is_present";
  inputs: string[];
  outputType: "duration" | "number" | "string" | "boolean";
  minimumAudience?: AudienceRole;
}

export interface ConditionPredicateSpec {
  id: string;
  field: string;
  op: "eq" | "neq" | "gt" | "lt" | "present" | "absent" | "includes";
  value?: string | number | boolean;
  minimumAudience?: AudienceRole;
}

export interface DataBindingSpec {
  providerId:
    | "releases"
    | "release_detail"
    | "curated_annotations"
    | "release_timeline"
    | "monitoring_status"
    | "changelog"
    | "features_examples"
    | "server_summary"
    | "server_settings"
    | "user_collection";
  collectionId?: string;
  queryId?: string;
  fieldPath?: string;
  rowScopeName?: string;
  limit?: number;
  pinnedIds?: string[];
  sortKey?: string;
  sortDir?: "asc" | "desc";
  filters?: ConditionPredicateSpec[];
  formatter?: FieldFormatterSpec;
  calculation?: CalculatedFieldSpec;
  fallbackDisposition?: ValueDisposition;
  fallbackValue?: string;
  requiredAudience?: AudienceRole;
}

export interface ActionBindingSpec {
  actionId:
    | "navigate"
    | "select_alert_channel"
    | "save_server_settings"
    | "send_test_alert"
    | "deploy_widget"
    | "refresh_widget"
    | "setup_invite"
    | "toggle_notification_role"
    | "copy_contact_email"
    | "login_oauth"
    | "logout"
    | "open_modal"
    | "close_modal"
    | "retry_provider";
  label?: string;
  target?: string;
  requiredContext?: "none" | "guildId" | "listingId" | "user";
  minimumAudience?: AudienceRole;
  simulationOnlyNotice?: string;
}

export interface SlotDeclaration {
  name: string;
  label: string;
  allowedKinds?: SemanticElementKind[];
  minItems?: number;
  maxItems?: number;
  required?: boolean;
}

export interface ComponentDefinition {
  id: string;
  version: number;
  name: string;
  description?: string;
  category: "layout" | "content" | "data" | "recipe" | "chrome" | "user";
  slots: SlotDeclaration[];
  rootNodeIds: string[];
  nodes: Record<string, GraphNode>;
  variantPresets?: Array<{ id: string; label: string; styles: NodeStyleDeclaration }>;
  lockedByPolicy?: boolean;
  versions?: Record<number, Omit<ComponentDefinition, "versions">>;
}

export interface NodeLocalNote {
  id: string;
  authorId: string;
  text: string;
  state: RuntimeViewState;
  resolved: boolean;
  createdAt: number;
  orphaned?: boolean;
}

export interface GraphNode {
  id: string;
  kind: SemanticElementKind;
  name: string;
  parentId: string | null;
  slotName: string;
  order: number;
  disposition: ValueDisposition;
  locked?: boolean;
  lockReason?: string;
  definitionRef?: { definitionId: string; version: number };
  variantId?: string;
  sharedClassIds?: string[];
  slotOverrides?: Record<
    string,
    {
      mode: SlotOverrideMode;
      nodeIds?: string[];
      disposition?: ValueDisposition;
    }
  >;
  props: Record<string, unknown>;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  decorative?: boolean;
  altText?: string;
  visibleAudiences?: AudienceRole[];
  stateBranches?: Partial<Record<RuntimeViewState, string[]>>;
  binding?: DataBindingSpec;
  action?: ActionBindingSpec;
  styles?: NodeStyleDeclaration;
  responsiveStyles?: Partial<Record<ViewportBreakpoint, NodeStyleDeclaration>>;
  containerRules?: ContainerConditionRule[];
  interactionStyles?: InteractionStyleMap;
  tokenContextId?: string;
  localNotes?: NodeLocalNote[];
  originTag?: "migrated_legacy" | "authored" | "synthetic_fixture" | "recipe";
  legacySourceKey?: string;
}

export interface ShellTemplate {
  id: string;
  name: string;
  kind: "public" | "workspace" | "minimal" | "blank";
  headerNodeIds: string[];
  footerNodeIds: string[];
  mobileNavMode: "drawer" | "inline" | "none";
  stickyHeader: boolean;
  navigationStyle: "links" | "pills";
  maxWidth: "standard" | "wide" | "full";
  nodes: Record<string, GraphNode>;
}

export interface ErrorDocVariant {
  kind: "not_found" | "unavailable" | "denied";
  httpStatus: 404 | 503 | 403;
  heading: string;
  body: string;
  primaryActionLabel: string;
  primaryActionHref: string;
  secondaryActionLabel?: string;
  documentId?: string;
}

export interface RouteFolder {
  id: string;
  name: string;
  parentFolderId: string | null;
  order: number;
}

export interface RouteManifestEntry {
  id: string;
  slug: string;
  path: string;
  aliases: string[];
  locale: string;
  folderId: string | null;
  order: number;
  shellId: string;
  documentId: string;
  title: string;
  description: string;
  robots: "index,follow" | "noindex,nofollow";
  canonicalMode: "self" | "custom";
  canonicalCustom?: string;
  socialImageRef?: string;
  minAudience: AudienceRole;
  dynamicKey?: "packageId" | "serverId" | "slug";
  enabled: boolean;
  builtInKey?:
    | "home"
    | "features"
    | "about"
    | "privacy"
    | "terms"
    | "history"
    | "history_detail"
    | "changelog"
    | "dashboard"
    | "server_settings"
    | "admin_overview"
    | "admin_servers"
    | "admin_onboarding"
    | "admin_widgets"
    | "admin_embeds"
    | "admin_metadata"
    | "admin_images"
    | "admin_pages"
    | "admin_hero"
    | "admin_changelog"
    | "admin_monitor"
    | "admin_dispatch"
    | "admin_testing"
    | "admin_bot"
    | "error_not_found"
    | "error_unavailable"
    | "error_denied";
  initializedBlank?: boolean;
  isSyntheticFixture?: boolean;
  errorDocs?: {
    notFoundId?: string;
    unavailableId?: string;
    deniedId?: string;
  };
}

export interface PageGraphDocument {
  id: string;
  routeId: string;
  rootNodeIds: string[];
  nativeHomeSections?: import("./nativeHomeSections").NativeHomeSections;
  nodes: Record<string, GraphNode>;
  salvagedNodes: Record<
    string,
    {
      node: GraphNode;
      removedFromParentId: string | null;
      removedFromSlot: string;
      removedAt: number;
      reason: string;
    }
  >;
  stateBranches?: Partial<Record<RuntimeViewState, string[]>>;
}

export type CollectionFieldType =
  | "text"
  | "rich_text"
  | "number"
  | "currency"
  | "date"
  | "boolean"
  | "enum"
  | "media"
  | "url"
  | "reference";

export interface CollectionFieldSchema {
  id: string;
  key: string;
  label: string;
  type: CollectionFieldType;
  required?: boolean;
  unique?: boolean;
  enumValues?: string[];
  minimumAudience?: AudienceRole;
  many?: boolean;
}

export interface UserCollectionSchema {
  id: string;
  name: string;
  version: number;
  fields: CollectionFieldSchema[];
  rows: Array<{
    id: string;
    locale?: string;
    status: "published" | "draft";
    values: Record<string, unknown>;
  }>;
}

export interface CuratedReleaseAnnotation {
  listingId: string;
  editorialBadge?: string;
  ownerNote?: string;
  attribution?: string;
  supplementalMediaUrls?: string[];
  estimatedNote?: string;
  updatedAt: number;
}

export interface MigrationRouteLedgerEntry {
  routeId: string;
  path: string;
  sourceOwner: string;
  atomCount: number;
  preservedExactCopy: boolean;
  initializedBlank: boolean;
  discrepanciesResolved: string[];
  digest: string;
}

export interface SiteGraphDocument {
  schemaVersion: 2;
  documentRevision: number;
  rendererCapabilityVersion: number;
  activeTokenSetId: string;
  tokenSets: Record<string, StyleTokenSet>;
  sharedClasses: Record<string, SharedStyleClass>;
  shells: Record<string, ShellTemplate>;
  definitions: Record<string, ComponentDefinition>;
  folders: Record<string, RouteFolder>;
  routes: Record<string, RouteManifestEntry>;
  documents: Record<string, PageGraphDocument>;
  collections: Record<string, UserCollectionSchema>;
  curatedAnnotations: Record<string, CuratedReleaseAnnotation>;
  errorVariants: Record<"not_found" | "unavailable" | "denied", ErrorDocVariant>;
  migrationLedger: MigrationRouteLedgerEntry[];
  sourceLegacyDigest: string;
  isSyntheticSandbox?: boolean;
}

export const AUDIENCE_RANK: Record<AudienceRole, number> = {
  anonymous: 0,
  member: 1,
  manager: 2,
  admin: 3,
};

export function hasAudienceAccess(
  viewer: AudienceRole,
  required: AudienceRole = "anonymous",
): boolean {
  return AUDIENCE_RANK[viewer] >= AUDIENCE_RANK[required];
}

export function deterministicDigest(value: unknown): string {
  const input = JSON.stringify(value) || "";
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + ((h1 >>> 0) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}
