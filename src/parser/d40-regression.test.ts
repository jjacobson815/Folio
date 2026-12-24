import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { toIsoDate } from "./dates";
import corpus from "./corpus.json";

const cases = corpus.resumes;
function loadCase(id: string) {
  const fixture = cases.find(entry => entry.id === id);
  if (!fixture) throw new Error("Missing synthetic corpus case " + id);
  const text = readFileSync(new URL("./corpus/" + fixture.file, import.meta.url), "utf8");
  return { actual: parseResume(text).resume, expected: fixture.expected };
}
const normalize = (value: string | null | undefined) =>
  (value ?? "").trim().replace(/\s+/g, " ").replace(/[–—―‒]/g, "-").toLowerCase();
describe("D40: grouped employment, explicit skills and education", () => {
  it("keeps LinkedIn promotions under their explicit employer, with each date range", () => {
    const { actual, expected } = loadCase("47");
    expect(actual.experience.map(job => [
      normalize(job.role), normalize(job.company),
      job.period?.start ? toIsoDate(job.period.start) : "",
      job.period?.end?.isPresent ? "Present" : job.period?.end ? toIsoDate(job.period.end) : "",
      job.highlights.length,
    ])).toEqual(expected.jobs.map(job => [
      normalize(job.title), normalize(job.employer), job.start, job.end, job.bulletCount,
    ]));
  });
  it.each(["09", "13", "35", "56", "60"])("preserves every explicitly listed skill in case %s", id => {
    const { actual, expected } = loadCase(id);
    const skills = actual.skills.flatMap(group => group.items).map(normalize);
    expect(skills).toEqual(expect.arrayContaining(expected.skills.map(normalize)));
  });
  it.each(["07", "24", "37", "52"])("keeps the education institutions and count in case %s", id => {
    const { actual, expected } = loadCase(id);
    expect(actual.education.map(entry => normalize(entry.institution))).toEqual(
      expected.education.map(entry => normalize(entry.institution))
    );
  });
  it("keeps professional credentials from combined education headings", () => {
    const chef = loadCase("37").actual;
    const surveyor = loadCase("52").actual;
    expect(chef.certifications.some(c => /servsafe manager certified/i.test(c.name))).toBe(true);
    expect(surveyor.certifications.some(c => /member of the royal institution of chartered surveyors/i.test(c.name))).toBe(true);
  });
  it("keeps a LinkedIn sidebar language out of technical skills", () => {
    const { actual } = loadCase("60");
    expect(actual.languages.some(lang => normalize(lang.language) === "english")).toBe(true);
    expect(actual.skills.flatMap(group => group.items).map(normalize)).not.toContain("english (native or bilingual)");
  });
  it("keeps the education headline after a degree credential", () => {
    const { actual, expected } = loadCase("45");
    expect(normalize(actual.basics.headline)).toBe(normalize(expected.headline));
  });
});
