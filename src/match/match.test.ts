import { describe, expect, it } from "vitest";
import type { Resume } from "@/parser/types";
import { compareResumeToJobAd, JOB_AD_MATCH_ENABLED, type MatchReport } from "./index";

const REF_YEAR = 2026;

function makeResume(partial: Partial<Resume> & { name: string; headline: string }): Resume {
  return {
    basics: {
      name: partial.name,
      headline: partial.headline,
      availability: null,
      summary: partial.basics?.summary ?? [],
      contact: {
        email: `${partial.name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
        phone: "555-0100",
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

// 10 invented résumés (example.com emails, 555-01xx phones, invented names)
const RESUMES = {
  nurseMedSurg: makeResume({
    name: "Hannah Morales",
    headline: "Registered Nurse (RN) — Medical-Surgical & Telemetry",
    basics: {
      name: "Hannah Morales",
      headline: "Registered Nurse (RN) — Medical-Surgical & Telemetry",
      availability: null,
      summary: ["Registered Nurse with 5 years of acute hospital care, Epic EHR charting, and IV therapy."],
      contact: { email: "hannah.morales@example.com", phone: "555-0101", location: "Dayton, OH", website: null, profiles: [] },
    },
    experience: [
      {
        id: "e1",
        role: "Registered Nurse",
        company: "Riverbend General Hospital",
        location: "Dayton, OH",
        employmentType: "Full-time",
        period: period(2021, "present"),
        url: null,
        summary: "Manage 5-patient telemetry assignments and coordinate discharge planning.",
        highlights: [
          "Administered medications, started IVs, and performed daily patient assessments and wound care.",
          "Documented patient charts in Epic EHR under strict HIPAA compliance.",
        ],
        technologies: ["Epic EHR"],
      },
    ],
    skills: [{ id: "s1", category: "Clinical", inferred: false, items: ["IV therapy", "Telemetry", "Wound care", "HIPAA", "Medication administration"] }],
    education: [{ id: "ed1", institution: "Ohio Valley University", degree: "BSN", field: "Nursing", location: null, period: period(2017, 2021), score: null, details: [] }],
    certifications: [
      { id: "c1", name: "Registered Nurse (RN) License", issuer: "State Board of Nursing", date: null, url: null },
      { id: "c2", name: "Basic Life Support (BLS)", issuer: "AHA", date: null, url: null },
    ],
  }),

  nurseLpn: makeResume({
    name: "Caleb Osei",
    headline: "Licensed Practical Nurse (LPN)",
    experience: [
      {
        id: "e1",
        role: "Clinic LPN",
        company: "Maple Street Family Clinic",
        location: "Toledo, OH",
        employmentType: "Full-time",
        period: period(2024, "present"),
        url: null,
        summary: null,
        highlights: [
          "Recorded patient vitals and charted clinical notes in Cerner.",
          "Assisted physicians with triage and immunizations.",
        ],
        technologies: ["Cerner"],
      },
    ],
    skills: [{ id: "s1", category: "Clinical", inferred: false, items: ["Cerner", "Patient triage", "HIPAA"] }],
    education: [{ id: "ed1", institution: "Lakeside Community College", degree: "ADN", field: "Nursing", location: null, period: period(2022, 2024), score: null, details: [] }],
    certifications: [
      { id: "c1", name: "LPN License", issuer: "State Board", date: null, url: null },
      { id: "c2", name: "CPR/First Aid", issuer: "Red Cross", date: null, url: null },
    ],
  }),

  electrician: makeResume({
    name: "Travis Kowalski",
    headline: "Commercial Journeyman Electrician",
    experience: [
      {
        id: "e1",
        role: "Journeyman Electrician",
        company: "Summit Industrial Electric",
        location: "Akron, OH",
        employmentType: "Full-time",
        period: period(2020, "present"),
        url: null,
        summary: null,
        highlights: [
          "Installed and bent EMT conduit and pulled 480V feeders per National Electrical Code (NEC).",
          "Read electrical schematics and blueprints to troubleshoot motor control panels with a multimeter.",
          "Followed lockout/tagout (LOTO) safety procedures on every commercial jobsite.",
        ],
        technologies: [],
      },
    ],
    skills: [{ id: "s1", category: "Trade Skills", inferred: false, items: ["NEC", "Conduit bending", "Blueprint reading", "Multimeter", "LOTO"] }],
    education: [{ id: "ed1", institution: "IBEW Apprenticeship", degree: "High School Diploma", field: null, location: null, period: period(2016, 2020), score: null, details: [] }],
    certifications: [
      { id: "c1", name: "Journeyman Electrician License", issuer: "State Licensing Board", date: null, url: null },
      { id: "c2", name: "OSHA-10 Construction", issuer: "OSHA", date: null, url: null },
    ],
  }),

  hvacTech: makeResume({
    name: "Hector Delgado",
    headline: "Commercial HVAC Service Technician",
    experience: [
      {
        id: "e1",
        role: "HVAC Technician",
        company: "Northstar Mechanical",
        location: "Cincinnati, OH",
        employmentType: "Full-time",
        period: period(2022, "present"),
        url: null,
        summary: null,
        highlights: [
          "Diagnosed and repaired commercial rooftop units (RTUs), chillers, and heat pumps.",
          "Performed brazing on copper piping and refrigerant recovery using manifold gauges.",
          "Completed seasonal preventive maintenance checklists across 40 client buildings.",
        ],
        technologies: [],
      },
    ],
    skills: [{ id: "s1", category: "HVAC", inferred: false, items: ["HVAC", "Brazing", "Refrigerant recovery", "Preventive maintenance", "Wiring diagrams"] }],
    education: [{ id: "ed1", institution: "Midwest Trade Institute", degree: "Associate Degree", field: "HVAC Technology", location: null, period: period(2020, 2022), score: null, details: [] }],
    certifications: [
      { id: "c1", name: "EPA 608 Universal", issuer: "EPA", date: null, url: null },
      { id: "c2", name: "OSHA 10", issuer: "OSHA", date: null, url: null },
      { id: "c3", name: "NATE Certification", issuer: "NATE", date: null, url: null },
    ],
  }),

  officeAccountant: makeResume({
    name: "Miriam Park",
    headline: "Staff Accountant — AP/AR & Month-End Close",
    experience: [
      {
        id: "e1",
        role: "Staff Accountant",
        company: "Cedar Ridge Manufacturing",
        location: "Cleveland, OH",
        employmentType: "Full-time",
        period: period(2019, "present"),
        url: null,
        summary: null,
        highlights: [
          "Managed accounts payable and accounts receivable invoicing in QuickBooks Online.",
          "Completed monthly bank reconciliation and general ledger close under GAAP.",
          "Built pivot tables and VLOOKUP reports in Microsoft Excel and processed biweekly payroll in ADP.",
        ],
        technologies: ["QuickBooks Online", "Microsoft Excel", "ADP"],
      },
    ],
    skills: [{ id: "s1", category: "Accounting", inferred: false, items: ["QuickBooks Online", "Microsoft Excel", "AP/AR", "Bank reconciliation", "GAAP", "ADP"] }],
    education: [{ id: "ed1", institution: "State University", degree: "Bachelor of Science", field: "Accounting", location: null, period: period(2015, 2019), score: null, details: [] }],
    certifications: [],
  }),

  officeAdmin: makeResume({
    name: "Brenda Keller",
    headline: "Office Coordinator & Administrative Assistant",
    experience: [
      {
        id: "e1",
        role: "Office Coordinator",
        company: "Oakwood Dental Group",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2023, "present"),
        url: null,
        summary: null,
        highlights: [
          "Coordinated executive scheduling, calendar management, and vendor invoicing.",
          "Prepared correspondence and reports using Microsoft Office 365.",
        ],
        technologies: ["Microsoft 365"],
      },
    ],
    skills: [{ id: "s1", category: "Office", inferred: false, items: ["Microsoft 365", "Calendar management", "Invoicing"] }],
    education: [{ id: "ed1", institution: "Central Tech College", degree: "Associate Degree", field: "Business Administration", location: null, period: period(2021, 2023), score: null, details: [] }],
    certifications: [],
  }),

  teacherSped: makeResume({
    name: "Teresa Alvarado",
    headline: "Special Education Teacher (K-8)",
    experience: [
      {
        id: "e1",
        role: "Intervention Specialist",
        company: "Brookside Elementary School",
        location: "Columbus, OH",
        employmentType: "Full-time",
        period: period(2020, "present"),
        url: null,
        summary: null,
        highlights: [
          "Developed individualized lesson plans and managed IEP and 504 Plan documentation for 24 students.",
          "Applied differentiated instruction and classroom management strategies with Google Classroom.",
        ],
        technologies: ["Google Classroom"],
      },
    ],
    skills: [{ id: "s1", category: "Teaching", inferred: false, items: ["Special Education", "IEP", "Differentiated instruction", "Classroom management", "Google Classroom", "Lesson planning"] }],
    education: [{ id: "ed1", institution: "Ohio State College of Education", degree: "M.Ed.", field: "Special Education", location: null, period: period(2018, 2020), score: null, details: [] }],
    certifications: [{ id: "c1", name: "State Teaching License (K-12 Intervention Specialist)", issuer: "Department of Education", date: null, url: null }],
  }),

  devNodeReact: makeResume({
    name: "Devon Brooks",
    headline: "Full-Stack TypeScript & NodeJS Engineer",
    experience: [
      {
        id: "e1",
        role: "Software Engineer",
        company: "Harborline Software",
        location: "Remote",
        employmentType: "Full-time",
        period: period(2021, "present"),
        url: null,
        summary: null,
        highlights: [
          "Built REST APIs with NodeJS, TypeScript, and PostgreSQL packaged in Docker.",
          "Developed accessible React dashboards and automated Vitest test suites.",
        ],
        technologies: ["TypeScript", "JavaScript", "NodeJS", "React", "PostgreSQL", "Docker", "Vitest"],
      },
    ],
    skills: [{ id: "s1", category: "Stack", inferred: false, items: ["TypeScript", "JavaScript", "NodeJS", "React", "PostgreSQL", "Docker", "REST APIs", "Git"] }],
    education: [{ id: "ed1", institution: "Great Lakes University", degree: "Bachelor of Science", field: "Computer Science", location: null, period: period(2017, 2021), score: null, details: [] }],
    certifications: [],
  }),

  devJavaSpring: makeResume({
    name: "Priya Nair",
    headline: "Backend Java & Spring Boot Developer",
    experience: [
      {
        id: "e1",
        role: "Backend Engineer",
        company: "Northwind Financial Systems",
        location: "Remote",
        employmentType: "Full-time",
        period: period(2022, "present"),
        url: null,
        summary: null,
        highlights: [
          "Engineered payment microservices using Java 17, Spring Boot, and SQL Server.",
          "Maintained GitHub Actions CI/CD pipelines and Git release workflows.",
        ],
        technologies: ["Java 17", "Spring Boot", "SQL Server", "Git", "CI/CD"],
      },
    ],
    skills: [{ id: "s1", category: "Backend", inferred: false, items: ["Java", "Spring Boot", "SQL Server", "Git", "CI/CD"] }],
    education: [{ id: "ed1", institution: "Midwest Tech", degree: "Bachelor of Science", field: "Software Engineering", location: null, period: period(2018, 2022), score: null, details: [] }],
    certifications: [],
  }),

  devEmbeddedC: makeResume({
    name: "Kenji Watanabe",
    headline: "Embedded Firmware Engineer (C / C++ / RTOS)",
    experience: [
      {
        id: "e1",
        role: "Firmware Engineer",
        company: "SignalWorks Hardware",
        location: "Detroit, MI",
        employmentType: "Full-time",
        period: period(2023, "present"),
        url: null,
        summary: null,
        highlights: [
          "Wrote low-level embedded C and C++ sensor drivers for FreeRTOS and Embedded Linux.",
          "Debugged hardware interrupts and managed Git firmware branches.",
        ],
        technologies: ["C", "C++", "FreeRTOS", "Embedded Linux", "Git"],
      },
    ],
    skills: [{ id: "s1", category: "Firmware", inferred: false, items: ["C", "C++", "FreeRTOS", "Linux", "Git"] }],
    education: [{ id: "ed1", institution: "Michigan Engineering College", degree: "Bachelor of Science", field: "Electrical Engineering", location: null, period: period(2019, 2023), score: null, details: [] }],
    certifications: [],
  }),
};

function statusOf(report: MatchReport, canonicalKey: string) {
  return report.requirements.find((r) => r.requirement.canonicalKey === canonicalKey)?.status;
}

function hasKey(report: MatchReport, canonicalKey: string) {
  return report.requirements.some((r) => r.requirement.canonicalKey === canonicalKey);
}

describe("NEON-11 résumé-to-job-ad comparison", () => {
  it("is switched on, as approved", () => {
    expect(JOB_AD_MATCH_ENABLED).toBe(true);
  });

  // 1. ICU Registered Nurse vs nurseMedSurg
  it("Ad 1: ICU RN matches RN/BSN/BLS/Epic/years, BLS does not stand in for ACLS, PALS not mentioned", () => {
    const ad = `
Requirements:
- Active RN license in good standing
- BSN required
- 3+ years of nursing experience
- Current BLS and ACLS certification
- PALS certification preferred
- Experience with Epic EHR documentation
`;
    const report = compareResumeToJobAd(RESUMES.nurseMedSurg, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "rn_license")).toBe("shown");
    expect(statusOf(report, "edu:bachelor:nursing")).toBe("shown");
    expect(statusOf(report, "bls_cert")).toBe("shown");
    expect(statusOf(report, "acls_cert")).toBe("not mentioned");
    expect(statusOf(report, "pals_cert")).toBe("not mentioned");
    expect(statusOf(report, "epic_ehr")).toBe("partly shown");
    expect(report.requirements.find((r) => r.requirement.category === "years")?.status).toBe("partly shown");
  });

  // 2. Clinic Nurse vs nurseLpn
  it("Ad 2: Clinic Nurse marks Cerner->Epic, ADN->BSN, CPR->BLS as partly shown for LPN", () => {
    const ad = `
Qualifications:
- LPN license required
- BSN preferred
- BLS certification
- Experience charting in Epic EHR
`;
    const report = compareResumeToJobAd(RESUMES.nurseLpn, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "lpn_license")).toBe("shown");
    expect(statusOf(report, "edu:bachelor:nursing")).toBe("partly shown");
    expect(statusOf(report, "bls_cert")).toBe("partly shown");
    expect(statusOf(report, "epic_ehr")).toBe("partly shown");
  });

  // 3. Commercial Electrician vs electrician
  it("Ad 3: Commercial Electrician matches NEC/Journeyman/blueprints, OSHA 30 partly shown via OSHA 10", () => {
    const ad = `
Requirements:
- Journeyman Electrician license
- OSHA 30 card
- Strong knowledge of NEC and blueprint reading
- Experience with conduit bending and PLC troubleshooting
`;
    const report = compareResumeToJobAd(RESUMES.electrician, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "journeyman_electrician")).toBe("shown");
    expect(statusOf(report, "osha_30")).toBe("partly shown");
    expect(statusOf(report, "nec_code")).toBe("shown");
    expect(statusOf(report, "blueprints")).toBe("shown");
    expect(statusOf(report, "conduit_bending")).toBe("shown");
    expect(statusOf(report, "plc")).toBe("not mentioned");
  });

  // 4. Commercial HVAC Tech vs hvacTech
  it("Ad 4: Commercial HVAC matches EPA Section 608 <-> EPA 608, brazing, refrigerant recovery", () => {
    const ad = `
Qualifications:
- EPA Section 608 Universal certification
- 2+ years of commercial HVAC experience
- Brazing and refrigerant recovery skills
- OSHA-30 preferred
- Master Electrician license is a plus
`;
    const report = compareResumeToJobAd(RESUMES.hvacTech, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "epa_608")).toBe("shown");
    expect(statusOf(report, "hvac")).toBe("shown");
    expect(statusOf(report, "brazing_soldering")).toBe("shown");
    expect(statusOf(report, "refrigerant")).toBe("shown");
    expect(statusOf(report, "osha_30")).toBe("partly shown");
    expect(statusOf(report, "master_electrician")).toBe("not mentioned");
  });

  // 5. Staff Accountant vs officeAccountant
  it("Ad 5: Staff Accountant matches MS Excel <-> Microsoft Excel, QuickBooks, AP/AR, CPA not mentioned", () => {
    const ad = `
Requirements:
- Bachelor's degree in Accounting
- 5+ years of accounting experience
- Proficiency in MS Excel and QuickBooks
- Accounts Payable and bank reconciliation experience
- CPA license preferred
`;
    const report = compareResumeToJobAd(RESUMES.officeAccountant, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "edu:bachelor:accounting")).toBe("shown");
    expect(statusOf(report, "excel")).toBe("shown");
    expect(statusOf(report, "quickbooks")).toBe("shown");
    expect(statusOf(report, "ap_ar")).toBe("shown");
    expect(statusOf(report, "reconciliation")).toBe("shown");
    expect(statusOf(report, "cpa_cert")).toBe("not mentioned");
  });

  // 6. Executive Assistant vs officeAdmin
  it("Ad 6: Office Coordinator matches Microsoft Office, marks Excel partly shown via Microsoft 365", () => {
    const ad = `
Qualifications:
- Microsoft Office proficiency
- Calendar management experience
- Microsoft Excel reporting
- Salesforce CRM experience
`;
    const report = compareResumeToJobAd(RESUMES.officeAdmin, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "ms_office")).toBe("shown");
    expect(statusOf(report, "calendar_scheduling")).toBe("shown");
    expect(statusOf(report, "excel")).toBe("partly shown");
    expect(statusOf(report, "salesforce")).toBe("not mentioned");
  });

  // 7. Special Education Teacher vs teacherSped
  it("Ad 7: Special Education Teacher matches license, IEP, Master's, Google Classroom; ESL not mentioned", () => {
    const ad = `
Requirements:
- Valid State Teaching License
- Master's degree in Special Education
- Experience writing IEPs and using Google Classroom
- ESL endorsement preferred
`;
    const report = compareResumeToJobAd(RESUMES.teacherSped, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "teaching_license")).toBe("shown");
    expect(statusOf(report, "edu:master:special_education")).toBe("shown");
    expect(statusOf(report, "iep")).toBe("shown");
    expect(statusOf(report, "google_classroom")).toBe("shown");
    expect(statusOf(report, "esl_tesol")).toBe("not mentioned");
  });

  // 8. Full-Stack Node.js Engineer vs devNodeReact
  it("Ad 8: Node.js matches NodeJS, Next.js partly shown via React, GraphQL not mentioned", () => {
    const ad = `
Qualifications:
- 3+ years of software development experience
- Node.js, TypeScript, and PostgreSQL
- Docker and REST APIs
- Next.js experience preferred
- GraphQL API design
`;
    const report = compareResumeToJobAd(RESUMES.devNodeReact, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "nodejs")).toBe("shown");
    expect(statusOf(report, "typescript")).toBe("shown");
    expect(statusOf(report, "postgresql")).toBe("shown");
    expect(statusOf(report, "docker")).toBe("shown");
    expect(statusOf(report, "rest_api")).toBe("shown");
    expect(statusOf(report, "nextjs")).toBe("partly shown");
    expect(statusOf(report, "graphql")).toBe("not mentioned");
  });

  // 9. TRAP 1: Java must NOT match JavaScript
  it("Ad 9 (Trap 1): Java requirement does NOT match a JavaScript/NodeJS résumé", () => {
    const ad = `
Requirements:
- Strong Java 17 experience
- Spring Boot microservices
`;
    const report = compareResumeToJobAd(RESUMES.devNodeReact, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "java")).toBe("not mentioned");
    expect(statusOf(report, "spring_boot")).toBe("not mentioned");
  });

  // 10. TRAP 2: JavaScript must NOT match Java
  it("Ad 10 (Trap 2): JavaScript requirement does NOT match a Java-only résumé", () => {
    const ad = `
Requirements:
- Strong JavaScript and React skills
- Node.js backend services
`;
    const report = compareResumeToJobAd(RESUMES.devJavaSpring, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "javascript")).toBe("not mentioned");
    expect(statusOf(report, "react")).toBe("not mentioned");
    expect(statusOf(report, "nodejs")).toBe("not mentioned");
  });

  // 11. Embedded C Firmware Engineer vs devEmbeddedC
  it("Ad 11: Embedded C matches standalone C, Linux, RTOS; Rust not mentioned", () => {
    const ad = `
Requirements:
- Embedded C programming and C++
- RTOS and Linux driver experience
- Rust is a plus
`;
    const report = compareResumeToJobAd(RESUMES.devEmbeddedC, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "c_lang")).toBe("shown");
    expect(statusOf(report, "cpp")).toBe("shown");
    expect(statusOf(report, "rtos")).toBe("shown");
    expect(statusOf(report, "linux")).toBe("shown");
    expect(statusOf(report, "rust")).toBe("not mentioned");
  });

  // 12. TRAP 3: C# / .NET must NOT match C or C++
  it("Ad 12 (Trap 3): C# and .NET do NOT match a C / C++ résumé", () => {
    const ad = `
Requirements:
- Proficient in C# and .NET 8
- Experience with Azure cloud services
`;
    const report = compareResumeToJobAd(RESUMES.devEmbeddedC, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "csharp")).toBe("not mentioned");
    expect(statusOf(report, "dotnet")).toBe("not mentioned");
    expect(statusOf(report, "azure")).toBe("not mentioned");
  });

  // 13. TRAP 4: C language must NOT match C++ or C# or JavaScript
  it("Ad 13 (Trap 4): C programming requirement does NOT match a JavaScript/TypeScript résumé", () => {
    const ad = `
Requirements:
- Systems programming in C and Linux
`;
    const report = compareResumeToJobAd(RESUMES.devNodeReact, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "c_lang")).toBe("not mentioned");
    expect(statusOf(report, "linux")).toBe("not mentioned");
  });

  // 14. TRAP 5: Non-programming "Class C", "A/C", "Vitamin C", "C-suite" must NOT trigger C language
  it("Ad 14 (Trap 5): Class C, A/C units, Vitamin C, and C-suite do NOT trigger C programming language", () => {
    const ad = `
Requirements:
- Valid Class C driver's license
- Maintain A/C units and rooftop HVAC systems
- Coordinate with C-suite leadership on facility upgrades
Benefits:
- Free Vitamin C smoothies in the breakroom
`;
    const report = compareResumeToJobAd(RESUMES.hvacTech, ad, { referenceYear: REF_YEAR });
    expect(hasKey(report, "c_lang")).toBe(false);
    expect(statusOf(report, "hvac")).toBe("shown");
  });

  // 15. TRAP 6: Negated skills ("No experience with Kubernetes needed")
  it("Ad 15 (Trap 6): Ignores negated skill clauses while keeping real requirements on the same line", () => {
    const ad = `
Requirements:
- Strong TypeScript and Docker experience; no experience with Kubernetes needed.
- No AWS experience required.
`;
    const report = compareResumeToJobAd(RESUMES.devNodeReact, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "typescript")).toBe("shown");
    expect(statusOf(report, "docker")).toBe("shown");
    expect(hasKey(report, "kubernetes")).toBe(false);
    expect(hasKey(report, "aws")).toBe(false);
    expect(report.ignoredLines.filter((l) => l.reason === "negated").length).toBeGreaterThanOrEqual(2);
  });

  // 16. TRAP 7: Benefits section mentioning tools (Workday, Coursera, Salesforce)
  it("Ad 16 (Trap 7): Ignores tools mentioned inside a Benefits section", () => {
    const ad = `
Requirements:
- Active Registered Nurse license
- Current BLS certification

Benefits:
- Manage your 401(k) and PTO in Workday self-service portal
- Free Coursera and LinkedIn Learning subscriptions
- Employee perks tracked via Salesforce community hub
`;
    const report = compareResumeToJobAd(RESUMES.nurseMedSurg, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "rn_license")).toBe("shown");
    expect(statusOf(report, "bls_cert")).toBe("shown");
    expect(hasKey(report, "workday")).toBe(false);
    expect(hasKey(report, "salesforce")).toBe(false);
    expect(report.ignoredLines.some((l) => l.reason === "benefits")).toBe(true);
  });

  // 17. TRAP 8: Negated degree and "we will train you on X"
  it("Ad 17 (Trap 8): Ignores 'no degree required' and 'we will train you on SAP and QuickBooks'", () => {
    const ad = `
Qualifications:
- Microsoft 365 and calendar management
- No degree required
- We will train you on SAP and QuickBooks
`;
    const report = compareResumeToJobAd(RESUMES.officeAdmin, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "ms_office")).toBe("shown");
    expect(statusOf(report, "calendar_scheduling")).toBe("shown");
    expect(hasKey(report, "sap")).toBe(false);
    expect(hasKey(report, "quickbooks")).toBe(false);
    expect(report.requirements.some((r) => r.requirement.category === "education")).toBe(false);
  });

  // 18. TRAP 9: Negated CDL and EEO boilerplate
  it("Ad 18 (Trap 9): Ignores 'no CDL required' and Equal Opportunity Employer boilerplate", () => {
    const ad = `
Requirements:
- EPA 608 certification
- No CDL required for this shop role

Equal Opportunity Employer:
- We are an Equal Opportunity Employer without regard to race, gender identity, or veteran status.
- Drug-free workplace and background check required.
`;
    const report = compareResumeToJobAd(RESUMES.hvacTech, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "epa_608")).toBe("shown");
    expect(hasKey(report, "cdl_general")).toBe(false);
    expect(hasKey(report, "cdl_a")).toBe(false);
    expect(report.ignoredLines.some((l) => l.reason === "boilerplate")).toBe(true);
  });

  // 19. TRAP 10: Inline benefits sentence outside a Benefits heading
  it("Ad 19 (Trap 10): Ignores inline benefits/compensation lines mentioning tools or pay per year", () => {
    const ad = `
Requirements:
- Java and Spring Boot backend development
- We offer competitive salary of $120,000 per year, 401(k), health insurance, and Workday self-service.
`;
    const report = compareResumeToJobAd(RESUMES.devJavaSpring, ad, { referenceYear: REF_YEAR });
    expect(statusOf(report, "java")).toBe("shown");
    expect(statusOf(report, "spring_boot")).toBe("shown");
    expect(hasKey(report, "workday")).toBe(false);
    expect(report.requirements.some((r) => r.requirement.category === "years")).toBe(false);
  });

  // 20. Duty extraction and exact-line evidence verification
  it("Ad 20: Matches concrete duties against résumé highlights and never outputs 'missing' or scores", () => {
    const ad = `
Responsibilities:
- Develop individualized lesson plans and manage IEP documentation for students
- Coach varsity robotics and teach AP Calculus
`;
    const report = compareResumeToJobAd(RESUMES.teacherSped, ad, { referenceYear: REF_YEAR });
    const duties = report.requirements.filter((r) => r.requirement.category === "duty");
    expect(duties.length).toBe(2);

    const iepDuty = duties.find((d) => /lesson plans/i.test(d.requirement.label));
    const roboticsDuty = duties.find((d) => /robotics/i.test(d.requirement.label));
    expect(iepDuty?.status).toBe("partly shown");
    expect(iepDuty?.evidence.length).toBeGreaterThan(0);
    expect(iepDuty?.evidence[0]?.line).toContain("individualized lesson plans");
    expect(roboticsDuty?.status).toBe("not mentioned");
    expect(roboticsDuty?.evidence).toEqual([]);

    // Invariants: never say "missing", every shown/partly shown has exact evidence
    for (const item of report.requirements) {
      expect(item.status).not.toBe("missing");
      if (item.status === "shown" || item.status === "partly shown") {
        expect(item.evidence.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not count years in another line of work", () => {
    const ad = "Requirements:\n- 3+ years of nursing experience";
    const status = (resume: Resume) => compareResumeToJobAd(resume, ad, { referenceYear: REF_YEAR }).requirements.find((r) => r.requirement.category === "years");
    expect(status(RESUMES.nurseMedSurg)?.status).toBe("partly shown");
    expect(status(RESUMES.electrician)?.status).toBe("not mentioned");
    expect(status(RESUMES.electrician)?.note).toContain("none of them in jobs that mention nursing");
  });

  it("counts a current job only up to the current month", () => {
    const ad = "Requirements:\n- 3+ years of experience";
    const check = (referenceMonth: number) => compareResumeToJobAd(RESUMES.nurseLpn, ad, { referenceYear: REF_YEAR, referenceMonth }).requirements[0]?.status;
    expect(check(12)).toBe("shown");
    expect(check(2)).toBe("partly shown");
  });

  describe("ads written in passing", () => {
    const read = (ad: string) => compareResumeToJobAd(RESUMES.nurseLpn, ad, { referenceYear: REF_YEAR });
    const labels = (ad: string) => read(ad).requirements.map((r) => r.requirement.label);

    it("never turns something ruled out into a requirement", () => {
      for (const ad of ["Python and Docker. No Java please.", "Python and Docker. No Java.", "Python and Docker; please, no Java"]) {
        expect(labels(ad)).toContain("Python");
        expect(labels(ad)).not.toContain("Java");
      }
      expect(labels("No less than 3 years of nursing experience")).toEqual(["3+ years of nursing experience"]);
    });

    it("reads years written as words or as yrs", () => {
      expect(labels("Must have two years of nursing experience")).toEqual(["2+ years of nursing experience"]);
      expect(labels("5+ yrs.")).toEqual(["5+ years of experience"]);
      expect(labels("Must have two years on a line")).toEqual(["2+ years of line experience"]);
    });

    it("keeps a requirement that shares a line with pay or benefits", () => {
      expect(labels("Forklift certified, $22/hr, lift 50 lbs")).toEqual(expect.arrayContaining(["Lift 50 lbs"]));
      expect(labels("2 years of welding experience and we offer 401(k)")).toEqual(["2+ years of welding experience"]);
      expect(read("Front Desk | 20 hrs/wk | Greet visitors and answer a 6-line phone").requirements.map((r) => r.requirement.sourceLine)).toContain("Greet visitors and answer a 6-line phone");
    });

    it("finds something the résumé says even when the reader left it out", () => {
      const report = compareResumeToJobAd(RESUMES.electrician, "Must have BLS", { referenceYear: REF_YEAR, sourceText: "Certifications\nBLS" });
      expect(report.requirements[0]?.status).toBe("partly shown");
      expect(report.requirements[0]?.evidence[0]).toEqual({ section: "Résumé text", line: "BLS" });
    });

    it("keeps preferred items, years without the word experience, and one line per license", () => {
      expect(labels("CDL preferred but not required")).toEqual(["CDL License"]);
      expect(labels("2+ yrs B2B sales")).toEqual(["2+ years of B2B sales experience"]);
      expect(labels("CDL class A a plus")).toEqual(["CDL Class A"]);
      expect(labels("RN license. Epic experience a plus")).toContain("Epic EHR");
      expect(labels("An epic workplace")).not.toContain("Epic EHR");
    });
  });
});
