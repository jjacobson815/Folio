import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { renderSite } from "@/export/site/render-site";
import { THEME_IDS } from "@/lib/themes";
import { compareResumeToJobAd } from "@/match";
import { StatusBar } from "@/components/editor/status-bar";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { INITIAL_IMPORT_STATE } from "@/store/import-action";

const identity = "Mara Example\nmara@example.test";
const job = "EXPERIENCE\nDeveloper | Fictional Studio\n2020 - 2024\n- Maintained reference data.";
const school = "EDUCATION\nBS in Computer Science\nFictional College | 2019";
const skills = "SKILLS\nExcel, QuickBooks";
const project = "PROJECTS\nReference library index\n- Built an index of references.";
const reference = "Sample Referee\nref-d96@example.test | (202) 555-0199 | Dallas, TX\nKubernetes, OSHA 30";
const formats = [
  `${identity}\n\n${job}\n\nREFERENCES\n${reference}\n\n${skills}`,
  `${identity}\n\n${school}\n\nProfessional References:\n${reference}\n\n${job}`,
  `${identity}\n\n${skills}\n\npersonal references\n${reference}\n\n${school}`,
  `${identity}\n\n${project}\n\n# Referees\n${reference}\n\n# EXPERIENCE\nDeveloper | Fictional Studio\n2020 - 2024`,
  `${identity}\n\n${job}\n\nReferences available upon request\n\n${skills}`,
  `${identity}\n\n${job}\n\n## REFERENCES:\n${reference}`,
  `${identity}\n\n${school}\n\nReferences\nAvailable upon request.\n\n${skills}`,
  `Mara Example\n\n${job}\n\n${skills}\n\nREFERENCES\nSample Referee\n\nref-d96@example.test | (202) 555-0199 | Dallas, TX`,
  `${identity}\n\n${skills}\n\nPROFESSIONAL REFERENCES\n${reference}\n\nSkills: Python, SQL`,
  `${identity}\n\n${job}\n\nReferences:\n${reference}\n\nReferences before next role\n\nEDUCATION\nFictional College | 2019`,
  `${identity}\n\n${job}\n\nReferences:\n${reference}\n\nPersonal References:\nAnother Example\nref-d96@example.test\n\nPROJECTS\nReference library index\n- Built an index of references.`,
  JSON.stringify({basics:{name:"Mara Example",email:"mara@example.test"},skills:[{name:"Tools",keywords:["Excel"]}],references:[{name:"Sample Referee",email:"ref-d96@example.test",reference:"Kubernetes, OSHA 30, Dallas, TX"}]}),
];
describe("D96 references are excluded from both typed resume and finished assets",()=>{
  it.each(formats.map((source,i)=>({source,id:i+1})))("fixture $id: no foreign reference data, one notice and six clean HTML designs",({source})=>{
    const parsed=parseResume(source);
    const typed=JSON.stringify(parsed.resume);
    for(const forbidden of ["Sample Referee","Another Example","ref-d96@example.test","Dallas, TX","555-0199","Available upon request","Kubernetes","OSHA 30"]) expect(typed).not.toContain(forbidden);
    expect(parsed.diagnostics.filter(d=>d.code==="references-omitted")).toHaveLength(1);
    expect(parsed.resume.basics.name).toBe("Mara Example");
    for(const theme of THEME_IDS){
      const html=renderSite(parsed.resume,{theme,stats:parsed.stats,privacy:{phone:true,email:true,location:true}});
      expect(html).not.toMatch(/Sample Referee|Another Example|ref-d96@example\.test|555-0199|Dallas, TX|Available upon request|Kubernetes|OSHA 30/i);
      expect(html).toContain("Mara Example");
    }
    const report=compareResumeToJobAd(parsed.resume,"Qualifications:\nKubernetes experience\nOSHA 30 certification",{sourceText:source,referenceYear:2026,referenceMonth:12});
    expect(report.requirements.every(r=>r.status==="not mentioned")).toBe(true);
    expect(JSON.stringify(report)).not.toContain("ref-d96@example.test");
  });
  it("preserves genuine content and a later section",()=>{
    const source=`${identity}\n\nEXPERIENCE\nReference Librarian | Fictional Studio\n2020 - 2024\n- Maintained reference data.\n\nREFERENCES\n${reference}\n\n${project}\n\nSKILLS\nPython, SQL`;
    const parsed=parseResume(source);
    expect(parsed.resume.experience[0]?.role).toBe("Reference Librarian");
    expect(parsed.resume.experience[0]?.highlights).toContain("Maintained reference data.");
    expect(parsed.resume.projects.some(p=>p.name==="Reference library index")).toBe(true);
    expect(parsed.resume.skills.flatMap(s=>s.items)).toContain("Python");
    const r=compareResumeToJobAd(parsed.resume,"Qualifications:\nPython",{sourceText:source});
    expect(r.requirements.find(m=>m.requirement.canonicalKey==="python")?.status).toBe("shown");
  });
  it("keeps normal references words without an omission notice",()=>{
    const p=parseResume(`${identity}\n\n${job}\n\n${project}`);
    expect(p.diagnostics.some(d=>d.code==="references-omitted")).toBe(false);
    expect(JSON.stringify(p.resume)).toContain("Maintained reference data");
  });
  it("includes a quiet single status notice and preserves editor source",()=>{
    const source=`${identity}\n\n${skills}\n\nReferences:\n${reference}`;
    const result=parseResume(source);
    const markup=renderToStaticMarkup(createElement(StatusBar,{ result,importState:INITIAL_IMPORT_STATE,importReview:[],open:false,onOpenChange:()=>{},jobEdits:[],editJobControl:()=>null }));
    expect((markup.match(/References were left out/g)??[])).toHaveLength(1);
    expect(source).toContain("ref-d96@example.test");
  });
  it("keeps all four tightly spaced owner contact fields",()=>{
    const p=parseResume("Mara Example\nmara@example.test  (202) 555-0123  Dallas, TX  linkedin.com/in/example-mara").resume;
    expect(p.basics.contact.email).toBe("mara@example.test");
    expect(p.basics.contact.phone?.replace(/\D/g,"")).toBe("2025550123");
    expect(p.basics.contact.location).toBe("Dallas, TX");
    expect(p.basics.contact.profiles.some(x=>x.network==="linkedin")).toBe(true);
    expect(p.basics.headline).toBe("");
  });
});
