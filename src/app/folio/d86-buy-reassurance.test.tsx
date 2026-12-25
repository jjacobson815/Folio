import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FolioSalesContent } from "./sales-page-content";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_CHECKOUT_URL", "https://checkout.example.invalid/buy");
});
afterEach(() => vi.unstubAllEnvs());

describe("buyer's refund and import reassurance", () => {
  it.each([true, false])("links the existing full refund promise beside the price (productHost=%s)", (productHost) => {
    const html = renderToStaticMarkup(<FolioSalesContent productHost={productHost} />);
    const price = html.match(/<section[^>]*aria-labelledby="price-title"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(price).toContain("$19");
    expect(price).toMatch(/href="\/refunds"[^>]*>Full refund within 14 calendar days, even after you download\.<\/a>/);
    expect(price).toMatch(/href="https:\/\/checkout\.example\.invalid\/buy"[^>]*data-folio-funnel="buy"[^>]*>Buy the website download<\/a>/);
    expect(html).toContain("Paste text or import a Word or PDF file. A scan or photo won&#x27;t work.");
  });

  it("retains the checkout-disabled behavior", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_CHECKOUT_URL", "");
    const html = renderToStaticMarkup(<FolioSalesContent productHost={true} />);
    expect(html).toContain("Checkout is not open yet.");
    expect(html).not.toContain("Buy the website download");
  });

  it("keeps the export Buy link's name and tracking separate from the reassurance", () => {
    const source = readFileSync(new URL("../../components/workspace/export-menu.tsx", import.meta.url), "utf8");
    expect(source).toContain('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5');
    expect(source).toMatch(/href=\{CHECKOUT_HREF\}[\s\S]*?recordFolioEvent\(FOLIO_EVENTS\.buyPressed\)[^>]*>Buy the website download<\/a> <span className="whitespace-nowrap">\(\$19 once, 14-day refund\)<\/span>/);
  });
});
