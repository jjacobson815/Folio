import { describe, expect, it } from "vitest";
import { folioCrawlerResponse } from "./folio-crawler";
import { folioRoute } from "./folio-host";
import { HOW_IT_WORKS_PATH, howItWorksPaths, isHowItWorksEnabled } from "./folio-how-it-works";

describe("How Folio works routing", () => {
  it("exists only where Folio is on sale", () => {
    for (const flag of [undefined, "", "false", "TRUE"]) expect(isHowItWorksEnabled(flag)).toBe(false);
    expect(howItWorksPaths("false")).toEqual([]);
    expect(howItWorksPaths("true")).toEqual([HOW_IT_WORKS_PATH]);
  });

  it("opens only on the product host", () => {
    const host = "folio.example";
    expect(folioRoute(host, host, HOW_IT_WORKS_PATH, undefined, howItWorksPaths("false"))).toEqual({ kind: "deny" });
    expect(folioRoute(host, host, HOW_IT_WORKS_PATH, undefined, howItWorksPaths("true"))).toEqual({ kind: "pass" });
    expect(folioRoute("portfolio.example", host, HOW_IT_WORKS_PATH, undefined, howItWorksPaths("true"))).toEqual({ kind: "deny" });
    expect(folioRoute(host, host, `${HOW_IT_WORKS_PATH}/extra`, undefined, howItWorksPaths("true"))).toEqual({ kind: "deny" });
  });

  it("is in the sitemap and robots file only while on sale", async () => {
    const host = "folio.example";
    for (const kind of ["sitemap", "robots"] as const) {
      expect(await folioCrawlerResponse(kind, host, host, "false").text()).not.toContain(HOW_IT_WORKS_PATH);
    }
    expect(await folioCrawlerResponse("sitemap", host, host, "true").text()).toContain(`<loc>https://${host}${HOW_IT_WORKS_PATH}</loc>`);
    expect(await folioCrawlerResponse("robots", host, host, "true").text()).toContain(`Allow: ${HOW_IT_WORKS_PATH}$`);
  });
});
