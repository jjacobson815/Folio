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
