import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { toIsoDate } from "./dates";
const id="Riley Example\nriley@example.com\n\nEXPERIENCE\n";
const range="2019 - 2021";
const bullet="\n- Organized weekly schedules for fictional customers.";
const one = (label: string,header: string,role: string,company: string) => ({label,source:header+bullet,expected:[[role,company]]});
const cases=[
one("01 compound separate employer","Software Engineer / Tech Lead\nNorthwind Robotics\n"+range,"Software Engineer / Tech Lead","Northwind Robotics"),
one("02 parenthetical shift","Registered Nurse (Evening Shift)\nMercy Clinic\n"+range,"Registered Nurse (Evening Shift)","Mercy Clinic"),
one("03 strong at wins","Developer / Team Lead at Harbor Corp | "+range,"Developer / Team Lead","Harbor Corp"),
one("04 colon specialty","Project Manager: Infrastructure Platform\nRiver Bank\n"+range,"Project Manager: Infrastructure Platform","River Bank"),
one("05 with duties","Store Manager with Scheduling Duties\nHill Foods\n"+range,"Store Manager with Scheduling Duties","Hill Foods"),
one("06 slash title alone","Clinical Manager / Operations Lead | "+range,"Clinical Manager / Operations Lead",""),
one("07 pipe compound","Pharmacist / Shift Supervisor | Contoso Pharmacy | "+range,"Pharmacist / Shift Supervisor","Contoso Pharmacy"),
one("08 dash specialty with employer","Engineer – Platform Infrastructure | Acme Bank | "+range,"Engineer – Platform Infrastructure","Acme Bank"),
one("09 dash organization with city","Data Analyst – River Bank | Boston, MA | "+range,"Data Analyst","River Bank"),
one("10 pipes","Manager | Green Clinic | "+range,"Manager","Green Clinic"),
one("11 employer first city","Bright School, Boston, MA\nAide\n"+range,"Aide","Bright School"),
one("12 caps school role","SCHOOL COUNSELOR\nBright School | "+range,"School Counselor","Bright School"),
one("13 caps training role","TRAINING COORDINATOR\nHarbor Corp | "+range,"Training Coordinator","Harbor Corp"),
one("14 caps experience role","EXPERIENCE DESIGNER\nRiver Studios | "+range,"Experience Designer","River Studios"),
one("15 caps education role","EDUCATION PROGRAM MANAGER\nBright School | "+range,"Education Program Manager","Bright School"),
{label:"16 no gap -ing header",source:"Sales Lead | Contoso Ltd | 2022 - Present"+bullet+"\nMarketing Assistant, Northwind Advertising Group\n2019 - 2021"+bullet,expected:[["Sales Lead","Contoso Ltd"],["Marketing Assistant","Northwind Advertising Group"]]},
{label:"17 no gap -ed header",source:"Charge Nurse | Mercy Clinic | 2022 - Present"+bullet+"\nRegistered Dietitian, Hill Hospital, Boston\n2019 - 2021"+bullet,expected:[["Charge Nurse","Mercy Clinic"],["Registered Dietitian","Hill Hospital"]]},
one("18 indented employer","Senior Analyst       "+range+"\n    Consulting and Advisory Services of North America LLC","Senior Analyst","Consulting and Advisory Services of North America LLC"),
one("19 comma location","Software Engineer, Contoso Corp, Boston, MA | "+range,"Software Engineer","Contoso Corp"),
one("20 strong @ employer","Warehouse Associate @ River Logistics | "+range,"Warehouse Associate","River Logistics"),
one("21 ambiguous parenthetical only","Nurse (Night Shift) | "+range,"Nurse (Night Shift)",""),
one("22 positive slash organization","Driver / Harbor Logistics\n"+range,"Driver","Harbor Logistics"),
one("23 positive parentheses organization","Driver (Harbor Logistics)\n"+range,"Driver","Harbor Logistics"),
one("24 reversed dash","River Bank – Data Analyst | Boston, MA | "+range,"Data Analyst","River Bank"),
{label:"25 wrapped bullet then date",source:"Engineer | River Systems | 2022 - Present\n- Managed several fictional accounts and\n  maintained complete handover notes.\nAnalyst | Harbor Corp | 2019 - 2021"+bullet,expected:[["Engineer","River Systems"],["Analyst","Harbor Corp"]]},
];
const norm=(s:string|null|undefined)=>(s??"").toLowerCase().replace(/[–—]/g,"-").replace(/\s+/g," ").trim();
const result=(src:string)=>parseResume(id+src).resume.experience.map(j=>({role:norm(j.role),company:norm(j.company),location:norm(j.location),start:j.period?.start?toIsoDate(j.period.start):null,end:j.period?.end?.isPresent?"Present":j.period?.end?toIsoDate(j.period.end):null,bullets:j.highlights.length}));

/** Actual exact-main results from the test-only validation run 51511569539.
 * A field which main got right must stay right. Where main was already
 * wrong, the intended role/company is recorded and improvement is allowed.
 */
const observedMain = [
  [{"role":"software engineer / tech lead","company":"northwind robotics","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"registered nurse (evening shift)","company":"mercy clinic","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"developer / team lead","company":"harbor corp","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"project manager: infrastructure platform","company":"river bank","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"store manager with scheduling duties","company":"hill foods","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"clinical manager / operations lead","company":"","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"pharmacist / shift supervisor","company":"contoso pharmacy","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"engineer","company":"acme bank","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"data analyst","company":"river bank","location":"boston, ma","start":"2019","end":"2021","bullets":1}],
  [{"role":"manager","company":"green clinic","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"","company":"aide","location":"bright school, boston, ma","start":"2019","end":"2021","bullets":1}],
  [{"role":"bright school","company":"school counselor","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"training coordinator","company":"harbor corp","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"experience designer","company":"river studios","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"education program manager","company":"bright school","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"sales lead","company":"contoso ltd","location":"","start":"2022","end":"Present","bullets":1},{"role":"marketing assistant","company":"northwind advertising group","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"charge nurse","company":"mercy clinic","location":"","start":"2022","end":"Present","bullets":1},{"role":"","company":"registered dietitian, hill hospital","location":"boston","start":"2019","end":"2021","bullets":1}],
  [{"role":"senior analyst","company":"consulting and advisory services of north america llc","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"software engineer","company":"contoso corp","location":"boston, ma","start":"2019","end":"2021","bullets":1}],
  [{"role":"warehouse associate","company":"river logistics","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"nurse (night shift)","company":"","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"driver / harbor logistics","company":"","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"driver (harbor logistics)","company":"","location":"","start":"2019","end":"2021","bullets":1}],
  [{"role":"data analyst","company":"river bank","location":"boston, ma","start":"2019","end":"2021","bullets":1}],
  [{"role":"engineer","company":"river systems","location":"","start":"2022","end":"Present","bullets":1},{"role":"analyst","company":"harbor corp","location":"","start":"2019","end":"2021","bullets":1}]
];
describe("D39 additional header audit",()=>{
  it.each(cases.map((row,i)=>({ ...row,i })))("$label", c => {
    const actual=result(c.source);
    const expected=c.expected.map(([r,o])=>[norm(r),norm(o)]);
    const before=observedMain[c.i]!;
    console.log("PR31_AUDIT|"+JSON.stringify({label:c.label,jobs:actual,expected}));
    expect(actual).toHaveLength(expected.length);
    expect(before).toHaveLength(expected.length);
    for (let j=0;j<expected.length;j++) {
      const old=before[j]!, now=actual[j]!;
      if(old.role===expected[j]![0]) expect(now.role).toBe(old.role);
      if(old.company===expected[j]![1]) expect(now.company).toBe(old.company);
      expect(now.start).toBe(old.start);
      expect(now.end).toBe(old.end);
      expect(now.bullets).toBe(old.bullets);
      // Case 11 main included the employer in location, so that value is not an oracle.
      if(old.location && old.location !== "bright school, boston, ma") expect(now.location).toBe(old.location);
    }
  });
});
