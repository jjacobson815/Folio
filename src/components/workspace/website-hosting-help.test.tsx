import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HOSTING_GUIDE_PATH, HOSTING_STEPS, hostingGuideHref } from "@/lib/folio-hosting-help";
import { HOW_IT_WORKS_CONTENT } from "@/lib/folio-how-it-works";
import { WebsiteHostingHelp } from "./website-hosting-help";

describe("website download hosting help", () => {
  it("shows the instructions directly after the file is ready", () => {
    const html = renderToStaticMarkup(<WebsiteHostingHelp guideHref={HOSTING_GUIDE_PATH} afterDownload />);
    expect(html).toContain('<section');
    expect(html).not.toContain('<details');
    expect(html).toContain("Use a computer if you can.");
    expect(html).toMatch(/its own folder[\s\S]*?index\.html/);
    expect(html).toMatch(/Sign in to a free host[\s\S]*?before uploading/);
    expect(html).toContain("signed-out window");
    expect(html).toContain("temporary password");
    expect(html).toContain(`href="${HOSTING_GUIDE_PATH}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noreferrer"');
  });

  it("keeps optional pre-download help folded and hides disabled guide links", () => {
    const before = renderToStaticMarkup(<WebsiteHostingHelp guideHref={null} />);
    const after = renderToStaticMarkup(<WebsiteHostingHelp guideHref={null} afterDownload />);
    expect(before).toContain("<details");
    expect(before).not.toContain("<details open");
    for (const html of [before, after]) {
      expect(html).toContain("index.html");
      expect(html).not.toContain("href=");
    }
  });

  it("routes to the guide only where it exists", () => {
    expect(hostingGuideHref("true", "true", "folio.example", "folio.example:3000")).toBe(HOSTING_GUIDE_PATH);
    expect(hostingGuideHref("true", "true", "folio.example", "personal.example")).toBe(`https://folio.example${HOSTING_GUIDE_PATH}`);
    for (const [sales, guides, host] of [["false", "true", "folio.example"], ["true", "false", "folio.example"], ["true", "TRUE", "folio.example"], ["true", "true", "https://folio.example"], ["true", "true", undefined]]) {
      expect(hostingGuideHref(sales, guides, host, "personal.example")).toBeNull();
    }
  });

  it("keeps the public FAQ and buyer instructions synchronized", () => {
    const answer = HOW_IT_WORKS_CONTENT.answers.find(answer => answer.question === "How do I put it online for free?");
    expect(answer?.steps).toEqual(HOSTING_STEPS);
    expect(answer?.link).toMatchObject({ href: HOSTING_GUIDE_PATH });
  });
});
