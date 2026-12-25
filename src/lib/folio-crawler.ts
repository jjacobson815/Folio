import { matchesFolioHost, normalizeFolioHost } from "./folio-host";
import { guidePaths } from "./folio-guides";
import { HOW_IT_WORKS_PATH } from "./folio-how-it-works";

export const FOLIO_INDEXABLE_PATHS = ["/", "/create", "/refunds", "/privacy", HOW_IT_WORKS_PATH] as const;
type CrawlerKind = "robots" | "sitemap";

/** Host is the validated product host (or verified incoming host), never a query parameter. */
export function folioCrawlerResponse(kind: CrawlerKind, host: string | null, configured: string | undefined, salesFlag: string | undefined, guidesFlag: string | undefined = ""): Response {
  const productHost = normalizeFolioHost(configured);
  const headers = { "Cache-Control": "private, no-store", Vary: "Host" };
  if (!productHost || !matchesFolioHost(host, configured)) return new Response("Not found", { status: 404, headers });
  const enabled = salesFlag === "true";
  const origin = "https://" + productHost;
  const paths = [...FOLIO_INDEXABLE_PATHS, ...guidePaths(salesFlag, guidesFlag)];
  if (kind === "robots") {
    const lines = ["User-agent: *", "Disallow: /"];
    if (enabled) {
      for (const path of paths) lines.push("Allow: " + path + "$");
      // Let crawlers render the indexable pages and fetch the share image and sitemap; these are not sitemap entries.
      lines.push("Allow: /_next/static/", "Allow: /folio/opengraph-image$", "Allow: /sitemap.xml$");
      lines.push("Sitemap: " + origin + "/sitemap.xml");
    }
    return new Response(lines.join("\n") + "\n", { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!enabled) return new Response("Not found", { status: 404, headers });
  const urls = paths.map(path => "<url><loc>" + origin + path + "</loc></url>").join("\n");
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n", {
    headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" },
  });
}
