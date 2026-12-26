import { describe, expect, it } from "vitest";
import { addJob } from "./add-job";
import { formatRange, rangeDuration, toIsoDate } from "./dates";
import { parseResume } from "./index";
import { findJobEdits, rewriteJob } from "./job-edit";

const resume = (date: string) => `Dana Whitlock\ndana@example.test\n\nExperience\n\nBerry picker, Alder Farm, ${date}\n- Picked berries\n`;
const period = (date: string) => parseResume(resume(date)).resume.experience[0]!.period!;

describe("seasons and lone years on a job", () => {
  it.each([
    ["Summer 2018", "2018", "2018", "Summer 2018"],
    ["2018", "2018", "2018", "2018"],
    ["Winter 2019 - Spring 2020", "2019", "2020", "Winter 2019 – Spring 2020"],
    ["summers 2015 to 2017", "2015", "2017", "Summers 2015 – 2017"],
  ])("%s keeps its years, invents no month and shows as written", (date, start, end, shown) => {
    const range = period(date);
    expect([toIsoDate(range.start), toIsoDate(range.end), formatRange(range)]).toEqual([start, end, shown]);
    expect(parseResume(resume(date)).resume.experience[0]).toMatchObject({ role: "Berry picker", company: "Alder Farm" });
  });

  it("does not guess when a job with only a month ended", () => {
    expect(period("March 2019").end).toBeNull();
  });

  it("still measures a run of seasons by when they fall", () => {
    expect(rangeDuration(period("Spring 2019 - Summer 2021"))).toBe("2 yrs 4 mos");
  });

  it("stays editable and addable with one date", () => {
    const source = resume("2018");
    const fields = findJobEdits(source, parseResume(source))[0]!.fields;
    expect(fields).toMatchObject({ start: "2018", end: "" });
    const edited = rewriteJob(source, "auto", 0, { ...fields, company: "Alder Orchard", end: "2018" });
    expect(edited).toMatchObject({ ok: true, source: expect.stringContaining("Berry picker | Alder Orchard | 2018\n") });
    expect(addJob(source, "auto", { role: "Usher", company: "Rialto", location: "", start: "2014", end: "", highlights: ["Seated guests"] }).ok).toBe(true);
  });
});
