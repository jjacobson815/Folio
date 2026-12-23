import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { findDateRange, formatRange, hasDateRange, rangeDuration } from "./dates";

describe("D13 date regressions", () => {
  it("consumes a quarter date without fabricating an exact month", () => {
    const match = findDateRange("Self-Employed | Q3 2024 – Present");
    expect(match?.text).toBe("Q3 2024 – Present");
    expect(match?.range.start).toEqual({ raw: "Q3 2024", year: 2024, month: null, isPresent: false });
    expect(formatRange(match?.range ?? null)).toBe("Q3 2024 – Present");
    expect(rangeDuration(match?.range ?? null, new Date(2024, 9, 1))).toBe("4 mos");
    const resume = parseResume("Alex Sample\nExperience\nIndependent Technical Advisor | Self-Employed | Q3 2024 – Present\n• Resolved issues").resume;
    expect(resume.experience[0]?.role).toBe("Independent Technical Advisor");
    expect(resume.experience[0]?.company).toBe("");
    expect(resume.experience[0]?.employmentType).toBe("Freelance");
    const employed = parseResume("Alex Sample\nExperience\nSoftware Engineer | Acme Corp | Q3 2024 – Present").resume;
    expect(employed.experience[0]?.company).toBe("Acme Corp");
    expect(resume.experience[0]?.period?.start?.raw).toBe("Q3 2024");
  });

  it("recognises an explicit unknown end as a range without claiming it is current or counting tenure", () => {
    const text = "02/2021 – ??";
    const match = findDateRange(text);
    expect(hasDateRange(text)).toBe(true);
    expect(match?.text).toBe(text);
    expect(match?.range.end).toEqual({ raw: "??", year: null, month: null, isPresent: false });
    expect(formatRange(match?.range ?? null)).toBe("Feb 2021 – ??");
    expect(rangeDuration(match?.range ?? null)).toBe("");
    const resume = parseResume([
      "Alex Sample", "Experience", "Software Engineer | Example Corp | 2019 – 2021",
      "• Built reliable tools.", "Integration Analyst | Northside Co. | 02/2021 – ??",
      "• Maintained integrations.",
    ].join("\n")).resume;
    expect(resume.experience).toHaveLength(2);
    expect(resume.experience[1]?.company).toBe("Northside Co.");
    expect(resume.experience[1]?.period?.end?.isPresent).toBe(false);
  });

  it("preserves explicit US numeric month and day token instead of dropping it", () => {
    const match = findDateRange("01/15/2024 – current");
    expect(match?.text).toBe("01/15/2024 – current");
    expect(match?.range.start).toEqual({ raw: "01/15/2024", year: 2024, month: 1, isPresent: false });
  });
});
it("keeps unreadable explicit JSON date strings without inventing current employment or tenure", () => {
  const result = parseResume(JSON.stringify({
    basics: { name: "Fictional Example" },
    work: [
      { name: "Example One", position: "Engineer", startDate: "2020-01", endDate: "not recorded" },
      { name: "Example Two", position: "Engineer", startDate: "undocumented" },
    ],
    certificates: [{ name: "Fictional certificate", date: "not recorded" }],
  }));
  const [first, second] = result.resume.experience;
  expect(first?.period?.end).toEqual({ raw: "not recorded", year: null, month: null, isPresent: false });
  expect(rangeDuration(first?.period ?? null)).toBe("");
  expect(second?.period?.start?.raw).toBe("undocumented");
  expect(second?.period?.end).toBeNull();
  expect(result.resume.certifications[0]?.date?.raw).toBe("not recorded");
});
