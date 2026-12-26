import { describe, expect, it } from "vitest";
import { checkoutHref, isSalesEnabled, sampleWebsite, sampleWebsiteFrame, salesMetadataBase, SAMPLE_RESUME, BUYER_STEPS, POLICY_LINKS } from "./sales-content";

describe("Folio gated sales page", () => {
  it("is disabled unless the public flag is exactly true", () => {
    expect(isSalesEnabled(undefined)).toBe(false);
    expect(isSalesEnabled("false")).toBe(false);
    expect(isSalesEnabled("TRUE")).toBe(false);
    expect(isSalesEnabled("true")).toBe(true);
  });
  it("only displays a checkout destination for a valid HTTPS URL without credentials", () => {
    for (const bad of [undefined, "", " ", "javascript:alert(1)", "http://example.invalid", "//example.invalid", "https://user:pass@example.invalid"]) {
      expect(checkoutHref(bad)).toBeNull();
    }
    expect(checkoutHref("https://example.invalid/checkout")).toBe("https://example.invalid/checkout");
  });
  it("uses the documented production host instead of localhost for share metadata", () => {
    expect(salesMetadataBase(undefined).origin).toBe("https://folio-delta-pearl.vercel.app");
    expect(salesMetadataBase("http://invalid.example").origin).toBe("https://folio-delta-pearl.vercel.app");
    expect(salesMetadataBase("https://example.invalid/path").origin).toBe("https://example.invalid");
  });
  it("keeps the framed sample's section links inside the frame without changing the real export", () => {
    const html = sampleWebsite();
    const framed = sampleWebsiteFrame();
    expect(html).toContain('<a href="#experience">');
    expect(html).not.toContain("<base");
    expect(framed.match(/<base\b[^>]*>/g)).toEqual(['<base href="about:srcdoc">']);
    expect(framed.indexOf("<base")).toBeLessThan(framed.indexOf("href=\"#"));
    expect(framed.replace('<base href="about:srcdoc">', "")).toBe(html);
  });
  it("renders the actual standalone example from its fictional résumé", () => {
    const html = sampleWebsite();
    for (const text of ["Tilda Fernlow", "Event Coordinator", "Maplewick Market Hall", "Brambleford Town Events", "Run weekend markets", "Floor plans", "Winter Lantern Market"]) {
      expect(SAMPLE_RESUME).toContain(text);
      expect(html).toContain(text);
    }
    expect(html).toContain("<title>Tilda Fernlow | Sample portfolio</title>");
    expect(html).toMatch(/\d+\+/);
    // The engineer keeps a place in the design gallery only.
    expect(html).not.toMatch(/Mara Vale|Engineer/);
    const icons = html.match(/<link rel="icon" type="image\/svg\+xml" href="data:image\/svg\+xml,[^"]+">/g);
    expect(icons).toHaveLength(1);
    expect(html.replace(icons![0]!, "")).not.toMatch(/<script\b|<link\b[^>]*href=/i);
  });
});

it("explains the buyer steps without promising a particular location of the license in a receipt", () => {
  expect(BUYER_STEPS.join(" ")).toMatch(/Payhip.*license key.*receipt.*editor.*preview.*Download website.*key exactly/i);
  expect(BUYER_STEPS.join(" ")).not.toMatch(/license key is in (?:the|your) email/i);
  expect(POLICY_LINKS.map(link => link.href)).toEqual(["/refunds", "/privacy"]);
});
it("names the maker without contact details", async () => {
  const { MAKER_LINE } = await import("./sales-content");
  expect(MAKER_LINE).toMatch(/^Folio is made by .+\.$/);
  expect(MAKER_LINE).not.toMatch(/@|https?:|\d{3}/);
});
