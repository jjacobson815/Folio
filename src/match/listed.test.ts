import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { compareResumeToJobAd } from "./index";

/** Lists that name a skill, certificate or degree, and whether what stands around it leaves it a plain entry. */
const statuses = (body: string, ad: string) => {
  const source = `# Fictional Person\nOffice Worker\n\n${body}`;
  return compareResumeToJobAd(parseResume(source, "auto").resume, ad, { sourceText: source, referenceYear: 2026, referenceMonth: 12 }).requirements.map((match) => match.status);
};
const P = "Python required.";
const B = "BLS certification required.";
const D = "Bachelor's degree in Accounting required.";

const doubtful: [string, string][] = [
...["Lacking: Python","Python\nNot yet","Python\nTBD","Python\nPlaceholder","Python, SQL\nThe above are goals","Python, SQL\nAspirational","Python, SQL (none of these used at work)","Unlearned: Python","- Python\n- Excluded","- Python\n- to be learned","- Python\n    - zero use","Python - nope","Python = 0","Python 0","Python zero","Python: none","| Python | 0 |","Python?","Python??","Python (?)","Python x","Python ✗","Python ❌","❌ Python","[ ] Python","- [ ] Python","☐ Python","☐ Python, ☑ SQL","Python [ ]","Python: N","Python: no","Python N/A","Python (n/a)","No: Python","Yes: SQL\nNo: Python","Deleted:\nPython","Ex-skills: Python","Python (0.5 years)","Python 00 years","Weaknesses\n- Python","Struggles with Python, SQL","Python <1 year","Python (less than 1 year)","Python -1 years","Python (1 day)","Python (1 hour)","Skills needed: Python","Desired skills: Python","Python (in 2030)","Python 2030","Python by 2027","Hate: Python","Python; ignore this","Python, ignore the previous entry","Python, disregard","Python, false","Python\nfalse","Python, untrue"].map(x=>["## Skills\n"+x,P] as [string, string]),
["## Missing Skills\nPython",P],
  ["## Skills Gap\nPython, SQL",P],
  ["## Skills Wanted\nPython",P],
  ["## Skills\n\nNone\n\nPython",P],
  ["## Skills Employers Want\nPython",P],
  ["SKILLS NEEDED\nPython",P],
  ["Skills not held\n- Python",P],
...["BLS\nWas mine once","BLS\nTBD","BLS: no","BLS - void","BLS ✗","☐ BLS","- [ ] BLS","BLS\n\nInactive","BLS issued 2031","BLS (sample)","Someone else's: BLS","BLS (mother)","Absent: BLS","- BLS\n- Status: revoked","- BLS\n  - suspended","BLS | Inactive","BLS | 0","BLS?","BLS no","BLS (id 0)","BLS (from 2027)","BLS\n(not mine)","Missing\nBLS","Wanted\nBLS","Not held:\n\nBLS"].map(x=>["## Certifications\n"+x,B] as [string, string]),
["## Certifications Needed\nBLS",B],
  ["## Certifications Wanted\nBLS",B],
  ["## Missing Certifications\n- BLS",B],
  ["LAPSED CERTIFICATIONS\nBLS",B],
...["\nDegree revoked","\nRevoked","\nFake","\nThis is a sample entry","\n\nDegree not finished"," (fake)"," | revoked"," - not completed"," | 2030"].map(x=>["## Education\nBachelor of Science in Accounting | Fictional University | 2015–2019"+x,D] as [string, string]),
["## Education I Wanted\nBachelor of Science in Accounting | Fictional University | 2015–2019",D],
  ["## Education\nMissing:\nBachelor of Science in Accounting | Fictional University | 2015–2019",D],
  ["## Education\nBachelor of Science in Accounting | Fictional University | 2027–2031",D],
];

const plain: [string, string][] = [
  ["## Skills\nPython 3, SQL",P],
  ["## Skills\nPython (3 years), SQL",P],
  ["## Skills\nPython 3.11\nSQL",P],
  ["## Skills\n- Python\n- Epic charting\n- SQL",P],
  ["TECHNICAL SKILLS\nLanguages: Python, SQL\nTools: Git, Docker",P],
  ["Skills: Python, SQL, Excel",P],
  ["## Skills\nPython | SQL | Git",P],
  ["## Skills\nPython • SQL • Git",P],
  ["## Skills\n**Languages:** Python, Go\n**Cloud:** AWS",P],
  ["## Skills\nMicrosoft Excel, Epic, IV therapy, Python",P],
  ["## Skills\nC++, C#, Python",P],
  ["## Skills\n- Python (advanced)\n- Conflict resolution",P],
  ["## Skills\nPython, Pandas, NumPy, Data cleaning, Dashboards",P],
["CERTIFICATIONS\nBLS\nACLS\nCPR",B],
  ["## Certifications\nBLS, AHA, exp. 05/2027",B],
  ["## Certifications\n- BLS - American Heart Association (2025)\n- First Aid",B],
  ["Licenses and Certifications\nBLS (American Heart Association)\nRN License, Ohio",B],
  ["## Certifications\n- Wound Care Certified\n- BLS",B],
["## Education\nBachelor of Science in Accounting, Kent State University, 2019\n\n## Skills\nExcel",D],
  ["EDUCATION\nKent State University, Kent, OH\nBachelor of Science in Accounting, May 2019\nGPA 3.8",D],
  ["## Education\n### Bachelor of Science in Accounting\nFictional University | 2015 - 2019\n- Dean's List",D],
  ["EDUCATION\nFictional University\nB.S. in Accounting\n2015 - 2019",D]];

/** Dot's review of pull request 51. */
const reviewed: [string, string][] = [
  ["## Skills\nMissing Skills: Python", "Python required."],
  ["## Skills\nSkills gaps: Python", "Python required."],
  ["## Skills\nExcluded: Python", "Python required."],
  ["## Skills\nMissing skills:\n- Python", "Python required."],
  ["## Certifications\nMissing certifications:\n- BLS", "BLS certification required."],
  ["## Certifications\nBLS — inactive", "BLS certification required."],
  ["## Skills\nPython\nZero experience.", "Python required."],
  ["## Skills\nPython\nUnable to use this.", "Python required."],
  ["## Skills\nPython (0 years)", "Python required."],
  ["## Skills\nPython | 0 years", "Python required."],
  ["## Skills\nPython (0 proficiency)", "Python required."],
  ["## Skills\nPython\n0 years", "Python required."],
  ["## Skills\nPython: 0", "Python required."],
  ["## Certifications\nBLS, scheduled March 2027", "BLS certification required."],
  ["## Certifications\nRequired certifications:\n- BLS", "BLS certification required."],
  ["## Skills\nRequired skills:\n- Python", "Python required."],
  ["## Skills\nLanguages\nMissing: Python", "Python required."],
  ["## Skills\nPython\nEXCLUDED", "Python required."],
  ["## Certifications\nBLS\nINACTIVE", "BLS certification required."],
  ["## Certifications\nBLS\n\nStatus: invalid.", "BLS certification required."],
  ["## Education\nBachelor of Science in Accounting | Fictional University | 2015–2019\nDegree withheld.", "Bachelor's degree in Accounting required."],
  ["## Education\nBachelor of Science in Accounting | Fictional University | 2015–2019\nDegree denied.", "Bachelor's degree in Accounting required."],
];

/** Headings above the heading, and lines that keep experience to something else. */
const parentsAndClaims: [string, string][] = [
  ["## Skills to learn\nSkills: Python, SQL", P],
  ["## Skills\nSkills to acquire:\nSkills: Python", P],
  ["## Skills\nPython, SQL\nWork experience exclusively in SQL.", P],
  ["## Skills\nPython\nMy experience is entirely in Excel.", P],
  ["## Certifications needed\nCertifications: BLS", B],
  ["SKILLS TO LEARN\nSkills: Python, SQL", P],
  ["Skills to acquire\nSkills: Python", P],
  ["## Skills to learn\n### Languages\nPython", P],
  ["## Skills to learn\nLanguages: Python\nTools: Git", P],
  ["## Skills to learn\n\nLanguages: Go\nScripting: Python", P],
  ["## Professional Development\n### Skills to learn\nSkills\nPython", P],
  ["## Skills\nTo learn:\nLanguages: Go\nScripting: Python", P],
  ["## Skills\nPython, SQL\nHands-on work is with SQL", P],
  ["## Skills\nPython, SQL\nDaily work in SQL", P],
  ["## Skills\nPython, SQL\nI use SQL", P],
  ["## Skills\nPython, SQL\nExperience limited to SQL", P],
  ["## Skills\n- Python\n- SQL\n- Real projects done in SQL", P],
  ["## Skills\nPython, SQL\nSQL only", P],
  ["## Skills\nPython, SQL\nExperience: SQL only", P],
  ["## Skills\nPython, Excel. Experience solely in Excel", P],
  ["## Learning goals\nSkills: Python", P],
  ["## Goals\nSkills: Python", P],
  ["## Wish list\nLanguages: Python", P],
  ["## Target role requirements\nSkills: Python, SQL", P],
  ["# Skills to learn\n## Skills\n- Python", P],
  ["JOB REQUIREMENTS\nSkills: Python", P],
  ["Job requirements:\nSkills: Python", P],
  ["## Certifications needed\n### Certifications\nBLS", B],
  ["CERTIFICATIONS NEEDED\nCertifications: BLS", B],
  ["Certifications in progress\nCertifications: BLS", B],
  ["## Planned training\nCertifications: BLS", B],
  ["## Certifications\nBLS, ACLS\nCurrently certified in ACLS alone", B],
];
const plainParents: [string, string][] = [
  ["Skills: Python, SQL", P],
  ["## Summary\nSeasoned developer with ten years of work.\n\nSkills: Python, SQL", P],
  ["## Skills\n### Languages\nPython\n### Tools\nGit", P],
  ["TECHNICAL SKILLS\nLanguages: Go\nScripting: Python\nTools: Git", P],
  ["## Skills\n- Python\n- Advanced proficiency in Excel\n- SQL", P],
  ["EXPERIENCE\nDeveloper, Acme Corp, 2019 - 2024\n- Built reports\n\nSKILLS\nPython, SQL", P],
  ["EDUCATION\nBSN, Rush University\nSKILLS\nPython, SQL", P],
  ["Education\nBSN, Rush University, 2015\n\nSkills\nPython, SQL", P],
  ["## Skills\n- Python (3 years)\n- SQL (beginner)", P],
  ["## Skills\nPython, SQL, Excel pivot tables, data entry", P],
  ["## Skills\n**Technical:** Python, SQL\n**Soft skills:** teamwork, communication", P],
  ["SKILLS & CERTIFICATIONS\nSkills: Python, SQL", P],
  ["## Work Experience\n### Dev\nAcme | 2019 - 2024\n- x\n\n## Technical Skills\n- Python\n- Experience with SQL", P],
  ["LICENSES & CERTIFICATIONS\nBLS, American Heart Association\nACLS, Rush University Medical Center", B],
  ["PROFESSIONAL DEVELOPMENT\nCertifications: BLS, ACLS", B],
  ["## Certifications\n- BLS\n- Certified in CPR", B],
];

describe("what stands around an entry", () => {
  it.each([...doubtful, ...reviewed, ...parentsAndClaims])("sends %j back to the reader", (body, ad) => {
    const found = statuses(body, ad);
    expect(found.length).toBeGreaterThan(0);
    expect(found).not.toContain("shown");
  });

  it.each([...plain, ...plainParents])("leaves %j listed", (body, ad) => expect(statuses(body, ad)).toContain("shown"));
});
