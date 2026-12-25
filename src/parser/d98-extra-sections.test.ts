import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { renderSite } from "@/export/site/render-site";
import { THEME_IDS } from "@/lib/themes";
import { compareResumeToJobAd } from "@/match";

const identity = "Mara Example\nmara@example.test";
const sections = [
  ["Hobbies", ["Chess, hiking"]],
  ["Interests", ["Ceramics, gardening"]],
  ["Volunteer Experience", ["Food Pantry Coordinator | Example Pantry", "2018 - 2020", "Sorted donations"]],
  ["Volunteer Work", ["Volunteer Tutor | Example Library", "2017 - 2018"]],
  ["Military Service", ["Logistics Specialist | Example Reserve", "2014 - 2016"]],
  ["Additional Information", ["Available for evening shifts"]],
  ["Professional Memberships", ["Example Engineering Guild"]],
  ["Affiliations", ["Example Studio Association"]],
  ["Availability", ["Available on weekends"]],
  ["Community Involvement", ["Community garden cleanups"]],
  ["Activities", ["Neighborhood chess club"]],
] as const;
const preceding = [
  ["jobs", "EXPERIENCE\nReporting Analyst | Sample Studio\n2020 - 2024\n- Prepared monthly reports."],
  ["school", "EDUCATION\nBA Economics | Example College | 2019"],
  ["skills", "SKILLS\nExcel, SQL"],
] as const;

describe("D98 custom sections are not paid work, schools or skills", () => {
  const fixtures = sections.flatMap(([title, items]) => preceding.flatMap(([prev, content]) =>
    [title.toUpperCase(), title, title + ":", "## " + title].map(heading => ({title, items, prev, content, heading}))));
  it.each(fixtures)("$prev: $heading", ({title, items, content, heading}) => {
    const base = identity + "\n\n" + content;
    const expected = parseResume(base);
    const actual = parseResume(base + "\n\n" + heading + "\n" + items.join("\n"));
    expect(actual.resume.experience).toEqual(expected.resume.experience);
    expect(actual.resume.education).toEqual(expected.resume.education);
    expect(actual.resume.skills).toEqual(expected.resume.skills);
    expect(actual.stats.yearsOfExperience).toEqual(expected.stats.yearsOfExperience);
    const section = actual.resume.extras.find(x => x.title.toLowerCase() === title.toLowerCase());
    expect(section?.items).toEqual(items);
  });
  it.each(["CIVIC PROJECTS ABROAD", "Personal Pursuits:", "## Personal Pursuits"])("retains unfamiliar structural heading %s", (heading) => {
    const r = parseResume(identity + "\n\n" + preceding[0][1] + "\n\n" + heading + "\nCeramics and urban gardening").resume;
    expect(r.experience).toHaveLength(1);
    expect(r.extras.some(s => s.items.includes("Ceramics and urban gardening"))).toBe(true);
  });
  it.each(["EXAMPLE LOGISTICS", "NORTHWIND"])("keeps caps employer %s with dated job underneath", (company) => {
    const r = parseResume(identity + "\n\n" + preceding[0][1] + "\n\n" + company + "\nDispatcher\n2017 - 2019\n- Scheduled routes.").resume;
    expect(r.experience).toHaveLength(2);
    expect(r.experience[1]?.company.toUpperCase()).toBe(company);
    expect(r.experience[1]?.role).toBe("Dispatcher");
  });
  it("keeps an undated caps employer with a recognizable role", () => {
    const r = parseResume(identity + "\n\n" + preceding[0][1] + "\n\nNORTHWIND\nDispatcher\n- Scheduled routes.").resume;
    expect(r.experience).toHaveLength(2);
    expect(r.experience[1]?.company.toUpperCase()).toBe("NORTHWIND");
    expect(r.experience[1]?.role).toBe("Dispatcher");
  });
  it("does not add volunteer or military dates to professional years in comparison", () => {
    const base = identity + "\n\n" + preceding[0][1];
    const source = base + "\n\nVOLUNTEER EXPERIENCE\nVolunteer Coordinator | Example Pantry\n2000 - 2015\n\nMILITARY SERVICE\nLogistics Specialist | Example Reserve\n1990 - 1999";
    const ad = "Requirements: 8+ years of professional experience.";
    const compare = (text: string) => compareResumeToJobAd(parseResume(text).resume, ad, {sourceText:text, referenceYear:2026, referenceMonth:12}).requirements.find(row => row.requirement.category === "years");
    expect(compare(base)).toBeDefined();
    expect(compare(source)?.status).toBe(compare(base)?.status);
    expect(compare(source)?.status).not.toBe("shown");
  });
  it("exports the four extra headings and their contents in all six designs", () => {
    const source = identity + "\n\n" + preceding[0][1] + "\n\n" + sections.slice(0,4).map(([title, items])=>title+"\n"+items.join("\n")).join("\n\n");
    const r = parseResume(source);
    expect(r.resume.experience).toHaveLength(1);
    for (const theme of THEME_IDS) {
      const html = renderSite(r.resume, { theme, stats:r.stats, privacy:{phone:true,email:true,location:true} });
      for (const [title, items] of sections.slice(0,4)) {
        expect(html.toLowerCase()).toContain(title.toLowerCase());
        for (const item of items) expect(html).toContain(item);
      }
    }
  });
});
