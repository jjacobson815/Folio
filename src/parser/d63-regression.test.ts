import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
describe("D63 comma-separated known credentials", () => {
  const read=(body:string) => parseResume("# Fictional Person\n\n"+body,"auto").resume;
  it.each(["CERTIFICATIONS","## Certifications","LICENSES & CERTIFICATIONS"])("PMP and CSM each survive in %s",heading=>{
    expect(read(heading+"\nPMP, CSM\n").certifications.map(c=>[c.name,c.issuer])).toEqual([["PMP","Project Management Institute"],["CSM","Scrum Alliance"]]);
  });
  it("keeps both nursing certificates",()=>{
    expect(read("CERTIFICATIONS\nBLS, ACLS\n").certifications.map(c=>c.name)).toEqual(["BLS","ACLS"]);
  });
  it("preserves full and abbreviated issuers",()=>{
    expect(read("CERTIFICATIONS\nBLS, American Heart Association\nBLS, AHA\nPMP, Project Management Institute\n").certifications.map(c=>[c.name,c.issuer])).toEqual([["BLS","American Heart Association"],["BLS","AHA"],["PMP","Project Management Institute"]]);
  });
  it("does not swallow a custom heading",()=>{
    const r=read("CERTIFICATIONS\nPMP, CSM\n\nARTS, MUSIC\nChoir\n");
    expect(r.certifications.map(c=>c.name)).toEqual(["PMP","CSM"]);
    expect(r.extras[0]?.title.toUpperCase()).toBe("ARTS, MUSIC");
  });
});
