import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseResume, type Diagnostic, type ParseResult } from "@/parser";
import { StatusBar } from "./status-bar";

const base = parseResume("Dana Example\ndana@example.test\n\nExperience\nCook | Sample Kitchen | 2020 – 2024\n- Prepared meals.\n- Ordered stock.");
/** The same résumé with the first `open` checks not met. */
const withOpen = (open: number): ParseResult => ({
  ...base,
  diagnostics: [],
  completeness: { ...base.completeness, checks: base.completeness.checks.map((check, index) => ({ ...check, passed: index >= open })) },
});
const review: Diagnostic = { level: "warning", code: "import-review-title", message: "Check this job.", line: 5 };

function render(result: ParseResult, importReview: Diagnostic[] = []) {
  const html = renderToStaticMarkup(
    <StatusBar result={result} importState={{ status: "idle" } as never} importReview={importReview} open onOpenChange={() => {}} jobEdits={[]} editJobControl={() => null} />,
  );
  // The storage notice above the bar has its own warning colour.
  const [bar, report] = html.slice(html.indexOf('aria-controls="parse-report"')).split('id="parse-report"');
  return { bar: bar!, report: report! };
}

describe("optional improvements in the status bar", () => {
  it.each([[1, "1 optional improvement<"], [3, "3 optional improvements<"], [0, "Nothing to improve<"]])("%i open: says %s", (open, text) => {
    const { bar, report } = render(withOpen(open));
    expect(bar).toContain(text);
    expect(bar + report).not.toMatch(/\d%/);
    expect(bar + report).not.toMatch(/text-(?:warning|destructive)/);
    expect(report.includes("Optional improvements</h3>")).toBe(open > 0);
  });

  it("keeps things to check apart from optional improvements", () => {
    const { bar, report } = render(withOpen(2), [review]);
    expect(bar).toContain("1 issue<");
    expect(bar).toContain("2 optional improvements<");
    expect(report.indexOf("Check this job.")).toBeLessThan(report.indexOf("Optional improvements</h3>"));
    expect(report.split("Optional improvements</h3>")[1]).not.toMatch(/text-warning|Check this job/);
  });

  it("does not claim there is nothing to improve while something needs checking", () => {
    expect(render(withOpen(0), [review]).bar).not.toContain("Nothing to improve");
  });
});
