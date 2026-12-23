import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

function work(line: string) {
  return parseResume(["Taylor Sample", "Experience", line, "• Completed daily assignments."].join("\n")).resume.experience[0];
}

describe("D15 non-tech dated work titles", () => {
  const examples: Array<[string, string]> = [
    ["Nurse", "General Hospital"], ["Cook", "Corner Diner"], ["Welder", "Steel Works"],
    ["Electrician", "Brightline Electric"], ["Plumber", "Harbor Plumbing"], ["Carpenter", "Cedar Building"],
    ["Cashier", "Neighborhood Market"], ["Barista", "Morning Coffee"], ["Server", "Sunny Restaurant"],
    ["Driver", "River Transit"], ["Mechanic", "Oak Auto"], ["Gardener", "Valley Gardens"],
    ["Custodian", "North Campus"], ["Receptionist", "Maple Clinic"], ["Bookkeeper", "Crest Accounting"],
    ["Dental Hygienist", "Oak Dental"], ["Medical Sonographer", "Lakeside Hospital"], ["Paramedic", "County EMS"],
    ["Chef", "Garden Bistro"], ["Machinist", "Precision Fabrication"], ["Baker", "Village Bakery"],
  ];
  it.each(examples)("preserves %s at %s", (role, company) => {
    expect(work(role + ", " + company + ", 2020–Present")).toMatchObject({ role, company });
  });
});

describe("D15 must-not-change work contexts", () => {
  const examples = [
    { line:"Acme Corp, Seattle, 2020–2022", role:"", company:"Acme Corp", location:"Seattle" },
    { line:"General Hospital, Boston, 2020–2022", role:"", company:"General Hospital", location:"Boston" },
    { line:"River Bank, London, 2020–2022", role:"", company:"River Bank", location:"London" },
    { line:"Senior Software Engineer, Developer Tools Inc., 2020–2022", role:"Senior Software Engineer", company:"Developer Tools Inc." },
    { line:"Acme Engineer Company, Senior Software Engineer, 2020–2022", role:"Senior Software Engineer", company:"Acme Engineer Company" },
    { line:"Project Manager, Example Systems, 2020–2022", role:"Project Manager", company:"Example Systems" },
    { line:"Data Analyst | Example Analytics | 2020–2022", role:"Data Analyst", company:"Example Analytics" },
    { line:"Software Engineer at Example Group | 2020–2022", role:"Software Engineer", company:"Example Group" },
    { line:"Senior Designer | Example Studio | 2020–2022", role:"Senior Designer", company:"Example Studio" },
    { line:"Acme, LLC, 2020–2022", role:"", company:"Acme, LLC" },
    { line:"Server Systems Inc., Developer, 2020–2022", role:"Developer", company:"Server Systems Inc." },
    { line:"Software Engineer, Server Solutions, 2020–2022", role:"Software Engineer", company:"Server Solutions" },
  ];
  it.each(examples)("preserves $line", ({line,role,company,location}) => {
    expect(work(line)).toMatchObject({role,company,...(location ? {location} : {})});
  });
});

it("keeps a multi-credential inline list under education as separate certifications, not schools", () => {
  const r = parseResume([
    "Taylor Sample", "EDUCATION & CREDENTIALS",
    "Bachelor of Science | Example State University | 2018",
    "Certifications: PMP, TOGAF 10, CISSP, ITIL v4, AWS Certified Solutions Architect, Azure Solutions Architect Expert, CKA, CKAD",
    "Skills: SQL, documentation",
  ].join("\n")).resume;
  expect(r.education).toHaveLength(1);
  expect(r.education[0]?.institution).toBe("Example State University");
  expect(r.certifications.map(c => c.name)).toEqual([
    "PMP","TOGAF 10","CISSP","ITIL v4","AWS Certified Solutions Architect","Azure Solutions Architect Expert","CKA","CKAD",
  ]);
});

it("preserves a single certification with explicit issuer", () => {
  const r = parseResume("Taylor Sample\nEducation\nExample University | 2019\nCertifications: PMP, Project Management Institute").resume;
  expect(r.certifications).toHaveLength(1);
  expect(r.certifications[0]).toMatchObject({ name: "PMP", issuer: "Project Management Institute" });
});