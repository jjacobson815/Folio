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
