import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import fixtures from "./d120-fixtures.json";

describe("D120D independently observed ordinary occupations",()=>{
  it.each(fixtures.filter(f=>/^(04|16)-/.test(f.id)))("$id retains the expected role and employer",f=>{
    const expected=f.expected.jobs[0]!;
    const result=parseResume(f.source).resume.experience;
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({role:expected.role,company:expected.company});
    const job=result[0]!;
    if(f.id.startsWith("04-")) {
      expect(job.summary).toBe(expected.content.join(" "));
      expect(job.highlights).toEqual([]);
    } else expect(job.highlights).toEqual(expected.content);
    expect(result[0]?.period?.start?.year).toBe(expected.start);
    expect(result[0]?.period?.end?.isPresent?"present":result[0]?.period?.end?.year).toBe(expected.end);
  });
  it.each(["Cleaner Supply","Dog Groomer Solutions"])("does not interpret %s as an entire role",company=>{
    for(const header of [company+" | Cashier","Cashier | "+company]){
      expect(parseResume("Mara Example\nExperience\n"+header+"\n2016 - 2017\n- Served customers.").resume.experience[0]).toMatchObject({role:"Cashier",company});
    }
  });
});
