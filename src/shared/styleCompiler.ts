import { resolveComponentDefinition } from "./graphResolution";
import type {
  ComponentDefinition,
  ContainerConditionRule,
  FluidScaleSpec,
  GraphNode,
  LogicalEdgeSpacing,
  NodeStyleDeclaration,
  PaintLayer,
  ShadowLayer,
  SharedStyleClass,
  StyleTokenSet,
  ViewportBreakpoint,
} from "./pageGraph";

export interface StyleCompileContext {
  breakpoint: ViewportBreakpoint;
  containerWidths?: Record<string, number>;
  nearestUnnamedContainerWidth?: number;
  interactionState?: "default" | "hover" | "focusVisible";
  reducedMotion?: boolean;
  forcedColors?: boolean;
  printMode?: boolean;
  tokens?: Record<string, StyleTokenSet>;
  activeTokenSetId?: string;
  sharedClasses?: Record<string, SharedStyleClass>;
  definitions?: Record<string, ComponentDefinition>;
}

export interface CascadeWinnerEntry {
  property: string;
  layer:
    | "definition"
    | "variant"
    | "shared_class"
    | "instance_local"
    | "responsive"
    | "container_query"
    | "interaction_state";
  sourceLabel: string;
  value: string;
}

export interface CompiledNodeStyleResult {
  scopeSelector: string;
  merged: NodeStyleDeclaration;
  cssDeclarations: Record<string, string>;
  inlineVars: Record<string, string>;
  trace: CascadeWinnerEntry[];
  warnings: string[];
  scopedCssText: string;
}

const DEFAULT_TOKENS: Record<string, string> = {
  "--ef-bg": "#09090B",
  "--ef-surface": "#121215",
  "--ef-card": "#18181B",
  "--ef-border": "#27272A",
  "--ef-text": "#FAFAFA",
  "--ef-muted": "#A1A1AA",
  "--ef-radius": "0.75rem",
  "--ef-measure": "65ch",
};

const CSS_TOKEN_PATTERN = /^var\(--[a-zA-Z0-9_-]+(?:,\s*[^)]+)?\)$/;
const SAFE_COLOR_PATTERN =
  /^(#[0-9a-fA-F]{3,8}|rgb\([^)]+\)|rgba\([^)]+\)|hsl\([^)]+\)|oklch\([^)]+\)|transparent|currentColor|inherit)$/;

export function sanitizeCssLengthOrKeyword(value: string | undefined): string | undefined {
  if (!value || typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed || /url\(|expression\(|javascript:/i.test(trimmed)) return undefined;
  if (/^[a-zA-Z0-9\s.,%()/*+\-]+$/.test(trimmed)) return trimmed;
  return undefined;
}

export function sanitizeSafeColor(value: string | undefined): string | undefined {
  if (!value || typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (/[{};<>\\]/.test(trimmed) || /url\s*\(/i.test(trimmed)) return undefined;
  if (CSS_TOKEN_PATTERN.test(trimmed) || SAFE_COLOR_PATTERN.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function formatFluidClamp(spec: FluidScaleSpec | string | undefined): string | undefined {
  if (!spec) return undefined;
  if (typeof spec === "string") return sanitizeCssLengthOrKeyword(spec);
  const min = sanitizeCssLengthOrKeyword(spec.min);
  const preferred = sanitizeCssLengthOrKeyword(spec.preferred);
  const max = sanitizeCssLengthOrKeyword(spec.max);
  if (!min || !preferred || !max) return min || max;
  return `clamp(${min}, ${preferred}, ${max})`;
}

export function compilePaintStack(layers: PaintLayer[] | undefined): {
  backgroundImage?: string;
  backgroundColor?: string;
  backgroundSize?: string;
  backgroundBlendMode?: string;
} {
  if (!layers || layers.length === 0) return {};
  const imageSegments: string[] = [];
  const sizes: string[] = [];
  const blends: string[] = [];
  let baseColor: string | undefined;

  for (const layer of layers) {
    if (layer.kind === "solid") {
      const safe = sanitizeSafeColor(layer.color);
      if (safe) {
        if (!baseColor && layers.length === 1) {
          baseColor = safe;
        } else {
          imageSegments.push(`linear-gradient(${safe}, ${safe})`);
          sizes.push("auto");
          blends.push(layer.blendMode || "normal");
        }
      }
    } else if (layer.kind === "linear_gradient" && Array.isArray(layer.stops) && layer.stops.length >= 2) {
      const stopsText = layer.stops
        .map((s) => {
          const safe = sanitizeSafeColor(s.color) || "transparent";
          const pct = Math.max(0, Math.min(100, Number(s.offsetPct) || 0));
          return `${safe} ${pct}%`;
        })
        .join(", ");
      const deg = Number.isFinite(layer.angleDeg) ? Math.round(layer.angleDeg!) : 180;
      imageSegments.push(`linear-gradient(${deg}deg, ${stopsText})`);
      sizes.push("100% 100%");
      blends.push(layer.blendMode || "normal");
    } else if (layer.kind === "image" && layer.imageUrl) {
      const trimmed = layer.imageUrl.trim();
      if (/^(\/|https:\/\/)/i.test(trimmed) && !/[)"'\\<>]/.test(trimmed)) {
        imageSegments.push(`url("${trimmed}")`);
        sizes.push(layer.size || "cover");
        blends.push(layer.blendMode || "normal");
      }
    }
  }

  return {
    ...(baseColor ? { backgroundColor: baseColor } : {}),
    ...(imageSegments.length ? { backgroundImage: imageSegments.join(", ") } : {}),
    ...(sizes.length ? { backgroundSize: sizes.join(", ") } : {}),
    ...(blends.some((b) => b !== "normal")
      ? { backgroundBlendMode: blends.join(", ") }
      : {}),
  };
}

export function compileShadows(shadows: ShadowLayer[] | undefined): string | undefined {
  if (!shadows || shadows.length === 0) return undefined;
  const parts = shadows
    .map((s) => {
      const x = sanitizeCssLengthOrKeyword(s.x) || "0px";
      const y = sanitizeCssLengthOrKeyword(s.y) || "0px";
      const blur = sanitizeCssLengthOrKeyword(s.blur) || "0px";
      const spread = sanitizeCssLengthOrKeyword(s.spread) || "0px";
      const color = sanitizeSafeColor(s.color) || "rgba(0,0,0,0.45)";
      return `${s.inset ? "inset " : ""}${x} ${y} ${blur} ${spread} ${color}`;
    })
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : undefined;
}

function applyLogicalSpacing(
  prefix: "margin" | "padding",
  edge: LogicalEdgeSpacing | undefined,
  layer: CascadeWinnerEntry["layer"],
  sourceLabel: string,
  outCss: Record<string, string>,
  traceMap: Map<string, CascadeWinnerEntry>,
) {
  if (!edge) return;
  const map: Array<[keyof LogicalEdgeSpacing, string]> = [
    ["blockStart", `${prefix}BlockStart`],
    ["blockEnd", `${prefix}BlockEnd`],
    ["inlineStart", `${prefix}InlineStart`],
    ["inlineEnd", `${prefix}InlineEnd`],
  ];
  for (const [k, cssKey] of map) {
    const val = sanitizeCssLengthOrKeyword(edge[k]);
    if (val) {
      outCss[cssKey] = val;
      traceMap.set(cssKey, { property: cssKey, layer, sourceLabel, value: val });
    }
  }
}

export function evaluateContainerRules(
  rules: ContainerConditionRule[] | undefined,
  containerWidths: Record<string, number> | undefined,
  nearestUnnamedWidth?: number,
): { matched: ContainerConditionRule[]; warnings: string[] } {
  const matched: ContainerConditionRule[] = [];
  const warnings: string[] = [];
  if (!rules || rules.length === 0) return { matched, warnings };
  for (const rule of rules) {
    const width = containerWidths && Object.hasOwn(containerWidths, rule.containerName) ? containerWidths[rule.containerName] : undefined;
    if (width === undefined) {
      warnings.push(
        nearestUnnamedWidth !== undefined
          ? `Container query "${rule.containerName}" skipped: found unnamed container (${nearestUnnamedWidth}px) instead of named ancestor "${rule.containerName}".`
          : `Container query "${rule.containerName}" has no matching named container ancestor.`,
      );
      continue;
    }
    const minOk = rule.minWidthPx === undefined || width >= rule.minWidthPx;
    const maxOk = rule.maxWidthPx === undefined || width <= rule.maxWidthPx;
    if (minOk && maxOk) {
      matched.push(rule);
    }
  }
  return { matched, warnings };
}

function mergeStyleLayer(
  merged: NodeStyleDeclaration,
  incoming: NodeStyleDeclaration | undefined,
  layer: CascadeWinnerEntry["layer"],
  sourceLabel: string,
  cssOut: Record<string, string>,
  traceMap: Map<string, CascadeWinnerEntry>,
) {
  if (!incoming) return;
  Object.assign(merged, incoming);
  const recordScalar = (prop: string, cssKey: string, val: string | undefined) => {
    if (val === undefined) return;
    cssOut[cssKey] = val;
    traceMap.set(cssKey, { property: prop, layer, sourceLabel, value: val });
  };

  if (incoming.display) recordScalar("display", "display", incoming.display);
  if (incoming.flexDirection) recordScalar("flexDirection", "flexDirection", incoming.flexDirection);
  if (incoming.flexWrap) recordScalar("flexWrap", "flexWrap", incoming.flexWrap);
  if (incoming.alignItems) recordScalar("alignItems", "alignItems", incoming.alignItems);
  if (incoming.justifyContent) {
    const value = incoming.justifyContent;
    recordScalar("justifyContent", "justifyContent", value === "between" || value === "around" ? "space-" + value : value);
  }
  if (incoming.gap) recordScalar("gap", "gap", sanitizeCssLengthOrKeyword(incoming.gap));
  if (incoming.rowGap) recordScalar("rowGap", "rowGap", sanitizeCssLengthOrKeyword(incoming.rowGap));
  if (incoming.columnGap) recordScalar("columnGap", "columnGap", sanitizeCssLengthOrKeyword(incoming.columnGap));
  if (incoming.subgridColumns) {
    recordScalar("gridTemplateColumns", "gridTemplateColumns", "subgrid");
  } else if (incoming.gridTemplateColumns) {
    recordScalar("gridTemplateColumns", "gridTemplateColumns", sanitizeCssLengthOrKeyword(incoming.gridTemplateColumns));
  }
  if (incoming.subgridRows) {
    recordScalar("gridTemplateRows", "gridTemplateRows", "subgrid");
  }
  if (incoming.gridColumnSpan && incoming.gridColumnSpan > 0) {
    recordScalar("gridColumn", "gridColumn", `span ${incoming.gridColumnSpan} / span ${incoming.gridColumnSpan}`);
  }
  if (incoming.measureCh && incoming.measureCh > 0) {
    recordScalar("maxInlineSize", "maxInlineSize", `${incoming.measureCh}ch`);
  } else if (incoming.maxInlineSize) {
    recordScalar("maxInlineSize", "maxInlineSize", sanitizeCssLengthOrKeyword(incoming.maxInlineSize));
  }
  if (incoming.viewportUnitFallback) {
    const fb = sanitizeCssLengthOrKeyword(incoming.viewportUnitFallback.fallback);
    const pref = sanitizeCssLengthOrKeyword(incoming.viewportUnitFallback.preferred);
    if (fb || pref) {
      recordScalar("minBlockSize", "minBlockSize", pref || fb);
    }
  } else if (incoming.minBlockSize) {
    recordScalar("minBlockSize", "minBlockSize", sanitizeCssLengthOrKeyword(incoming.minBlockSize));
  }
  if (incoming.containerType) {
    recordScalar("containerType", "containerType", incoming.containerType);
  }
  if (incoming.containerName) {
    recordScalar("containerName", "containerName", incoming.containerName.replace(/[^a-zA-Z0-9_-]/g, ""));
  }
  applyLogicalSpacing("margin", incoming.margin, layer, sourceLabel, cssOut, traceMap);
  applyLogicalSpacing("padding", incoming.padding, layer, sourceLabel, cssOut, traceMap);

  if (incoming.color) recordScalar("color", "color", sanitizeSafeColor(incoming.color));
  if (incoming.backgroundLayers) {
    const bg = compilePaintStack(incoming.backgroundLayers);
    if (bg.backgroundColor) recordScalar("backgroundColor", "backgroundColor", bg.backgroundColor);
    if (bg.backgroundImage) recordScalar("backgroundImage", "backgroundImage", bg.backgroundImage);
    if (bg.backgroundSize) recordScalar("backgroundSize", "backgroundSize", bg.backgroundSize);
    if (bg.backgroundBlendMode) recordScalar("backgroundBlendMode", "backgroundBlendMode", bg.backgroundBlendMode);
  }
  if (incoming.borderColor) recordScalar("borderColor", "borderColor", sanitizeSafeColor(incoming.borderColor));
  if (incoming.borderWidth) recordScalar("borderWidth", "borderWidth", sanitizeCssLengthOrKeyword(incoming.borderWidth));
  if (incoming.borderRadius) recordScalar("borderRadius", "borderRadius", sanitizeCssLengthOrKeyword(incoming.borderRadius));
  if (incoming.shadows) {
    const boxShadow = compileShadows(incoming.shadows);
    if (boxShadow) recordScalar("boxShadow", "boxShadow", boxShadow);
  }
  if (incoming.outline) recordScalar("outline", "outline", sanitizeCssLengthOrKeyword(incoming.outline));
  if (incoming.clipMask === "fade-bottom") {
    recordScalar(
      "maskImage",
      "maskImage",
      "linear-gradient(to bottom, black 75%, transparent 100%)",
    );
  } else if (incoming.clipMask === "pill") {
    recordScalar("borderRadius", "borderRadius", "9999px");
  } else if (incoming.clipMask === "none") {
    delete cssOut.maskImage;
    traceMap.set("maskImage", { property: "maskImage", layer, sourceLabel, value: "none" });
  }
  if (incoming.fontSize) recordScalar("fontSize", "fontSize", formatFluidClamp(incoming.fontSize));
  if (incoming.fontWeight) recordScalar("fontWeight", "fontWeight", sanitizeCssLengthOrKeyword(incoming.fontWeight));
  if (incoming.lineHeight) recordScalar("lineHeight", "lineHeight", sanitizeCssLengthOrKeyword(incoming.lineHeight));
  if (incoming.letterSpacing) recordScalar("letterSpacing", "letterSpacing", sanitizeCssLengthOrKeyword(incoming.letterSpacing));
  if (incoming.textAlign) recordScalar("textAlign", "textAlign", incoming.textAlign);
  if (incoming.opacity !== undefined) {
    recordScalar("opacity", "opacity", String(Math.max(0, Math.min(1, incoming.opacity))));
  }
  if (incoming.zIndex !== undefined) {
    recordScalar("zIndex", "zIndex", String(Math.round(incoming.zIndex)));
  }
  if (incoming.position) recordScalar("position", "position", incoming.position);
  if (incoming.insetBlockStart) {
    recordScalar("insetBlockStart", "insetBlockStart", sanitizeCssLengthOrKeyword(incoming.insetBlockStart));
  }
  if (incoming.overflow) recordScalar("overflow", "overflow", incoming.overflow);
  if (incoming.aspectRatio) {
    recordScalar("aspectRatio", "aspectRatio", sanitizeCssLengthOrKeyword(incoming.aspectRatio));
  }
  if (incoming.objectFit) recordScalar("objectFit", "objectFit", incoming.objectFit);
  if (incoming.objectPosition) {
    recordScalar("objectPosition", "objectPosition", sanitizeCssLengthOrKeyword(incoming.objectPosition));
  }
  if (incoming.transitionMs !== undefined) {
    recordScalar("transitionDuration", "transitionDuration", `${Math.max(0, Math.min(3000, incoming.transitionMs))}ms`);
  }
}

function collectNodeContainerRules(node: GraphNode, context: StyleCompileContext): ContainerConditionRule[] {
  const definition = context.definitions
    ? resolveComponentDefinition({ definitions: context.definitions }, node.definitionRef).definition
    : undefined;
  const root = definition?.rootNodeIds[0] ? definition.nodes[definition.rootNodeIds[0]] : undefined;
  return [
    ...(root?.containerRules ?? []),
    ...(node.sharedClassIds ?? []).flatMap(id => context.sharedClasses?.[id]?.containerRules ?? []),
    ...(node.containerRules ?? []),
  ].filter(rule => typeof rule.containerName === "string" && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(rule.containerName) &&
    !/^(none|initial|inherit|unset|revert|revert-layer|default)$/i.test(rule.containerName));
}

export function nodeContainerQueryNames(node: GraphNode, context: StyleCompileContext): string[] {
  return [...new Set(collectNodeContainerRules(node, context).map(rule => rule.containerName))].sort();
}

export function compileNodeStyles(
  node: GraphNode,
  context: StyleCompileContext,
): CompiledNodeStyleResult {
  const safeId = node.id.replace(/[^a-zA-Z0-9_-]/g, "");
  const scopeSelector = `[data-ef-authored-scope] [data-ef-node="${safeId}"]`;
  const merged: NodeStyleDeclaration = {};
  const cssDeclarations: Record<string, string> = {};
  const traceMap = new Map<string, CascadeWinnerEntry>();
  const warnings: string[] = [];

  // 1. Definition base + variant
  const def = context.definitions
    ? resolveComponentDefinition({ definitions: context.definitions }, node.definitionRef).definition
    : undefined;
  const defRoot = def?.rootNodeIds[0] ? def.nodes[def.rootNodeIds[0]] : undefined;
  if (defRoot?.styles) {
    mergeStyleLayer(
      merged,
      defRoot.styles,
      "definition",
      def?.name || "Definition",
      cssDeclarations,
      traceMap,
    );
  }
  if (node.variantId && def?.variantPresets) {
    const preset = def.variantPresets.find((v) => v.id === node.variantId);
    if (preset) {
      mergeStyleLayer(
        merged,
        preset.styles,
        "variant",
        `Variant: ${preset.label}`,
        cssDeclarations,
        traceMap,
      );
    }
  }

  // 2. Shared style classes
  for (const classId of node.sharedClassIds || []) {
    const cls = context.sharedClasses?.[classId];
    if (!cls) continue;
    mergeStyleLayer(
      merged,
      cls.styles,
      "shared_class",
      `Class: ${cls.name}`,
      cssDeclarations,
      traceMap,
    );
    const clsResponsive = cls.responsive?.[context.breakpoint];
    if (clsResponsive) {
      mergeStyleLayer(
        merged,
        clsResponsive,
        "responsive",
        `Class ${cls.name} (${context.breakpoint})`,
        cssDeclarations,
        traceMap,
      );
    }
  }

  // 3. Instance local
  mergeStyleLayer(
    merged,
    node.styles,
    "instance_local",
    `Node: ${node.name}`,
    cssDeclarations,
    traceMap,
  );

  // 4. Responsive breakpoint override on node
  if (node.responsiveStyles?.[context.breakpoint]) {
    mergeStyleLayer(
      merged,
      node.responsiveStyles[context.breakpoint],
      "responsive",
      `Breakpoint: ${context.breakpoint}`,
      cssDeclarations,
      traceMap,
    );
  }

  // 5. Named @container query rules
  const containerEval = evaluateContainerRules(
    collectNodeContainerRules(node, context),
    context.containerWidths,
    context.nearestUnnamedContainerWidth,
  );
  warnings.push(...containerEval.warnings);
  for (const rule of containerEval.matched) {
    mergeStyleLayer(
      merged,
      rule.styles,
      "container_query",
      `@container ${rule.containerName}`,
      cssDeclarations,
      traceMap,
    );
  }

  // 6. Interaction / OS accessibility / print states
  if (context.interactionState === "hover" && node.interactionStyles?.hover) {
    mergeStyleLayer(
      merged,
      node.interactionStyles.hover,
      "interaction_state",
      ":hover",
      cssDeclarations,
      traceMap,
    );
  }
  if (context.interactionState === "focusVisible" && node.interactionStyles?.focusVisible) {
    mergeStyleLayer(
      merged,
      node.interactionStyles.focusVisible,
      "interaction_state",
      ":focus-visible",
      cssDeclarations,
      traceMap,
    );
  }
  if (context.reducedMotion) {
    cssDeclarations.transitionDuration = "0ms";
    traceMap.set("transitionDuration", {
      property: "transitionDuration",
      layer: "interaction_state",
      sourceLabel: "prefers-reduced-motion",
      value: "0ms",
    });
    if (node.interactionStyles?.reducedMotion) {
      mergeStyleLayer(
        merged,
        node.interactionStyles.reducedMotion,
        "interaction_state",
        "prefers-reduced-motion",
        cssDeclarations,
        traceMap,
      );
    }
  }
  if (context.forcedColors) {
    if (node.interactionStyles?.forcedColors) {
      mergeStyleLayer(
        merged,
        node.interactionStyles.forcedColors,
        "interaction_state",
        "forced-colors",
        cssDeclarations,
        traceMap,
      );
    }
    if (!cssDeclarations.outline) {
      cssDeclarations.outline = "2px solid ButtonText";
      traceMap.set("outline", {
        property: "outline",
        layer: "interaction_state",
        sourceLabel: "forced-colors fallback",
        value: "2px solid ButtonText",
      });
    }
  }
  if (context.printMode && node.interactionStyles?.print) {
    mergeStyleLayer(
      merged,
      node.interactionStyles.print,
      "interaction_state",
      "@media print",
      cssDeclarations,
      traceMap,
    );
  }

  // Resolve active token set variables strictly inside authored scope + portal bridge
  const activeTokens = buildPortalBridgeVars(context, node.tokenContextId);

  const kebabPairs = Object.entries(cssDeclarations).map(([k, v]) => {
    const kebab = k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    return `${kebab}: ${v};`;
  });

  const scopedCssText = kebabPairs.length
    ? `${scopeSelector} { ${kebabPairs.join(" ")} }`
    : "";

  return {
    scopeSelector,
    merged,
    cssDeclarations,
    inlineVars: activeTokens,
    trace: [...traceMap.values()],
    warnings,
    scopedCssText,
  };
}

export function buildPortalBridgeVars(
  context: StyleCompileContext,
  tokenContextId?: string,
): Record<string, string> {
  const tokenMap =
    (tokenContextId && context.tokens?.[tokenContextId]?.tokens) ||
    (context.activeTokenSetId && context.tokens?.[context.activeTokenSetId]?.tokens) ||
    DEFAULT_TOKENS;
  const tokens = { ...DEFAULT_TOKENS };
  for (const [name, value] of Object.entries(tokenMap)) {
    if (/^--ef-[a-zA-Z0-9_-]+$/.test(name) && (sanitizeSafeColor(value) || sanitizeCssLengthOrKeyword(value))) {
      tokens[name] = value;
    }
  }
  return tokens;
}
