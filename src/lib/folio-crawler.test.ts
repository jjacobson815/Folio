import { describe, expect, it } from "vitest";
import { DEFAULT_TELEMETRY_PATHS, telemetryPaths } from "./folio-telemetry";
import { FOLIO_INDEXABLE_PATHS, folioCrawlerResponse } from "./folio-crawler";
import { folioRoute } from "./folio-host";

describe("D19 exact telemetry routes", () => {
  it("allows only the installed package defaults with blank/malformed config", () => {
    for (const raw of [undefined, "", "not json", "null", "{}"]) {
      expect([...telemetryPaths(raw, undefined)]).toEqual(DEFAULT_TELEMETRY_PATHS);
    }
  });
  it("allows only explicitly generated paths and the legacy base-path suffixes", () => {
    const config = JSON.stringify({
      analytics:{scriptSrc:"/va-random/script.js",viewEndpoint:"/va-random/view",eventEndpoint:"/va-random/event",sessionEndpoint:"/va-random/session"},
      speedInsights:{scriptSrc:"/si-random/script.js",endpoint:"/si-random/vitals"},
    });
    const paths = telemetryPaths(config, "/telemetry");
    for (const path of ["/va-random/script.js","/va-random/view","/va-random/event","/va-random/session","/si-random/script.js","/si-random/vitals","/telemetry/insights/script.js","/telemetry/speed-insights/vitals"]) {
      expect(folioRoute("folio.example","folio.example",path,paths)).toEqual({kind:"pass"});
    }
    for (const path of ["/va-random/other","/va-random/view/extra","/telemetry/insights/secret","/api/hub/documents"]) {
      expect(folioRoute("folio.example","folio.example",path,paths)).toEqual({kind:"deny"});
    }
  });
  it("does not broaden access for invalid, application, traversing or external config URLs", () => {
    const paths = telemetryPaths(JSON.stringify({
      analytics:{scriptSrc:"/api/script.js",viewEndpoint:"/api/hub/view",eventEndpoint:"//external.test/event",sessionEndpoint:"/some/../session"},
      speedInsights:{scriptSrc:"https://other.test/script.js",endpoint:"/demos/vitals"},
    }), "/api");
    expect([...paths]).toEqual(DEFAULT_TELEMETRY_PATHS);
  });
});

describe("D19 host-specific crawlers", () => {
  it.each(["folio.example","FOLIO.EXAMPLE:443"])("only lists five canonical product URLs when enabled: %s", async host => {
    const robots=folioCrawlerResponse("robots",host,"folio.example","true");
    expect(robots.status).toBe(200);
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\nAllow: /$\nAllow: /create$\nAllow: /refunds$\nAllow: /privacy$\nAllow: /how-it-works$\nAllow: /_next/static/\nAllow: /folio/opengraph-image$\nAllow: /sitemap.xml$\nSitemap: https://folio.example/sitemap.xml\n");
    expect(robots.headers.get("cache-control")).toContain("no-store");
    const sitemap=folioCrawlerResponse("sitemap",host,"folio.example","true");
    expect(sitemap.status).toBe(200);
    expect(sitemap.headers.get("content-type")).toContain("application/xml");
    const xml=await sitemap.text();
    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])).toEqual(FOLIO_INDEXABLE_PATHS.map(path=>"https://folio.example"+path));
    expect(xml).not.toMatch(/\/hub|\/login|\/api|\/demos|\/_vercel/);
  });
  it.each(["portfolio.example","unknown.example","folio.example.evil.test",null])("does not expose Folio crawler answers on other hosts: %s", host => {
    for (const kind of ["robots","sitemap"] as const) expect(folioCrawlerResponse(kind,host,"folio.example","true").status).toBe(404);
  });
  it("disallows crawling with feature disabled, no sitemap, and no product answers when host unset", async () => {
    for (const flag of [undefined,"false","TRUE"]) {
      const robots=folioCrawlerResponse("robots","folio.example","folio.example",flag);
      expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
      expect(folioCrawlerResponse("sitemap","folio.example","folio.example",flag).status).toBe(404);
    }
    expect(folioCrawlerResponse("robots","folio.example","","true").status).toBe(404);
    expect(folioCrawlerResponse("sitemap","folio.example","https://folio.example","true").status).toBe(404);
  });
});

describe("D19 review: asset crawlability", () => {
  it.each(["/_next/static/", "/folio/opengraph-image$"])("allows required public asset %s only when enabled", async path => {
    const enabled=await folioCrawlerResponse("robots","folio.example","folio.example","true").text();
    expect(enabled).toContain("Allow: "+path+"\n");
    const disabled=await folioCrawlerResponse("robots","folio.example","folio.example","false").text();
    expect(disabled).not.toContain("Allow: "+path+"\n");
    const sitemap=await folioCrawlerResponse("sitemap","folio.example","folio.example","true").text();
    expect(sitemap).not.toContain(path.replace(/\$$/,""));
  });
});
import { guidePaths } from "./folio-guides";
describe("D53 guide crawlers", () => {
  it("only adds the seven exact guide URLs when both flags are true", async () => {
    const expected = [...FOLIO_INDEXABLE_PATHS,...guidePaths("true","true")];
    const robots = await folioCrawlerResponse("robots","folio.example","folio.example","true","true").text();
    expect([...robots.matchAll(/^Allow: (.*)\$$/gm)].map(m=>m[1])).toEqual([...expected,"/folio/opengraph-image","/sitemap.xml"]);
    const sitemap = await folioCrawlerResponse("sitemap","folio.example","folio.example","true","true").text();
    expect([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])).toEqual(expected.map(path=>"https://folio.example"+path));
    for(const flag of ["","false","TRUE","1"]){
      expect(await folioCrawlerResponse("robots","folio.example","folio.example","true",flag).text()).toBe(await folioCrawlerResponse("robots","folio.example","folio.example","true").text());
      expect(await folioCrawlerResponse("sitemap","folio.example","folio.example","true",flag).text()).toBe(await folioCrawlerResponse("sitemap","folio.example","folio.example","true").text());
    }
    expect(folioCrawlerResponse("sitemap","folio.example","folio.example","false","true").status).toBe(404);
  });
});
