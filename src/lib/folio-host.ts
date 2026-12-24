import { DEFAULT_TELEMETRY_PATHS } from "./folio-telemetry";

// Proxy sets this only after checking the incoming Host and removes any client-supplied value.
export const FOLIO_HOST_HEADER = "x-folio-product-host";

/** Bare host names only. A port on an incoming Host header is not part of the match. */
export function normalizeFolioHost(value: string | null | undefined): string | null {
  const host = value?.trim().toLowerCase().replace(/:\d{1,5}$/, "").replace(/\.$/, "");
  if (!host || host.length > 253 || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) return null;
  return host;
}

export function matchesFolioHost(requestHost: string | null | undefined, configured: string | undefined): boolean {
  const expected = normalizeFolioHost(configured);
  return expected !== null && normalizeFolioHost(requestHost) === expected;
}

export type FolioRoute = { kind: "pass" } | { kind: "deny" } | { kind: "redirect"; pathname: string };

export function folioRoute(requestHost: string | null, configured: string | undefined, pathname: string, telemetry: ReadonlySet<string> = new Set(DEFAULT_TELEMETRY_PATHS), guides: readonly string[] = []): FolioRoute {
  if (!matchesFolioHost(requestHost, configured)) return guides.includes(pathname) ? { kind: "deny" } : { kind: "pass" };
  // The product host is an allowlist, not a growing list of portfolio routes to block.
  if (pathname === "/folio") return { kind: "redirect", pathname: "/" };
  if (pathname === "/demos/folio") return { kind: "redirect", pathname: "/create" };
  if (["/", "/create", "/folio/opengraph-image", "/api/folio/license", "/refunds", "/privacy", "/robots.txt", "/sitemap.xml", "/favicon.ico"].includes(pathname) ||
      pathname.startsWith("/_next/static/") || telemetry.has(pathname) || guides.includes(pathname)) return { kind: "pass" };
  return { kind: "deny" };
}
