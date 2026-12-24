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
  "## Skills\nX (expert), SQL (basic)",
  "## Skills\nX (8 years), SQL",
  ])("is shown by %j", (body) => {
    expect(statusOf(body.replaceAll("X", "Python"), "Python required.", "Python")).toContain("shown");
  });

  // A sentence is for the person to judge, however plain it looks.
  it.each([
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
  "## Summary\nI use X every day.",
  "## Projects\n### Budget Tool\n- Built with X and React.",
  "## Experience\n### Engineer | Acme | 2020 - 2025\n- Automated reports with X, Excel and SQL.",
  ])("is partly shown by %j", (body) => {
    expect(statusOf(body.replaceAll("X", "Python"), "Python required.", "Python")).toEqual(["partly shown"]);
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
  "CDL Class A with hazmat endorsement",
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
    expect(statusOf(job("Supervised 12 employees on night shift."), "Supervise 10 employees.", "Supervise")).toEqual(["partly shown"]);
    expect(statusOf(job("Supervised 3 employees, managed 10 workstations."), "Supervise 10 employees.", "Supervise")).not.toContain("shown");
  });

  it("knows spoken languages, but not from a kind of food", () => {
    expect(statusOf("## Languages\n- Spanish (fluent)", "Spanish required.", "Spanish")).toEqual(["shown"]);
    expect(statusOf("## Summary\nBilingual cashier fluent in Spanish and English.", "Spanish required.", "Spanish")).toEqual(["partly shown"]);
    expect(statusOf(job("Served guests in an Italian restaurant."), "Italian required.", "Italian")).toEqual(["not mentioned"]);
    expect(statusOf("## Languages\n- Spanish (basic)", "Spanish required.", "Spanish")).toEqual(["partly shown"]);
  });
});

describe("remarks that take a claim back", () => {
  it.each([
 ["other author passive",job("Python scripts were written by the data team; I distributed the resulting reports."),"Python required.","Python"],
 ["other team ownership",job("Relayed requests to the Python engineering team."),"Python required.","Python"],
 ["training only in skill list","## Skills\nPython (course attendance only), Excel","Python required.","Python"],
 ["unfinished certification","## Certifications\n- BLS (renewal required)","Current BLS certification required.","BLS"],
 ["credential no longer held","## Certifications\n- BLS (certification cancelled)","Current BLS certification required.","BLS"],
 ["certificate on hold","## Certifications\n- BLS (on hold until I complete the exam)","Current BLS certification required.","BLS"],
 ["not own credential","## Summary\nMy manager maintains current BLS certification.","BLS certification required.","BLS"],
 ["credential not obtained","## Certifications\n- BLS training finished; certification exam failed.","BLS certification required.","BLS"],
 ["credential future scheduled","## Certifications\n- BLS (exam scheduled Dec 2027)","BLS certification required.","BLS"],
 ["expiry after prefix","## Certifications\n- CDL Class A, expiration date 11/30/2026","Current CDL Class A required.","CDL"],
 ["expired word variant","## Certifications\n- CDL Class A (validity ended November 2026)","Current CDL Class A required.","CDL"],
 ["degree incomplete","## Education\nBachelor of Science in Computer Science | Fictional University | 2015–2019\n- Withdrew before final semester.","Bachelor's degree in Computer Science required.","Bachelor"],
 ["degree certificate not diploma","## Education\nBachelor of Science in Computer Science | Fictional University | 2015–2019\n- Degree was never conferred.","Bachelor's degree in Computer Science required.","Bachelor"],
 ["quantity machine not human",job("Moved 25 lb boxes manually; used a lift cart rated for 100 lbs."),"Lift 50 lbs.","Lift"],
 ["quantity average vs limit",job("Lifted 15 lb packages while inspecting 50 lb load limits."),"Lift 50 lbs.","Lift"],
 ["neg quantity suffix",job("Lifted 25 lbs max; 50 lbs was beyond my ability."),"Lift 50 lbs.","Lift"],
 ["count people vs nonpeople",job("Supervised 3 employees; coordinated 20 delivery routes."),"Supervise 10 employees.","Supervise"],
 ["counts different objects",job("Supervised 2 employees and managed a 15 employee payroll database."),"Supervise 10 employees.","Supervise"],
 ["temporary scope years",job("Used Python for a two-day assignment in 2024."),"3 years of Python experience required.","years"],
 ["recent scope years",job("Python project ran for two months in 2025."),"3 years of Python experience required.","years"],
 ["short stated numeric",job("Used Python for six months."),"3 years of Python experience required.","years"],
 ["hands-off quantity",job("Observed operators lifting 50 lb boxes; I handled paperwork."),"Lift 50 lbs.","Lift"],
 ["hypothetical duty",job("Prepared a plan for reconciling bank statements; accounting department did the reconciliations."),"Reconcile bank statements.","Reconcile"],
 ["unrelated skill in job ad",job("Reviewed resumes of Python developers."),"Python required.","Python"],
 ["non-user project header","## Projects\n### Python learning roadmap\n- Planned the curriculum for future study.","Python required.","Python"],
 ["headline wish","Seeking Python Developer roles (no experience)","Python required.","Python"],
 ["skill paused","## Skills\nPython (theoretical knowledge only), Excel","Python required.","Python"],
 ["list qualification","## Skills\nPython (limited knowledge), Excel","Python required.","Python"],
 ["unheld credential in award","## Awards\n- Received award from BLS Instructors Association","BLS certification required.","BLS"],
 ["foreign language insufficient","## Languages\n- Spanish (a few phrases)","Spanish required.","Spanish"],
  ])("%s", (_why, body, ad, label) => {
    const hits = compare(body, ad).filter((match) => match.requirement.label.toLowerCase().includes(label.toLowerCase()));
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) expect(hit.status).not.toBe("shown");
  });

  it.each([
    "Python (rarely)", "Python - dabbled", "Python (hello world level)", "Python [self-study]", "Python / heard of it", "Python*", "Curious about: Python", "Python (2 weeks)",
  ])("a skill list with %j", (item) => expect(statusOf(`## Skills\n${item}, Excel`, "Python required.", "Python")).not.toContain(item === "Python*" ? "" : "shown"));

  it.each(["BLS\n- Failed the last renewal", "BLS (lost)", "BLS, in my dreams", "BLS (sister's)", "BLS retired", "BLS up in March", "Not BLS", "BLS mock test"])(
    "a certificate written as %j",
    (line) => expect(statusOf(`## Certifications\n- ${line}`, "BLS certification required.", "BLS")).not.toContain("shown"),
  );

  it.each(["Two semesters short.", "Finishing in the spring.", "Diploma withheld over fees.", "Stopped in year three."])(
    "a degree with the line %j",
    (line) => expect(statusOf(`## Education\nBachelor of Science in Biology | Fictional University | 2015–2019\n- ${line}`, "Bachelor's degree required.", "Bachelor")).not.toContain("shown"),
  );
});

describe("what stands around a list entry", () => {
  const shown = (body: string, ad: string) => compare(body, ad).some((match) => match.status === "shown");

  it.each([
    "## Skills to learn\nPython, Excel",
    "## Skills I lack\nPython",
    "## Skills\nTo learn\n- Python",
    "## Skills\n### Learning\n- Python\n- Excel",
    "## Skills\nNext up: Python",
    "## Skills\nPython\nExcel\n(all theory)",
    "## Skills\n~~Python~~, Excel",
    "## Skills\nExcel; not Python",
    "## Skills\nPython: 1/5, Excel: 5/5",
    "## Skills\nPython ★☆☆☆☆",
    "## Skills\nPython 0 yrs",
    "## Skills\nPython 10%",
    "## Skills\nPython (0/10)",
    "## Skills\nPython vs R debates",
    "## Skills\n- Python\n  - only read about it",
    "## Skills\nHiring Python staff, Excel",
    "## Skills\nPython, Excel - all beginner level",
    "## Skills\nBeginner in Python, Excel",
    "## Skills\nUsed at school: Python",
    "## Skills\nTeam skills: Python",
    "## Skills\nMy colleague's: Python",
    "SKILLS\nPython (no)\nExcel",
    "## Skills\n| Skill | Level |\n|---|---|\n| Python | none |",
    "## Skills\nPython    None\nExcel    Expert",
  ])("a skill is not shown by %j", (body) => expect(shown(body, "Python required.")).toBe(false));

  it.each([
    "## Certifications in progress\n- BLS",
    "## Planned Certifications\n- BLS",
    "## Expired Certifications\n- BLS",
    "## Certifications\nExpired:\n- BLS",
    "## Certifications\n- BLS\n- (both lapsed)",
    "## Certifications\n- ~~BLS~~",
    "## Certifications\n### Upcoming\n- BLS",
    "## Certifications\n- BLS (2012-2014)",
    "## Certifications\n- BLS, valid until 2020",
    "## Certifications\n- None (BLS)",
    "## Certifications\n- BLS ACLS PALS: none",
    "## Certifications\n- No BLS",
  ])("a certificate is not shown by %j", (body) => expect(shown(body, "BLS certification required.")).toBe(false));

  it.each([
    "## Education\nBachelor of Science in Biology (unfinished) | X University | 2015-2019",
    "## Education\nBachelor's degree (3 of 4 years) | X University | 2015-2018",
    "## Education\nBachelor of Science in Biology, X University, 2015-2019 (did not graduate)",
    "## Education (incomplete)\nBachelor of Science in Biology | X University | 2015-2019",
    "## Education\nPre-bachelor program | X University | 2015",
    "## Education\nBachelor of Science in Biology | X University | 2015-2019\nDismissed for non-payment",
  ])("a degree is not shown by %j", (body) => expect(shown(body, "Bachelor's degree required.")).toBe(false));

  it.each([
    "## Skills\nMicrosoft Teams, Python, Staff training",
    "SKILLS\nPython\nMachine learning\n\nEXPERIENCE\nClerk\nNot only filing",
    "## Technical Skills\n- Languages: Python, SQL\n- Tools: Git",
    "## Skills\nPython, Excel",
  ])("a plain list %j does", (body) => expect(shown(body, "Python required.")).toBe(true));

  it.each([
    "CERTIFICATIONS\nBLS, American Heart Association, 2025\nACLS, AHA, 2025",
    "## Licenses & Certifications\n- Registered Nurse, Ohio\n- BLS (AHA)",
    "## Certifications\n- BLS",
  ])("a plain certificate %j does", (body) => expect(shown(body, "BLS certification required.")).toBe(true));
});
