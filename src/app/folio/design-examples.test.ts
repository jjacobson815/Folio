import { describe, expect, it } from "vitest";
import { THEME_IDS } from "@/lib/themes";
import { designFromSearch } from "@/lib/folio-design-selection";
import { DESIGN_EXAMPLES, designEditorHref, designExampleHtml } from "./design-examples";

describe("Folio design previews", () => {
  it.each(THEME_IDS)("renders the real %s export and selects that design with either editor link", theme => {
    const html = designExampleHtml(theme);
    const example = DESIGN_EXAMPLES[theme];
    expect(html).toContain(`data-theme="${theme}"`);
    expect(html).toContain(example.name);
    expect(html).toContain(example.employer);
    expect(html).not.toMatch(/<script\b|@font-face|@import/i);
    for (const base of ["/create", "/demos/folio"] as const) {
      const url = new URL(designEditorHref(base, theme), "https://folio.example");
      expect(url.pathname).toBe(base);
      expect(designFromSearch(url.search)).toBe(theme);
    }
  });
  it.each(["", "?design=", "?design=unknown", "?design=Glass", "?design=glass&design=classic", "?design=javascript%3Aalert(1)", "?other=glass"])("ignores missing, ambiguous or invalid links %s", search => {
    expect(designFromSearch(search)).toBeNull();
  });
});
