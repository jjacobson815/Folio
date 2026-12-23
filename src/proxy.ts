import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/server/auth";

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

function nextWithCsp(request: NextRequest): NextResponse {
  const { nonce, cspReportOnly } = createNonceAndCsp();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy-Report-Only", cspReportOnly);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy-Report-Only", cspReportOnly);
  return response;
}

const hubAuthProxy = auth((request) => {
  if (!request.auth) {
    const loginUrl = new URL("/login", request.nextUrl.origin);
    const callbackTarget = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("callbackUrl", callbackTarget);
    const response = NextResponse.redirect(loginUrl);
    const { cspReportOnly } = createNonceAndCsp();
    response.headers.set("Content-Security-Policy-Report-Only", cspReportOnly);
    return response;
  }

  return nextWithCsp(request);
});

export function proxy(request: NextRequest) {
  if (isHubPath(request.nextUrl.pathname)) {
    return hubAuthProxy(request, { params: Promise.resolve({}) });
  }

  return nextWithCsp(request);
}

export const config = {
  matcher: [
    "/hub/:path*",
    {
      source: "/((?!api|_next/static|_next/image|_vercel|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
