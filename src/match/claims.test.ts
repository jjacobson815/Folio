import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { compareResumeToJobAd, type MatchStatus } from "./index";

/** Compares résumé text with a one-line ad and returns the status of the requirement whose label contains `label`. */
function check(source: string, ad: string, label: string) {
  const report = compareResumeToJobAd(parseResume(source, "auto").resume, ad, { sourceText: source, referenceYear: 2026, referenceMonth: 12 });
  const hits = report.requirements.filter((match) => match.requirement.label.toLowerCase().includes(label.toLowerCase()));
  expect(hits.length, `requirement "${label}" in: ${ad}`).toBeGreaterThan(0);
  return hits;
}

const person = (body: string, title = "Office Clerk") => `# Fictional Person\n${title}\n\n${body}\n`;
const job = (header: string, ...lines: string[]) => `## Experience\n### ${header}\n${lines.map((line) => `- ${line}`).join("\n")}`;
const certs = (...lines: string[]) => `## Certifications\n${lines.map((line) => `- ${line}`).join("\n")}`;
const education = (header: string, ...details: string[]) => `## Education\n### ${header}\n${details.map((line) => `- ${line}`).join("\n")}`;

type Case = [why: string, source: string, ad: string, label: string, status?: MatchStatus];

describe("a requirement is never called shown when the résumé does not show it", () => {
  it.each<Case>([
    // Found in review.
    ["denied skill", person("## Summary\nNo professional Java experience.\n\n## Skills\nTypeScript, React"), "Requirements: Java required.", "Java", "not mentioned"],
    ["denied years", person(job("School Nurse | Fictional Academy | Jan 2020 - Dec 2025", "Coordinated chronic care in a school. No acute care experience."), "Registered Nurse"), "At least 2 years of acute care experience required.", "acute", "not mentioned"],
    ["expired license", person(certs("CDL Class A (expired 2024)")), "Valid CDL Class A required.", "CDL", "not mentioned"],
    ["smaller weight", person(job("Technician | Fictional Plant | 2022 - 2025", "Lift 25 lbs during material handling.")), "Must be able to lift 50 lbs.", "Lift", "partly shown"],
    ["denied duty", person(job("Clerk | Fictional Office | 2021 - 2025", "Assisted finance team but did not reconcile bank statements.")), "Reconcile bank statements.", "Reconcile", "not mentioned"],
    ["one of two skills", person(job("Developer | Fictional Studio | 2020 - 2025", "Used React for front-end development.")), "3+ years of TypeScript and React experience required.", "years", "partly shown"],
    ["unfinished degree", person(education("Bachelor of Science in Computer Science | Fictional University | 2024 - Present", "Degree not completed.")), "Bachelor's degree in Computer Science required.", "Bachelor", "partly shown"],
    ["employer named like a certificate", person(job("Receptionist | American Welding Society | 2020 - 2025", "Answered calls and scheduled meetings.")), "American Welding Society certification required.", "Welding", "not mentioned"],
    ["employer named like a skill", person(job("Receptionist | Java Coffee House | 2020 - 2025", "Scheduled bookings.")), "Java programming required.", "Java", "not mentioned"],
    // More of the same kinds.
    ["other people's skill", person(job("Recruiter | TechHire | 2020 - 2025", "Recruited Python engineers for banks.")), "Python required.", "Python"],
    ["a team's skill", person(job("Manager | Northwind | 2020 - 2025", "Led a team of Java developers.")), "Java required.", "Java"],
    ["still a student", person("## Summary\nRN student graduating soon."), "Active RN license required.", "RN"],
    ["skill being learned", person("## Summary\nCurrently learning Rust.\n\n## Skills\nTypeScript"), "Rust required.", "Rust"],
    ["beginner in a list", person("## Skills\nTypeScript, Docker (beginner), React, Git, SQL, HTML"), "Docker required.", "Docker"],
    ["interest", person("## Skills\nTypeScript, React\n\n## Interests\nPython"), "Python required.", "Python"],
    ["license past its date", person(certs("CDL Class A, valid through 03/2025")), "Valid CDL Class A required.", "CDL"],
    ["license once held", person(certs("Held CDL Class A until 2019")), "Valid CDL Class A required.", "CDL"],
    ["course not finished", person(certs("BLS (in progress)")), "BLS certification required.", "BLS"],
    ["teaches or handles it", person(job("Clerk | Clinic | 2020 - 2025", "Tracked BLS certification for 40 nurses.")), "BLS certification required.", "BLS"],
    ["reference's license", person("## Skills\nExcel, Outlook\n\n## References\n- Maria Lopez, RN"), "Active RN license required.", "RN"],
    ["minor in the field", person(education("Bachelor of Arts in English | State University | 2015 - 2019", "Minor in Computer Science")), "Bachelor's degree in Computer Science required.", "Bachelor", "partly shown"],
    ["degree still to come", person(education("Bachelor of Science in Accounting | State University | 2023 - 2028")), "Bachelor's degree in Accounting required.", "Bachelor", "partly shown"],
    ["school named like the field", person(education("Bachelor of Arts in English | College of Nursing and Arts | 2015 - 2019")), "Bachelor's degree in Nursing required.", "Bachelor", "partly shown"],
    ["smaller team", person(job("Supervisor | Plant | 2020 - 2025", "Supervised a team of three employees.")), "Supervise a team of 10 employees.", "Supervise"],
    ["same words, other work", person(job("Clerk | Office | 2020 - 2025", "Mailed bank statements to clients.")), "Reconcile bank statements.", "Reconcile"],
    ["years at a company in the trade", person(job("Receptionist | Lakeside Nursing Home | 2015 - 2025", "Answered phones.")), "3+ years of nursing experience required.", "years", "not mentioned"],
  ])("%s", (_why, source, ad, label, status) => {
    for (const hit of check(source, ad, label)) {
      expect(hit.status).not.toBe("shown");
      if (status) expect(hit.status).toBe(status);
    }
  });
});

describe("a plain claim is still shown", () => {
  it.each<Case>([
    ["license number", person(certs("RN License No. 123456, Ohio"), "Registered Nurse"), "Active RN license required.", "RN"],
    ["license that is still valid", person(certs("CDL Class A, expires 03/2028")), "Valid CDL Class A required.", "CDL"],
    ["machine learning", person("## Skills\nPython, machine learning, SQL"), "Python required.", "Python"],
    ["finished degree with coursework listed", person(education("Bachelor of Science in Accounting | State University | 2015 - 2019", "Relevant coursework: tax, audit")), "Bachelor's degree in Accounting required.", "Bachelor"],
  ])("%s", (_why, source, ad, label) => {
    expect(check(source, ad, label).map((hit) => hit.status)).toContain("shown");
  });

  it.each<Case>([
    ["not only", person("## Summary\nNot only a React developer but also a TypeScript specialist.", "Software Engineer"), "React required.", "React"],
    ["without something else", person(job("Engineer | Northwind | 2020 - 2025", "Shipped Python services without downtime.")), "Python required.", "Python"],
    ["license held, in a sentence", person("## Summary\nI hold a current CDL Class A license."), "Valid CDL Class A required.", "CDL"],
    ["larger weight", person(job("Packer | Depot | 2020 - 2025", "Lifted 75 lb boxes all day.")), "Must be able to lift 50 lbs.", "Lift"],
    ["both skills", person(job("Developer | Studio | 2020 - 2025", "Built apps with React and TypeScript.")), "3+ years of TypeScript and React experience required.", "years"],
    ["either skill", person(job("Developer | Studio | 2020 - 2025", "Built apps with React.")), "3+ years of React or Vue experience required.", "years"],
    ["the same work", person(job("Clerk | Office | 2020 - 2025", "Reconciled bank statements every month.")), "Reconcile bank statements.", "Reconcile"],
    ["the same shifts", person(job("Cook | Diner | 2020 - 2025", "Stood for 8-hour shifts.")), "Stand for 8-hour shifts.", "Stand"],
  ])("%s: a sentence is left for the person to judge", (_why, source, ad, label) => {
    expect(check(source, ad, label).map((hit) => hit.status)).toEqual(["partly shown"]);
  });

  it("says so when the résumé rules something out", () => {
    const [hit] = check(person(certs("CDL Class A (expired 2024)")), "Valid CDL Class A required.", "CDL");
    expect(hit?.note).toContain("expired");
    expect(hit?.evidence).toEqual([]);
  });
});
