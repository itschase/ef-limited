import { useState } from "react";
import { IsRestoringProvider, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PublicExtraSections } from "@/components/common/PublicExtraSections";
import type { EditorialPage } from "../../../shared/website";

type ReferenceRoute = { id?: string; slug?: string; path?: string };

export function findStudioCustomPageReference(
  pages: readonly EditorialPage[],
  route: ReferenceRoute,
): EditorialPage | undefined {
  const legacyPrefix = "route-custom-";
  if (route.id) {
    if (!route.id.startsWith(legacyPrefix)) return undefined;
    // A missing legacy ID is a real absence in this snapshot, not a slug match.
    const legacyId = route.id.slice(legacyPrefix.length);
    const matches = pages.filter((page) => page.id === legacyId);
    return matches.length === 1 ? matches[0] : undefined;
  }
  const pathSlug = route.path?.match(/^\/pages\/([^/?#]+)\/?$/)?.[1];
  if (route.path && !pathSlug) return undefined;
  if (pathSlug && route.slug && pathSlug !== route.slug) return undefined;
  const slug = pathSlug ?? route.slug;
  if (!slug) return undefined;
  const matches = pages.filter((page) => page.slug === slug);
  return matches.length === 1 ? matches[0] : undefined;
}

export function StudioCustomPageReference({
  pages, route,
}: {
  pages: readonly EditorialPage[];
  route: ReferenceRoute;
}) {
  // The shared native sections may mount query observers for live modules.
  // Do not inherit the studio cache or subscribe to (and fetch) those sources.
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false } },
  }));
  const page = findStudioCustomPageReference(pages, route);
  if (!page) return null;
  if (!page.enabled) return <p role="status">This custom page is hidden in the selected version.</p>;
  const hasRuntimeSections = page.sections.some((section) => section.enabled && section.kind && section.kind !== "text");
  return (
    <>
      {hasRuntimeSections && (
        <p role="status" className="text-xs text-muted-foreground">
          Original layout only. Live module values are not fetched in this comparison.
        </p>
      )}
      <div inert aria-label="Original custom page layout" data-studio-custom-page-reference={page.id}>
        <QueryClientProvider client={queryClient}>
          <IsRestoringProvider value={true}>
          <section className="mx-auto max-w-5xl space-y-3 px-4 py-10 sm:px-6">
            <h1 className="text-3xl font-semibold">{page.title}</h1>
            {page.description && (
              <p className="max-w-prose text-muted-foreground">{page.description}</p>
            )}
          </section>
          <PublicExtraSections previewMode sections={[
            ...page.sections.filter((section) => section.after === "start"),
            ...page.sections.filter((section) => section.after !== "start"),
          ]} />
          </IsRestoringProvider>
        </QueryClientProvider>
      </div>
    </>
  );
}
