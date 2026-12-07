import { FALLBACK_SHOWCASE_DATA } from "@/lib/portal/fallback-seed";
import type { PortalProject, PublishedShowcaseData } from "@/lib/portal/types";
import { loadPublishedShowcaseFromDb } from "./db/portal-store";

export type ShowcaseLoader = () => Promise<PublishedShowcaseData | null>;

function normalizeShowcaseData(data: PublishedShowcaseData): PublishedShowcaseData {
  const publishedProjects = data.projects
    .filter((project) => project.published === true)
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    ...data,
    projects: publishedProjects,
  };
}

/**
 * Loads the public showcase payload (published résumé source, theme/hero settings,
 * and published projects sorted by `sortOrder`). Falls back to `FALLBACK_SHOWCASE_DATA`
 * whenever no loader is configured or the loader returns `null`.
 */
export async function getPublishedShowcaseData(
  loader: ShowcaseLoader = loadPublishedShowcaseFromDb,
): Promise<PublishedShowcaseData> {
  const loaded = await loader();
  return normalizeShowcaseData(loaded ?? FALLBACK_SHOWCASE_DATA);
}

/**
 * Looks up a single published project by slug. Returns `null` for unknown or
 * unpublished slugs so `/demos/[slug]` can respond with `notFound()`.
 */
export async function getPublishedProjectBySlug(
  slug: string,
  loader?: ShowcaseLoader,
): Promise<PortalProject | null> {
  const data = await getPublishedShowcaseData(loader);
  return data.projects.find((project) => project.slug === slug) ?? null;
}
