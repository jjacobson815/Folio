import { describe, expect, it, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
vi.mock("@/lib/server/auth", () => ({ auth: (handler: unknown) => handler }));
import { config } from "./proxy";

describe("D19 proxy matcher", () => {
  it.each(["/_next/static/chunks/app.js","/_next/static/media/font.woff2","/favicon.ico"])("excludes only always public assets: %s", url => {
    expect(unstable_doesMiddlewareMatch({config,url})).toBe(false);
  });
  it.each(["/","/api/folio/license","/api/hub/documents","/demos/accretion","/login","/_next/image","/_vercel/insights/view","/robots.txt","/sitemap.xml","/favicon.ico/extra","/_next/static-other"])("does not bypass page/API/prefetch or lookalikes: %s", url => {
    expect(unstable_doesMiddlewareMatch({config,url,headers:{"next-router-prefetch":"1",purpose:"prefetch"}})).toBe(true);
  });
});

import { NextRequest } from "next/server";
import { proxy } from "./proxy";
describe("hub page session",()=>{
  it("checks the owner ID on the page proxy, even for an authenticated non-owner",async()=>{
    vi.stubEnv("ALLOWED_GITHUB_ID","12345");vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST","");
    try {
      for(const [githubId,allowed] of [["54321",false],["12345",true]] as const){
        const req=Object.assign(new NextRequest("https://hub.example.test/hub/projects"),{auth:{user:{githubId}}});
        const result=await proxy(req);
        expect(result?.status).toBe(allowed?200:307);
        if(!allowed)expect(new URL(result!.headers.get("location")!).searchParams.get("error")).toBe("AccessDenied");
      }
    }finally{vi.unstubAllEnvs()}
  });
});

describe("D46 host-specific not-found responses", () => {
  const html = { host: "folio.example", accept: "text/html,application/xhtml+xml" };
  it.each(["/mistyped", "/hub", "/hub/projects", "/login", "/demos/accretion", "/favicon.ico/extra"])("returns the same generic branded 404 for denied document %s", async path => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    try {
      const response = await proxy(new NextRequest("https://folio.example" + path, { headers: html }));
      expect(response?.status).toBe(404);
      expect(response?.headers.get("content-type")).toContain("text/html");
      expect(response?.headers.get("x-robots-tag")).toBe("noindex");
      const body = await response!.text();
      expect(body).toContain("Folio");
      expect(body).toContain('href="/"');
      expect(body).toContain('href="/create"');
      expect(body).not.toContain(path);
      const unknown = await proxy(new NextRequest("https://folio.example/another-unmatched-page", { headers: html }));
      expect(await unknown!.text()).toBe(body);
    } finally { vi.unstubAllEnvs() }
  });
  it.each(["/api/hub/documents", "/api/not-real", "/_next/image", "/_vercel/anything"])("preserves machine-route 404 %s even with HTML accept", async path => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    try {
      const response = await proxy(new NextRequest("https://folio.example" + path, { headers: html }));
      expect(response?.status).toBe(404);
      expect(await response!.text()).toBe("Not found");
    } finally { vi.unstubAllEnvs() }
  });
  it("does not leak paths or queries and does not change RSC/prefetch or the other host", async () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
    try {
      const response = await proxy(new NextRequest("https://folio.example/missing?secret=private-test", { headers: html }));
      expect(await response!.text()).not.toContain("private-test");
      expect(response?.headers.get("cache-control")).toBe("no-store");
      for (const headers of [{...html, rsc: "1"}, {...html, "next-router-prefetch": "1"}, {...html, accept: "application/json"}, {...html, "sec-fetch-dest": "empty", "sec-fetch-mode": "cors"}]) {
        const denied = await proxy(new NextRequest("https://folio.example/missing", { headers }));
        expect(denied?.status).toBe(404);
        expect(await denied!.text()).toBe("Not found");
      }
      const head = await proxy(new NextRequest("https://folio.example/missing", { headers: html, method: "HEAD" }));
      expect(head?.status).toBe(404);
      expect(head?.headers.get("content-type")).toContain("text/html");
      expect(await head!.text()).toBe("");
      const other = await proxy(new NextRequest("https://portal.example/missing", { headers: { host: "portal.example", accept: "text/html", "x-folio-product-host": "folio.example" } }));
      expect(other?.status).toBe(200);
      expect(other?.headers.get("x-middleware-next")).toBe("1");
    } finally { vi.unstubAllEnvs() }
  });
});

describe("D53 guide proxy privacy boundary", () => {
  it("keeps disabled guides as direct 404 on product host and ordinary unmatched 404 on the personal host", async () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST","folio.example");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT","true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES","false");
    try {
      const path="/guides/turn-resume-into-portfolio-website";
      const product=await proxy(new NextRequest("https://folio.example"+path,{headers:{host:"folio.example",accept:"text/html"}}));
      expect(product?.status).toBe(404);
      expect(product?.headers.get("x-middleware-rewrite")).toBeNull();
      const personal=await proxy(new NextRequest("https://portfolio.example"+path,{headers:{host:"portfolio.example"}}));
      expect(new URL(personal!.headers.get("x-middleware-rewrite")!).pathname).toBe("/__folio-guide-unavailable");
      vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES","true");
      const enabled=await proxy(new NextRequest("https://folio.example"+path,{headers:{host:"folio.example"}}));
      expect(enabled?.status).toBe(200);
      const unknown=await proxy(new NextRequest("https://folio.example/guides/not-a-guide",{headers:{host:"folio.example"}}));
      expect(unknown?.status).toBe(404);
    }finally{vi.unstubAllEnvs()}
  });
});
