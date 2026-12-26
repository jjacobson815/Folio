import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const parse = (text: string) => parseResume("Dana Whitlock\nColumbus, OH\ndana@example.test\n614-555-0133\n\n" + text).resume;
const jobs = [["Trimmer", "Bixby Packing"], ["Box maker", "Alder Foods"]];

describe("a résumé with no headings", () => {
  it.each([
    ["spaced", "Bixby Packing\nTrimmer\n2019 - 2023\nTrimmed cuts.\n\nAlder Foods\nBox maker\n2016 - 2019\nFolded boxes.\n\nPine River High School, 2015\n\nknife work, lifting, forklift\n\nForklift certified\n\nEnglish, Spanish\n"],
    ["tight", "Trimmer, Bixby Packing, 2019 - 2023\n- Trimmed cuts\nBox maker, Alder Foods, 2016 - 2019\n- Folded boxes\nPine River High School 2012 - 2016\nknife work, lifting, forklift\nForklift certified\nEnglish and Spanish\n"],
  ])("ends the job list at the loose lines below it: %s", (_name, text) => {
    const parsed = parse(text);
    expect(parsed.experience.map(job => [job.role, job.company])).toEqual(jobs);
    expect(JSON.stringify(parsed.experience.at(-1))).not.toMatch(/Pine|knife|certified|Spanish/);
    expect(parsed.education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
    expect(parsed.skills.flatMap(group => group.items).map(item => item.toLowerCase()).sort()).toEqual(["forklift", "knife work", "lifting"]);
    expect(parsed.certifications.map(entry => entry.name)).toEqual(["Forklift certified"]);
    expect(parsed.languages.map(entry => entry.language)).toEqual(["English", "Spanish"]);
  });

  it("keeps a school that is the last employer", () => {
    const parsed = parse("Trimmer, Bixby Packing, 2019 - 2023\n- Trimmed cuts\n\nLunch lady\n2016 - 2019\nPine River High School\n- Served lunch\n- Cleaned tables, floors, ovens\n");
    expect(parsed.experience[1]).toMatchObject({ role: "Lunch lady", company: "Pine River High School" });
    expect(parsed.education).toEqual([]);
  });

  it("finds the jobs when only the skills are labelled", () => {
    const parsed = parse("Trimmer, Bixby Packing, 2019 - 2023\nTrimmed cuts\n\nPine River High School, 2013\nSkills: knife work, lifting, forklift\n");
    expect(parsed.experience).toMatchObject([{ role: "Trimmer", company: "Bixby Packing" }]);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.skills.flatMap(group => group.items)).toHaveLength(3);
  });
});
