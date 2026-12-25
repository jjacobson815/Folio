import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

describe("D79 compact shared employer roles", () => {
  it.each([
    ["Harbor Health System", ["Lead Pharmacy Technician", "Pharmacy Technician"]],
    ["Firwood Engineering Partners", ["Office Manager", "Administrative Coordinator", "Receptionist"]],
    ["Riverside Hotel", ["Front Office Manager", "Night Auditor"]],
  ])("splits contiguous dated roles under %s, not the preceding highlight", (company, roles) => {
    const source = "Mara Example\n\nEMPLOYMENT HISTORY\n" + company + "\n" +
      roles.map((role, i) => "  " + role + "   Jan " + (2023 - i * 2) + " – " + (i === 0 ? "Present" : "Dec " + (2024 - i * 2)) + "\n  - Work performed well.").join("\n");
    expect(parseResume(source).resume.experience.map(j => [j.role, j.company, j.highlights])).toEqual(
      roles.map(role => [role, company, ["Work performed well."]]));
  });
  it("retains the shared employer across a separated promotion followed by a compact one", () => {
    const source = "Mara Example\n\nExperience\nHarbor Health System\n  Lead Nurse   Jan 2023 – Present\n  - First.\n\n  Nurse   Jan 2021 – Dec 2022\n  - Second.\n  Nurse Assistant   Jan 2019 – Dec 2020\n  - Third.\n\nMaple Clinic\n  Nurse   Jan 2017 – Dec 2018\n  - Fourth.";
    const jobs = parseResume(source).resume.experience;
    expect(jobs.map(j => [j.role, j.company])).toEqual([
      ["Lead Nurse", "Harbor Health System"], ["Nurse", "Harbor Health System"],
      ["Nurse Assistant", "Harbor Health System"], ["Nurse", "Maple Clinic"],
    ]);
  });
  it("keeps a same-column lowercase continuation with a date and a title word", () => {
    const source = "Mara Example\n\nExperience\nHarbor Health System\n  Lead Nurse   Jan 2023 – Present\n  - Worked as shift\n  supervisor   Jan 2021 – Dec 2022\n  - Filed reports.";
    const jobs = parseResume(source).resume.experience;
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.highlights[0]).toBe("Worked as shift supervisor Jan 2021 – Dec 2022");
  });
  it("does not break a wrapped bullet mentioning a date range", () => {
    const r = parseResume("Mara Example\n\nExperience\nHarbor Health System\n  Lead Nurse   Jan 2023 – Present\n  - Audited records for a\n    project   Jan 2021 – Dec 2022\n  - Filed reports.").resume;
    expect(r.experience).toHaveLength(1);
    expect(r.experience[0]?.highlights).toEqual(["Audited records for a project Jan 2021 – Dec 2022", "Filed reports."]);
  });
});

describe("D79 combined qualification heading", () => {
  it.each(["Education and Licenses", "EDUCATION AND LICENSES", "Education & Licenses"])("recognizes the sole heading %s", heading => {
    const r = parseResume("Mara Example\n\n" + heading + "\nDPT, Willow University, 2019\nPT\nOCS\nBLS\nCPR").resume;
    expect(r.basics.name).toBe("Mara Example");
    expect(r.education).toHaveLength(1);
    expect(r.education[0]?.institution).toBe("Willow University");
    expect(r.certifications.map(c => c.name)).toEqual(["PT","OCS","BLS","CPR"]);
  });
});
