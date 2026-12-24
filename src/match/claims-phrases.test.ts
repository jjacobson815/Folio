import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { compareResumeToJobAd } from "./index";

/** Many ways to write the same thing, so that one more phrase never needs its own rule to be read safely. */
function compare(body: string, ad: string) {
  const source = `# Fictional Person\nOffice Worker\n\n${body}`;
  return compareResumeToJobAd(parseResume(source, "auto").resume, ad, { sourceText: source, referenceYear: 2026, referenceMonth: 12 }).requirements;
}
const statusOf = (body: string, ad: string, label: string) => compare(body, ad).filter((match) => match.requirement.label.includes(label)).map((match) => match.status);
const job = (line: string) => `## Experience\n### Associate | Fictional Firm | 2018 - 2025\n- ${line}`;

describe("found in review", () => {
  it.each([
   ["postfixed negative skill","## Summary\nJava: no experience.","Java required.","Java"],
   ["parenthetical negative skill","## Skills\nJava (no experience), TypeScript","Java required.","Java"],
   ["skill absent suffix","## Summary\nJava — never used professionally.","Java required.","Java"],
   ["credential under reference heading","## Summary\nPlease contact my supervisor for references.\n\n## References\nJordan Smith\nBLS","BLS certification required.","BLS"],
   ["credential in training planned","## Certifications\nBLS planned for next year","BLS certification required.","BLS"],
   ["credential expired this month","## Certifications\nCDL Class A, expires 12/01/2026","Valid CDL Class A required.","CDL"],
   ["degree not awarded","## Education\nBachelor of Science in Computer Science | Fictional University | 2015–2019\n- Left without graduating.","Bachelor's degree in Computer Science required.","Bachelor"],
   ["skill ownership of other person singular","## Summary\nWorked alongside a Python developer.","Python required.","Python"],
   ["negative quantity limit","## Experience\n### Packer | Fictional Depot | 2021–2025\n- Cannot lift 50 lbs; lifted 25 lbs.","Lift 50 lbs.","Lift"],
   ["temporary years skill","## Experience\n### Engineer | Fictional Firm | 2010–2025\n- Learned Python in a one-week introductory course.","3 years of Python experience required.","years"],
   ["count unrelated","## Experience\n### Supervisor | Fictional Office | 2020–2025\n- Supervised 3 employees, managed 10 workstations.","Supervise 10 employees.","Supervise"],
   ["decimal duration","## Experience\n### Driver | Fictional Carrier | Jan 2025–Dec 2025\n- Drove tractor trailers.","1.5 years of driving experience required.","years"],
  ])("%s", (_why, body, ad, label) => {
    const hits = compare(body, ad).filter((match) => match.requirement.label.toLowerCase().includes(label.toLowerCase()));
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) expect(hit.status).not.toBe("shown");
  });
});

describe("X stands for a skill", () => {
  it.each([
  "## Summary\nX: none.",
  "## Summary\nX - no hands-on experience.",
  "## Summary\nX experience: none",
  "## Summary\nI have zero experience with X.",
  "## Summary\nI haven't used X in production.",
  "## Summary\nX, though never professionally.",
  "## Summary\nX is something I have not used.",
  "## Summary\nX is a tool I would like to learn.",
  "## Summary\nI want to learn X.",
  "## Summary\nWould love to work with X.",
  "## Summary\nMy brother is an X developer.",
  "## Summary\nA colleague handled all the X work.",
  "## Summary\nThe X work was done by another team.",
  "## Summary\nReady to pick up X.",
  "## Summary\nX training starts in March 2027.",
  "## Summary\nPlanning to study X next year.",
  "## Summary\nI stopped before learning X.",
  "## Skills\nTypeScript, X (none), React",
  "## Skills\nTypeScript, X - learning, React",
  "## Skills\nTypeScript, no X, React",
  "## Skills\nTypeScript, X (want to learn), React",
  "## Skills\nX: 0 years, React: 5 years",
  "## Skills\nTypeScript\n\n## Currently Learning\nX",
  "## Skills\nTypeScript\n\n## Want to Learn\nX",
  "## Experience\n### Recruiter | Acme | 2020 - 2025\n- Screened X candidates.",
  "## Experience\n### Recruiter | Acme | 2020 - 2025\n- Wrote job ads for X engineers.",
  "## Experience\n### Clerk | Acme | 2020 - 2025\n- Ordered lunch for the X team.",
  "## Experience\n### Clerk | Acme | 2020 - 2025\n- Company migrated away from X before I joined.",
  "## Experience\n### Sales Rep | Acme | 2020 - 2025\n- Sold X training courses.",
  "## Experience\n### Clerk | Acme | 2020 - 2025\n- Assisted an X developer with scheduling.",
  "## Experience\n### Clerk | Acme | 2020 - 2025\n- Worked next to X programmers.",
  "## Summary\nX? Not yet.",
  "## Summary\nOpen to learning X.",
  "## Summary\nLimited X knowledge.",
  "## Summary\nMinimal exposure to X.",
  "## Summary\nLittle X experience.",
  ])("is not shown by %j", (body) => {
    for (const skill of ["Python", "Java"]) expect(statusOf(body.replaceAll("X", skill), `${skill} required.`, skill)).not.toContain("shown");
  });

  it.each([
  "## Skills\nX, TypeScript",
  "## Skills\nLanguages: X, Go",
  "## Summary\nX developer with 8 years of experience.",
  "## Summary\nFive years of X. No gaps in employment.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Built services in X with no downtime.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Wrote X tools, not a single outage in two years.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Worked as an X developer on a team of 6.",
  "## Experience\n### X Developer | Acme | 2020 - 2025\n- Shipped features.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Mentored four juniors in X.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Developed X scripts for the finance team.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Maintained X code; never missed a release.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Migrated a legacy app to X without data loss.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Led X development for our clients.",
  "## Skills\nX (expert), SQL (basic)",
  "## Skills\nX (8 years), SQL",
  "## Summary\nI use X every day.",
  "## Projects\n### Budget Tool\n- Built with X and React.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Automated reports with X, Excel and SQL.",
  ])("is shown by %j", (body) => {
    expect(statusOf(body.replaceAll("X", "Python"), "Python required.", "Python")).toContain("shown");
  });

  it.each(["Requested SQL reports from the data group.", "Received SQL extracts from IT.", "Proofread SQL manuals.", "Evaluated SQL and decided against it."])(
    "is not shown by the bullet %j",
    (line) => expect(statusOf(job(line), "SQL required.", "SQL")).not.toContain("shown"),
  );
});

describe("certificates", () => {
  const ad = "BLS certification required. Valid CDL Class A required.";
  it.each([
  "BLS, starting January 2027",
  "BLS renewal overdue",
  "BLS (lapses Nov 2026)",
  "BLS expired",
  "BLS — expired 11/2026",
  "BLS, exp. 11/30/26",
  "BLS: waiting on card",
  "BLS class booked",
  "CDL Class A permit",
  "CDL Class A learner's permit",
  "CDL Class A (surrendered)",
  "CDL Class A, exp 2025-06-30",
  "CDL Class A test scheduled for January",
  "CDL Class A applied for",
  "CDL Class A - in process",
  "Studying for CDL Class A",
  "CDL Class A 2015-2020",
  ])("%j is not a current one", (line) => {
    expect(statusOf(`## Certifications\n- ${line}`, ad, line.slice(0, 3))).not.toContain("shown");
  });

  it.each([
  "BLS",
  "BLS, American Heart Association",
  "BLS (exp. 01/2027)",
  "BLS, expires 12/2027",
  "BLS — valid through June 2028",
  "BLS issued 03/2025",
  "CDL Class A, Ohio, no restrictions",
  "CDL Class A with hazmat endorsement",
  "CDL Class A, clean record, no violations",
  "CDL Class A | 2019 - Present",
  "CDL Class A, 2019",
  ])("%j is one", (line) => {
    expect(statusOf(`## Certifications\n- ${line}`, ad, line.slice(0, 3))).toContain("shown");
  });

  it("uses today's day for a date in this month", () => {
    const on = (referenceDay: number) => {
      const source = "# Fictional Person\nDriver\n\n## Certifications\n- CDL Class A, expires 12/15/2026";
      return compareResumeToJobAd(parseResume(source, "auto").resume, ad, { sourceText: source, referenceYear: 2026, referenceMonth: 12, referenceDay }).requirements.find((match) => match.requirement.label.includes("CDL"))?.status;
    };
    expect(on(14)).toBe("shown");
    expect(on(16)).toBe("partly shown");
  });
});

describe("amounts and languages", () => {
  it("counts the same things", () => {
    expect(statusOf(job("Supervised 12 employees on night shift."), "Supervise 10 employees.", "Supervise")).toEqual(["shown"]);
    expect(statusOf(job("Supervised 3 employees, managed 10 workstations."), "Supervise 10 employees.", "Supervise")).not.toContain("shown");
  });

  it("knows spoken languages, but not from a kind of food", () => {
    expect(statusOf("## Languages\n- Spanish (fluent)", "Spanish required.", "Spanish")).toEqual(["shown"]);
    expect(statusOf("## Summary\nBilingual cashier fluent in Spanish and English.", "Spanish required.", "Spanish")).toEqual(["shown"]);
    expect(statusOf(job("Served guests in an Italian restaurant."), "Italian required.", "Italian")).toEqual(["not mentioned"]);
    expect(statusOf("## Languages\n- Spanish (basic)", "Spanish required.", "Spanish")).toEqual(["partly shown"]);
  });
});
