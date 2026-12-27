import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import HowItWorksPage, { generateMetadata } from "./page";
import { HOW_IT_WORKS_CONTENT } from "@/lib/folio-how-it-works";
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

  it("shows four short picture steps, with details folded away", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");

    const meta = generateMetadata();
    expect(meta.title).toBe("How Folio Works | Folio");
    expect(meta.description).toContain("$19");

    const html = renderToStaticMarkup(<HowItWorksPage />);
    for (const step of HOW_IT_WORKS_CONTENT.steps) {
      expect(html).toContain(step.title);
      expect(step.text.split(" ").length).toBeLessThanOrEqual(14);
    }
    expect(html).toContain("$19 once. One purchase covers every page you make for yourself.");
    expect(html.match(/<img [^>]*alt="[^"]{20,}"/g)).toHaveLength(4);
    expect(html.match(/<details/g)).toHaveLength(HOW_IT_WORKS_CONTENT.answers.length);
    expect(html).not.toContain("<details open");
    const visible = html.replace(/<details[\s\S]*?<\/details>/g, "").replace(/<[^>]+>/g, " ").trim().split(/\s+/);
    expect(visible.length).toBeLessThan(200);

    for (const text of ["index.html", "14 calendar days", 'href="/create"', 'href="/privacy"', 'href="/refunds"', 'href="/guides/host-single-html-portfolio-free"']) {
      expect(html).toContain(text);
    }
    expect(html).toContain("We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key.");
    expect(html).not.toContain("<script");
    expect(html.toLowerCase()).not.toContain("forever");

    expect(renderToStaticMarkup(<FolioSalesContent productHost={true} />)).toContain('href="/how-it-works"');
  });

  it("gives the buyer the same short hosting steps and a direct guide link", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");
    const html = renderToStaticMarkup(<HowItWorksPage />);
    const answer = html.match(/<details[^>]*>[\s\S]*?How do I put it online for free\?[\s\S]*?<\/details>/)?.[0] ?? "";
    expect(answer).toContain("Use a computer if you can.");
    expect(answer).toContain("index.html");
    expect(answer).toMatch(/Sign in to a free host[\s\S]*?before uploading/);
    expect(answer).toContain("signed-out window");
    expect(answer).toContain('href="/guides/host-single-html-portfolio-free"');
  });

  it("does not link to the guides where they are switched off", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "false");
    expect(renderToStaticMarkup(<HowItWorksPage />)).not.toContain('href="/guides/host-single-html-portfolio-free"');
  });
});
