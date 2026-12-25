import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import fixtures from "./d120-fixtures.json";

describe("D120A dated work without a section heading", () => {
  it("recovers the two independently dated jobs and all attached bullets before inline Skills", () => {
    const f=fixtures.find(x=>x.id==="27-bus-driver")!;
    const result=parseResume(f.source).resume;
    expect(result.experience.map(j=>({role:j.role,company:j.company,highlights:j.highlights,start:j.period?.start?.year,end:j.period?.end?.isPresent?"present":j.period?.end?.year}))).toEqual([
      {role:"Bus Driver",company:"City Loop Transit",highlights:["Drove scheduled routes."],start:2017,end:2019},
      {role:"Bus Driver",company:"Hill Shuttle",highlights:["Checked vehicles before departures."],start:2021,end:"present"},
    ]);
    expect(result.basics.summary).toEqual([]);
    expect(result.skills.flatMap(g=>g.items)).toEqual(["Route planning","passenger assistance"]);
  });
  it("does not turn undated header prose and an unrelated bullet into a job",()=>{
    const resume=parseResume("Mara Example\nBus Driver\n\nInterested in local routes\n- Available on weekends and throughout school holidays.\n\nSkills: Route planning").resume;
    expect(resume.experience).toHaveLength(0);
    expect(JSON.stringify(resume)).toContain("Available on weekends and throughout school holidays.");
  });
});
