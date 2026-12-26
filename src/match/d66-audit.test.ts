import { describe, it, expect } from "vitest";
import { extractJobRequirements, compareResumeToJobAd } from "./index";
import { parseResume } from "@/parser";
import { ads, fictional } from "./d66-fixtures";
import { SAMPLES } from "@/lib/samples";
import { createHash } from "node:crypto";
const omitted = [
  [
    "ad-01",
    "Provide patient education"
  ],
  [
    "ad-03",
    "Work with families on care plans"
  ],
  [
    "ad-09",
    "Train apprentices"
  ],
  [
    "ad-11",
    "Customer service"
  ],
  [
    "ad-11",
    "Restock shelves"
  ],
  [
    "ad-11",
    "Handle returns"
  ],
  [
    "ad-12",
    "Inventory management"
  ],
  [
    "ad-12",
    "Scheduling"
  ],
  [
    "ad-13",
    "Rotate inventory and monitor expiration dates"
  ],
  [
    "ad-13",
    "Train new staff"
  ],
  [
    "ad-13",
    "Customer service"
  ],
  [
    "ad-13",
    "Order supplies"
  ],
  [
    "ad-14",
    "Customer service"
  ],
  [
    "ad-15",
    "Stock replenishment"
  ],
  [
    "ad-15",
    "Customer service"
  ],
  [
    "ad-15",
    "Work with store managers"
  ],
  [
    "ad-16",
    "Prepare correspondence"
  ],
  [
    "ad-18",
    "Process invoices"
  ],
  [
    "ad-18",
    "Reconcile statements"
  ],
  [
    "ad-19",
    "Schedule meetings"
  ],
  [
    "ad-20",
    "Schedule appointments"
  ],
  [
    "ad-20",
    "Insurance verification"
  ],
  [
    "ad-20",
    "Customer service"
  ],
  [
    "ad-23",
    "Supervise staff"
  ],
  [
    "ad-24",
    "Documentation"
  ],
  [
    "ad-24",
    "Work with classroom teachers"
  ],
  [
    "ad-25",
    "Facilitate workshops"
  ],
  [
    "ad-26",
    "Customer service"
  ],
  [
    "ad-26",
    "Load and unload packages"
  ],
  [
    "ad-27",
    "Complete pre-trip inspections"
  ],
  [
    "ad-27",
    "Secure freight"
  ],
  [
    "ad-28",
    "Complete vehicle safety inspections"
  ],
  [
    "ad-29",
    "Customer service"
  ],
  [
    "ad-30",
    "Complete safety checks"
  ],
  [
    "ad-30",
    "Inventory control"
  ],
  [
    "ad-30",
    "Load and unload trucks"
  ],
  [
    "ad-31",
    "Accessible interfaces"
  ],
  [
    "ad-33",
    "Automate deployment workflows"
  ],
  [
    "ad-35",
    "Document defects"
  ],
  [
    "ad-36",
    "Customer service"
  ],
  [
    "ad-36",
    "Handle reservations"
  ],
  [
    "ad-36",
    "Process payments"
  ],
  [
    "ad-37",
    "Customer service"
  ],
  [
    "ad-37",
    "Take food orders"
  ],
  [
    "ad-37",
    "Work with kitchen staff"
  ],
  [
    "ad-38",
    "Food safety certification"
  ],
  [
    "ad-38",
    "Inventory management"
  ],
  [
    "ad-38",
    "Train new team members"
  ],
  [
    "ad-39",
    "Coordinate vendors"
  ],
  [
    "ad-39",
    "Customer service"
  ],
  [
    "ad-40",
    "Train staff on safety procedures"
  ],
  [
    "ad-40",
    "Customer service"
  ]
] as const;
describe("combined requirements and responsibilities headings", () => {
 it.each(omitted)("%s: %s", (id, line) => {
   const result=extractJobRequirements(ads.find(a=>a.id===id)!.text);
   expect(result.requirements.some(r=>r.sourceLine===line)).toBe(true);
   expect(result.ignoredLines.some(r=>r.line===line)).toBe(false);
 });
 it.each(["Requirements & responsibilities","Responsibilities and requirements","Qualifications and duties","Duties & qualifications"])("reads %s without importing benefits", heading=>{
  const r=extractJobRequirements(`Local position
${heading}
- Customer service
- Train new staff
Benefits
- 401k
- Paid time off`);
  expect(r.requirements.map(x=>x.sourceLine)).toEqual(["Customer service","Train new staff"]);
  expect(r.ignoredLines.map(x=>x.reason)).toContain("benefits");
 });
});
it("keeps the application instruction out of all forty ads",()=>{
 for(const ad of ads){
   const r=extractJobRequirements(ad.text);
   expect(r.requirements.some(x=>x.sourceLine.startsWith("Apply with a résumé"))).toBe(false);
   expect(r.ignoredLines.some(x=>x.line.startsWith("Apply with a résumé"))).toBe(true);
 }
});
describe("specific years field phrasing",()=>{
 it.each([
 ["A minimum of 3 years of experience as an electrician is required.","electrician"],
 ["2 years of clinical experience with pediatric patients.","clinical and pediatric patients"],
 ["3 years of Java experience with AWS","Java"],
 ["3 years of Java or Kotlin experience with AWS","Java or Kotlin"],
 ["5 years of experience in nursing is preferred","nursing"],
 ["3 years of relevant experience in nursing","nursing"],
 ["4 years of React experience in a fast-paced environment","React"],
 ["3 years of retail experience with a proven track record","retail"],
 ["2 years of driving experience with a clean record","driving"],
 ["2 years of customer service experience in a similar role","customer service"],
 ["3+ years of nursing or caregiving experience in a hospital or clinic","nursing or caregiving"],
 ["5 years of software engineering experience with Java or Python","software engineering"],
 ["2 years of teaching experience with students with disabilities","teaching and students with disabilities"],
 ["3 years of nursing experience with older adults","nursing and older adults"],
 ["3 years of care experience with children or adults","care and children or care and adults"],

 ["3 years of experience in a similar role","similar role"],
 ])("%s retains the actual field",(ad,subject)=>{
  expect(extractJobRequirements(ad).requirements.find(r=>r.category==="years")?.yearsSubject).toBe(subject);
 });
 it("keeps requested skills separate from named software engineering years",()=>{
  const r=extractJobRequirements("5 years of software engineering experience with Java or Python");
  expect(r.requirements.some(x=>x.category==="skill"&&x.label==="Java")).toBe(true);
  expect(r.requirements.some(x=>x.category==="skill"&&x.label==="Python")).toBe(true);
 });
 it("does not treat adult clinical experience as pediatric experience",()=>{
  const source="# Fictional Nurse\n\n## Experience\n### Registered Nurse | Example Hospital | 2013–2025\n- Clinical experience in adult care.";
  const years=compareResumeToJobAd(parseResume(source,"auto").resume,"2 years of clinical experience with pediatric patients.",{sourceText:source,referenceYear:2026,referenceMonth:12}).requirements.find(r=>r.requirement.category==="years")!;
  expect(years.requirement.yearsSubject).toBe("clinical and pediatric patients");
  expect(years.status).not.toBe("shown");
  expect(years.note).not.toMatch(/About 13 years in jobs that mention/);
 });
});

it("preserves all 2662 previously reviewed comparison answers and expands only the missed requirements", () => {
 const profiles = [...SAMPLES.map(sample => ({ id: sample.id, source: sample.source })), ...fictional];
 const previous: unknown[] = [];
 let answers=0, newAnswers=0, repaired=0, listed=0;
 for (const ad of ads) {
   for (const profile of profiles) {
     const report=compareResumeToJobAd(parseResume(profile.source,"auto").resume,ad.text,{sourceText:profile.source,referenceYear:2026,referenceMonth:12});
     for (const match of report.requirements) {
       const req=match.requirement;
       answers++;
       if (match.status==="shown") listed++;
       if (omitted.some(([id,line])=>id===ad.id&&line===req.sourceLine)) {
         newAnswers++;
         expect(match.status).not.toBe("shown");
         continue;
       }
       if (req.category==="years"&&["ad-02","ad-08"].includes(ad.id)) { repaired++; continue; }
       previous.push([ad.id,profile.id,req.sourceLine,req.category,req.canonicalKey,match.status,match.evidence,match.note??null]);
     }
   }
 }
 expect(profiles).toHaveLength(11);
 expect(ads).toHaveLength(40);
 expect(answers).toBe(3256);
 expect(newAnswers).toBe(572);
 expect(repaired).toBe(22);
 expect(listed).toBe(207);
 expect(previous).toHaveLength(2662);
 // D71 corrects exactly two formerly Listed comparisons (Word/Excel and
 // Excel/PowerPoint versus a profile listing PowerPoint alone). Compared all
 // 2,662 rows: D72 additionally corrects 37 duration notes on the
 // text profile (9.2 -> 8.6 years: a single undated summer role was
 // credited seven months). The integrated D71 parser also corrects 63
 // evidence strings to put diploma before school. Compared every row:
 // no other status, source, evidence or note changes.
 // Uncategorised short skill lists are now quoted as "Skills: …" instead of
 // "Core Stack: …" in 29 evidence strings. Compared every row: nothing else changes.
 expect(createHash("sha256").update(JSON.stringify(previous)).digest("hex")).toBe("904518bcfc0c5aced5d8f80bc0ff6b92bf8018a1fc8dc6021573b5d1439d7cb5");
}, 30000);
