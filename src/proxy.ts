import { GUIDE_SLUGS, guidePaths } from "@/lib/folio-guides";
import { HOW_IT_WORKS_PATH, howItWorksPaths } from "@/lib/folio-how-it-works";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/server/auth";
import { evaluateOwnerAccess } from "@/lib/server/auth-policy";
import { FOLIO_HOST_HEADER, folioRoute, matchesFolioHost, normalizeFolioHost } from "@/lib/folio-host";

import { telemetryPaths } from "@/lib/folio-telemetry";

const productTelemetryPaths = telemetryPaths(process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG, process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH);

function isHubPath(pathname: string): boolean {
  return pathname === "/hub" || pathname.startsWith("/hub/");
}

function createNonceAndCsp(): { nonce: string; cspReportOnly: string } {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const scriptSrc = [
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "'report-sample'",
    "'wasm-unsafe-eval'",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  const cspReportOnly = [
    `script-src ${scriptSrc}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");

  return { nonce, cspReportOnly };
}

function nextWithCsp(request: NextRequest, productHost?: string): NextResponse {
  const { nonce, cspReportOnly } = createNonceAndCsp();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete(FOLIO_HOST_HEADER);
  if (productHost) requestHeaders.set(FOLIO_HOST_HEADER, productHost);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy-Report-Only", cspReportOnly);

  const options = { request: { headers: requestHeaders } };
  const response = NextResponse.next(options);
  response.headers.set("Content-Security-Policy-Report-Only", cspReportOnly);
  return response;
}

const hubAuthProxy = auth((request) => {
  const decision = evaluateOwnerAccess(request.auth, process.env.ALLOWED_GITHUB_ID);
  if (!decision.ok) {
    const loginUrl = new URL("/login", request.nextUrl.origin);
    const callbackTarget = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("callbackUrl", callbackTarget);
    if (decision.status === 403) loginUrl.searchParams.set("error", "AccessDenied");
    const response = NextResponse.redirect(loginUrl);
    const { cspReportOnly } = createNonceAndCsp();
    response.headers.set("Content-Security-Policy-Report-Only", cspReportOnly);
    return response;
  }

  return nextWithCsp(request);
});

/** Never rewrite denied routes to application pages: an actual 404, static and path-independent. */
function deniedProductRoute(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  const destination = request.headers.get("sec-fetch-dest");
  const mode = request.headers.get("sec-fetch-mode");
  const html = (request.method === "GET" || request.method === "HEAD") &&
    (!destination || destination === "document") && (!mode || mode === "navigate") &&
    !request.headers.has("rsc") && !request.headers.has("next-router-prefetch") &&
    request.headers.get("purpose") !== "prefetch" &&
    !/^\/(?:api|_next|_vercel)(?:\/|$)/.test(path) &&
    (request.headers.get("accept")?.includes("text/html") || request.headers.get("sec-fetch-dest") === "document");
  if (!html) return new NextResponse("Not found", { status: 404 });
  // No user-supplied path, host, query, private route names, scripts or external resources.
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Folio</title><style>body{margin:0;background:#f8f9fc;color:#171923;font:1rem/1.6 system-ui,sans-serif}main{box-sizing:border-box;max-width:36rem;margin:12vh auto;padding:1.5rem}h1{line-height:1.2;font-size:2rem}a{color:#283b83;font-weight:600;display:inline-block;padding:.5rem .75rem;border:1px solid currentColor;border-radius:.4rem;margin:.25rem .5rem .25rem 0}a:focus-visible{outline:3px solid #283b83;outline-offset:3px}@media(prefers-color-scheme:dark){body{background:#141418;color:#f4f4f6}a{color:#b9c9ff}a:focus-visible{outline-color:#b9c9ff}}</style></head><body><main><p><strong>Folio</strong></p><h1>Page not found</h1><p>That page isn't available. Head back to Folio or open the résumé editor.</p><a href="/">Folio home</a><a href="/create">Open the editor</a></main></body></html>`;
  return new NextResponse(request.method === "HEAD" ? null : body, {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    },
  });
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const configured = process.env.NEXT_PUBLIC_FOLIO_HOST;
  const requestHost = request.headers.get("host");
  const productHost = matchesFolioHost(requestHost, configured) ? normalizeFolioHost(configured) : null;
  // These new routes did not exist on the personal portal before the flag.
  // Let Next render its ordinary unmatched-route 404 there, rather than a
  // matched static guide page's empty notFound shell. Product-host denials
  // still use the existing direct 404 and never rewrite.
  if (!productHost && (path === "/guides" || GUIDE_SLUGS.some(slug => path === "/guides/" + slug) || path === HOW_IT_WORKS_PATH)) {
    return NextResponse.rewrite(new URL("/__folio-guide-unavailable", request.url));
  }
  const route = folioRoute(requestHost, configured, path, productTelemetryPaths, [...guidePaths(), ...howItWorksPaths()]);
  if (route.kind === "deny") return deniedProductRoute(request);

  if (route.kind === "redirect") {
    const host = normalizeFolioHost(configured);
    if (!host) return new NextResponse("Not found", { status: 404 });
    const url = new URL(route.pathname, "https://" + host);
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url);
  }

  // Framework assets have no product marker or CSP nonce requirement.
  if (path.startsWith("/_next/static/") || path === "/favicon.ico") return NextResponse.next();
  // Preserve the old matcher exclusions for non-product image and platform assets.
  if (!productHost && (path.startsWith("/_next/image") || path.startsWith("/_vercel"))) return NextResponse.next();

  // Exact telemetry paths do not need a page nonce or product marker.
  if (productHost && productTelemetryPaths.has(path)) return NextResponse.next();

  // Forward only the host we validated,
  // never a client-supplied product marker, so the server page can choose canonical metadata.
  if (productHost) return nextWithCsp(request, productHost);

  // Preserve the previous API/prefetch behavior on every other host; strip spoofed markers.
  if (path.startsWith("/api/") || (!isHubPath(path) &&
      (request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch"))) {
    if (!request.headers.has(FOLIO_HOST_HEADER)) return NextResponse.next();
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete(FOLIO_HOST_HEADER);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  if (isHubPath(path)) {
    return hubAuthProxy(request, { params: Promise.resolve({}) });
  }

  return nextWithCsp(request);
}

export const config = {
  // Include API and prefetch requests; neither may bypass the product-host allowlist.
  matcher: ["/((?!_next/static(?:/|$)|favicon\\.ico$).*)"],
};
