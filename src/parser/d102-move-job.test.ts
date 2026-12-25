import {describe,expect,it} from "vitest";
import {parseResume} from "./index";
import {findJobEdits,moveJobToExtra} from "./job-edit";
const name="Mara Example\nReporting professional\nmara@example.test";
const jobs=[
 "Analyst | Sample Studio | 2020 - 2024\n- Prepared monthly reports.",
 "Clerk | Sample Shop | 2016 - 2019\n- Filed records.",
 "Tutor | Sample Library | 2013 - 2015\n- Helped students.",
];
const extraTail="\n\nSKILLS\nExcel, SQL\n\nEDUCATION\nBA Economics | Sample College | 2012";
const plain=(list:string[],tail=extraTail)=>name+"\n\nEXPERIENCE\n"+list.join("\n\n")+tail;
const markdown=(list:string[],tail="\n\n## Skills\nExcel, SQL")=>"# Mara Example\nReporting professional\n\n## Experience\n"+list.map(j=>"### "+j).join("\n\n")+tail;
const cases=[
 ["first of three",plain(jobs),0],["middle of three",plain(jobs),1],["last of three",plain(jobs),2],
 ["only job",plain([jobs[0]!]),0],["last without newline",plain(jobs,""),2],["first with CRLF",plain(jobs).replace(/\n/g,"\r\n"),0],
 ["middle with CRLF",plain(jobs).replace(/\n/g,"\r\n"),1],["last with CR",plain(jobs).replace(/\n/g,"\r"),2],
 ["markdown first",markdown(jobs),0],["markdown middle",markdown(jobs),1],["markdown last",markdown(jobs),2],
 ["markdown sole",markdown([jobs[0]!]),0],["extra already exists",plain(jobs,extraTail+"\n\nHOBBIES\nChess"),1],
 ["additional already exists",plain(jobs,extraTail+"\n\nAdditional information\nEvenings"),1],
 ["same titles different dates",plain(["Analyst | Sample Studio | 2020 - 2024\n- Prepared report A.","Analyst | Sample Studio | 2016 - 2019\n- Prepared report B."]),1],
 ["same company promotions",plain(["Senior Analyst | Sample Studio | 2020 - 2024\n- Prepared senior report.","Analyst | Sample Studio | 2016 - 2019\n- Prepared earlier report."]),0],
 ["no dates",plain(["Clerk | Sample Shop\n- Filed records."],extraTail),0],
 ["multiple bullets",plain(["Clerk | Sample Shop | 2016 - 2019\n- Filed records.\n- Sorted forms.\n- Prepared labels."]),0],
 ["year-month dates",plain(["Analyst | Sample Studio | Jan 2020 – Dec 2024\n- Prepared reports."]),0],
 ["non-ASCII and punctuation",plain(["Analyst | Élan Studio | 2020 – 2024\n- Used C++ and SQL."]),0],
] as const;
const parts=(source:string)=>source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean)??[];
describe("move an exact job source block to its own non-employment section",()=>{
 it.each(cases)("%s moves original lines once and preserves other jobs",(_case,source,index)=>{
  const before=parseResume(source),edit=findJobEdits(source,before).find(e=>e.index===index);
  expect(edit).toBeDefined();
  const raw=parts(source), block=raw.slice(edit!.firstLine-1,edit!.lastLine).join("");
  const left=raw.slice(0,edit!.firstLine-1).concat(raw.slice(edit!.lastLine)).join("");
  const result=moveJobToExtra(source,"auto",index);
  expect(result.ok,JSON.stringify(result)).toBe(true);
  if(!result.ok)return;
  expect(result.source.startsWith(left)).toBe(true);
  expect(result.source.endsWith(block)).toBe(true);
  expect(result.source.split(block)).toHaveLength(2);
  const after=parseResume(result.source).resume;
  expect(after.experience).toEqual(before.resume.experience.filter((_,i)=>i!==index).map((e,i)=>({...e,id:"experience-"+i})));
  expect(after.education).toEqual(before.resume.education);
  expect(after.skills).toEqual(before.resume.skills);
  expect(after.basics).toEqual(before.resume.basics);
  expect(after.extras.slice(0,before.resume.extras.length)).toEqual(before.resume.extras);
  expect(after.extras.length).toBe(before.resume.extras.length+1);
 });
 it("refuses a movable-looking block when its inline technology label would change the skills section",()=>{
  const source=plain(["Analyst | Sample Studio | 2020 - 2024\n- Prepared reports.\nTools: Excel, SQL"]);
  expect(findJobEdits(source,parseResume(source))).toHaveLength(1);
  expect(moveJobToExtra(source,"auto",0).ok).toBe(false);
 });
 it.each([
 "Mara Example\nAnalyst | Sample Studio | 2020 - 2024",
 '{"basics":{"name":"Mara Example"},"work":[{"name":"Sample Studio","position":"Analyst"}]}',
 "Mara Example\nExperience: Analyst | Sample Studio | 2020 - 2024",
 ])("refuses unsafe/inferred/JSON spans",source=>{
  expect(moveJobToExtra(source,"auto",0).ok).toBe(false);
 });
});
