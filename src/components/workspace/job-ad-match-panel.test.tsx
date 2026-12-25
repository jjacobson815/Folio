import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ComparisonLoadNotice } from "./job-ad-match-panel";

const waiting = "Getting the comparison ready";
const render = (adText: string, ready = false, unavailable = false) =>
  renderToStaticMarkup(<ComparisonLoadNotice adText={adText} ready={ready} unavailable={unavailable} onRetry={() => {}} />);

describe("comparison load notice", () => {
  it.each(["", " ", "\n\t"])("does not announce before meaningful ad text: %j", (text) => {
    const html = render(text);
    expect(html).toContain('role="status" aria-atomic="true"');
    expect(html).not.toContain(waiting);
    expect(html).not.toContain('role="alert"');
  });
  it("announces one quiet line for a pasted ad while waiting, independent of its text", () => {
    const a = render("Must have C#");
    expect(a).toContain('role="status" aria-atomic="true"');
    expect(a.match(/Getting the comparison ready/g)).toHaveLength(1);
    expect(a).not.toContain('role="alert"');
    expect(render("Must have C# and Python")).toBe(a);
  });
  it("clears the waiting line when the engine is ready", () => {
    const html = render("Must have C#", true);
    expect(html).toContain('role="status"');
    expect(html).not.toContain(waiting);
    expect(html).not.toContain('role="alert"');
  });
  it("announces an actionable failure, including retained résumé and reload guidance", () => {
    const html = render("Must have C#", false, true);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Reloading the page can help");
    expect(html).toContain("Your résumé stays saved in this browser");
    expect(html).toContain("Try again");
    expect(html).not.toContain(waiting);
  });
  it("shows the waiting line again after retry, then clears on success", () => {
    expect(render("Must have C#", false, true)).toContain("Try again");
    expect(render("Must have C#", false, false)).toContain(waiting);
    expect(render("Must have C#", true, false)).not.toContain(waiting);
  });
});
