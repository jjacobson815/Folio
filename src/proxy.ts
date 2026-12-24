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

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const configured = process.env.NEXT_PUBLIC_FOLIO_HOST;
  const requestHost = request.headers.get("host");
  const productHost = matchesFolioHost(requestHost, configured) ? normalizeFolioHost(configured) : null;
  const route = folioRoute(requestHost, configured, path, productTelemetryPaths);
  if (route.kind === "deny") {
    return new NextResponse("Not found", { status: 404 });
  }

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
