import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StatusBar } from "@/components/editor/status-bar";
import { INITIAL_IMPORT_STATE } from "@/store/import-action";
import { describe, expect, it } from "vitest";
import { SAMPLES } from "@/lib/samples";
import { parseResume } from "./index";
import { reviewImportedResume } from "./import-review";

const goodJob = { position: "Charge Nurse", name: "Example Hospital Inc.", startDate: "2020", endDate: "2024", highlights: ["Improved care."] };
const source = (job = goodJob, name = "Morgan Sample", skills = ["Patient care"]) => JSON.stringify({
  basics: { name, email: "morgan@example.test" },
  work: [job],
  skills: [{ name: "Skills", keywords: skills }],
}, null, 2);
const review = (input: string) => reviewImportedResume(parseResume(input), input);
const codes = (input: string) => review(input).map(w => w.code);
describe("non-blocking uploaded résumé review", () => {
  it("accepts well-formed entries, abbreviations, dates and skills", () => expect(review(source())).toEqual([]));
  it("flags missing name but not an actual name", () => {
    expect(codes(source(goodJob, ""))).toContain("import-review-name");
    expect(codes(source())).not.toContain("import-review-name");
  });
  it("flags a name derived from an email in text", () => {
    expect(codes("morgan@example.test\n\nEXPERIENCE\nCharge Nurse, Example Hospital | 2020 - 2024\n- Improved care.")).toContain("import-review-name");
  });
  it("flags a blank employer and missing/unrecognized dates independently", () => {
    expect(codes(source({ ...goodJob, name: "" }))).toEqual(["import-review-employer"]);
    expect(codes(source({ ...goodJob, startDate: "", endDate: "" }))).toEqual(["import-review-dates"]);
    expect(codes(source({ ...goodJob, startDate: "not known", endDate: "not known" }))).toEqual(["import-review-dates"]);
    expect(codes(source({ ...goodJob, startDate: "2020", endDate: "Present" }))).toEqual([]);
  });
  it.each(["An unexpectedly verbose job title ".repeat(4), "We coordinated a team."])("flags suspicious titles: %s", position => {
    const input = source({ ...goodJob, position });
    const issue = review(input).find(w => w.code === "import-review-title");
    expect(issue?.line).toBe(input.split("\n").findIndex(l => l.includes('"position"')) + 1);
    expect(issue?.message).not.toContain(position);
  });
  it.each(["Unusually long fictional organization ".repeat(4), "We delivered services."])("flags suspicious employers: %s", name => {
    const input = source({ ...goodJob, name });
    const issue = review(input).find(w => w.code === "import-review-company");
    expect(issue?.line).toBe(input.split("\n").findIndex(l => l.includes(name)) + 1);
    expect(issue?.message).not.toContain(name);
  });
  it("anchors repeated company names to each job, not the first occurrence", () => {
    const name = "We delivered services.";
    const input = JSON.stringify({ basics: { name: "Morgan Sample" }, work: [
      { ...goodJob, name, position: "Charge Nurse" },
      { ...goodJob, name, position: "Care Coordinator" },
    ] }, null, 2);
    expect(review(input).filter(w => w.code === "import-review-company").map(w => w.line))
      .toEqual(input.split("\n").flatMap((line, index) => line.includes(name) ? [index + 1] : []));
  });
  it("flags a date and page number without flagging common skill text", () => {
    const input = source(goodJob, "Morgan Sample", ["2020 - 2023", "Page 1 of 2", "24/7", "TypeScript"]);
    const issues = review(input);
    expect(issues.map(w => w.code)).toEqual(["import-review-skill", "import-review-skill"]);
    expect(issues.map(w => w.line)).toEqual(["2020 - 2023", "Page 1 of 2"].map(skill => input.split("\n").findIndex(l => l.includes(skill)) + 1));
  });
  it("flags jobs without bullets, but not a document containing highlights", () => {
    expect(codes(source({ ...goodJob, highlights: [] }))).toEqual(["import-review-bullets"]);
    expect(codes(source())).not.toContain("import-review-bullets");
    expect(review("")).toEqual([]);
  });
  it.each(SAMPLES)("preserves the built-in $id sample", sample => expect(review(sample.source)).toEqual([]));
});

describe("an unsure job is one line in the editor's report", () => {
  const text = "Tamsin Vale\ntamsin@example.test\n\nEXPERIENCE\nDirector for Operations, 2015 - 2019\n- Ran the night shift.";
  const result = parseResume(text);
  const report = (importReview: ReturnType<typeof reviewImportedResume>) => renderToStaticMarkup(createElement(StatusBar, {
    result, importState: INITIAL_IMPORT_STATE, importReview, open: true, onOpenChange: () => {}, jobEdits: [], editJobControl: () => null }));

  it("reviews the job once", () => {
    expect(reviewImportedResume(result, text).map(w => [w.code, w.line])).toEqual([["import-review-title", 5]]);
  });
  it("replaces the parser's note after an import, and keeps it otherwise", () => {
    const imported = report(reviewImportedResume(result, text));
    expect(imported.match(/L5</g)).toHaveLength(1);
    expect(imported).toContain("Check this job");
    expect(report([])).toContain("close call");
  });
});
