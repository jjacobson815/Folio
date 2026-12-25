import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractJobRequirements } from "./extract-ad";
import { compareResumeToJobAd } from "./compare";

const compare = (source: string, ad: string) => compareResumeToJobAd(parseResume(source).resume, ad, {
  sourceText: source, referenceYear: 2026, referenceMonth: 12,
});
const match = (source: string, ad: string, key: string) => compare(source, ad).requirements.find(r => r.requirement.canonicalKey === key);
const cert = (line: string) => "Mara Example\n\nCERTIFICATIONS\n" + line;
const skills = (line: string) => "Mara Example\n\nSKILLS\n" + line;
const edu = (line: string) => "Mara Example\n\nEDUCATION\n" + line;

describe("complete negative job-ad clauses cannot become requirements", () => {
  it.each([
    "No MIG wire-feed welding at this site.",
    "No collection calls or payroll processing duties.",
    "No bookkeeping certification or bachelor’s degree required.",
    "No night shifts or weekend overtime for this position.",
    "No electrical license or technical drawing assessment needed.",
  ])("ignores %s", ad => {
    const result = extractJobRequirements("REQUIREMENTS\n"+ad);
    expect(result.requirements).toHaveLength(0);
    expect(result.ignoredLines.some(l=>l.reason==="negated")).toBe(true);
  });
  it("keeps a positive contrast in the same line", () => {
    const result = extractJobRequirements("No prior ICU experience is required, but BLS certification is required.");
    expect(result.requirements.map(r=>r.canonicalKey)).toContain("bls_cert");
    expect(result.requirements.map(r=>r.canonicalKey)).not.toContain("icu_care");
  });
  it("preserves lower experience bounds and a preferred but optional skill", () => {
    const result=extractJobRequirements("No less than 3 years of nursing experience.\nExcel preferred, but not required.");
    expect(result.requirements.some(r=>r.requiredYears===3)).toBe(true);
    expect(result.requirements.some(r=>r.canonicalKey==="excel" && r.optional)).toBe(true);
  });
});

describe("do not equate a vocational diploma with an explicit secondary credential", () => {
  it.each(["HVAC Diploma, Willow Trade College, 2020", "Practical Nursing Diploma, Willow Vocational College, 2020", "Auto Repair Diploma, Willow Career Center, 2020"])("qualifies %s", line => {
    expect(match(edu(line),"High school diploma or GED required","edu:high_school:any")?.status).not.toBe("shown");
  });
  it.each(["High School Diploma, Willow High School, 2020","GED, Willow Learning Center, 2020","BS, Willow University, 2020"])("keeps %s listed", line => {
    expect(match(edu(line),"High school diploma or GED required","edu:high_school:any")?.status).toBe("shown");
  });
});

describe("a related credential is not proof of the specific qualification asked for", () => {
  it.each([
    ["EPA 608","EPA 608 Universal certification required","epa_608"],
    ["EPA Type I","EPA 608 Type II or Universal certification","epa_608"],
    ["ServSafe","Current ServSafe Food Protection Manager certification","servsafe"],
    ["ServSafe Food Handler","Active ServSafe Manager certification","servsafe"],
    ["CPR","Red Cross CPR Instructor certification preferred","cpr_cert"],
    ["CPR","Current pediatric CPR and First Aid certification","cpr_cert"],
    ["AWS D1.1","AWS D18.1 sanitary welding certification","aws_welding"],
    ["OSHA 30","OSHA 30-hour General Industry certification required","osha_30"],
  ])("qualifies %s for %s", (listed, ad, key) => {
    expect(match(cert(listed),ad,key)?.status).not.toBe("shown");
  });
  it.each([
    ["EPA 608 Universal","EPA 608 Universal certification required","epa_608"],
    ["EPA Type II","EPA 608 Type II or Universal certification","epa_608"],
    ["ServSafe Manager","Active ServSafe Manager certification","servsafe"],
    ["ServSafe Food Handler","ServSafe Food Handler certification preferred","servsafe"],
    ["CPR","Current CPR certification required","cpr_cert"],
    ["AWS D1.1","AWS D1.1 structural welding certification","aws_welding"],
    ["OSHA 30 General Industry","OSHA 30-hour General Industry certification required","osha_30"],
  ])("preserves exact qualification %s for %s", (listed, ad, key) => {
    expect(match(cert(listed),ad,key)?.status).toBe("shown");
  });
});

describe("a broad alias does not establish a narrower technique, tool or standard", () => {
  it.each([
    ["Phlebotomy","IV therapy endorsement","iv_therapy"],
    ["Electrical troubleshooting","Multimeter testing skills preferred","multimeter"],
    ["Gusto payroll","Experience with ADP, UKG, or Workday","adp_payroll"],
    ["Microsoft 365","Proficient with Word and Outlook","ms_office"],
    ["Excel","Excel (VLOOKUP and PivotTables) required","excel"],
    ["504 Plans","Coordinate IEP meetings","iep"],
    ["Differentiated Instruction","WIDA standards or OELPA proficiency scaffolding","differentiated_inst"],
    ["Blueprint Reading","Read electrical blueprints and wiring diagrams","blueprints"],
    ["Stick Welding","Flux-core welding (FCAW) required","stick_welding"],
  ])("qualifies %s for %s", (listed, ad, key) => {
    expect(match(skills(listed),ad,key)?.status).not.toBe("shown");
  });
  it.each([
    ["IV therapy","IV therapy endorsement","iv_therapy"],
    ["Multimeter","Multimeter testing skills preferred","multimeter"],
    ["ADP, QuickBooks","Experience with ADP, UKG, or Workday","adp_payroll"],
    ["Microsoft Word, Outlook","Proficient with Word and Outlook","ms_office"],
    ["IEP, Student Assessment","Coordinate IEP meetings","iep"],
    ["Electrical schematics","Read electrical schematics","blueprints"],
    ["FCAW, SMAW","Flux-core welding (FCAW) required","stick_welding"],
  ])("retains named technique %s for %s", (listed, ad, key) => {
    expect(match(skills(listed),ad,key)?.status).toBe("shown");
  });
});

describe("explicit education subject survives phrasing and long field names", () => {
  it("does not treat an accredited dental program as any associate degree", () => {
    const ad = "Associate degree or higher from an ADA-accredited dental hygiene program";
    const result = compare(edu("BA in Accounting, Willow University, 2020"),ad);
    const requirement = result.requirements.find(r => r.requirement.category==="education");
    expect(requirement?.requirement.educationField?.toLowerCase()).toBe("dental hygiene");
    expect(requirement?.status).not.toBe("shown");
  });
  it.each([
    ["Bachelor's degree in Elementary or Early Childhood Education", "Elementary or Early Childhood Education"],
    ["Bachelor's degree in Mathematics or Secondary Math Education", "Mathematics or Secondary Math Education"],
    ["Associate degree in Electrical/Industrial Technology preferred", "Electrical/Industrial Technology"],
  ])("retains the whole field in %s", (ad, field) => {
    expect(extractJobRequirements(ad).requirements.find(r=>r.category==="education")?.educationField).toBe(field);
  });
});

it("does not penalize an explicitly allowed CPR or First Aid alternative", () => {
  expect(match(cert("CPR"),"CPR or First Aid certification required","cpr_cert")?.status).toBe("shown");
});
it("does not penalize an explicitly allowed food-handler or manager variant", () => {
  expect(match(cert("ServSafe Manager"),"ServSafe Food Handler or Manager certification","servsafe")?.status).toBe("shown");
});
it("respects explicit application alternatives, not just conjunctions", () => {
  expect(match(skills("Microsoft Word, QuickBooks"),"Microsoft Word or Outlook required","ms_office")?.status).toBe("shown");
  expect(match(skills("Microsoft Word, QuickBooks"),"Microsoft Word and Outlook required","ms_office")?.status).toBe("partly shown");
});
it("does not swallow a positive requirement after a negative comma clause", () => {
  const result=extractJobRequirements("No previous retail experience required, must hold CPR certification.");
  expect(result.requirements.map(r=>r.canonicalKey)).toContain("cpr_cert");
  expect(result.requirements.some(r=>r.category==="years")).toBe(false);
});
it("does not interpret a lower bound as a negation", () => {
  const result=extractJobRequirements("No less than 3 years of nursing experience required.");
  expect(result.requirements.some(r=>r.requiredYears===3)).toBe(true);
});
it("does not infer a manual transmission endorsement from a general CDL", () => {
  expect(match(cert("CDL Class A"),"Unrestricted manual transmission CDL preferred","cdl_general")?.status).not.toBe("shown");
});

describe("ROAD-88 specificity and positive-clause regressions", () => {
  it.each([
    ["EPA 608 Universal", "EPA 608 Type II required", "epa_608"],
    ["EPA 608 Universal", "EPA 608 Type I and Type II required", "epa_608"],
    ["EPA 608 Universal", "EPA 608 Type III required", "epa_608"],
    ["IEPs", "IEP development required", "iep"],
    ["IEP, Student Assessment", "IEPs required", "iep"],
    ["IV starts", "IV start experience", "iv_therapy"],
    ["Multimeters", "Multimeter testing preferred", "multimeter"],
    ["Microsoft Office", "Microsoft Office (Word, Excel, Outlook)", "ms_office"],
    ["MS Office", "MS Office (Word, Excel, Outlook)", "ms_office"],
    ["Microsoft 365", "Microsoft 365 (Word, Excel, Outlook)", "ms_office"],
  ])("preserves %s for %s", (listed, ad, key) => {
    expect(match(skills(listed), ad, key)?.status).toBe("shown");
  });
  it.each([
    ["No sponsorship, Excel experience preferred", "excel", true],
    ["No experience necessary, CDL Class A required", "cdl_a", false],
    ["No degree required, CDL Class A required", "cdl_a", false],
  ] as const)("retains the positive clause in %s", (ad, key, optional) => {
    const found = extractJobRequirements(ad).requirements;
    expect(found.map(r => r.canonicalKey)).toContain(key);
    expect(found.find(r => r.canonicalKey === key)?.optional).toBe(optional);
    expect(found.some(r => r.category === "education" || r.category === "years")).toBe(false);
  });
  it("keeps the hyphenated OSHA qualification", () => {
    expect(match(cert("OSHA-30 General Industry"), "OSHA 30-hour General Industry certification", "osha_30")?.status).toBe("shown");
  });
  it("keeps 504 plans different from IEPs and Office distinct from apps", () => {
    expect(match(skills("504 Plans"), "IEP development required", "iep")?.status).not.toBe("shown");
    expect(match(skills("Microsoft Office"), "Microsoft Word and Outlook required", "ms_office")?.status).not.toBe("shown");
    expect(match(cert("EPA Type I"), "EPA 608 Universal required", "epa_608")?.status).not.toBe("shown");
  });
  it("does not convert a list under negation into an affirmative requirement", () => {
    expect(extractJobRequirements("No prior Excel, Word or PowerPoint experience required").requirements).toHaveLength(0);
  });
});
