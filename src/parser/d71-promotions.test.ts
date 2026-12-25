import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { findDateRange, removeDateText } from "./dates";

describe("indented, column-dated promotions under a shared employer", () => {
  it.each([
    ["Harbor Health System", ["Lead Pharmacy Technician", "Pharmacy Technician"]],
    ["Firwood Engineering Partners", ["Office Manager", "Administrative Coordinator", "Receptionist"]],
    ["Riverside Hotel", ["Front Office Manager", "Night Auditor"]],
  ])("retains the explicitly shared employer %s", (company, roles) => {
    const source = "Mara Example\n\nEMPLOYMENT HISTORY\n" + company + "\n" +
      roles.map((role, i) => "  " + role + "   Jan " + (2023 - i * 2) + " – " + (i === 0 ? "Present" : "Dec " + (2024 - i * 2)) + "\n  - Work performed well.").join("\n\n");
    expect(parseResume(source).resume.experience.map(j => [j.role, j.company, j.highlights.length])).toEqual(
      roles.map(role => [role, company, 1]));
  });
  it("does not inherit across an explicit new employer or unindented role", () => {
    const source = "Mara Example\n\nEMPLOYMENT HISTORY\nHarbor Health System\n  Lead Nurse   Jan 2023 – Present\n  - Work performed well.\n\n  Nurse   Jan 2021 – Dec 2022\n  - Work performed well.\n\nMaple Clinic\n  Nurse   Jan 2019 – Dec 2020\n  - Work performed well.\n\nNurse   Jan 2017 – Dec 2018\n- Work performed well.";
    const jobs = parseResume(source).resume.experience;
    expect(jobs.slice(0, 2).map(j => j.company)).toEqual(["Harbor Health System", "Harbor Health System"]);
    expect(jobs[2]?.company).toBe("Maple Clinic");
    expect(jobs[3]?.company).not.toBe("Maple Clinic");
  });
});

describe("explicit since-prefixed ranges", () => {
  it.each([
    ["Delivery Driver, Willow Transport (since 2018 - Present)", "Delivery Driver, Willow Transport", true],
    ["Research Librarian (since 2018 – Present)", "Research Librarian", true],
    ["since 2018 to 08/2021", "", false],
  ])("removes the date and its preposition, without inventing a month: %s", (header, cleaned, current) => {
    const match = findDateRange(header)!;
    expect(removeDateText(header, match)).toBe(cleaned);
    expect(match.range.start).toMatchObject({year:2018, month:null});
    expect(match.range.end?.isPresent).toBe(current);
  });
});

describe("ordinary nontechnical job names with employer-first layouts", () => {
  it.each([
    ["Willow Family Practice", "Clinic LPN"],
    ["Greenfield Diagnostic Imaging", "CT / X-Ray Technologist"],
    ["Maple High School", "High School Counselor"],
    ["Willow Public Library", "Reference & Digital Literacy Librarian"],
    ["Willow Paving", "Seasonal Asphalt Roller Operator"],
  ])("preserves role and employer: %s", (company, role) => {
    const job = parseResume("Mara Example\n\nExperience\n"+company+" — "+role+"\nJan 2020 – Present\n- Work performed well.").resume.experience[0]!;
    expect([job.role, job.company]).toEqual([role, company]);
  });
});

describe("common comma-separated nontechnical qualifications", () => {
  it.each([
    ["AAS, Radiologic Technology, Willow Community College, 2020", "AAS", "Radiologic Technology", "Willow Community College"],
    ["DPT, Willow University, 2020", "DPT", null, "Willow University"],
    ["MLIS, Willow State University, 2020", "MLIS", null, "Willow State University"],
    ["M.Ed., School Counseling, Willow University, 2020", "M.Ed.", "School Counseling", "Willow University"],
    ["High School Diploma, Willow High School, 2020", "High School Diploma", null, "Willow High School"],
    ["Collision Repair Diploma, Willow Career Center, 2020", "Collision Repair Diploma", null, "Willow Career Center"],
  ])("keeps the stated qualification and institution: %s", (line, degree, field, institution) => {
    const education = parseResume("Mara Example\n\nEducation\n"+line).resume.education[0]!;
    expect([education.degree, education.field, education.institution, education.period?.end?.year]).toEqual([degree, field, institution, 2020]);
  });
});

describe("contact-and-skills sidebar before the visible identity", () => {
  it.each([
    ["Mara Example", "mara.example", "Registered Nurse — Medical Ward", "Caring for patients"],
    ["Sasha Sample", "sasha.sample", "Reference Librarian", "Cataloguing"],
    ["Taylor Fiction", "taylor.fiction", "Industrial Maintenance Electrician", "Conduit bending"],
  ])("restores the written identity for %s without consuming a real skill", (name, local, headline, skill) => {
    const source = "CONTACT\nFiction City, OH\n"+local+"@example.com\n\nCERTIFICATIONS\nCPR\n\nTOP SKILLS\n"+skill+"\nDocumentation\n\n"+name+"\n"+headline+"\n\nWORK EXPERIENCE\nWorker, Fiction Company\nJan 2020 – Present\n- Served clients.";
    const r = parseResume(source).resume;
    expect([r.basics.name,r.basics.headline]).toEqual([name,headline]);
    expect(r.skills.flatMap(g=>g.items)).toEqual([skill,"Documentation"]);
  });
});

describe("short credentials remain separate in explicitly labelled blocks", () => {
  it.each([
    ["CERTIFICATIONS", "CDL A\nHAZMAT\nTWIC", ["CDL A","HAZMAT","TWIC"]],
    ["LICENSES & CERTIFICATIONS", "CDL B\nCPR\nBLS", ["CDL B","CPR","BLS"]],
    ["CREDENTIALS", "OSHA 30\nCDL B", ["OSHA 30","CDL B"]],
  ])("keeps every standalone credential in %s", (heading, body, expected) => {
    const r=parseResume("Mara Example\n\n"+heading+"\n"+body+"\n\nEducation\nHigh School Diploma, Willow High School, 2019").resume;
    expect(r.certifications.map(c=>c.name)).toEqual(expected);
  });
  it.each([
    ["DPT, Willow University, 2019", "PT\nOCS\nBLS\nCPR", ["PT","OCS","BLS","CPR"]],
    ["AAS, Radiologic Technology, Willow College, 2019", "ARRT (R)(CT)\nBLS", ["ARRT (R)(CT)","BLS"]],
    ["BS, Imaging Sciences, Willow University, 2019", "RDMS\nRVT\nBLS", ["RDMS","RVT","BLS"]],
  ])("separates trailing licenses from a dated qualification: %s", (education, licenses, expected) => {
    const r=parseResume("Mara Example\n\nEDUCATION & LICENSES\n"+education+"\n"+licenses+"\n\nExperience\nWorker, Fiction Company\nJan 2020 – Present\n- Served clients.").resume;
    expect(r.education).toHaveLength(1);
    expect(r.education[0]?.institution).toMatch(/Willow/);
    expect(r.certifications.map(c=>c.name)).toEqual(expected);
  });
});
