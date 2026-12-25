import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { renderSite } from "@/export/site/render-site";
import { THEME_IDS } from "@/lib/themes";
const identity="Mara Example\nmara@example.test";
const job = "EXPERIENCE\nCashier, Corner Shop\n2018 - 2020";
describe("D98 review: preserve entries and paired section headings",()=>{
  it.each(["Activities", "ACTIVITIES", "Activities:", "Volunteer Experience"])("keeps a non-separated job label %s in the job", (heading)=>{
    const source=identity+"\n\n"+job+"\n"+heading+"\n- Balanced cash drawers.\n\nCook, City Kitchen, 2016 - 2017\n- Prepared meals.";
    const p=parseResume(source).resume;
    expect(p.experience.map(e=>[e.role,e.company])).toEqual([["Cashier","Corner Shop"],["Cook","City Kitchen"]]);
    expect(p.experience[0]?.highlights).toContain("Balanced cash drawers.");
    expect(p.extras).toHaveLength(0);
  });
  it.each(["Activities","ACTIVITIES","Activities:"])("keeps non-separated school label %s in the school", (heading)=>{
    const source=identity+"\n\nEDUCATION\nBA Economics | Example College | 2020\n"+heading+"\n- Debating team.\n\nDiploma | Sample School | 2016";
    const p=parseResume(source).resume;
    expect(p.education.map(e=>e.institution)).toEqual(["Example College","Sample School"]);
    expect(JSON.stringify(p.education[0])).toContain("Debating team.");
    expect(p.extras).toHaveLength(0);
  });
  it.each(["Hobbies & Interests","Hobbies and Interests","Hobbies / Interests","VOLUNTEER & COMMUNITY SERVICE","Volunteer and Community Service","Volunteer / Community Service","Professional Memberships & Affiliations"])("keeps paired extra section %s",heading=>{
    const content=heading.toLowerCase().includes("volunteer")?"Tutor, Sample Library, 2015 - 2017":"Chess, hiking";
    const source=identity+"\n\n"+job+"\n\n"+heading+"\n"+content;
    const p=parseResume(source);
    expect(p.resume.experience).toHaveLength(1);
    expect(p.resume.extras).toHaveLength(1);
    expect(p.resume.extras[0]?.items).toEqual([content]);
    for(const theme of THEME_IDS)expect(renderSite(p.resume,{theme,stats:p.stats})).toContain(content);
  });
  it("keeps a paired extra heading following a reference section",()=>{
    const source=identity+"\n\n"+job+"\n\nREFERENCES\nSample Referee\nreference@example.test\n\nHobbies & Interests\nChess, hiking";
    const p=parseResume(source).resume;
    expect(p.extras[0]?.items).toEqual(["Chess, hiking"]);
    expect(JSON.stringify(p)).not.toContain("reference@example.test");
  });
});
