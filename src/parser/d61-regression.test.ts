import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const header = "# Riley Example\nRegistered Nurse\n\n";
describe("D61 uppercase certifications", () => {
  it.each(["CERTIFICATIONS", "## Certifications", "LICENSES & CERTIFICATIONS"])("keeps a standalone capitalised credential list under %s", heading => {
    const r = parseResume(header + heading + "\nBLS, ACLS, PALS\n\n## Education\nBSN, Fictional University, 2020","auto").resume;
    expect(r.certifications.map(c => c.name)).toEqual(["BLS","ACLS","PALS"]);
    expect(r.extras).toEqual([]);
    expect(r.education.map(e=>e.degree)).toEqual(["BSN"]);
  });
  it.each(["BLS (AHA)","BLS [AHA]"])("keeps brackets and numeric certificate codes on distinct lines (%s)", first => {
    const r = parseResume(header+"## Certifications\n"+first+"\nEMT\nOSHA 10\n","auto").resume;
    expect(r.certifications.map(c=>c.name)).toEqual([first,"EMT","OSHA 10"]);
    expect(r.extras).toEqual([]);
  });
  it("keeps a slash-separated uppercase credential line rather than a heading",()=>{
    const r=parseResume(header+"## Certifications\nCPR / AED\nBLS\n","auto").resume;
    expect(r.certifications.map(c=>c.name)).toEqual(["CPR / AED","BLS"]);
    expect(r.extras).toEqual([]);
  });
  it.each(["CLUBS","OTHER","GOALS","EVENTS"])("a known compact custom heading wins even without a blank line: %s", heading=>{
    const r=parseResume(header+"## Certifications\nBLS\n"+heading+"\nCommunity activity\n","auto").resume;
    expect(r.certifications.map(c=>c.name)).toEqual(["BLS"]);
    expect(r.extras).toHaveLength(1);
    expect(r.extras[0]!.title.toUpperCase()).toBe(heading);
    expect(r.extras[0]!.items).toContain("Community activity");
  });
  it("does not split a certificate from its written issuer",()=>{
    const r=parseResume(header+"## Certifications\nBLS, AHA\nPMP, Project Management Institute\n","auto").resume;
    expect(r.certifications.map(c=>[c.name,c.issuer])).toEqual([["BLS","AHA"],["PMP","Project Management Institute"]]);
  });
  it("keeps a genuine hard-wrapped certificate name",()=>{
    const r=parseResume(header+"## Certifications\nCertified Advanced Practice\n  nurse credential\n\nVOLUNTEERING\nCommunity food bank\n","auto").resume;
    expect(r.certifications.map(c=>c.name)).toEqual(["Certified Advanced Practice nurse credential"]);
    expect(r.extras.map(e=>e.title)).toEqual(["Volunteering"]);
  });
});

describe("D61 returned custom headings containing delimiters",()=>{
  it.each(["SKILLS / IT","TOOLS / IT","WORK / LIFE","ARTS, MUSIC"].flatMap(h=>["\n","\n\n"].map(g=>[h,g])))("retains %s after a credential, separator %j",(heading,gap)=>{
    const r=parseResume(header+"CERTIFICATIONS\nBLS"+gap+heading+"\nExcel, Word\n","auto").resume;
    expect(r.certifications.map(c=>c.name)).toEqual(["BLS"]);
    expect(r.extras).toHaveLength(1);
    expect(r.extras[0]!.title.toUpperCase()).toBe(heading);
    expect(r.extras[0]!.items).toContain("Excel, Word");
  });
});
