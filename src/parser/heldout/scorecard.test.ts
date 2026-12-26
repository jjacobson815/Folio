import { describe, expect, it } from "vitest";
import { emptyResume } from "../index";
import type { DateValue, Resume, WorkExperience } from "../types";
import { scoreResume, type ExpectedJob, type ExpectedResume } from "./scorecard";

const expectedResume = (overrides: Partial<ExpectedResume> = {}): ExpectedResume => ({
  file: "synthetic.txt", name: "", email: null, phone: null, location: null, headings: [],
  jobs: [], education: [], skills: [], licenses: [], languages: [], summary: [], ...overrides,
});
const expectedJob = (overrides: Partial<ExpectedJob> = {}): ExpectedJob => ({
  title: "Clerk", employer: "Acme", location: null, start: "2018", end: "2018",
  bulletCount: 0, descriptionLines: 0, lines: [], ...overrides,
});
const date = (raw: string, year: number, month: number | null = null): DateValue => ({ raw, year, month, isPresent: false });
const job = (overrides: Partial<WorkExperience> = {}): WorkExperience => ({
  id: "1", role: "Clerk", company: "Acme", location: null, employmentType: null,
  period: { start: date("2018", 2018), end: null }, url: null, summary: null, highlights: [], technologies: [], ...overrides,
});
const result = (overrides: Partial<Resume> = {}): Resume => ({ ...emptyResume(), ...overrides });
const ok = (expected: ExpectedResume, resume: Resume, field: string, source = "") =>
  scoreResume(expected, source, resume).checks.find((c) => c.field === field)?.ok;

describe("dates", () => {
  const scored = (start: DateValue, end: DateValue | null, wanted: Partial<ExpectedJob> = {}) =>
    ok(expectedResume({ jobs: [expectedJob(wanted)] }), result({ experience: [job({ period: { start, end } })] }), "job 1 dates");

  it("accepts a lone year with no end or the same year", () => {
    expect(scored(date("2018", 2018), null)).toBe(true);
    expect(scored(date("2018", 2018), date("2018", 2018))).toBe(true);
    expect(scored(date("2018", 2018), date("2019", 2019))).toBe(false);
  });

  it("accepts a season but not an invented month", () => {
    expect(scored(date("Summer 2018", 2018, 6), null)).toBe(true);
    expect(scored(date("06/2018", 2018, 6), null)).toBe(false);
  });

  it("still requires the end of a real range", () => {
    expect(scored(date("2018", 2018), null, { end: "2020" })).toBe(false);
  });
});

describe("title suffix", () => {
  const scored = (title: string, actual: Partial<WorkExperience>) =>
    ok(expectedResume({ jobs: [expectedJob({ title })] }), result({ experience: [job(actual)] }), "job 1 title");

  it("accepts the title with or without a suffix that is kept", () => {
    expect(scored("Clerk (Part-time)", { employmentType: "Part-time" })).toBe(true);
    expect(scored("Clerk, part-time", { role: "Clerk, part-time" })).toBe(true);
    expect(scored("Clerk", { role: "Clerk (seasonal)" })).toBe(true);
  });

  it("rejects a suffix that vanished, and any other difference", () => {
    expect(scored("Clerk (seasonal)", {})).toBe(false);
    expect(scored("Clerk (nights)", { summary: "nights" })).toBe(false);
  });
});

describe("list markers", () => {
  const lost = (line: string) =>
    ok(expectedResume(), result({ extras: [{ id: "1", title: "Duties", items: ["Answered phones"] }] as Resume["extras"] }), "nothing lost", `Duties\n${line}`);

  it("does not count a marker as a lost word", () => {
    for (const marker of ["1.", "2)", "a.", "o"]) expect(lost(`${marker} Answered phones`)).toBe(true);
  });

  it("keeps initials and numbers", () => {
    expect(lost("J. Answered phones")).toBe(false);
    expect(lost("12 Answered phones")).toBe(false);
  });
});

describe("references", () => {
  const source = "Work\nClerk at Acme\n\nReferences\nPat Example, Supervisor — 202-555-0199\npat@example.com";
  const expected = expectedResume({ headings: ["Work", "References"] });
  const kept = (...items: string[]) => result({ extras: [{ id: "1", title: "Kept", items: ["Clerk at Acme", ...items] }] as Resume["extras"] });

  it("does not count omitted referee lines as lost", () => {
    expect(ok(expected, kept(), "nothing lost", source)).toBe(true);
    expect(ok(expected, kept(), "references hidden", source)).toBe(true);
  });

  it.each(["Pat Example", "(202) 555-0199", "pat@example.com"])("fails when %s is shown", (detail) => {
    expect(ok(expected, kept(detail), "references hidden", source)).toBe(false);
  });

  it("scores hiding only where referees are named", () => {
    const closing = "Work\nClerk at Acme\n\nReferences Available Upon Request";
    expect(ok(expectedResume({ headings: ["Work"] }), kept(), "nothing lost", closing)).toBe(true);
    expect(ok(expectedResume({ headings: ["Work"] }), kept(), "references hidden", closing)).toBeUndefined();
  });

  it("still counts other lines as lost", () => {
    expect(ok(expected, result(), "nothing lost", source)).toBe(false);
  });
});
