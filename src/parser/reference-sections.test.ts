import { describe, expect, it } from "vitest";
import { renderSite } from "@/export/site/render-site";
import { reviewImportedResume } from "./import-review";
import { parseResume } from "./index";
import { findJobEdits } from "./job-edit";
import { isReferenceHeading, omitReferenceText } from "./references";

const owner = "Tamsin Vale\ntamsin@example.test | (208) 555-0110 | Boise, ID";
const job = "EXPERIENCE\nCashier, Gem Market\n2019 - 2023\n- Ran the front register.\n- Trained new clerks.";
const skills = "SKILLS\nInventory, Scheduling";
const people = "Odile Farrow, Manager, (208) 555-0177\nPiers Holloway, Neighbor, piers@example.test";
const LEAK = /Odile|Farrow|Piers|Holloway|555-0177|request/i;

function expectOmitted(section: string, before = `${owner}\n\n${job}`) {
  const parsed = parseResume(`${before}\n\n${section}\n\n${skills}`);
  expect(parsed.resume).toEqual(parseResume(`${before}\n\n${skills}`).resume);
  expect(parsed.diagnostics.filter(d => d.code === "references-omitted")).toHaveLength(1);
  const html = renderSite(parsed.resume, { theme: "minimal", stats: parsed.stats, privacy: { phone: true, email: true, location: true } });
  expect(html).not.toMatch(LEAK);
}

describe("reference sections are left out however the title is written", () => {
  it.each([
    "Refrences", "Referances", "REFERENCE", "REFRENCES", "Professional Refrences", "Profesional References", "Refernces:", "References:",
    "My References", "Business references", "List of References", "**Refrences**", "## Refrences", "Referees", "Refrees", "References (2)",
    "People for references", "Personal Refs", "References and contacts",
  ])("%s", title => expectOmitted(`${title}\n${people}`));

  it.each([
    "Refrences available upon request", "References availible on requst", "References will be provided upon request",
    "References - available upon request", "Refrences\nAvailable upon request",
    "Refrences: Odile Farrow, Manager, (208) 555-0177", "References - Odile Farrow, (208) 555-0177",
  ])("%s", section => expectOmitted(section));

  it("omits a slip of the title straight below a job's bullets", () => {
    const parsed = parseResume(`${owner}\n\n${job}\nRefrences\n${people}`);
    expect(parsed.resume).toEqual(parseResume(`${owner}\n\n${job}`).resume);
  });

  it("omits names without contact details below a slip", () => {
    expectOmitted("Refrences\nOdile Farrow, former manager\nPiers Holloway, neighbor");
  });

  it.each(["People who know my work ethic", "Call these folks", "WHO TO CALL"])("omits people with contact details under “%s”", title => {
    expectOmitted(`${title}\n${people}`);
    expectOmitted(`${title}\nOdile Farrow\nManager, Gem Market\n(208) 555-0177\n\nPiers Holloway\npiers@example.test`);
  });

  it("omits a misspelled JSON key", () => {
    const source = JSON.stringify({ basics: { name: "Tamsin Vale" }, refrences: [{ name: "Odile Farrow", phone: "(208) 555-0177" }], preferences: ["Night shift"] });
    const parsed = parseResume(source);
    expect(JSON.stringify(parsed.resume)).not.toMatch(LEAK);
    expect(parsed.diagnostics.some(d => d.code === "references-omitted")).toBe(true);
  });
});

describe("what only resembles a reference section stays", () => {
  const omitted = (source: string) => parseResume(source).diagnostics.some(d => d.code === "references-omitted");

  it.each(["Preferences", "Work Preferences", "Referee", "Reference Librarian", "Reference library index", "Referrals", "Refereed", "Referred customers to the bank"])(
    "%s is not a reference title", title => expect(isReferenceHeading(title)).toBe(false));

  it("keeps a referee's job", () => {
    const parsed = parseResume(`${owner}\n\nEXPERIENCE\nReferee\nTreasure Valley Soccer League, (208) 555-0144\n2019 - 2023\n- Called youth games.\n\nReference Librarian\nCanyon Library\n2015 - 2019\n- Answered questions.`);
    expect(parsed.diagnostics.some(d => d.code === "references-omitted")).toBe(false);
    expect(parsed.resume.experience.map(j => j.role)).toEqual(["Referee", "Reference Librarian"]);
  });

  it("keeps jobs that list a supervisor and phone number", () => {
    const source = `${owner}\n\nPlaces I have worked\nGem Market\nCashier, 2019 - 2023\nSupervisor: Odile Farrow, (208) 555-0177\n\nAlpine Lodge\nHousekeeper, 2015 - 2019\nSupervisor: Piers Holloway, (208) 555-0178`;
    expect(omitted(source)).toBe(false);
    expect(parseResume(source).resume.experience).toHaveLength(2);
  });

  it("keeps the person's own contact block, at the top or the end", () => {
    const phones = "Home Phone: (208) 555-0110\nCell Phone: (208) 555-0111\ntamsin@example.test";
    for (const source of [`Tamsin Vale\n\nHow to reach me\n${phones}\n\n${job}`, `Tamsin Vale\n\n${job}\n\nContact\n${phones}`, `Tamsin Vale\n\n${job}\n\nHow to reach me\n${phones}`]) {
      expect(omitted(source)).toBe(false);
      expect(parseResume(source).resume.basics.contact.email).toBe("tamsin@example.test");
    }
  });

  it("keeps an unknown section above a list of people", () => {
    const { resume } = parseResume(`${owner}\n\n${job}\n\nPREFERENCES\nNight shifts\n\nWHO TO CALL\n${people}`);
    expect(JSON.stringify(resume)).toContain("Night shifts");
    expect(JSON.stringify(resume)).not.toMatch(LEAK);
  });

  it("keeps a dated job with duties below a slip", () => {
    const source = `${owner}\n\nRefrences\nCashier, Gem Market\n2019 - 2023\n- Ran the front register.`;
    expect(omitted(source)).toBe(false);
  });

  it("ends at a later section whose title is misspelled or unusual", () => {
    for (const title of ["Wrok Histroy", "Jobs I have had"]) {
      const source = `${owner}\n\nRefrences\n${people}\n\n${title}\nCashier, Gem Market, 2019 - 2023\n- Ran the front register.`;
      const { resume } = parseResume(source);
      expect(resume.experience.map(j => [j.role, j.company])).toEqual([["Cashier", "Gem Market"]]);
      expect(JSON.stringify(resume)).not.toMatch(LEAK);
    }
  });

  it("does not end at a referee's own label", () => {
    expect(omitReferenceText(`${owner}\n\nRefrences\n${people}\n\nPast employer\nOdile Farrow, Manager, Gem Market, 2015 - 2019\n(208) 555-0177`)).not.toMatch(LEAK);
  });
});

it("keeps job editing and the import review aligned when references sit between jobs", () => {
  const source = `${owner}\n\n${job}\nRefrences\n${people}\n\nWORK HISTORY\nStocker, Alpine Foods\n2015 - 2019\n- Filled shelves.`;
  const parsed = parseResume(source);
  expect(findJobEdits(source, parsed).map(edit => edit.fields.role)).toEqual(["Cashier", "Stocker"]);
  expect(reviewImportedResume(parsed, source)).toEqual([]);
});
