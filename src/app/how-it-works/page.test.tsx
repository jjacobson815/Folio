import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import HowItWorksPage, { generateMetadata } from "./page";
import { FolioSalesContent } from "@/app/folio/sales-page-content";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/how-it-works page", () => {
  it("returns notFound and noindex metadata when Folio is not on sale", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "");

    expect(() => HowItWorksPage()).toThrow("NEXT_NOT_FOUND");
    expect(generateMetadata().robots).toEqual({ index: false, follow: false });
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    expect(renderToStaticMarkup(<FolioSalesContent productHost={false} />)).not.toContain("/how-it-works");
  });

  it("renders all nine plain-English sections and policy links when Folio is on sale", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");

    const meta = generateMetadata();
    expect(meta.title).toBe("How Folio Works | Folio");
    expect(meta.description).toContain("$19");

    const html = renderToStaticMarkup(<HowItWorksPage />);
    expect(html).toContain("How Folio works, in plain English");
    expect(html).toContain("1. What you put in");
    expect(html).toContain("2. What you get");
    expect(html).toContain("3. What is free");
    expect(html).toContain("4. What the $19 buys");
    expect(html).toContain("5. What a single HTML file is");
    expect(html).toContain("6. How to put it online for free");
    expect(html).toContain("7. How to change your site later");
    expect(html).toContain("8. What happens to your data");
    expect(html).toContain("9. Refunds");
    expect(html).toContain("your-name-portfolio.html");
    expect(html).toContain("index.html");
    expect(html).toContain("14 calendar days");
    expect(html).toContain('href="/create"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/refunds"');
    expect(html).not.toContain("<script");
    expect(html.toLowerCase()).not.toContain("forever");

    const salesHtml = renderToStaticMarkup(<FolioSalesContent productHost={true} />);
    expect(salesHtml).toContain('href="/how-it-works"');
  });
});
