import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import GuidesIndexPage, { generateMetadata as indexMetadata } from "./page";
import GuideArticlePage, { generateMetadata as articleMetadata, generateStaticParams } from "./[slug]/page";
import { FOLIO_GUIDES } from "@/lib/folio-guides";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("NEON-7 /guides pages", () => {
  it("calls notFound by default when NEXT_PUBLIC_FOLIO_GUIDES is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "");

    expect(() => GuidesIndexPage()).toThrow("NEXT_NOT_FOUND");
    await expect(
      GuideArticlePage({ params: Promise.resolve({ slug: FOLIO_GUIDES[0]!.slug }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(indexMetadata().robots).toEqual({ index: false, follow: false });
  });

  it("renders the index and all 6 static guide pages cleanly when both flags are enabled", async () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");

    expect(generateStaticParams()).toHaveLength(6);

    const indexHtml = renderToStaticMarkup(<GuidesIndexPage />);
    expect(indexHtml).toContain("Practical guides to owning your portfolio website");
    expect(indexHtml).toContain('href="/refunds"');
    expect(indexHtml).toContain('href="/privacy"');
    expect(indexHtml).not.toContain("/refund-policy");

    for (const guide of FOLIO_GUIDES) {
      const meta = await articleMetadata({ params: Promise.resolve({ slug: guide.slug }) });
      expect(meta.title).toBe(`${guide.title} | Folio`);
      expect(meta.description).toBe(guide.description);

      const element = await GuideArticlePage({ params: Promise.resolve({ slug: guide.slug }) });
      const html = renderToStaticMarkup(element);
      expect(html).toContain(guide.h1);
      expect(html).toContain("your-name-portfolio.html");
      expect(html).toContain('href="/refunds"');
      expect(html).not.toContain("<script");
      expect(html.toLowerCase()).not.toContain("forever");
    }
  });
});

describe("D53 inline policy and editor links", () => {
  it("renders the authored inline policy links, not just footer links", async () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");
    for (const slug of ["turn-resume-into-portfolio-website","portable-portfolio-own-your-html"]) {
      const html = renderToStaticMarkup(await GuideArticlePage({params:Promise.resolve({slug})}));
      expect(html).toMatch(/href="\/privacy"[^>]*>privacy note<\/a>/);
      expect(html).toMatch(/href="\/refunds"[^>]*>refund policy<\/a>/);
      expect(html).toMatch(/href="\/create"[^>]*>Folio<\/a>/);
      expect(html).not.toContain("ownyourfolio.app");
    }
  });
});
