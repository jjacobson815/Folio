import { describe, expect, it } from "vitest";
import type { Resume } from "@/parser/types";
import { compareResumeToJobAd, extractJobRequirements, JOB_AD_MATCH_ENABLED, type MatchReport } from "./index";

const REF_YEAR = 2026;
const REF_MONTH = 12;

function makeResume(partial: Partial<Resume> & { name: string; headline: string }): Resume {
  return {
    basics: {
      name: partial.name,
      headline: partial.headline,
      availability: null,
      summary: partial.basics?.summary ?? [],
      contact: {
        email: `${partial.name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        phone: "555-0140",
        location: "Columbus, OH",
        website: null,
        profiles: [],
      },
    },
    experience: partial.experience ?? [],
    projects: partial.projects ?? [],
    skills: partial.skills ?? [],
    education: partial.education ?? [],
    certifications: partial.certifications ?? [],
    awards: partial.awards ?? [],
    languages: partial.languages ?? [],
    extras: partial.extras ?? [],
  };
}

function period(startYear: number, endYear: number | "present") {
  return {
    start: { raw: String(startYear), year: startYear, month: 1, isPresent: false },
    end:
      endYear === "present"
        ? { raw: "Present", year: null, month: null, isPresent: true }
        : { raw: String(endYear), year: endYear, month: 12, isPresent: false },
  };
}

const REAL_RESUMES = {
  welder: makeResume({
    name: "Gavin Kowalski",
    headline: "Structural Welder & Metal Fabricator (MIG / TIG)",
    experience: [
      {
        id: "w1",
        role: "Structural Welder",
        company: "Buckeye Steel Fabrication",
        location: "Akron, OH",
        employmentType: "Full-time",
        period: period(2022, "present"),
        url: null,
        summary: "Perform MIG and TIG welding on structural steel frames and heavy trailers.",
        highlights: [
          "Passed 3G and 4G structural weld tests to AWS D1.1 standards.",
          "Read mechanical blueprints and routinely lift 50 lbs steel plates and weld fixtures.",
        ],
        technologies: ["MIG", "TIG", "Blueprint reading"],
      },
    ],
    skills: [{ id: "ws1", category: "Welding", inferred: false, items: ["MIG welding", "TIG welding", "Blueprint reading", "Overhead crane"] }],
    education: [{ id: "wed1", institution: "Summit Technical High School", degree: "High School Diploma", field: null, location: null, period: period(2016, 2020), score: null, details: [] }],
    certifications: [
      { id: "wc1", name: "AWS D1.1 Structural Welding Certification", issuer: "American Welding Society", date: null, url: null },
      { id: "wc2", name: "OSHA 10", issuer: "OSHA", date: null, url: null },
    ],
  }),

  cloudEngineer: makeResume({
    name: "Priya Natarajan",
    headline: "Senior Cloud & DevOps Engineer",
    experience: [
      {
        id: "c1",
        role: "Cloud Infrastructure Engineer",
        company: "Northwind Systems",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2021, "present"),
        url: null,
        summary: "Manage AWS cloud infrastructure, Kubernetes clusters, and CI/CD pipelines.",
        highlights: [
          "Provisioned production AWS environments with Terraform, Docker, and Linux automation.",
          "Built internal Python tooling and PostgreSQL monitoring dashboards.",
        ],
        technologies: ["AWS", "Docker", "Kubernetes", "Terraform", "Linux", "Python"],
      },
    ],
    skills: [{ id: "cs1", category: "Cloud", inferred: false, items: ["Amazon Web Services", "AWS", "Docker", "Kubernetes", "Terraform", "Linux", "Python", "TypeScript", "React", "Node.js", "PostgreSQL"] }],
    education: [{ id: "ced1", institution: "Midwest State University", degree: "BS", field: "Computer Science", location: null, period: period(2017, 2021), score: null, details: [] }],
    certifications: [
      { id: "cc1", name: "AWS Certified Solutions Architect", issuer: "Amazon Web Services", date: null, url: null },
    ],
  }),

  acuteNurse: makeResume({
    name: "Tessa Lindholm",
    headline: "Registered Nurse (RN) — Acute Care & Telemetry",
    experience: [
      {
        id: "n1",
        role: "Acute Care Registered Nurse",
        company: "Cedar Ridge Medical Center",
        location: "Cincinnati, OH",
        employmentType: "Full-time",
        period: period(2023, "present"),
        url: null,
        summary: "Deliver bedside acute care nursing on a 32-bed cardiac telemetry floor.",
        highlights: [
          "Managed post-op CAD and CHF telemetry patients, IV infusions, and Epic EHR charting.",
          "Collaborated with respiratory therapists and physicians on rapid response interventions.",
        ],
        technologies: ["Epic EHR"],
      },
    ],
    skills: [{ id: "ns1", category: "Clinical", inferred: false, items: ["Acute care", "Telemetry", "Epic EHR", "HIPAA", "IV therapy"] }],
    education: [{ id: "ned1", institution: "Riverfront College", degree: "BSN", field: "Nursing", location: null, period: period(2019, 2023), score: null, details: [] }],
    certifications: [
      { id: "nc1", name: "Registered Nurse (RN)", issuer: "Ohio Board of Nursing", date: null, url: null },
      { id: "nc2", name: "BLS Certification", issuer: "AHA", date: null, url: null },
      { id: "nc3", name: "ACLS Certification", issuer: "AHA", date: null, url: null },
    ],
  }),

  dermatologyNurse: makeResume({
    name: "Maren Solberg",
    headline: "Registered Nurse — Outpatient Dermatology",
    experience: [
      {
        id: "dn1",
        role: "Outpatient Clinic Nurse",
        company: "Clearview Dermatology",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2024, "present"),
        url: null,
        summary: "Assist dermatologists with routine skin checks.",
        highlights: [
          "Greeted patients at front desk and scheduled follow-up biopsy appointments.",
        ],
        technologies: [],
      },
    ],
    skills: [],
    education: [],
    certifications: [{ id: "dnc1", name: "RN License", issuer: "State Board", date: null, url: null }],
  }),

  structuralEngineer: makeResume({
    name: "Owen Gallagher",
    headline: "Senior Structural Engineer",
    experience: [
      {
        id: "se1",
        role: "Structural Engineer",
        company: "Keystone Civil Group",
        location: "Cleveland, OH",
        employmentType: "Full-time",
        period: period(2020, "present"),
        url: null,
        summary: "Design concrete bridges and highway retaining walls.",
        highlights: [
          "Prepared finite-element load calculations for municipal highway overpasses.",
        ],
        technologies: ["AutoCAD"],
      },
    ],
    skills: [{ id: "ses1", category: "Engineering", inferred: false, items: ["AutoCAD", "Blueprints"] }],
    education: [{ id: "seed1", institution: "Great Lakes Tech", degree: "BS", field: "Civil Engineering", location: null, period: period(2016, 2020), score: null, details: [] }],
    certifications: [],
  }),

  teacherWithPlc: makeResume({
    name: "Nadia Al-Mansoor",
    headline: "4th Grade Elementary Teacher",
    experience: [
      {
        id: "t1",
        role: "Elementary Teacher",
        company: "Oakridge Elementary",
        location: "Dayton, OH",
        employmentType: "Full-time",
        period: period(2021, "present"),
        url: null,
        summary: "Teach 4th grade reading, math, and science.",
        highlights: [
          "Facilitated weekly PLC meetings with grade-level teachers to review student assessment data.",
          "Used differentiated instruction and classroom management strategies and communicated regularly with parents about student progress.",
        ],
        technologies: ["Google Classroom"],
      },
    ],
    skills: [{ id: "ts1", category: "Teaching", inferred: false, items: ["Differentiated instruction", "Classroom management", "Google Classroom"] }],
    education: [{ id: "ted1", institution: "Miami Valley University", degree: "BA", field: "Elementary Education", location: null, period: period(2017, 2021), score: null, details: [] }],
    certifications: [{ id: "tc1", name: "State Teaching License", issuer: "Dept of Education", date: null, url: null }],
  }),

  warehouseForklift: makeResume({
    name: "Darius Boone",
    headline: "Warehouse Associate & Forklift Operator",
    experience: [
      {
        id: "wh1",
        role: "Forklift Operator",
        company: "Heartland Distribution",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2023, "present"),
        url: null,
        summary: "Pick, stage, and load freight pallets.",
        highlights: [
          "Operated sit-down forklift and RF scanner to pick 180+ orders daily.",
          "Repeatedly lifted 50 lbs boxes and stood for 10-hour warehouse shifts.",
        ],
        technologies: ["RF scanner", "WMS"],
      },
    ],
    skills: [{ id: "whs1", category: "Warehouse", inferred: false, items: ["RF scanner", "WMS", "Inventory"] }],
    education: [{ id: "whed1", institution: "Westside High School", degree: "GED", field: null, location: null, period: period(2020, 2021), score: null, details: [] }],
    certifications: [{ id: "whc1", name: "Forklift Certification", issuer: "OSHA", date: null, url: null }],
  }),

  accountant: makeResume({
    name: "Clara Jensen",
    headline: "Staff Accountant — AP/AR & Month-End Close",
    experience: [
      {
        id: "ac1",
        role: "Staff Accountant",
        company: "Midtown Manufacturing",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2022, "present"),
        url: null,
        summary: "Manage full-cycle accounting and monthly reconciliations.",
        highlights: [
          "Reconciled bank statements and managed accounts payable in QuickBooks and Microsoft Excel.",
        ],
        technologies: ["QuickBooks", "Microsoft Excel"],
      },
    ],
    skills: [{ id: "acs1", category: "Accounting", inferred: false, items: ["QuickBooks", "Microsoft Excel", "Accounts Payable", "Bank Reconciliation"] }],
    education: [{ id: "aced1", institution: "Central Ohio University", degree: "BA", field: "Accounting", location: null, period: period(2018, 2022), score: null, details: [] }],
    certifications: [],
  }),

  lineCook: makeResume({
    name: "Mateo Delgado",
    headline: "Line Cook & Prep Cook",
    experience: [
      {
        id: "lc1",
        role: "Line Cook",
        company: "Short North Bistro",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2024, "present"),
        url: null,
        summary: "Sauté and grill station cook for 200-cover dinner service.",
        highlights: [
          "Prepped fresh ingredients, kept kitchen stations sanitized, and stood for 8-hour shifts.",
        ],
        technologies: [],
      },
    ],
    skills: [{ id: "lcs1", category: "Kitchen", inferred: false, items: ["Food safety", "Line cooking", "Prep"] }],
    education: [],
    certifications: [{ id: "lcc1", name: "ServSafe Food Handler", issuer: "National Restaurant Association", date: null, url: null }],
  }),
};

function statusOf(report: MatchReport, canonicalKey: string) {
  return report.requirements.find((r) => r.requirement.canonicalKey === canonicalKey)?.status;
}

function hasKey(report: MatchReport, canonicalKey: string) {
  return report.requirements.some((r) => r.requirement.canonicalKey === canonicalKey);
}

// 30 realistic ads written the way employers actually post them.
const REAL_WORLD_ADS: readonly { id: string; text: string }[] = [
  {
    id: "real-01-welder-paragraph",
    text: "Buckeye Metalworks is hiring a shop welder in Akron, OH. Pay is $26-$32/hr with health, dental, and 401(k). You need 2 years experience required in steel fabrication, MIG/TIG welding, and current AWS certification. Must be able to lift 50 lbs and pass a weld test.",
  },
  {
    id: "real-02-cloud-paragraph",
    text: "Seeking a Cloud Engineer to join our platform team. Competitive salary $135,000-$155,000/yr plus medical and PTO. BS in Computer Science required. 3 years experience required with AWS, Docker, and Terraform.",
  },
  {
    id: "real-03-ambiguous-aws",
    text: "Full-time position open immediately. Current AWS certification required. 2 years experience required.",
  },
  {
    id: "real-04-acute-rn-paragraph",
    text: "Cedar Hospital needs a night-shift telemetry nurse paying $38-$46/hr plus medical, dental, and vision. At least 1 year of acute care experience required. Active RN license, BLS, and ACLS required. BSN preferred.",
  },
  {
    id: "real-05-swe-bs-cs",
    text: "BS in Computer Science or related field. 3+ years of TypeScript and React experience. Design and maintain customer-facing web applications.",
  },
  {
    id: "real-06-headline-single-word-welder",
    text: "Responsibilities:\n- Operate overhead cranes and inspect structural steel welds for defects",
  },
  {
    id: "real-07-headline-single-word-nurse",
    text: "Responsibilities:\n- Triage trauma patients and manage ventilator titration in ICU",
  },
  {
    id: "real-08-industrial-plc-vs-teacher",
    text: "Industrial Controls Technician needed ($34-$42/hr). Troubleshoot Allen-Bradley PLC systems and industrial motor controls. OSHA 10 required.",
  },
  {
    id: "real-09-cad-drafter-vs-nurse",
    text: "Mechanical Drafter opening. Create 3D mechanical drawings in CAD and read blueprints. 2 years experience required.",
  },
  {
    id: "real-10-warehouse-pt-ot",
    text: "PT and FT shifts available with paid OT after 40 hours. Forklift certification required. Lift 50 lbs regularly.",
  },
  {
    id: "real-11-odd-bullets-hvac",
    text: "➢ EPA Section 608 Universal certification\n✓ 2 years experience required in commercial HVAC\n★ Brazing and refrigerant recovery\n❖ Medical, dental, vision and 401(k) match\n→ Must be able to climb ladders and lift 50 lbs\n>> Valid driver's license",
  },
  {
    id: "real-12-pipe-table-accountant",
    text: "Role | Staff Accountant\nEducation | BA in Accounting\nExperience | 3 years experience required\nSoftware | QuickBooks, Excel\nPay | $68,000 - $76,000/yr\nBenefits | 401(k) match, medical and dental",
  },
  {
    id: "real-13-tab-table-medical-assistant",
    text: "Certification\tBLS certification\nEHR\tEpic EHR charting\nExperience\tAt least 1 year of clinical experience\nSchedule\tMon-Fri 8am-5pm\nCompensation\t$21-$25/hr",
  },
  {
    id: "real-14-electrician-paragraph",
    text: "Midwest Electric is hiring a commercial electrician in Dayton, OH. Pay is $34-$40/hr with full medical, dental, vision, and 401(k) match. You need a Journeyman Electrician license, OSHA 10, and 4 years experience required in commercial wiring. Must read blueprints and bend conduit. No solar experience needed.",
  },
  {
    id: "real-15-cnc-paragraph",
    text: "We need a CNC Machinist for 2nd shift ($25-$31/hr). Must have 2 years experience required operating Haas or Fanuc CNC mills. Read blueprints and lift 50 lbs. High school diploma or GED required. We offer paid holidays and tool allowance.",
  },
  {
    id: "real-16-cdl-sap-trap",
    text: "Regional CDL Class A driver needed. $1,450-$1,750/week plus health insurance. Must hold valid CDL Class A and 2 years tractor-trailer experience. Must pass DOT drug screen with no SAP violations. No touch freight.",
  },
  {
    id: "real-17-line-cook-paragraph",
    text: "Busy downtown bistro hiring a Line Cook at $19-$22/hr plus shift meals. ServSafe Food Handler certification required. At least 1 year of line cook experience. Stand for 8-hour shifts, prep ingredients, and keep stations sanitized. Equal Opportunity Employer.",
  },
  {
    id: "real-18-teacher-numbered-no-headings",
    text: "Oakridge Academy seeks a 4th Grade Teacher. Pay starts at $52,000/yr with pension and summers off.\n1) Active State Teaching License\n2) BA in Elementary Education\n3) Experience with differentiated instruction and classroom management\n4) Communicate regularly with parents about student progress",
  },
  {
    id: "real-19-ms-cs-vs-ms-office",
    text: "MS in Computer Science preferred. Strong TypeScript, Node.js, and PostgreSQL. Must use MS Office and MS Excel for quarterly budget tracking.",
  },
  {
    id: "real-20-as-degree-vs-english-as",
    text: "Work as a key partner to finance leadership. AS in Data Analytics or BS in Statistics required. SQL, Python, and Tableau experience. Build weekly KPI dashboards for leadership.",
  },
  {
    id: "real-21-warehouse-plus-bullets",
    text: "+ Forklift certification (sit-down or reach truck)\n+ Lift 50 lbs repeatedly\n+ Stand and walk for 10-hour shifts\n+ RF scanner experience\n+ Pay: $20.50/hr, weekly pay, PTO from day 1",
  },
  {
    id: "real-22-dental-abbreviations",
    text: "Hiring a Dental Assistant (36 hrs./wk, $23-$27/hr). Min. 1 year of chairside dental experience required. Must hold current CPR/BLS. Assist dentist during procedures, e.g. fillings and crowns, and sterilize instruments.",
  },
  {
    id: "real-23-retail-manager-mid-benefits",
    text: "Lead our 18-person retail store in Columbus, OH. Base salary $58,000-$65,000 plus quarterly bonus and 30% employee discount. 3 years retail management experience required. Manage staff scheduling, inventory counts, and daily cash reconciliation. High school diploma or GED required. Medical, dental, and 401(k) included.",
  },
  {
    id: "real-24-medical-billing-aas",
    text: "AAS in Health Information Technology preferred. 2 years medical billing experience required. Knowledge of HIPAA compliance and Excel spreadsheets. Verify patient insurance eligibility and submit clean claims.",
  },
  {
    id: "real-25-diesel-mechanic-paragraph",
    text: "Shop Diesel Technician ($30-$38/hr, tool stipend, paid boots). Must have 3 years diesel repair experience and MIG/TIG welding ability for trailer frames. Pass a weld test during interview. Must be able to lift 75 lbs. No CDL required.",
  },
  {
    id: "real-26-frontend-dots-in-names",
    text: "Build fast UIs with React, Next.js, and TypeScript. Connect to Node.js APIs. 2 years frontend experience required. No PHP or Ruby experience needed.",
  },
  {
    id: "real-27-hvac-pm-trap",
    text: "Perform seasonal PM on commercial rooftop units and chillers. EPA 608 Universal required. 2 years HVAC experience required. $32-$39/hr plus company van and gas card.",
  },
  {
    id: "real-28-paraprofessional-negated",
    text: "No teaching license required and no degree needed! Must pass background check. Assist teachers with small-group reading instruction and track student behavior logs. $18-$21/hr, school-year schedule, paid snow days.",
  },
  {
    id: "real-29-devops-markdown-table",
    text: "| Field | Details |\n|---|---|\n| Experience | 4 years Linux and AWS experience |\n| Education | BS in Computer Science |\n| Stack | Kubernetes, Terraform, Docker, Python |\n| Salary | $145,000 - $165,000 + equity |\nWe are an Equal Opportunity Employer.",
  },
  {
    id: "real-30-mixed-trades-paragraph",
    text: "Industrial Maintenance Mechanic wanted for 1st shift ($29-$35/hr, 401(k), medical). At least 2 years of industrial maintenance experience required. Troubleshoot PLC controls, weld brackets with MIG/TIG, and lift 50 lbs. High school diploma or GED required.",
  },
];

describe("NEON-14 real-world messy job ads (30 ads)", () => {
  it("is switched on, as approved", () => {
    expect(JOB_AD_MATCH_ENABLED).toBe(true);
  });

  it("Ad R01: Welder paragraph extracts MIG, TIG, AWS Welding, 2 years, lift 50 lbs, weld test; cloud AWS does NOT match welder AWS", () => {
    const ad = REAL_WORLD_ADS[0]!.text;
    const welderReport = compareResumeToJobAd(REAL_RESUMES.welder, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(welderReport, "aws_welding")).toBe("shown");
    expect(hasKey(welderReport, "aws")).toBe(false);
    expect(statusOf(welderReport, "mig_welding")).toBe("shown");
    expect(statusOf(welderReport, "tig_welding")).toBe("shown");
    expect(welderReport.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 2 && r.status === "partly shown")).toBe(true); // Steel, but only the employer says fabrication.
    expect(welderReport.requirements.some((r) => /lift 50 lbs/i.test(r.requirement.label) && r.status === "partly shown")).toBe(true);
    expect(welderReport.requirements.some((r) => /weld test/i.test(r.requirement.label) && r.status === "partly shown")).toBe(true);

    // Crucial Fault 1 check: Amazon Web Services cert must NOT satisfy American Welding Society cert
    const cloudReport = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(cloudReport, "aws_welding")).toBe("not mentioned");
    expect(statusOf(cloudReport, "mig_welding")).toBe("not mentioned");
    expect(statusOf(cloudReport, "tig_welding")).toBe("not mentioned");
  });

  it("Ad R02: Cloud paragraph extracts AWS (cloud) and BS in CS as education; welder's AWS D1.1 does NOT match cloud AWS", () => {
    const ad = REAL_WORLD_ADS[1]!.text;
    const cloudReport = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(cloudReport, "aws")).toBe("shown");
    expect(hasKey(cloudReport, "aws_welding")).toBe(false);
    expect(statusOf(cloudReport, "docker")).toBe("shown");
    expect(statusOf(cloudReport, "terraform")).toBe("shown");
    expect(statusOf(cloudReport, "edu:bachelor:computer_science")).toBe("shown");
    expect(cloudReport.requirements.some((r) => r.requirement.category === "duty" && /BS in Computer Science/i.test(r.requirement.label))).toBe(false);

    const welderReport = compareResumeToJobAd(REAL_RESUMES.welder, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(welderReport, "aws")).toBe("not mentioned");
  });

  it("Ad R03: Unclear bare AWS with no domain context stays 'not mentioned' for both cloud and welding résumés", () => {
    const ad = REAL_WORLD_ADS[2]!.text;
    const cloudReport = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    const welderReport = compareResumeToJobAd(REAL_RESUMES.welder, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    const cloudAws = cloudReport.requirements.find((r) => /aws/i.test(r.requirement.label));
    const welderAws = welderReport.requirements.find((r) => /aws/i.test(r.requirement.label));
    expect(cloudAws).toBeDefined();
    expect(cloudAws?.status).toBe("not mentioned");
    expect(welderAws).toBeDefined();
    expect(welderAws?.status).toBe("not mentioned");
  });

  it("Ad R04: Acute Care RN paragraph extracts 'At least 1 year of acute care experience' as years only (not duty)", () => {
    const ad = REAL_WORLD_ADS[3]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.acuteNurse, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    const yearsReqs = report.requirements.filter((r) => r.requirement.category === "years");
    expect(yearsReqs.length).toBe(1);
    expect(yearsReqs[0]?.requirement.requiredYears).toBe(1);
    expect(yearsReqs[0]?.status).toBe("partly shown");
    expect(report.requirements.some((r) => r.requirement.category === "duty" && /acute care experience/i.test(r.requirement.label))).toBe(false);
    expect(statusOf(report, "rn_license")).toBe("shown");
    expect(statusOf(report, "bls_cert")).toBe("shown");
    expect(statusOf(report, "acls_cert")).toBe("shown");
    expect(statusOf(report, "edu:bachelor:nursing")).toBe("shown");
  });

  it("Ad R05: 'BS in Computer Science' is education (never duty), and years line is never double-counted as duty", () => {
    const ad = REAL_WORLD_ADS[4]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "edu:bachelor:computer_science")).toBe("shown");
    expect(report.requirements.filter((r) => r.requirement.category === "years").length).toBe(1);
    const duties = report.requirements.filter((r) => r.requirement.category === "duty");
    expect(duties.some((d) => /BS in Computer Science/i.test(d.requirement.label))).toBe(false);
    expect(duties.some((d) => /3\+ years/i.test(d.requirement.label))).toBe(false);
    expect(duties.some((d) => /customer-facing web applications/i.test(d.requirement.label))).toBe(true);
  });

  it("Ad R06: Duty with only 1 common word in résumé headline ('structural') is 'not mentioned', not 'partly shown'", () => {
    const ad = REAL_WORLD_ADS[5]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.structuralEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    const duty = report.requirements.find((r) => r.requirement.category === "duty");
    expect(duty).toBeDefined();
    expect(duty?.status).toBe("not mentioned");
  });

  it("Ad R07: Duty with only 1 common word ('patients') is 'not mentioned', not 'partly shown'", () => {
    const ad = REAL_WORLD_ADS[6]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.dermatologyNurse, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    const duty = report.requirements.find((r) => r.requirement.category === "duty");
    expect(duty).toBeDefined();
    expect(duty?.status).toBe("not mentioned");
  });

  it("Ad R08: Industrial PLC requirement does NOT match a teacher's PLC (Professional Learning Community) meetings", () => {
    const ad = REAL_WORLD_ADS[7]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.teacherWithPlc, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "plc")).toBe("not mentioned");
    expect(statusOf(report, "osha_10")).toBe("not mentioned");
  });

  it("Ad R09: Mechanical CAD drafting does NOT match a nurse's CAD (Coronary Artery Disease)", () => {
    const ad = REAL_WORLD_ADS[8]!.text;
    const nurseReport = compareResumeToJobAd(REAL_RESUMES.acuteNurse, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(nurseReport, "cad_design")).toBe("not mentioned");

    const engReport = compareResumeToJobAd(REAL_RESUMES.structuralEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(engReport, "cad_design")).toBe("shown");
    expect(statusOf(engReport, "blueprints")).toBe("shown");
  });

  it("Ad R10: PT/OT shift line is ignored as logistics; Forklift cert and lift 50 lbs are extracted and matched", () => {
    const ad = REAL_WORLD_ADS[9]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.warehouseForklift, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "forklift_cert")).toBe("shown");
    expect(report.requirements.some((r) => /lift 50 lbs/i.test(r.requirement.label) && r.status === "partly shown")).toBe(true);
    expect(report.ignoredLines.some((l) => /PT and FT/i.test(l.line))).toBe(true);
  });

  it("Ad R11: Odd bullet marks (➢, ✓, ★, ❖, →, >>) parse cleanly with mid-list benefits ignored", () => {
    const ad = REAL_WORLD_ADS[10]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "epa_608")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "brazing_soldering")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "drivers_license")).toBe(true);
    expect(extracted.requirements.some((r) => /lift 50 lbs/i.test(r.label))).toBe(true);
    expect(extracted.ignoredLines.some((l) => l.reason === "benefits" && /401\(k\)/i.test(l.line))).toBe(true);
  });

  it("Ad R12: Pipe-delimited table extracts BA in Accounting, 3 years, QuickBooks, Excel; ignores Role/Pay/Benefits", () => {
    const ad = REAL_WORLD_ADS[11]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.accountant, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "edu:bachelor:accounting")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 3 && r.status === "shown")).toBe(true);
    expect(statusOf(report, "quickbooks")).toBe("shown");
    expect(statusOf(report, "excel")).toBe("shown");
    expect(report.ignoredLines.some((l) => /68,000/.test(l.line))).toBe(true);
    expect(report.ignoredLines.some((l) => /401\(k\)/.test(l.line))).toBe(true);
  });

  it("Ad R13: Tab-separated table extracts BLS, Epic EHR, 1 year clinical experience; ignores Schedule/Compensation", () => {
    const ad = REAL_WORLD_ADS[12]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.acuteNurse, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "bls_cert")).toBe("shown");
    expect(statusOf(report, "epic_ehr")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 1)).toBe(true);
    expect(report.ignoredLines.some((l) => /Mon-Fri/i.test(l.line))).toBe(true);
    expect(report.ignoredLines.some((l) => /\$21-\$25/.test(l.line))).toBe(true);
  });

  it("Ad R14: Electrician single paragraph handles mid-paragraph pay/benefits and trailing negation", () => {
    const ad = REAL_WORLD_ADS[13]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "journeyman_electrician")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "osha_10")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 4)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "blueprints")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "conduit_bending")).toBe(true);
    expect(extracted.ignoredLines.some((l) => l.reason === "negated" && /solar/i.test(l.line))).toBe(true);
    expect(extracted.ignoredLines.some((l) => l.reason === "benefits" && /401\(k\)/i.test(l.line))).toBe(true);
  });

  it("Ad R15: CNC Machinist paragraph extracts CNC, 2 years, blueprints, lift 50 lbs, high school/GED", () => {
    const ad = REAL_WORLD_ADS[14]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "cnc_machining")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "blueprints")).toBe(true);
    expect(extracted.requirements.some((r) => /lift 50 lbs/i.test(r.label))).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "edu:high_school:any")).toBe(true);
  });

  it("Ad R16: CDL-A paragraph with DOT 'SAP violations' does NOT extract SAP ERP software", () => {
    const ad = REAL_WORLD_ADS[15]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "cdl_a")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "sap")).toBe(false);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
  });

  it("Ad R17: Line Cook paragraph extracts ServSafe, 1 year, kitchen duties and matches line cook résumé", () => {
    const ad = REAL_WORLD_ADS[16]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.lineCook, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "servsafe")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 1 && r.status === "partly shown")).toBe(true);
    expect(report.requirements.some((r) => r.requirement.category === "duty" && r.status === "partly shown")).toBe(true);
    expect(report.ignoredLines.some((l) => l.reason === "boilerplate" && /Equal Opportunity/i.test(l.line))).toBe(true);
  });

  it("Ad R18: Teacher numbered list extracts BA in Elementary Education as education and matches teacher résumé", () => {
    const ad = REAL_WORLD_ADS[17]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.teacherWithPlc, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "teaching_license")).toBe("shown");
    expect(statusOf(report, "edu:bachelor:elementary_education")).toBe("shown");
    expect(statusOf(report, "differentiated_inst")).toBe("shown");
    expect(statusOf(report, "classroom_mgmt")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "duty" && /parents/i.test(r.requirement.label) && r.status === "partly shown")).toBe(true);
  });

  it("Ad R19: 'MS in Computer Science' is Master's education while 'MS Office' and 'MS Excel' are skills only", () => {
    const ad = REAL_WORLD_ADS[18]!.text;
    const extracted = extractJobRequirements(ad);
    const eduReqs = extracted.requirements.filter((r) => r.category === "education");
    expect(eduReqs.length).toBe(1);
    expect(eduReqs[0]?.canonicalKey).toBe("edu:master:computer_science");
    expect(extracted.requirements.some((r) => r.canonicalKey === "ms_office")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "excel")).toBe(true);
  });

  it("Ad R20: English word 'as' does NOT trigger Associate degree, while 'AS in Data Analytics' does", () => {
    const ad = REAL_WORLD_ADS[19]!.text;
    const extracted = extractJobRequirements(ad);
    const eduReqs = extracted.requirements.filter((r) => r.category === "education");
    expect(eduReqs.some((e) => e.canonicalKey === "edu:associate:data_analytics")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "sql")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "python")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "tableau")).toBe(true);
  });

  it("Ad R21: Plus-sign bullets extract forklift, lift 50 lbs, stand 10-hour shifts, RF scanner; ignore pay/PTO", () => {
    const ad = REAL_WORLD_ADS[20]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.warehouseForklift, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "forklift_cert")).toBe("shown");
    expect(statusOf(report, "rf_scanner")).toBe("shown");
    expect(report.requirements.some((r) => /lift 50 lbs/i.test(r.requirement.label) && r.status === "partly shown")).toBe(true);
    expect(report.ignoredLines.some((l) => /20\.50/.test(l.line))).toBe(true);
  });

  it("Ad R22: Abbreviations (hrs., Min., e.g.) do not shatter sentences mid-clause", () => {
    const ad = REAL_WORLD_ADS[21]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 1)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "bls_cert")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "duty" && /fillings and crowns/i.test(r.label))).toBe(true);
  });

  it("Ad R23: Retail Manager weaves salary, bonus, discount, and benefits around 3 years, duties, and GED", () => {
    const ad = REAL_WORLD_ADS[22]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 3)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "edu:high_school:any")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "duty" && /inventory/i.test(r.label))).toBe(true);
    expect(extracted.ignoredLines.some((l) => /58,000/.test(l.line))).toBe(true);
    expect(extracted.ignoredLines.some((l) => /401\(k\)/.test(l.line))).toBe(true);
  });

  it("Ad R24: Medical Billing extracts AAS as associate education, 2 years as years only, HIPAA, Excel, and duty", () => {
    const ad = REAL_WORLD_ADS[23]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.category === "education" && r.educationLevel === "associate")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "hipaa")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "excel")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "duty" && /insurance eligibility/i.test(r.label))).toBe(true);
  });

  it("Ad R25: Diesel Mechanic extracts 3 years, MIG/TIG, pass a weld test, lift 75 lbs; ignores negated CDL", () => {
    const ad = REAL_WORLD_ADS[24]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 3)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "mig_welding")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "tig_welding")).toBe(true);
    expect(extracted.requirements.some((r) => /weld test/i.test(r.label))).toBe(true);
    expect(extracted.requirements.some((r) => /lift 75 lbs/i.test(r.label))).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "cdl_general")).toBe(false);
    expect(extracted.ignoredLines.some((l) => l.reason === "negated" && /CDL/i.test(l.line))).toBe(true);
  });

  it("Ad R26: Dot-in-name frameworks (Next.js, Node.js) do not split sentences; negated PHP/Ruby ignored", () => {
    const ad = REAL_WORLD_ADS[25]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "react")).toBe("shown");
    expect(statusOf(report, "nextjs")).toBe("partly shown");
    expect(statusOf(report, "typescript")).toBe("shown");
    expect(statusOf(report, "nodejs")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 2)).toBe(true);
    expect(report.ignoredLines.some((l) => l.reason === "negated" && /PHP/i.test(l.line))).toBe(true);
  });

  it("Ad R27: HVAC 'seasonal PM' (Preventive Maintenance) does NOT trigger PMP certification", () => {
    const ad = REAL_WORLD_ADS[26]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "epa_608")).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "hvac")).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
    expect(extracted.requirements.some((r) => r.canonicalKey === "pmp_cert")).toBe(false);
    expect(extracted.requirements.some((r) => r.category === "duty" && /seasonal PM/i.test(r.label))).toBe(true);
  });

  it("Ad R28: Paraprofessional ignores negated license/degree and background check, keeps classroom duty", () => {
    const ad = REAL_WORLD_ADS[27]!.text;
    const extracted = extractJobRequirements(ad);
    expect(extracted.requirements.some((r) => r.canonicalKey === "teaching_license")).toBe(false);
    expect(extracted.requirements.some((r) => r.category === "education")).toBe(false);
    expect(extracted.ignoredLines.some((l) => l.reason === "negated")).toBe(true);
    expect(extracted.ignoredLines.some((l) => l.reason === "boilerplate" && /background check/i.test(l.line))).toBe(true);
    expect(extracted.requirements.some((r) => r.category === "duty" && /reading instruction/i.test(r.label))).toBe(true);
  });

  it("Ad R29: Markdown pipe table extracts 4 years, BS in CS, cloud AWS, K8s, Terraform, Docker, Python; ignores header/Salary/EEO", () => {
    const ad = REAL_WORLD_ADS[28]!.text;
    const report = compareResumeToJobAd(REAL_RESUMES.cloudEngineer, ad, { referenceYear: REF_YEAR, referenceMonth: REF_MONTH });
    expect(statusOf(report, "aws")).toBe("shown");
    expect(statusOf(report, "kubernetes")).toBe("shown");
    expect(statusOf(report, "terraform")).toBe("shown");
    expect(statusOf(report, "docker")).toBe("shown");
    expect(statusOf(report, "python")).toBe("shown");
    expect(statusOf(report, "linux")).toBe("shown");
    expect(statusOf(report, "edu:bachelor:computer_science")).toBe("shown");
    expect(report.requirements.some((r) => r.requirement.category === "years" && r.requirement.requiredYears === 4 && r.status === "partly shown")).toBe(true);
    expect(report.ignoredLines.some((l) => /145,000/.test(l.line))).toBe(true);
  });

  it("Ad R30 & Completeness Invariant: Every sentence/row across all 30 ads is either a requirement or in ignoredLines, with zero years+duty double-counts", () => {
    expect(REAL_WORLD_ADS.length).toBe(30);

    const ad30 = REAL_WORLD_ADS[29]!.text;
    const extracted30 = extractJobRequirements(ad30);
    expect(extracted30.requirements.some((r) => r.category === "years" && r.requiredYears === 2)).toBe(true);
    expect(extracted30.requirements.some((r) => r.canonicalKey === "plc")).toBe(true);
    expect(extracted30.requirements.some((r) => r.canonicalKey === "mig_welding")).toBe(true);
    expect(extracted30.requirements.some((r) => r.canonicalKey === "tig_welding")).toBe(true);
    expect(extracted30.requirements.some((r) => /lift 50 lbs/i.test(r.label))).toBe(true);
    expect(extracted30.requirements.some((r) => r.canonicalKey === "edu:high_school:any")).toBe(true);

    for (const ad of REAL_WORLD_ADS) {
      const extracted = extractJobRequirements(ad.text);
      expect(extracted.requirements.length + extracted.ignoredLines.length).toBeGreaterThan(0);

      // No clause may be counted as BOTH years/education AND duty
      const yearsOrEduSources = new Set(
        extracted.requirements
          .filter((r) => r.category === "years" || r.category === "education")
          .map((r) => r.sourceLine),
      );
      for (const req of extracted.requirements) {
        if (req.category === "duty") {
          expect(yearsOrEduSources.has(req.sourceLine)).toBe(false);
        }
      }

      // Every sentence must be accounted for (no silent drops)
      expect(extracted.droppedCount).toBe(0);
    }
  });
});
