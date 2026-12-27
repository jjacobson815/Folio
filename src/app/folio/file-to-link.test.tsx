import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOSTING_GUIDE_PATH } from "@/lib/folio-hosting-help";
import { FolioSalesContent } from "./sales-page-content";

const page = (productHost = true) => renderToStaticMarkup(<FolioSalesContent productHost={productHost} />);
const strip = (html: string) => html.match(/<section id="file-to-link"[\s\S]*?<\/section>/)?.[0] ?? "";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_CHECKOUT_URL", "https://checkout.example.invalid/buy");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("what $19 buys", () => {
  it("says it is a file, and that going online is separate, before the first button", () => {
    const html = page();
    const hero = html.slice(html.indexOf('id="hero-title"'), html.indexOf("Try the free preview"));
    expect(hero).toContain("$19 once buys your website as a file you keep, and every page you make for yourself after that. Putting a page online is a separate step you do with a web host.");
    expect(hero).toContain('href="#file-to-link"');
    expect(html).toContain("one time. No subscription.");
  });

  it("draws the four steps in order, before the price", () => {
    const html = page();
    const steps = strip(html);
    expect([...steps.matchAll(/<h3[^>]*><span aria-hidden="true">\d\. <\/span>([^<]+)</g)].map(match => match[1])).toEqual(["Download your file", "Make a folder", "Upload the folder", "Open your link"]);
    expect(steps.match(/<svg aria-hidden="true"/g)).toHaveLength(4);
    expect(steps).toContain("index.html");
    expect(steps).toMatch(/separate from Folio[\s\S]*may charge[\s\S]*computer/);
    expect(html.indexOf('id="file-to-link"')).toBeLessThan(html.indexOf('id="price-title"'));
  });

  it("links the hosting guide only when it is switched on", () => {
    expect(strip(page())).toContain(`href="${HOSTING_GUIDE_PATH}"`);
    expect(strip(page(false))).toContain(`href="https://folio.example${HOSTING_GUIDE_PATH}"`);
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "false");
    expect(strip(page())).toContain('href="/how-it-works"');
    expect(strip(page(false))).not.toContain("href=");
  });
});
