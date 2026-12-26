import { describe, expect, it } from "vitest";
import { findDateRange, totalMonths } from "./dates";
import { computeStats } from "./normalize";
import { emptyResume, parseResume } from "./index";

const NOW = new Date(2026, 11, 15);

function years(periods: string[], now = NOW): number | null {
  const resume = emptyResume();
  resume.experience = periods.map((text, index) => ({
    id: String(index), role: "Role", company: "", employmentType: null, location: null, period: findDateRange(text)!.range,
    summary: null, highlights: [], technologies: [], url: null,
  }));
  return computeStats(resume, now).yearsOfExperience;
}
const months = (periods: string[], now = NOW) => totalMonths(periods.map((text) => findDateRange(text)!.range), now);

describe("years of experience are never more than the stated dates support", () => {
  it.each([
    ["counts a year-only start from the end of that year", ["2022 – Present"], 3],
    ["narrows both ends of a year-only period", ["2015 – 2020"], 4],
    ["keeps periods that share a year as one stretch", ["2010 – 2014", "2014 – 2018", "2018 – Present"], 15],
    ["does not depend on the order of the periods", ["2018 – Present", "2010 – 2014", "2014 – 2018"], 15],
    ["counts overlapping year-only periods once", ["2010 – 2016", "2014 – 2018"], 7],
    ["joins one-year steps that share a year", ["2010 – 2011", "2011 – 2012"], 1],
    ["does not fill a gap the dates leave open", ["2010 – 2014", "2015 – 2018"], 5],
    ["leaves out a real gap", ["2005 – 2008", "2012 – 2016"], 5],
  ])("%s", (_name, periods, expected) => {
    expect(years(periods)).toBe(expected);
  });

  it.each([["2026 – Present"], ["2025 – Present"], ["2026"], ["2025 – 2026"]])("shows no figure for %s", (period) => {
    expect(years([period])).toBeNull();
    expect(months([period])).toBeGreaterThanOrEqual(0);
  });

  it("adds the next year only once it is complete", () => {
    expect(years(["2022 – Present"], new Date(2026, 11, 31))).toBe(3);
    expect(years(["2022 – Present"], new Date(2027, 0, 1))).toBe(4);
  });

  it("never goes negative when the only job started this year", () => {
    for (let month = 0; month < 12; month++) expect(months(["2026 – Present"], new Date(2026, month, 1))).toBe(0);
  });

  it.each([
    [["Dec 2022 – Present"], 49],
    [["Jan 2020 – Dec 2021", "Jun 2021 – Dec 2022"], 36],
    [["Jan 2020 – Dec 2020", "Jan 2021 – Dec 2021"], 24],
    [["Mar 2015 – Mar 2015"], 1],
  ])("uses stated months as written: %j", (periods, expected) => {
    expect(months(periods)).toBe(expected);
  });

  it.each([
    ["a year-only start with a stated end", ["2020 – Jun 2022"], 18],
    ["a stated start with a year-only end", ["Jul 2018 – 2020"], 18],
    ["a year-only end meeting a stated start in that year", ["2010 – 2014", "Mar 2014 – Dec 2016"], 72],
    ["a year-only period inside a stated one", ["Jan 2015 – Dec 2018", "2016 – 2017"], 48],
    ["a year-only start after a stated end the year before", ["Jan 2012 – Dec 2014", "2015 – 2018"], 60],
  ])("mixes %s", (_name, periods, expected) => {
    expect(months(periods)).toBe(expected);
  });

  it("never exceeds what any reading of the years allows", () => {
    const stated = (from: number, to: number) => months([`${from}/2016 – ${to}/2020`]);
    for (let from = 1; from <= 12; from++) for (let to = 1; to <= 12; to++) expect(months(["2016 – 2020"])).toBeLessThanOrEqual(stated(from, to));
  });
});

describe("a short list of skills without a category", () => {
  it.each(["catering, scheduling", "React, TypeScript"])("is filed under Skills: %s", (list) => {
    const { resume } = parseResume(`Dana Example\ndana@example.test\n\nSkills\n${list}`);
    expect(resume.skills.map((group) => [group.category, group.items])).toEqual([["Skills", list.split(", ")]]);
  });
});
