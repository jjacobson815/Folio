import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

// Synthetic employer names, including the four reported examples.
const employers = [
  "Baker Hughes", "Cook County", "Server Technology Inc", "Carpenter Technology",
  "Driver Logistics", "Nurse Staffing", "Teacher Supply", "Engineer Systems",
  "Manager Partners", "Lead Developer Systems", "Head Chef Foods", "Taylor Architect Studio",
  "Director Solutions", "Designer Depot", "Programmer Group", "Scientist Labs",
  "Analyst Services", "Technician Express", "Mechanic Supply", "Electrician Partners",
  "Plumber Group", "Welder Works", "Gardener Market", "Custodian Company",
  "Receptionist Network", "Bookkeeper Solutions", "Paralegal Resources", "Dispatcher Express",
  "Captain Logistics", "Surveyor Partners", "Pharmacist Supply", "Therapy Counselor Group",
  "Operator Equipment", "Auditor Association", "Interpreter Services", "Staff Supply",
  "Researcher Studios", "Writer Press", "Editor Media", "Founder Ventures",
] as const;

describe("D119 whole role beats an employer containing a role word", () => {
  it("uses forty distinct employers", () => expect(new Set(employers).size).toBe(40));
  for (const employer of employers) {
    for (const employerFirst of [true, false]) {
      it(`${employer} / Cashier (${employerFirst?"employer first":"title first"})`, () => {
        const lines = employerFirst ? [employer, "Cashier"] : ["Cashier", employer];
        const result = parseResume(["Mara Example","Experience",...lines,"2016 - 2017","- Served customers."].join("\n")).resume.experience;
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({role:"Cashier",company:employer,highlights:["Served customers."]});
      });
    }
  }
  it.each([
    ["Baker Hughes, Cashier, 2016 - 2017","Cashier","Baker Hughes"],
    ["Cashier, Baker Hughes, 2016 - 2017","Cashier","Baker Hughes"],
    ["Lead Developer Systems | Cook | 2016 - 2017","Cook","Lead Developer Systems"],
    ["Cook | Lead Developer Systems | 2016 - 2017","Cook","Lead Developer Systems"],
    ["Driver Logistics | Nurse | 2016 - 2017","Nurse","Driver Logistics"],
    ["Nurse | Driver Logistics | 2016 - 2017","Nurse","Driver Logistics"],
    ["Baker | Senior Software Engineer | 2016 - 2017","Senior Software Engineer","Baker"],
    ["Senior Software Engineer | Baker | 2016 - 2017","Senior Software Engineer","Baker"],
  ])("recognizes %s", (header,role,company) => {
    expect(parseResume("Mara Example\nExperience\n"+header+"\n- Completed assignments.").resume.experience[0]).toMatchObject({role,company});
  });
});
