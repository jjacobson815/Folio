import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

describe("lost section regressions (D13)", () => {
  it("keeps publications out of work history and recognizes education and credentials", () => {
    const r = parseResume([
      "Mara Vale", "PROFESSIONAL EXPERIENCE",
      "Platform Engineer | Northline Dispatch | 2022 – Present",
      "Built resilient queue processing systems with careful operational monitoring and repeatable deployment checks.",
      "SELECTED PUBLICATIONS, PATENTS & WHITEPAPERS (TRUNCATION STRESS LIST)",
      "- Resilient Queues, 2024",
      "- Repeatable Rollbacks, 2021",
      "EDUCATION & CREDENTIALS",
      "Ph.D. Computer Science | Example University | 2019",
      "SKILLS & TOOLING", "C#, SQL",
    ].join("\n")).resume;
    expect(r.experience).toHaveLength(1);
    expect(r.experience[0]?.company).toBe("Northline Dispatch");
    expect(r.education).toHaveLength(1);
    expect(r.education[0]?.institution).toBe("Example University");
    expect(r.extras.flatMap(s => s.items).join(" ")).toContain("Resilient Queues");
    expect(r.skills.flatMap(s => s.items)).toEqual(expect.arrayContaining(["C#", "SQL"]));
  });

  it("opens bilingual headings, even without blank lines between sections", () => {
    const r = parseResume([
      "François-René Müller / 佐藤花子 🇨🇭",
      "Summary / 概要", "Builds multilingual apps.",
      "Experience / 職歴", "Principal Localization Engineer — HelvetiaCloud AG (Zürich) | 2022–Present",
      "Shipped RTL mirroring fixes for Arabic and Hebrew layouts without breaking numeric tables.",
      "Education / 学歴", "M.Sc. Computer Science — Example University | 2018",
    ].join("\n")).resume;
    expect(r.experience).toHaveLength(1);
    expect(r.experience[0]?.company).toBe("HelvetiaCloud AG (Zürich)");
    expect(r.education).toHaveLength(1);
    expect(r.education[0]?.institution).toBe("Example University");
  });

  it("does not manufacture employers from repeated case-insensitive headings", () => {
    const r = parseResume([
      "Nadia Okafor", "EXPERIENCE", "Data Analyst | Rivergate Analytics | 2022 – Present",
      "* Built pipelines.", "eXpErIeNcE", "Operations Associate | Rivergate Analytics | 2020 – 2022",
      "* Reconciled accounts.", "EXPERIENCE (Duplicate #3)", "Intern | Rivergate Analytics | 2019",
      "* Cleaned spreadsheets.", "SKILLS", "SQL, Python",
    ].join("\n")).resume;
    expect(r.experience.map(e => e.role)).toEqual(["Data Analyst", "Operations Associate", "Intern"]);
    expect(r.experience.map(e => e.company)).toEqual(["Rivergate Analytics", "Rivergate Analytics", "Rivergate Analytics"]);
  });

  it("recovers compact work and education before an inline Skills heading", () => {
    const r = parseResume([
      "Jordan Reyes", "jordan.reyes@example.invalid",
      "Support Specialist, Northside Tech Co., 2024–Present",
      "B.A. Communications, Example College, 2023",
      "Skills: Zendesk, writing, spreadsheets.",
    ].join("\n")).resume;
    expect(r.basics.name).toBe("Jordan Reyes");
    expect(r.experience).toHaveLength(1);
    expect(r.experience[0]).toMatchObject({role: "Support Specialist", company: "Northside Tech Co."});
    expect(r.education).toHaveLength(1);
    expect(r.education[0]?.institution).toBe("Example College");
    expect(r.education[0]?.period?.end?.year).toBe(2023);
    expect(r.basics.headline).not.toContain("Northside Tech Co.");
  });
});
