import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import fixtures from "./d120-fixtures.json";

describe("D120B narrowly recover misspelled work history",()=>{
  it("recovers the dated laborer job under WROK HISTORY",()=>{
    const f=fixtures.find(x=>x.id==="26-laborer")!;
    const result=parseResume(f.source).resume;
    expect(result.experience).toHaveLength(1);
    expect(result.experience[0]).toMatchObject({role:"Laborer",company:"Clover Warehouse",highlights:["Loaded pallets and cleaned aisles."]});
    expect(result.experience[0]?.period?.start?.year).toBe(2018);
    expect(result.experience[0]?.period?.end?.year).toBe(2021);
    expect(result.basics.summary).toEqual([]);
  });
  it("does not guess a work section from the typo without dated occupation evidence",()=>{
    const r=parseResume("Mara Example\nRésumé\n\nWrok History\nInterested in helping a local charity.\n\nSkills\nScheduling").resume;
    expect(r.experience).toHaveLength(0);
  });
});
