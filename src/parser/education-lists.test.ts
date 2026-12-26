import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const read = (title: string, ...lines: string[]) => parseResume(`Tamsin Vale\ntamsin@example.test\n\n${title}\n${lines.join("\n")}`).resume;
const schools = (...lines: string[]) => read("Education", ...lines).education.map(e => [e.institution, e.degree, e.field, e.location, e.period?.end?.year ?? null]);

describe("a school and what was studied there in one comma list", () => {
  it.each([
    ["Lake Superior College, A.A.S. Machine Tool Technology, 2012", ["Lake Superior College", "A.A.S.", "Machine Tool Technology", null, 2012]],
    ["Canyon Valley College, A.A., Liberal Arts, 2016", ["Canyon Valley College", "A.A.", "Liberal Arts", null, 2016]],
    ["A.S. Dental Hygiene, Canyon Valley College, 2016", ["Canyon Valley College", "A.S.", "Dental Hygiene", null, 2016]],
    ["Canyon State University, B.S.N., 2009", ["Canyon State University", "B.S.N.", null, null, 2009]],
    ["Milpitas Beauty College, Manicurist License Program, 2020", ["Milpitas Beauty College", "Manicurist License Program", null, null, 2020]],
    ["Houston Community College, some coursework, 2014", ["Houston Community College", "some coursework", null, null, 2014]],
    ["Sawtooth Trade School, Welding, 2005", ["Sawtooth Trade School", "Welding", null, null, 2005]],
    ["Hospitality, Canyon Valley College, 2005", ["Canyon Valley College", "Hospitality", null, null, 2005]],
    ["Canyon Valley College, Boise, ID, A.A.S. Horticulture, 2012", ["Canyon Valley College", "A.A.S.", "Horticulture", "Boise, ID", 2012]],
  ])("%s", (line, expected) => expect(schools(line)).toEqual([expected]));

  it.each(["University of California, Berkeley", "California State University, Long Beach", "Canyon State University, College of Nursing"])(
    "keeps the name %s whole", name => expect(schools(`${name}, 2010`)).toEqual([[name, null, null, null, 2010]]));

  it("does not take a place for a degree", () => {
    expect(schools("Potomac College, Washington, D.C., 2001")).toEqual([["Potomac College", null, null, "Washington, D.C.", 2001]]);
  });
});

describe("cards and licences listed beside schools", () => {
  it("go to certifications, and schools stay", () => {
    const resume = read("Training", "TWIC card, 2018", "Houston Community College, some coursework, 2014", "Forklift license, 2015", "OSHA 10, 2016", "Boom Lift Operator Permit (2017)", "GED, 2009");
    expect(resume.certifications.map(c => [c.name, c.date?.year])).toEqual(
      [["TWIC card", 2018], ["Forklift license", 2015], ["OSHA 10", 2016], ["Boom Lift Operator Permit", 2017]]);
    expect(resume.education.map(e => e.institution || e.degree)).toEqual(["Houston Community College", "GED"]);
  });

  it("are recognised in a bullet list", () => {
    const resume = read("Education and Training", "- Food handler card, 2018", "- Canyon Valley College, Cooking classes, 2014");
    expect(resume.certifications.map(c => c.name)).toEqual(["Food handler card"]);
    expect(resume.education.map(e => [e.institution, e.degree])).toEqual([["Canyon Valley College", "Cooking classes"]]);
  });

  it("stay in education when a school is named, or when initials can be a school", () => {
    const resume = read("Education", "Welding Certificate, Sawtooth Trade School, 2018", "", "BYU, 2014", "", "Trade Diploma, 2010");
    expect(resume.certifications).toEqual([]);
    expect(resume.education).toHaveLength(3);
  });
});
