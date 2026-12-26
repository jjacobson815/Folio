import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const parse = (text: string) => parseResume(text).resume;
const identity = "Dana Whitlock\ndana@example.test\n614-555-0133\n\n";
const jobs = "Work Experience\n\nPastry Cook, Hill Street Bakery, 2019 - 2023\n- Rolled dough for forty loaves\n\nDish Room Helper, Oak Diner, 2016 - 2019\n- Kept the line moving\n";
const school = "\nEducation\n\nPine River High School, Diploma, 2015\n";
const skills = "\nSkills\n\ndough shaping, inventory, ovens\n";
const above = [["jobs", jobs], ["school", jobs + school], ["skills", jobs + skills]] as const;
const cards = "ServSafe Food Handler, 2022\nForklift operator card, expires 2027\n";

describe("licence, card and training headings", () => {
  const headings = ["Licenses and cards", "Certificates and training", "Tickets & permits", "Training", "Training:", "TRAINING", "Courses",
    "Permits", "Safety Training", "Classes and certificates", "Licenses / Certs", "Licenses & Insurance", "Food safety permits"];
  it.each(headings.flatMap(heading => above.map(([name, content]) => ({ heading, name, content }))))("$heading after $name", ({ heading, content }) => {
    const base = parse(identity + content);
    const parsed = parse(identity + content + "\n" + heading + "\n" + cards);
    expect(parsed.certifications.map(entry => entry.name)).toEqual(["ServSafe Food Handler", "Forklift operator card, expires 2027"]);
    expect(parsed.experience).toEqual(base.experience);
    expect(parsed.education).toEqual(base.education);
    expect(parsed.skills).toEqual(base.skills);
  });

  it("follows a school without a blank line", () => {
    const parsed = parse(identity + "Education\nPine River High School, 2015\nPermits and training\nCDL Class B permit, 2022\nSafe driving course, 2020\nLanguages\nEnglish\n");
    expect(parsed.education).toHaveLength(1);
    expect(parsed.certifications.map(entry => entry.name)).toEqual(["CDL Class B permit", "Safe driving course"]);
    expect(parsed.languages.map(entry => entry.language)).toEqual(["English"]);
  });

  it("keeps schooling under Training as education", () => {
    const parsed = parse(identity + jobs + "\nTraining\nLake Technical College, Certificate in Welding, 2014\n");
    expect(parsed.education.map(entry => entry.institution)).toEqual(["Lake Technical College"]);
  });

  it.each([
    ["Cards and Gifts\nCashier\n2017 - 2019\n- Rang sales", "Cashier", "Cards and Gifts"],
    ["Training Coordinator\nPine Center\n2012 - 2014\n- Ran classes", "Training Coordinator", "Pine Center"],
  ])("does not take a job's own line for a heading: %s", (entry, role, company) => {
    const parsed = parse(identity + jobs + "\n" + entry + "\n");
    expect(parsed.experience.at(-1)).toMatchObject({ role, company });
    expect(parsed.certifications).toEqual([]);
  });

  it("keeps jobs after an employer that sounds like a credential", () => {
    const parsed = parse(identity + jobs + "\nPermits\nTown of Wells\nClerk, 2014 - 2016\n- Filed permits\n\nCook\nPine Center\n2012 - 2014\n- Cooked lunch\n");
    expect(parsed.experience).toHaveLength(4);
    expect(parsed.certifications).toEqual([]);
  });

  it("keeps every date a credential states", () => {
    const parsed = parse(identity + "Certifications\nForklift card - Raymond, renewed 2021, expires 2024\n");
    expect(parsed.certifications).toMatchObject([{ name: "Forklift card, renewed 2021, expires 2024", issuer: "Raymond", date: { year: 2021 } }]);
  });
});

describe("spoken languages", () => {
  const forms = ["Languages", "Languages:", "LANGUAGES", "Language"].flatMap(heading => ["", "\n"].flatMap(gap =>
    above.map(([name, content]) => ({ heading, name, content, gap }))));
  it.each(forms)("$heading after $name, gap $gap.length", ({ heading, content, gap }) => {
    const base = parse(identity + content);
    const parsed = parse(identity + content + gap + heading + "\nEnglish (native)\nPolish - conversational\n");
    expect(parsed.languages.map(({ language, fluency }) => [language, fluency])).toEqual([["English", "native"], ["Polish", "conversational"]]);
    expect(parsed.experience).toEqual(base.experience);
    expect(parsed.education).toEqual(base.education);
    expect(parsed.skills).toEqual(base.skills);
  });

  it.each([
    ["English and Tagalog", [["English", null], ["Tagalog", null]]],
    ["Fluent in Polish, basic German", [["Polish", "Fluent"], ["German", "basic"]]],
    ["Hmong, fluent", [["Hmong", "fluent"]]],
    ["Spanish - conversational, good enough for phone orders", [["Spanish", "conversational, good enough for phone orders"]]],
  ])("reads %s", (line, expected) => {
    expect(parse(identity + jobs + "\nLanguages\n" + line + "\n").languages.map(({ language, fluency }) => [language, fluency])).toEqual(expected);
  });

  it("leaves programming languages inside Skills as a category", () => {
    const parsed = parse(identity + "Skills\nLanguages\nPython, Go\nTools\nDocker, Git\n\n" + jobs);
    expect(parsed.languages).toEqual([]);
    expect(parsed.skills.flatMap(group => group.items)).toEqual(expect.arrayContaining(["Python", "Go", "Docker", "Git"]));
  });

  it("reads labelled lines after the last job", () => {
    const parsed = parse(identity + jobs + "\nLanguages: English, some Polish\n\nTraining: CPR, first aid\n");
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.languages).toHaveLength(2);
    expect(parsed.certifications).toHaveLength(1);
  });
});
