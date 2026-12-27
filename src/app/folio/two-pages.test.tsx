import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FolioSalesContent } from "./sales-page-content";
import { PAGE_COPIES, pageCopyHtml } from "./two-pages-examples";

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true"));
afterEach(() => vi.unstubAllEnvs());

describe("one purchase covers every page a buyer makes", () => {
  it.each([true, false])("shows the owner's approved words exactly (product host: %s)", productHost => {
    const html = renderToStaticMarkup(<FolioSalesContent productHost={productHost} />);
    expect(html).toContain(">$19 once buys your website as a file you keep, and every page you make for yourself after that. Putting a page online is a separate step you do with a web host. <a");
    expect(html).toContain(">Applying for different kinds of work?</h2>");
    expect(html).toContain(">Make a copy for each job or client and give each its own page. One purchase covers every page you make for yourself.</p>");
    expect(html).not.toContain("buys one website file");
    expect(html.indexOf('id="two-pages"')).toBeLessThan(html.indexOf('id="price-title"'));
  });

  it("pictures one fictional person in two designs, with a different headline and first job", () => {
    const { events, service } = PAGE_COPIES;
    const [eventsPage, servicePage] = [pageCopyHtml("events"), pageCopyHtml("service")];
    for (const [page, { theme, headline }] of [[eventsPage, events], [servicePage, service]] as const) {
      expect(page).toContain("Tilda Fernlow</h1>");
      expect(page).toContain(`data-theme="${theme}"`);
      expect(page).toContain(headline);
    }
    expect(events.theme).not.toBe(service.theme);
    const marketFirst = (page: string) => page.indexOf("Maplewick Market Hall") < page.indexOf("Brambleford Town Events");
    expect([marketFirst(eventsPage), marketFirst(servicePage)]).toEqual([true, false]);
  });
});
