import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { THEME_IDS } from "@/lib/themes";
import { renderSite } from "./render-site";
import { siteStyles } from "./site-theme";

describe.each(THEME_IDS)("D106 %s paper contact details", (theme) => {
  it("hides only the known duplicate prefix of footer contacts on paper", () => {
    const css = siteStyles(theme, undefined);
    const start = css.indexOf("@media print {");
    const duplicate = "body footer#contact > .contact-list > li:nth-child(-n+3) { display:none; }";
    const empty = "body footer#contact:not(:has(> .contact-list > li:nth-child(4))) { display:none; }";
    expect(css.slice(0, start)).not.toContain(duplicate);
    expect(css.slice(0, start)).not.toContain(empty);
    expect(css.slice(start)).toContain(duplicate);
    expect(css.slice(start)).toContain(empty);
  });

  it("shares the exact first three contact lines between hero and footer, preserving all later details", () => {
    const parsed = parseResume(JSON.stringify({ basics: {
      name: "Mara Example", email: "mara@example.test", phone: "202-555-0199", url: "https://example.test",
      profiles: [{ network: "GitHub", username: "mara", url: "https://github.com/example" },
        { network: "LinkedIn", username: "mara", url: "https://www.linkedin.com/in/example" }],
    }}));
    const html = renderSite(parsed.resume, { theme, stats: parsed.stats, privacy: { email: true, phone: true } });
    const top = html.match(/<ul class="contact-list hero-links">(.*?)<\/ul>/s)?.[1];
    const footer = html.match(/<footer id="contact">.*?<ul class="contact-list">(.*?)<\/ul>/s)?.[1];
    const items = (markup: string | undefined) => [...(markup ?? "").matchAll(/<li dir="auto">.*?<\/li>/gs)].map((match) => match[0]);
    expect(items(top)).toHaveLength(3);
    expect(items(footer)).toHaveLength(5);
    expect(items(footer).slice(0, 3)).toEqual(items(top));
    expect(items(footer)[3]).toContain("github.com/example");
    expect(items(footer)[4]).toContain("linkedin.com/in/example");
  });
});
it("aligns Glass's paper contact links with the left-aligned identity, not the centered screen layout", () => {
  const css = siteStyles("glass", undefined);
  const start = css.indexOf("@media print {");
  expect(css.slice(0, start)).toContain(".hero-spotlight .hero-links { justify-content:center; }");
  expect(css.slice(start)).toContain("body .hero-spotlight .hero-links { justify-content:flex-start; }");
});
