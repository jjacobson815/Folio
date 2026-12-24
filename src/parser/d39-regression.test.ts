import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { addJob } from "./add-job";
import { findDateRange } from "./dates";

const identity = "Morgan Example\nCare professional\nmorgan@example.com\n\n";
const job = (role: string, employer: string) => `${role} | ${employer} | Jan 2020 – Present\n• Organized records for a fictional organization.\n`;

describe("D39: safe section boundaries and bullet recovery", () => {
  it.each(["CLINICAL EXPERIENCE","DRIVING EXPERIENCE","TEACHING EXPERIENCE","MILITARY & CIVILIAN EXPERIENCE","ACADEMIC & CLINICAL APPOINTMENTS","— EXPERIENCE —","2. EXPERIENCE"])("recognizes %s with a dated entry", heading => {
    const result = parseResume(identity + "SUMMARY\nA fictional care professional.\n\n" + heading + "\n" + job("Registered Nurse", "Example Clinic")).resume;
    expect(result.experience).toHaveLength(1);
    expect(result.experience[0]?.role).toBe("Registered Nurse");
    expect(result.experience[0]?.company).toBe("Example Clinic");
  });
  it("does not split for section-keyword words inside a dated job", () => {
    const src = identity + "EXPERIENCE\nClinical Experience Coordinator | Example Clinic | 2020 – Present\n- Reviewed charts and scheduling.\nCLINICAL EXPERIENCE:\nDocumented handovers in an internal system.\n";
    const result = parseResume(src).resume;
    expect(result.experience[0]?.role).toBe("Clinical Experience Coordinator");
    expect(result.experience[0]?.company).toBe("Example Clinic");
    expect(result.experience).toHaveLength(1);
  });
  it.each([">","o","->","◆","◇","★","»","--"])("recognizes %s highlights and wraps", marker => {
    const result = parseResume(identity + "EXPERIENCE\nDriver | Example Logistics | 2020 – Present\n" + marker + " Coordinated safe routes and checked each vehicle before\n  leaving the depot.\n" + marker + " Maintained a clean delivery record.").resume;
    expect(result.experience[0]?.highlights).toEqual(["Coordinated safe routes and checked each vehicle before leaving the depot.","Maintained a clean delivery record."]);
  });
  it.each(["    ",""])("groups glyphless action paragraphs without losing wraps (%j)", indent => {
    const result = parseResume(identity + "EXPERIENCE\nTeacher | Example School | 2020 – Present\n" + indent + "Planned lesson activities to improve access for every learner\n" + indent + "using accessible classroom materials.\n" + indent + "Coordinated parent meetings and tracked progress at term end.").resume;
    expect(result.experience[0]?.highlights).toEqual(["Planned lesson activities to improve access for every learner using accessible classroom materials.","Coordinated parent meetings and tracked progress at term end."]);
  });
  it.each(["TRAINING & EDUCATION","EDUCATION & LICENSURE","EDUCATION & QUALIFICATIONS"])("recognizes %s", title => {
    const r = parseResume(identity + "EXPERIENCE\n"+job("Teacher","Example School")+"\n"+title+"\nExample University — B.A. in Education, 2016").resume;
    expect(r.experience).toHaveLength(1);
    expect(r.education).toHaveLength(1);
  });
});
describe("D39: names, contacts and employment layouts", () => {
  it.each(["Austin, TX\tfictional@example.com\t512.555.0100","Austin, TX / (512) 555-0100 / fictional@example.com","Austin, TX, (512) 555-0100, fictional@example.com","Austin, TX; fictional@example.com; (512) 555-0100"])("separates contact delimiters %j", line => {
    const r=parseResume("Taylor Example\n"+line+"\nEXPERIENCE\n"+job("Driver","Example Company")).resume.basics;
    expect(r.name).toBe("Taylor Example"); expect(r.contact.email).toBe("fictional@example.com");
    expect(r.contact.phone?.replace(/\D/g,"")).toBe("5125550100"); expect(r.contact.location).toBe("Austin, TX");
  });
  it.each([["Dr. Élodie García-Pérez, Ph.D., PE","Dr. Élodie García-Pérez"],["Élodie García-Pérez, Jr.","Élodie García-Pérez, Jr."],["Taylor Example, CPhT","Taylor Example"]])("preserves the written name %s", (value, expected) => {
    const r=parseResume(value+"\nPharmacy Technician\nAustin, TX | fictional@example.com\nEXPERIENCE\n"+job("Pharmacy Technician","Example Clinic")).resume.basics;
    expect(r.name).toBe(expected); expect(r.contact.location).toBe("Austin, TX");
  });
  it.each(["Driver / Example Logistics","Driver (Example Logistics)","Driver: Example Logistics","Driver with Example Logistics","Example Logistics, Austin, TX\nDriver"])("separates employer/title %s", header => {
    const r=parseResume(identity+"EXPERIENCE\n"+header+"\n2020 – Present\n- Delivered fictional cargo.").resume.experience[0];
    expect(r?.role).toBe("Driver"); expect(r?.company).toBe("Example Logistics");
  });
  it("preserves title qualifications in a pipe header", () => {
    const r=parseResume(identity+"EXPERIENCE\nDriver (Class B) | Example Logistics | 2020 – Present\n- Delivered fictional cargo.").resume.experience[0];
    expect(r?.role).toBe("Driver (Class B)"); expect(r?.company).toBe("Example Logistics");
  });
  it("recovers only the column-aligned stacked role", () => {
    const r=parseResume(identity+"EXPERIENCE\nEXAMPLE LOGISTICS, Austin, TX\nSenior Driver       2022 – Present\n- Delivered fictional cargo.\n\nDriver       2020 – 2022\n- Organized delivery records.\n").resume;
    expect(r.experience.map(j=>[j.role,j.company])).toEqual([["Senior Driver","Example Logistics"],["Driver","Example Logistics"]]);
  });
  it("keeps a written identity after a sidebar", () => {
    const r=parseResume("CONTACT\n+61 2 5550 0100\nliam.odonnell@example.com\n\nCERTIFICATIONS\nExample Certification\n\nLiam O’Donnell\nData Analyst\nSydney, Australia\n\nSUMMARY\nFictional analyst.\n\nEXPERIENCE\n"+job("Data Analyst","Example Company")).resume.basics;
    expect(r.name).toBe("Liam O’Donnell");expect(r.contact.location).toBe("Sydney, Australia");expect(r.contact.phone).toBe("+61 2 5550 0100");
  });
  it("drops repeated page furniture, not jobs", () => {
    const src="Taylor Example\ntaylor@example.com\n\nEXPERIENCE\n"+job("Driver","Example Company")+"\nTaylor Example | taylor@example.com | Page 1 of 2\n\nTaylor Example — Fictional Resume (Continued)\n\nCook | Example Kitchen | 2016 – 2019\n- Prepared meals.\nPage 2 of 2";
    const r=parseResume(src).resume;
    expect(r.experience.map(j=>[j.role,j.company])).toEqual([["Driver","Example Company"],["Cook","Example Kitchen"]]);
  });
  it("uses explicit day/month evidence and retains raw dates", () => {
    const r=findDateRange("01/09/2018 – 28/02/2022")?.range;
    expect(r?.start).toMatchObject({raw:"01/09/2018",year:2018,month:9});
    expect(r?.end).toMatchObject({raw:"28/02/2022",year:2022,month:2});
    expect(findDateRange("14/03/2022 – Present")?.range.start).toMatchObject({raw:"14/03/2022",year:2022,month:3});
    expect(findDateRange("04/22 - Present")?.range.start).toMatchObject({raw:"04/22",year:2022,month:4});
  });
  it.each([["Present",0],["2016",3]] as const)("adds a job if existing dates are unordered (%s)", (end,index) => {
    const src=identity+"EXPERIENCE\nDriver | Example A | 2020 – 2021\n- Delivered packages.\n\nCook | Example B | 2017 – 2019\n- Prepared meals.\n\nTeacher | Example C | 2022 – 2024\n- Taught lessons.";
    const result=addJob(src,"auto",{role:"Assistant",company:"Example Clinic",location:"",start:end==="Present"?"2025":"2015",end,highlights:["Organized records"]});
    expect(result.ok,JSON.stringify(result)).toBe(true);
    if(result.ok) expect(parseResume(result.source).resume.experience[index]?.company).toBe("Example Clinic");
  });
});

describe("D39 review: preserve compound titles when employer is separate", () => {
  const compound = [
    ["Software Engineer / Team Lead", "Acme Robotics, Dayton, OH", "Acme Robotics"],
    ["Cook / Kitchen Manager", "Riverside Diner", "Riverside Diner"],
    ["Office Manager / Executive Assistant", "Hill Dental", "Hill Dental"],
    ["Registered Nurse (Night Shift)", "Mercy Clinic", "Mercy Clinic"],
    ["Registered Nurse (Emergency Department)", "Mercy Clinic, Toledo, OH", "Mercy Clinic"],
    ["Data Analyst (Contract Position)", "Acme", "Acme"],
    ["Project Manager: Payments Platform", "Acme Bank", "Acme Bank"],
    ["Store Manager with Training Duties", "Hill Foods", "Hill Foods"],
    ["Aide", "Hill School, Washington", "Hill School"],
  ];
  it.each(compound)("title first: %s", (role, employer, expected) => {
    const header = role === "Cook / Kitchen Manager" || role === "Aide"
      ? role + " | " + employer + " | Jan 2019 - 2020"
      : role + "\n" + employer + "\nJan 2019 - 2020";
    const r = parseResume(identity + "EXPERIENCE\n" + header + "\n- Organized fictional records.").resume.experience[0];
    expect([r?.role, r?.company]).toEqual([role, expected]);
    if (role === "Aide") expect(r?.location).toBe("Washington");
  });
  it("does not invent an employer from a standalone city and full state", () => {
    const r = parseResume(identity + "EXPERIENCE\nRegistered Nurse | Toledo, Ohio | 2019 – 2020\n- Organized fictional records.").resume.experience[0];
    expect([r?.role, r?.company, r?.location]).toEqual(["Registered Nurse", "", "Toledo, Ohio"]);
  });
  it.each(compound)("employer first: %s", (role, employer, expected) => {
    const header = employer + "\n" + role + "\nJan 2019 - 2020";
    const r = parseResume(identity + "EXPERIENCE\n" + header + "\n- Organized fictional records.").resume.experience[0];
    expect([r?.role, r?.company]).toEqual([role, expected]);
    if (role === "Aide") expect(r?.location).toBe("Washington");
  });
});
