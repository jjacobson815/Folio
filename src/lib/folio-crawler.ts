import { matchesFolioHost, normalizeFolioHost } from "./folio-host";

export const FOLIO_INDEXABLE_PATHS = ["/", "/create", "/refunds", "/privacy"] as const;
type CrawlerKind = "robots" | "sitemap";

/** Host is the validated product host (or verified incoming host), never a query parameter. */
export function folioCrawlerResponse(kind: CrawlerKind, host: string | null, configured: string | undefined, salesFlag: string | undefined): Response {
  const productHost = normalizeFolioHost(configured);
  const headers = { "Cache-Control": "private, no-store", Vary: "Host" };
  if (!productHost || !matchesFolioHost(host, configured)) return new Response("Not found", { status: 404, headers });
  const enabled = salesFlag === "true";
  const origin = "https://" + productHost;
  if (kind === "robots") {
    const lines = ["User-agent: *", "Disallow: /"];
    if (enabled) {
      for (const path of FOLIO_INDEXABLE_PATHS) lines.push("Allow: " + path + "$");
      // Let crawlers render the four pages and fetch the share image; assets are not sitemap entries.
      lines.push("Allow: /_next/static/", "Allow: /folio/opengraph-image$");
      lines.push("Sitemap: " + origin + "/sitemap.xml");
    }
    return new Response(lines.join("\n") + "\n", { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
  }
  if (!enabled) return new Response("Not found", { status: 404, headers });
  const urls = FOLIO_INDEXABLE_PATHS.map(path => "<url><loc>" + origin + path + "</loc></url>").join("\n");
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n", {
    headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" },
  });
}
