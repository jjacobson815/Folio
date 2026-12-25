import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { parseResume } from "./index";

const examples = [
  ["09", ["OSCP (Offensive Security Certified Professional)", "AWS Certified Security – Specialty"]],
  ["31", ["Registered Nurse (RN)", "ACLS", "BLS", "CCRN"]],
  ["33", ["Michigan Master Electrician License", "OSHA-30 Construction Safety", "NFPA 70E Arc Flash"]],
  ["34", ["EPA Section 608 Universal Certification", "NATE Commercial Air Conditioning", "Texas ACR Technician Registration"]],
  ["42", ["Commercial Driver's License Class A (Iowa)", "Tanker (N) & Doubles/Triples (T) Endorsements", "Clean MVR (Zero Preventable Accidents)", "Current DOT Medical Card"]],
] as const;

describe("D115 explicit credential lists preserve all source entries", () => {
  it.each(examples)("corpus %s", (id, names) => {
    const root = new URL("./corpus/", import.meta.url);
    const file = readdirSync(root).find(n=>n.startsWith(id+"-"))!;
    const certs = parseResume(readFileSync(new URL(file,root),"utf8")).resume.certifications;
    // Include issuer in the comparison: some parenthetical metadata is parsed separately.
    expect(certs).toHaveLength(names.length);
    for (let i=0;i<names.length;i++) {
      const actual = [certs[i]!.name,certs[i]!.issuer].filter(Boolean).join(" ").replace(/[()]/g,"");
      expect(actual).toContain(names[i]!.replace(/[()]/g,""));
    }
    if (id==="31") expect(certs[0]?.issuer).toBe("Ohio Board of Nursing (Active)");
  });

  it.each([
    ["PMP | Project Management Institute | 2024", "PMP", "Project Management Institute"],
    ["BLS | American Heart Association", "BLS", "American Heart Association"],
    ["AWS Certified Developer – Associate | Amazon Web Services", "AWS Certified Developer – Associate", "Amazon Web Services"],
  ])("retains a genuine single credential and issuer: %s", (line, name, issuer) => {
    const certs=parseResume("Mara Example\nCERTIFICATIONS\n"+line).resume.certifications;
    expect(certs).toHaveLength(1);
    expect(certs[0]).toMatchObject({name,issuer});
  });
});
