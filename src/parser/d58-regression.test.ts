import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const name = "# Riley Example\nRegistered Nurse\n";
describe("D58 compact credentials and nursing education", () => {
  it.each(["CERTIFICATIONS","## Certifications","LICENSES & CERTIFICATIONS"])("keeps consecutive standalone credentials under %s", heading => {
    const r = parseResume(name + "\n" + heading + "\nRN License Ohio\nBLS\nACLS\nCCRN\n\n## Education\nBSN, Kent State University, 2019\n","auto").resume;
    expect(r.certifications.map(c => c.name)).toEqual(["RN License Ohio","BLS","ACLS","CCRN"]);
    expect(r.extras).toEqual([]);
    expect(r.education.map(e => [e.degree,e.institution,e.field,e.period?.end?.year])).toEqual([["BSN","Kent State University",null,2019]]);
  });

  it("keeps a short indented credential separate from the preceding license", () => {
    const r = parseResume(name + "\n## Certifications\nRN License Ohio\n  BLS\n  ACLS\n","auto").resume;
    expect(r.certifications.map(c => c.name)).toEqual(["RN License Ohio","BLS","ACLS"]);
  });

  it.each(["BSN","ADN","MSN","DNP"])("splits %s from a university and graduation year", degree => {
    const r = parseResume(name + "\n## Education\n" + degree + ", Kent State University, 2019\n","auto").resume;
    expect(r.education.map(e => [e.degree,e.institution,e.field,e.period?.end?.year])).toEqual([[degree,"Kent State University",null,2019]]);
  });

  it("keeps a known code separated by a blank line, but leaves a real subsequent custom heading alone", () => {
    const r = parseResume(name + "\n## Certifications\nRN License Ohio\n\nBLS\n\nOTHER\nCommunity event volunteer\n","auto").resume;
    expect(r.certifications.map(c => c.name)).toEqual(["RN License Ohio","BLS"]);
    expect(r.extras.map(e => e.title)).toEqual(["Other"]);
  });

  it("keeps a short unrecognized written credential in context without inventing an issuer", () => {
    const r = parseResume(name + "\n## Certifications\nRN License Ohio\nXYZ\n\n## Awards\nService Award\n","auto").resume;
    expect(r.certifications.map(c => [c.name,c.issuer])).toEqual([["RN License Ohio",null],["XYZ",null]]);
    expect(r.awards.map(a => a.title)).toEqual(["Service Award"]);
  });

  it("preserves explicit custom sections and hard-wrapped credential names", () => {
    const r = parseResume(name + "\n## Certifications\nCertified Advanced Practice\n  nurse credential\n\nVOLUNTEERING\nCommunity food bank\n","auto").resume;
    expect(r.certifications.map(c => c.name)).toEqual(["Certified Advanced Practice nurse credential"]);
    expect(r.extras.map(e => e.title)).toEqual(["Volunteering"]);
  });
});

describe("D58 column skill labels and levels", () => {
  const skills = (rows: string) => parseResume("# Riley Example\nSoftware Developer\n\n## Skills\n" + rows,"auto").resume.skills;
  it("keeps row labels as categories, not skills", () => {
    const result = skills("Languages:    Python    Java    TypeScript\nDatabases:    PostgreSQL    SQL Server    Redis");
    expect(result.map(g => [g.category,g.items])).toEqual([
      ["Languages",["Python","Java","TypeScript"]],
      ["Databases",["PostgreSQL","SQL Server","Redis"]],
    ]);
  });
  it("ignores separate levels and experience duration cells", () => {
    const result = skills("Python    Expert    8 years\nTypeScript    Advanced    3+ yrs\nReact    Intermediate    2 years");
    expect(result.flatMap(g => g.items)).toEqual(["Python","TypeScript","React"]);
  });
  it("retains real multiword technologies and separate row labels", () => {
    const result = skills("Frameworks:    React Native    ASP.NET Core    Node.js\nDatabases:    SQL Server    PostgreSQL    Redis");
    expect(result.flatMap(g => g.items)).toEqual(["React Native","ASP.NET","Node.js","SQL Server","PostgreSQL","Redis"]);
  });
  it("handles a two-column row when a heading or an explicit level identifies the layout", () => {
    expect(skills("Languages:    Python")).toMatchObject([{ category: "Languages", items: ["Python"] }]);
    expect(skills("Python    Expert\nTypeScript    8 years").flatMap(g => g.items)).toEqual(["Python","TypeScript"]);
  });
  it("handles a label and first value sharing the first grid cell", () => {
    expect(skills("Languages: Python    Java    Go").map(g => [g.category,g.items]))
      .toEqual([["Languages",["Python","Java","Go"]]]);
  });
  it("does not discard unlabelled ordinary grid values", () => {
    const result = skills("Python    Java    Go");
    expect(result.flatMap(g => g.items)).toEqual(["Python","Java","Go"]);
  });
});
