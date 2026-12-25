import { describe, expect, it } from "vitest";
import { THEME_IDS } from "../../lib/themes";
import { siteStyles } from "./site-theme";

function printRules(styles: string) {
  return styles.slice(styles.indexOf("@media print {"));
}

describe.each(THEME_IDS)("%s printed page", (theme) => {
  const print = printRules(siteStyles(theme, undefined));

  it("uses block flow and keeps section/credential/skill headers with following content", () => {
    expect(print).toMatch(/section > h2, \.section-body, \.entry-heading, section dl:not\(\.hero-stats\) \{[^}]*display:block/);
    expect(print).toMatch(/section > h2 \{[^}]*break-after:avoid-page/);
    expect(print).toMatch(/\.credentials > h3, #skills dt \{[^}]*break-after:avoid-page/);
    expect(print).toMatch(/section:has\(> \.section-body > ul:only-child\), footer \{[^}]*break-inside:avoid-page/);
  });

  it("keeps short entries and skill groups together, while allowing oversized content to fragment", () => {
    expect(print).toMatch(/\.entry, \.skill-grid > div,[^{}]*\{[^}]*break-inside:avoid-page/);
    expect(print).toMatch(/\.entry, \.entry-heading, \.entry-content, \.hero-banner, \.project-grid > \.entry \{[^}]*overflow:visible/);
    expect(print).toMatch(/\.entry-heading, \.entry-date, \.entry-content > h3, \.entry-content > \.role-line,[^{}]*\{[^}]*break-after:avoid-page/);
    expect(print).not.toMatch(/break-inside:\s*avoid !important/);
    expect(print).toMatch(/p, li \{[^}]*orphans:3; widows:3/);
  });

  it("hides navigation and prints contact links as plain links, with no button chrome", () => {
    expect(print).toMatch(/nav, \.skip-link \{[^}]*display:none/);
    expect(print).toMatch(/body \.contact-list li a, body \.hero-dossier \.hero-links li a \{[^}]*border:0; padding:0; text-decoration:underline/);
    expect(print).toMatch(/body \{[^}]*background: white !important/);
    expect(print).toMatch(/body \* \{[^}]*color:#111 !important/);
  });
});
