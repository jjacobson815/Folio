import { describe, expect, it } from "vitest";
import {
  FOLIO_GUIDES,
  GUIDE_SLUGS,
  guideBySlug,
  guidePaths,
  guidesFor,
  guideWordCount,
  isGuidesEnabled,
} from "./folio-guides";

const LIVE_PRIVACY_SENTENCE = "We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key.";

function guideBodyText(slug: string): string {
  const guide = FOLIO_GUIDES.find((entry) => entry.slug === slug);
  if (!guide) throw new Error(`Missing guide ${slug}`);
  const parts: string[] = [guide.h1];
  for (const section of guide.sections) {
    if (section.heading) parts.push(section.heading);
    for (const block of section.blocks) {
      if (block.type === "p") parts.push(block.text);
      else if (block.type === "ul" || block.type === "ol") parts.push(...block.items);
      else {
        parts.push(...block.headers);
        for (const row of block.rows) parts.push(...row);
      }
    }
  }
  return parts.join("\n");
}

describe("NEON-4 / NEON-7 Folio guides registry", () => {
  it("stays switched off by default unless both sales and guides flags are exactly true", () => {
    for (const [sales, guides] of [
      [undefined, undefined],
      ["true", undefined],
      ["true", "false"],
      ["true", "1"],
      ["false", "true"],
      [undefined, "true"],
      ["TRUE", "true"],
    ] as const) {
      expect(isGuidesEnabled(sales, guides)).toBe(false);
      expect(guidesFor(sales, guides)).toBeNull();
      expect(guideBySlug(GUIDE_SLUGS[0]!, sales, guides)).toBeNull();
      expect(guidePaths(sales, guides)).toEqual([]);
    }

    expect(isGuidesEnabled("true", "true")).toBe(true);
    expect(guidesFor("true", "true")).toHaveLength(6);
    expect(guideBySlug("missing-slug", "true", "true")).toBeNull();
    expect(guidePaths("true", "true")).toHaveLength(7);
  });

  it("enforces ROAD-34 accuracy rules, word counts, single Folio mention, and dated HTTPS sources across all 6 guides", () => {
    expect(FOLIO_GUIDES).toHaveLength(6);
    expect(new Set(GUIDE_SLUGS).size).toBe(6);

    for (const guide of FOLIO_GUIDES) {
      const words = guideWordCount(guide);
      const body = guideBodyText(guide.slug);
      const full = JSON.stringify(guide);

      expect(words).toBeGreaterThanOrEqual(800);
      expect(words).toBeLessThanOrEqual(1200);
      expect(guide.title.length).toBeLessThanOrEqual(60);
      expect(guide.description.length).toBeLessThanOrEqual(155);
      expect(guide.checkedDate).toBe("2026-12-24");
      expect(guide.sources.length).toBeGreaterThanOrEqual(4);
      for (const source of guide.sources) {
        expect(source.url.startsWith("https://")).toBe(true);
        expect(source.checked).toBe("2026-12-24");
      }

      expect(body).toContain("your-name-portfolio.html");
      expect(full.toLowerCase()).not.toContain("forever");
      expect(full.toLowerCase()).not.toContain("/refund-policy");
      expect(full.toLowerCase()).not.toContain("nothing leaves your device");
      expect(full.toLowerCase()).not.toContain("hello.cv");
      expect(full.toLowerCase()).not.toContain("removed custom");
      expect(full.toLowerCase()).not.toContain("dropping vanity");
      expect(body).toContain("$19");

      const folioMentions = body.match(/\bFolio\b/g) ?? [];
      expect(folioMentions.length).toBeLessThanOrEqual(1);
    }

    expect(guideBodyText("turn-resume-into-portfolio-website")).toContain(LIVE_PRIVACY_SENTENCE);
    expect(guideBodyText("portable-portfolio-own-your-html")).toContain(LIVE_PRIVACY_SENTENCE);
  });
  it("D52: gives host-specific upload steps, a public-link check, and a conditional embed", () => {
    const body = guideBodyText("host-single-html-portfolio-free");
    for (const text of [
      "https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/",
      "https://developers.cloudflare.com/pages/get-started/direct-upload/",
      "https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site",
      "https://support.google.com/sites/answer/90569",
      "index.html at its root",
      "1,000 files per browser drag-and-drop upload",
      "select production rather than preview",
      "Allow up to ten minutes",
      "verify the link in a signed-out window",
      "Some hosts disallow embedding",
      "add a normal link instead",
    ]) expect(body).toContain(text);
    expect(body).not.toContain("Refresh after a minute or two");
    expect(body).not.toContain("moving to another host takes two minutes");
    expect(body).not.toContain("drop that folder onto GitHub Pages");
  });

});
