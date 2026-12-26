import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { EditorHarness } from "@/components/workspace/editor-test-harness";
import { ReviewLine } from "@/components/editor/review-line";
import { renderSite } from "@/export/site/render-site";
import { SAMPLES } from "@/lib/samples";
import { FOLIO_GUIDES } from "@/lib/folio-guides";
import { parseResume } from "@/parser";
import { FolioPolicyContent } from "./folio/policy-page-content";
import { FolioSalesContent } from "./folio/sales-page-content";
import GuidesIndexPage from "./guides/page";
import GuideArticlePage from "./guides/[slug]/page";
import HowItWorksPage from "./how-it-works/page";

afterEach(() => vi.unstubAllEnvs());

describe("public page landmarks", () => {
  const pages: Array<[string, () => ReactElement | Promise<ReactElement>]> = [
    ["sales", () => <FolioSalesContent productHost />],
    ["guides", () => <GuidesIndexPage />],
    ["guide", () => GuideArticlePage({ params: Promise.resolve({ slug: FOLIO_GUIDES[0]!.slug }) })],
    ["how it works", () => <HowItWorksPage />],
    ["privacy", () => <FolioPolicyContent kind="privacy" />],
    ["refunds", () => <FolioPolicyContent kind="refunds" />],
  ];

  it.each(pages)("%s starts with a skip link and keeps header and footer outside main", async (_name, page) => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    vi.stubEnv("NEXT_PUBLIC_FOLIO_GUIDES", "true");
    const document = renderToStaticMarkup(await page());
    expect(document.indexOf('href="#main-content"')).toBeLessThan(document.indexOf("<header"));
    expect(document.indexOf("</header>")).toBeLessThan(document.indexOf('<main id="main-content" tabindex="-1"'));
    expect(document.indexOf("</main>")).toBeLessThan(document.lastIndexOf("<footer"));
    expect(document.match(/<main/g)).toHaveLength(1);
  });

  it("lets a keyboard visitor pass over the example website", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
    const html = renderToStaticMarkup(<FolioSalesContent productHost />);
    expect(html.indexOf('href="#after-example"')).toBeLessThan(html.indexOf("<iframe"));
    expect(html.indexOf("<iframe")).toBeLessThan(html.indexOf('id="after-example"'));
  });
});

describe("editor", () => {
  const source = SAMPLES.find((sample) => sample.id === "text")!.source;

  it("shows focus on the résumé text box and says the detection confidence in text", () => {
    const html = renderToStaticMarkup(<EditorHarness source={source} />);
    expect(html.match(/<textarea[^>]*>/)![0]).toContain("focus-visible:ring-inset");
    expect(html).toMatch(/<span class="sr-only">, auto-detected with \d+% confidence<\/span>/);
  });

  it("keeps the review button out of its live region", () => {
    const html = renderToStaticMarkup(<ReviewLine count={2} onOpen={() => {}} onDismiss={() => {}} />);
    const status = html.match(/<span role="status"[^>]*>.*?<\/span>/)![0];
    expect(status).toContain("Check 2 things");
    expect(status).not.toContain("<button");
  });
});

describe("downloaded website", () => {
  const { resume } = parseResume(JSON.stringify({ basics: { name: "Rowan Example" }, work: [{ name: "Sample Cafe", position: "Assistant" }] }));

  it.each(["minimal", "craft", "dossier"] as const)("%s keeps the date column without an empty paragraph", (theme) => {
    const html = renderSite(resume, { theme });
    expect(html).not.toMatch(/<p class="entry-date"[^>]*><\/p>/);
    expect(html).toMatch(/<article class="entry exp-\w+"><span aria-hidden="true"><\/span><div class="entry-content">/);
  });

  it("holds the Glass background still only when motion is welcome", () => {
    const html = renderSite(resume, { theme: "glass" });
    expect(html).toContain("@media (prefers-reduced-motion: no-preference) { body { background-attachment:fixed; } }");
    expect(html.match(/background-attachment/g)).toHaveLength(1);
  });
});
