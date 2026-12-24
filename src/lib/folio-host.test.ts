import { describe, expect, it } from "vitest";
import { folioRoute, matchesFolioHost, normalizeFolioHost } from "./folio-host";

describe("Folio host routing", () => {
  const configured = "folio.example";
  it("matches only the configured host root, with port and case normalization", () => {
    expect(matchesFolioHost("FOLIO.EXAMPLE:443", configured)).toBe(true);
    expect(folioRoute("folio.example", configured, "/folio")).toEqual({kind:"redirect", pathname:"/"});
    expect(folioRoute("folio.example", configured, "/demos/folio")).toEqual({kind:"redirect", pathname:"/create"});
    expect(folioRoute("folio.example", configured, "/create")).toEqual({kind:"pass"});
    expect(folioRoute("folio.example", configured, "/folio/opengraph-image")).toEqual({kind:"pass"});
  });
  it.each(["portfolio.example","unknown.example","folio.example.evil.example","evil-folio.example"])("preserves the portfolio or unknown host %s", host => {
    expect(folioRoute(host, configured, "/")).toEqual({kind:"pass"});
    expect(folioRoute(host, configured, "/demos/folio")).toEqual({kind:"pass"});
    expect(matchesFolioHost(host, configured)).toBe(false);
  });
  it("does not route when the setting is empty or invalid", () => {
    for (const value of [undefined,"","https://folio.example","folio.example/path","user@folio.example"]) {
      expect(folioRoute("folio.example", value, "/")).toEqual({kind:"pass"});
      expect(folioRoute("folio.example", value, "/hub")).toEqual({kind:"pass"});
    }
    expect(normalizeFolioHost("folio.example,evil.example")).toBeNull();
  });
  it.each(["/hub","/hub/projects","/login","/login/extra","/api/hub/documents","/api/auth/session"])("blocks private route %s only on the Folio host", path => {
    expect(folioRoute("folio.example", configured, path)).toEqual({kind:"deny"});
    expect(folioRoute("portfolio.example", configured, path)).toEqual({kind:"pass"});
  });
});

describe("D16 product-only host allowlist", () => {
  const host = "folio.example";
  it.each(["/", "/create", "/folio/opengraph-image", "/api/folio/license", "/_next/static/chunks/app.js", "/favicon.ico"])("allows required path %s", path => {
    expect(folioRoute(host, host, path)).toEqual({kind:"pass"});
  });
  it.each(["/demos/accretion", "/demos/something", "/demos/accretion/sprites/amoeba_sheet.webp", "/api/other", "/api/folio/license/extra", "/create/extra", "/folio/refund", "/folio/privacy", "/_next/image", "/unknown", "/favicon.ico/extra"])("denies unlisted path %s only on product host", path => {
    expect(folioRoute(host, host, path)).toEqual({kind:"deny"});
    expect(folioRoute("portfolio.example", host, path)).toEqual({kind:"pass"});
    expect(folioRoute(host, "", path)).toEqual({kind:"pass"});
  });
});
describe("D18 policy pages", () => {
  it.each(["/refunds", "/privacy"])("allows %s through routing on product, portfolio and unknown hosts", path => {
    for (const host of ["folio.example", "portfolio.example", "unknown.example"]) {
      expect(folioRoute(host, "folio.example", path)).toEqual({kind:"pass"});
    }
  });
  it.each(["/refunds/other","/privacy/other"])("does not allow nested unlisted policy routes: %s", path => {
    expect(folioRoute("folio.example","folio.example",path)).toEqual({kind:"deny"});
  });
});
describe("D19 exact product observability and crawler paths", () => {
  const paths = ["/_vercel/insights/script.js", "/_vercel/insights/view", "/_vercel/insights/event",
    "/_vercel/speed-insights/script.js", "/_vercel/speed-insights/vitals", "/robots.txt", "/sitemap.xml"];
  it.each(paths)("allows required exact path %s", path => {
    for (const host of ["folio.example","portfolio.example","unknown.example"]) {
      expect(folioRoute(host,"folio.example",path)).toEqual({kind:"pass"});
    }
  });
  it.each(["/_vercel","/_vercel/insights","/_vercel/insights/other","/_vercel/insights/view/extra","/_vercel/speed-insights/other","/robots.txt/extra","/sitemap.xml/extra"])("does not broaden product paths: %s", path => {
    expect(folioRoute("folio.example","folio.example",path)).toEqual({kind:"deny"});
    expect(folioRoute("portfolio.example","folio.example",path)).toEqual({kind:"pass"});
    expect(folioRoute("unknown.example","folio.example",path)).toEqual({kind:"pass"});
  });
});
import { guidePaths, GUIDE_SLUGS } from "./folio-guides";
describe("D53 guide allowlist", () => {
  const host = "folio.example";
  const exact = ["/guides", ...GUIDE_SLUGS.map(slug => "/guides/" + slug)];
  it.each(exact)("permits only the exact enabled product guide %s", path => {
    expect(folioRoute(host, host, path, undefined, guidePaths("true", "true"))).toEqual({ kind: "pass" });
    expect(folioRoute("portfolio.example", host, path, undefined, guidePaths("true", "true"))).toEqual({ kind: "deny" });
    for (const [sales, guides] of [["true","false"],["false","true"],["true","TRUE"],["true",""]] as const) {
      expect(folioRoute(host, host, path, undefined, guidePaths(sales,guides))).toEqual({ kind: "deny" });
    }
  });
  it.each(["/guides/unknown","/guides/unknown/extra","/guides-other","/guides/" + GUIDE_SLUGS[0] + "/extra","/hub","/api/hub/documents"])("never expands to %s", path => {
    expect(folioRoute(host, host, path, undefined, guidePaths("true","true"))).toEqual({ kind: "deny" });
  });
});
