import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import fixtures from "./d120-fixtures.json";

describe("D120C employer, city, state, occupation",()=>{
  it.each(["01-cashier","02-waiter","07-delivery","08-cdl"])("%s keeps the role, employer, region, dates and duties",id=>{
    const f=fixtures.find(x=>x.id===id)!;
    const expected=f.expected.jobs[0]!;
    const result=parseResume(f.source).resume.experience;
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({role:expected.role,company:expected.company,location:expected.location,highlights:expected.content});
    expect(result[0]?.period?.start?.year).toBe(expected.start);
    expect(result[0]?.period?.end?.isPresent?"present":result[0]?.period?.end?.year).toBe(expected.end);
  });
  it.each([
    ["Cashier\nCorner Market, Dayton, OH","Cashier","Corner Market","Dayton, OH"],
    ["Cashier | Corner Market | Dayton, OH","Cashier","Corner Market","Dayton, OH"],
    ["Corner Market, Dayton, Ohio, Cashier","Cashier","Corner Market","Dayton, Ohio"],
    ["Corner Market | Dayton, OH, Cashier","Cashier","Corner Market","Dayton, OH"],
  ])("preserves independent location: %s",(header,role,company,location)=>{
    expect(parseResume("Mara Example\nExperience\n"+header+"\n2016 - 2017\n- Served customers.").resume.experience[0]).toMatchObject({role,company,location});
  });
});
