import {
  normalizeHeroConfig,
  normalizeSitePagesConfig,
  type HeroConfig,
  type SitePagesConfig,
} from "./presentation";
import { websiteDraftErrors } from "./websiteValidation";

const pageKeys = ["site", "home", "features", "about", "privacy", "terms"] as const;
const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (!record(value)) return JSON.stringify(value) ?? "undefined";
  return "{" + Object.keys(value).sort()
    .filter(key => value[key] !== undefined)
    .map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
}

export function reviewWebsiteDraftTransfer(
  input: unknown,
  baseline: { pages?: SitePagesConfig; hero: HeroConfig },
) {
  if (!record(input) || input.schema !== 1)
    throw new Error("Choose a supported schema 1 website draft export.");
  const { pages, hero } = input;
  if (!record(pages) || !record(hero) || !pageKeys.every(key => record(pages[key])) ||
      Object.keys(input).some(key => !["schema", "pages", "hero"].includes(key))) {
    throw new Error("Choose a complete website draft export without additional data.");
  }
  const rawPages = pages as unknown as SitePagesConfig;
  const rawHero = hero as unknown as HeroConfig;
  const errors = websiteDraftErrors(rawPages);
  if (errors.length) throw new Error(errors.join(" "));
  const effectivePages = normalizeSitePagesConfig(rawPages);
  const effectiveHero = normalizeHeroConfig(rawHero);
  const currentPages = normalizeSitePagesConfig(baseline.pages);
  const currentHero = normalizeHeroConfig(baseline.hero);
  const changedAreas: string[] = pageKeys.filter(key =>
    canonical(currentPages[key]) !== canonical(effectivePages[key]));
  if (canonical(currentHero) !== canonical(effectiveHero)) changedAreas.push("hero");
  return {
    pages: effectivePages,
    hero: effectiveHero,
    changedAreas,
    normalized: canonical(rawPages) !== canonical(effectivePages) ||
      canonical(rawHero) !== canonical(effectiveHero),
  };
}
