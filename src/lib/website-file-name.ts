import { slugify } from "./utils";

/** Longest file name, without its ending. */
export const WEBSITE_NAME_LIMIT = 80;

/** What a résumé nobody has named is called in the menus (see `documentLabel`). It says nothing worth keeping in a file name. */
const DEFAULT_TITLE_SLUG = "untitled-resume";

/** Shortens a slug, between words when that keeps at least half of the space. */
function clip(slug: string, limit: number): string {
  if (slug.length <= limit) return slug;
  const lastBreak = slug.slice(0, limit + 1).lastIndexOf("-");
  return slug.slice(0, lastBreak >= limit / 2 ? lastBreak : limit).replace(/-+$/, "");
}

/**
 * The website's file name without its ending. A résumé with a title of its own ("Maya Okafor, Acme") gets that
 * title, so the pages of two copies don't share a name. Every other résumé keeps `<name>-portfolio`, the form the
 * help pages quote.
 */
export function websiteFileBase(publicName: string, title: string): string {
  const name = slugify(publicName) || "your-name";
  const own = slugify(title);
  if (!own || own === name || own === DEFAULT_TITLE_SLUG) {
    const ending = "-portfolio";
    return clip(name, WEBSITE_NAME_LIMIT - ending.length) + ending;
  }
  // Whole words only: "Jo" doesn't begin "job-at-acme".
  return clip(own.startsWith(`${name}-`) ? own : `${name}-${own}`, WEBSITE_NAME_LIMIT);
}
