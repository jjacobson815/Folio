import { describe, expect, it } from "vitest";
import { findJobEdits, rewriteJob, swapJob } from "./job-edit";
import { reviewImportedResume } from "./import-review";
import { parseResume } from "./index";
import type { DateValue } from "./types";

/**
 * Text copied out of a PDF viewer, Word, Canva or LinkedIn comes back damaged. Every case here is an invented
 * résumé written cleanly, plus the same résumé after one kind of damage: both have to read the same.
 */

const date = (value: DateValue | null | undefined) => !value ? "" : value.isPresent ? "now" : `${value.year}-${value.month ?? ""}`;
const plain = (text: string | null) => (text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
function picture(source: string) {
  const { resume } = parseResume(source);
  return {
    name: resume.basics.name,
    email: resume.basics.contact.email,
    phone: resume.basics.contact.phone,
    summary: resume.basics.summary.map(plain),
    jobs: resume.experience.map(job => [job.role, job.company, job.location, date(job.period?.start), date(job.period?.end), plain(job.summary), ...job.highlights.map(plain)]),
    skills: resume.skills.filter(group => !group.inferred).flatMap(group => group.items),
    schools: resume.education.map(entry => [entry.institution, entry.degree, date(entry.period?.end)]),
    certifications: resume.certifications.map(entry => entry.name),
    languages: resume.languages.map(entry => entry.language),
    extras: resume.extras.map(extra => [extra.title, ...extra.items]),
  };
}

const NURSE = `Alma Trent
Toledo, OH | 419-555-0142 | alma.trent@example.test

Summary
Registered nurse with nine years on busy medical floors. Known for calm handovers and for teaching new staff how to chart correctly.

Experience
Registered Nurse | Maple Ridge Hospital | Toledo, OH | March 2019 – Present
• Care for up to six patients a shift on a surgical floor and coordinate discharge plans with families and social workers
• Train new nurses on charting and safe medication passes
Nursing Assistant | Lakeside Care Center | Toledo, OH | June 2014 – February 2019
• Helped residents with bathing, meals and walking
• Reported changes in condition to the charge nurse

Skills
Wound care, IV therapy, Patient education

Education
Owens Community College
Associate Degree in Nursing, 2014
`;
const COOK = `Rico Balmer
rico.balmer@example.test | 216-555-0177

WORK EXPERIENCE

Line Cook
Copper Pot Diner, Cleveland, OH
2019 – 2022
- Ran the grill station during dinner service for two hundred guests
- Kept the walk-in cooler labelled and rotated

Dishwasher
Harbor Fish House, Cleveland, OH
2016 – 2019
- Washed pots and kept the floor dry
- Unloaded deliveries every morning

SKILLS
Knife work, Grill, Food safety, Inventory

EDUCATION
East Technical High School, 2016
`;
const DRIVER = `Joan Pickett
Boise, ID
208-555-0119
joan.pickett@example.test

Employment History

Delivery Driver at Sagebrush Freight | 01/2020 - Present
- Drive a 26-foot box truck on a daily route of eighteen stops
- Check tires, lights and load straps before every trip
- Keep delivery records and signed receipts in order

Warehouse Worker at Tamarack Supply Co | 05/2015 - 12/2019
- Loaded outbound trucks with a sit-down forklift
- Counted stock every Friday

Skills
Forklift, Pallet jack, Route planning

Certifications
CDL Class B
`;
const CLEANER = `Petra Lindqvist
petra.lindqvist@example.test
414-555-0164

Profile
Reliable cleaner who has looked after offices, schools and private homes for more than ten years.

Work History

Head Custodian, Birchwood Elementary School
August 2017 - Present
- Lead a crew of three on the evening shift
- Order supplies and keep the storage room tidy
- Fix small leaks and loose door handles

Office Cleaner, Brightway Services
April 2012 - July 2017
- Cleaned four floors of offices each night
- Emptied bins and restocked washrooms

Languages
English, Swedish
`;
const TEACHER = `Noel Abara
noel.abara@example.test
512-555-0108

EXPERIENCE

Fourth Grade Teacher
Willow Creek Elementary, Austin, TX
August 2018 – Present
• Teach reading, math and science to a class of twenty-four students
• Meet with parents twice a year and write progress reports

Substitute Teacher
Hill Country Schools, Austin, TX
January 2016 – June 2018
• Covered classes from kindergarten to sixth grade on short notice
• Followed lesson plans left by the regular teacher

EDUCATION
Texas State University
Bachelor of Science in Education, 2015

SKILLS
Lesson planning, Classroom management, Spanish
`;
const CARPENTER = `Wade Orlin
wade.orlin@example.test | 303-555-0186

EXPERIENCE
Finish Carpenter | Aspen Ridge Builders | 2018 – Present
• Install trim, doors and cabinets in new homes
• Read blueprints and mark out cuts for two helpers
Carpenter Helper | Front Range Framing LLC | 2014 – 2018
• Carried lumber and kept the job site clean
• Built forms for concrete footings

SKILLS
Trim, Cabinets, Blueprint reading

CERTIFICATIONS
OSHA 10
`;
const AIDE = `Lupe Santoro
lupe.santoro@example.test
915-555-0121

Experience

Home Health Aide
Mesa Verde Home Care
Jan 2021 - Present
- Bathe and dress two clients with limited movement
- Cook low-salt meals and log blood pressure

Cashier
Corner Star Market
Mar 2017 - Dec 2020
- Ran the register and counted the drawer at closing
- Stocked shelves before the store opened

Skills
First aid, Meal preparation, Driving
`;

const JOBS: Record<string, [string, string, string][]> = {
  nurse: [[NURSE, "Registered Nurse", "Maple Ridge Hospital"], [NURSE, "Nursing Assistant", "Lakeside Care Center"]],
  cook: [[COOK, "Line Cook", "Copper Pot Diner"], [COOK, "Dishwasher", "Harbor Fish House"]],
  driver: [[DRIVER, "Delivery Driver", "Sagebrush Freight"], [DRIVER, "Warehouse Worker", "Tamarack Supply Co"]],
  cleaner: [[CLEANER, "Head Custodian", "Birchwood Elementary School"], [CLEANER, "Office Cleaner", "Brightway Services"]],
  teacher: [[TEACHER, "Fourth Grade Teacher", "Willow Creek Elementary"], [TEACHER, "Substitute Teacher", "Hill Country Schools"]],
  carpenter: [[CARPENTER, "Finish Carpenter", "Aspen Ridge Builders"], [CARPENTER, "Carpenter Helper", "Front Range Framing LLC"]],
  aide: [[AIDE, "Home Health Aide", "Mesa Verde Home Care"], [AIDE, "Cashier", "Corner Star Market"]],
};

/** Replaces each piece of the clean text, and insists that it was there. */
function damage(clean: string, ...changes: [string | RegExp, string][]): string {
  return changes.reduce((text, [from, to]) => {
    const next = typeof from === "string" ? text.replaceAll(from, to) : text.replace(from, to);
    if (next === text) throw Error(`Nothing to damage: ${from}`);
    return next;
  }, clean);
}

/** Breaks every line longer than `width` where a PDF would, with nothing to mark the continuation. */
const wrap = (clean: string, width: number) => clean.split("\n").flatMap(line => {
  const out: string[] = [];
  let rest = line;
  while (rest.length > width && !/@|\d{4}/.test(rest)) {
    const at = rest.lastIndexOf(" ", width);
    if (at <= 0) break;
    out.push(rest.slice(0, at));
    rest = rest.slice(at + 1);
  }
  return [...out, rest];
}).join("\n");

type Case = [name: string, clean: string, damaged: string];

const MILWAUKEE = CLEANER.replace("on the evening shift", "for the Milwaukee Public Schools evening program");
const STOPPED = CLEANER.replace("the evening shift", "the evening shift using Spanish and English").replace("four floors of offices", "the Grand Avenue offices").replace(/^(- .*)$/gm, "$1.");
const WRAPPED: Case[] = [
  ["nurse, every long line broken at 60", NURSE, wrap(NURSE, 60)],
  ["nurse, every long line broken at 34", NURSE, wrap(NURSE, 34)],
  ["cook, bullets broken at 30", COOK, wrap(COOK, 30)],
  ["driver, a word split by a hyphen", DRIVER, damage(DRIVER, ["Keep delivery records and signed", "Keep deliv-\nery records and signed"], ["Counted stock every", "Counted stock ev-\nery"])],
  ["driver, a break inside a hyphenated word", DRIVER, damage(DRIVER, ["a sit-down forklift", "a sit-\ndown forklift"], ["Drive a 26-foot", "Drive a\n26-foot"])],
  ["cleaner, continuation starting with a capital", MILWAUKEE, damage(MILWAUKEE, ["crew of three for the ", "crew of three for the\n"])],
  ["cleaner, only the full stops show what goes on", STOPPED, damage(STOPPED, ["using Spanish and", "using\nSpanish and"], ["the Grand Avenue", "the Grand\nAvenue"])],
  ["driver, a date range over two lines", DRIVER, damage(DRIVER, ["01/2020 - Present", "01/2020 -\nPresent"], ["Tamarack Supply Co | 05/2015 - 12/2019", "Tamarack Supply Co | 05/2015 -\n12/2019"])],
  ["teacher, continuation starting with a number", TEACHER, damage(TEACHER, ["a class of twenty-four students", "a class of\ntwenty-four students"], ["Meet with parents twice a year and", "Meet with parents\ntwice a year\nand"])],
  ["cleaner, summary broken mid-phrase with a capital", CLEANER.replace("private homes", "Milwaukee homes"), damage(CLEANER.replace("private homes", "Milwaukee homes"), ["schools and Milwaukee", "schools and\nMilwaukee"], ["for more than", "for\nmore than"])],
];

const bullets = (clean: string, sign: string) => clean.replace(/^[•-] /gm, sign);
const BULLETS: Case[] = [
  ["Symbol font bullet", NURSE, bullets(NURSE, "\uF0B7 ")],
  ["Symbol font bullet with no space", CARPENTER, bullets(CARPENTER, "\uF0B7")],
  ["Wingdings square", CARPENTER, bullets(CARPENTER, "\uF0A7\t")],
  ["Wingdings square as a section sign", COOK, bullets(COOK, "§ ")],
  ["Wingdings arrow", TEACHER, bullets(TEACHER, "\uF0D8 ")],
  ["another private-use glyph", DRIVER, bullets(DRIVER, "\uE00C ")],
  ["bullet with no space", TEACHER, bullets(TEACHER, "•")],
  ["bullet and a non-breaking space", DRIVER, bullets(DRIVER, "·\u00A0\u00A0")],
  ["hollow bullet pasted as o and a tab", AIDE, bullets(AIDE, "o\t")],
  ["arrowhead", AIDE, bullets(AIDE, "➢ ")],
  ["flower", CLEANER, bullets(CLEANER, "❖ ")],
  ["replacement character", COOK, bullets(COOK, "\uFFFD ")],
  ["hyphen bullet character", COOK, bullets(COOK, "⁃")],
  ["dash with no space", DRIVER, bullets(DRIVER, "-")],
  ["bullet alone on its line", NURSE, bullets(NURSE, "•\n")],
  ["bullet alone on its line, blank below", AIDE, bullets(AIDE, "●\n\n")],
  ["Symbol bullet alone on its line", COOK, bullets(COOK, "\uF0B7\n")],
  ["dash alone on its line", DRIVER, bullets(DRIVER, "–\n")],
];

const CHARACTERS: Case[] = [
  ["non-breaking spaces everywhere", NURSE, NURSE.replace(/ /g, "\u00A0")],
  ["thin and narrow spaces in dates", DRIVER, damage(DRIVER, [" - Present", "\u2009-\u202FPresent"], ["01/2020", "01/\u200B2020"], ["Delivery Driver at", "Delivery\u2002Driver\u2003at"])],
  ["ideographic and hair spaces", COOK, damage(COOK, ["Line Cook", "Line\u200ACook"], ["2019 – 2022", "2019\u3000–\u30002022"])],
  ["soft hyphens", TEACHER, damage(TEACHER, ["progress", "pro\u00ADgress"], ["Elementary", "Ele\u00ADmen\u00ADtary"], ["Experience".toUpperCase(), "EXPE\u00ADRIENCE"])],
  ["ligatures", CLEANER, damage(CLEANER, ["Profile", "Proﬁle"], ["Office", "Oﬃce"], ["offices", "oﬃces"], ["floors", "ﬂoors"])],
  ["non-breaking hyphens in dates", AIDE, damage(AIDE, [" - Present", " \u2011 Present"], ["Mar 2017 - Dec", "Mar 2017 \u2010 Dec"])],
  ["minus sign in dates", COOK, damage(COOK, ["2019 – 2022", "2019 \u2212 2022"], ["2016 – 2019", "2016\u22122019"])],
  ["full-width characters", CARPENTER, damage(CARPENTER, ["|", "｜"], ["2018 – Present", "２０１８ － Present"], ["SKILLS", "ＳＫＩＬＬＳ"])],
  ["byte order mark and direction marks", AIDE, "\uFEFF" + damage(AIDE, ["Jan 2021 - Present", "\u200EJan 2021 - Present\u200F"], ["Cashier\n", "\u202ACashier\u202C\n"])],
  ["vertical tab line breaks", AIDE, damage(AIDE, ["Home Health Aide\nMesa", "Home Health Aide\u000BMesa"], ["Cashier\nCorner", "Cashier\u2028Corner"])],
  ["tabs mixed with spaces", CARPENTER, damage(CARPENTER, [" | 2018", " \t \t2018"], [" | 2014", "\t \t 2014"])],
];

const FURNITURE: Case[] = [
  ["page number between two bullets", NURSE, damage(NURSE, ["\n• Train new", "\nPage 1 of 2\n• Train new"])],
  ["page number inside a wrapped sentence", NURSE, damage(NURSE, ["surgical floor and coordinate", "surgical floor and\nPage 1 of 2\ncoordinate"])],
  ["2 / 3 inside a wrapped sentence", DRIVER, damage(DRIVER, ["daily route of eighteen", "daily route of\n2 / 3\neighteen"])],
  ["- 2 - between two jobs", COOK, damage(COOK, ["\n\nDishwasher\n", "\n- 2 -\n\nDishwasher\n"])],
  ["name and page number between bullets", AIDE, damage(AIDE, ["\n- Cook low", "\nLupe Santoro | Page 2\n- Cook low"])],
  ["repeated name and phone at a page break", CLEANER, damage(CLEANER, ["\n- Order supplies", "\nPetra Lindqvist\n414-555-0164\n- Order supplies"])],
  ["repeated contact block with blank lines", TEACHER, damage(TEACHER, ["\n\nSubstitute Teacher", "\n\nNoel Abara\nnoel.abara@example.test\n512-555-0108\n\nSubstitute Teacher"])],
  ["Résumé of NAME (continued)", CARPENTER, damage(CARPENTER, ["\n• Read blue", "\nRésumé of Wade Orlin (continued)\n• Read blue"])],
  ["name - continued, page two", COOK, damage(COOK, ["\n- Kept the walk", "\nRico Balmer – Continued\nPage Two\n- Kept the walk"])],
  ["Experience (continued) between bullets", NURSE, damage(NURSE, ["\n• Reported", "\nPage 1 of 2\n\nExperience (continued)\n• Reported"])],
  ["bare numbers at the page ends", NURSE, damage(NURSE, ["\nNursing Assistant", "\n\n1\n\nAlma Trent\nNursing Assistant"], ["\n\nEducation", "\n\n2\n\nEducation"])],
  ["form feed and page number", DRIVER, damage(DRIVER, ["\n- Check tires", "\n1\n\f- Check tires"])],
];

const GLUED: Case[] = [
  ["date glued to the title", COOK.replace("Line Cook\nCopper Pot Diner, Cleveland, OH\n2019 – 2022", "Line Cook 2019 – 2022\nCopper Pot Diner, Cleveland, OH"), damage(COOK, ["Line Cook\nCopper Pot Diner, Cleveland, OH\n2019 – 2022", "Line Cook2019 – 2022\nCopper Pot Diner, Cleveland, OH"])],
  ["date glued to the employer with a month", AIDE, damage(AIDE, ["Mesa Verde Home Care\nJan 2021", "Mesa Verde Home CareJan 2021"], ["Corner Star Market\nMar 2017", "Corner Star MarketMar 2017"])],
  ["pipes without spaces", CARPENTER, damage(CARPENTER, [" | ", "|"], [" – ", "–"])],
  ["Present glued to the first duty", DRIVER, damage(DRIVER, ["Present\n- Drive", "PresentDrive"], ["12/2019\n- Loaded", "12/2019Loaded"])],
  ["heading glued to the list", DRIVER, damage(DRIVER, ["Skills\nForklift", "SkillsForklift"])],
  ["capital heading glued to the first job", COOK, damage(COOK, ["WORK EXPERIENCE\n\nLine Cook", "WORK EXPERIENCELine Cook"], ["SKILLS\nKnife", "SKILLSKnife"])],
  ["heading glued to the school", NURSE, damage(NURSE, ["Education\nOwens", "EducationOwens"])],
  ["bullets run together on one line", TEACHER, damage(TEACHER, ["students\n• Meet", "students • Meet"], ["notice\n• Followed", "notice• Followed"])],
  ["to glued in a range", AIDE, damage(AIDE, ["Jan 2021 - Present", "Jan 2021to Present"], ["Mar 2017 - Dec 2020", "Mar 2017toDec 2020"])],
];

const HEADINGS: Case[] = [
  ["letter-spaced capitals", TEACHER, damage(TEACHER, ["EXPERIENCE", "E X P E R I E N C E"], ["EDUCATION", "E D U C A T I O N"], ["SKILLS", "S K I L L S"])],
  ["letter-spaced words", COOK, damage(COOK, ["WORK EXPERIENCE", "W O R K   E X P E R I E N C E"], ["SKILLS", "S K I L L S"])],
  ["letter-spaced words with one space between", COOK, damage(COOK, ["WORK EXPERIENCE", "W O R K E X P E R I E N C E"])],
  ["small capitals that lost their first letter", COOK, damage(COOK, ["WORK EXPERIENCE", "W ORK E XPERIENCE"], ["SKILLS", "S KILLS"], ["EDUCATION", "E DUCATION"])],
  ["letter-spaced with a colon", TEACHER, damage(TEACHER, ["EXPERIENCE", "E X P E R I E N C E :"], ["SKILLS", "S K I L L S:"])],
  ["letter-spaced capital and small letters", NURSE, damage(NURSE, ["\nExperience", "\nE x p e r i e n c e"], ["\nSkills", "\nS k i l l s"])],
  ["colons and underlines", CARPENTER, damage(CARPENTER, ["EXPERIENCE\n", "EXPERIENCE:\n__________\n"], ["SKILLS\n", "SKILLS:\n==========\n"], ["CERTIFICATIONS\n", "CERTIFICATIONS:\n----------\n"])],
  ["underline on the same line", CLEANER, damage(CLEANER, ["Profile\n", "Profile ____________________\n"], ["Work History\n", "Work History________________\n"], ["Languages\n", "Languages -----------------\n"])],
  ["tab leader", DRIVER, damage(DRIVER, ["Employment History\n", "Employment History\t\t................\n"], ["Skills\n", "Skills..............\n"])],
  ["rule of drawn lines", AIDE, damage(AIDE, ["Experience\n", "Experience\n────────────\n"], ["Skills\n", "▬▬▬▬▬▬▬▬\nSkills\n————————\n"])],
];

const LINKEDIN = `Contact
dina.crowe@example.test

Top Skills
Patrol
Report Writing
First Aid

Dina Crowe
Security Guard at Granite Tower
Omaha, Nebraska, United States

Summary
Security guard with eight years in offices and hospitals.

Experience

Granite Tower Management
Security Guard
January 2019 - Present
Omaha, Nebraska
Walk the building every two hours and write the night report.

Prairie Medical Center
Lobby Attendant
March 2015 - December 2018
Omaha, Nebraska
Greeted visitors and signed in deliveries.

Education
Metropolitan Community College
Certificate, Criminal Justice · (2013 - 2014)
`;
const DURATIONS: [string, string][] = [["January 2019 - Present", "January 2019 - Present (6 years 2 months)"], ["March 2015 - December 2018", "March 2015 - December 2018 (3 years 10 months)"]];
const LINKED: Case[] = [
  ["durations", LINKEDIN, damage(LINKEDIN, ...DURATIONS)],
  ["durations and page lines", LINKEDIN, damage(LINKEDIN, ...DURATIONS, ["\nPrairie Medical", "\nPage 1 of 3\n\nPrairie Medical"], ["\nEducation\n", "\n  Page 2 of 3\n\nEducation\n"])],
  ["a page line inside a job", LINKEDIN, damage(LINKEDIN, ...DURATIONS, ["\nOmaha, Nebraska\nWalk", "\nPage 1 of 2\nOmaha, Nebraska\nWalk"])],
  ["non-breaking spaces and no blank lines", LINKEDIN, damage(LINKEDIN, ...DURATIONS, ["\n\nPrairie", "\nPrairie"], [" - ", "\u00A0-\u00A0"])],
];

const COLUMNS: Case[] = [
  ["the whole sidebar before the body", AIDE, "Contact\n915-555-0121\nlupe.santoro@example.test\n\nSkills\nFirst aid\nMeal preparation\nDriving\n\nLupe Santoro\n\n" + AIDE.slice(AIDE.indexOf("Experience"), AIDE.indexOf("Skills\n"))],
  ["the whole sidebar after the body", AIDE, "Lupe Santoro\n\n" + AIDE.slice(AIDE.indexOf("Experience"), AIDE.indexOf("Skills\n")) + "CONTACT\n915-555-0121\nlupe.santoro@example.test\nSKILLS\nFirst aid\nMeal preparation\nDriving\n"],
  ["contact details between the lines of a job", AIDE, damage(AIDE, ["lupe.santoro@example.test\n915-555-0121\n", ""], ["Jan 2021 - Present\n", "Jan 2021 - Present\n915-555-0121\n"], ["movement\n", "movement\nlupe.santoro@example.test\n"])],
  ["each date above its job", AIDE, damage(AIDE, ["Home Health Aide\nMesa Verde Home Care\nJan 2021 - Present", "Jan 2021 - Present\nHome Health Aide\nMesa Verde Home Care"], ["Cashier\nCorner Star Market\nMar 2017 - Dec 2020", "Mar 2017 - Dec 2020\nCashier\nCorner Star Market"])],
  ["all dates before the jobs", AIDE, damage(AIDE, ["Experience\n\n", "Experience\n\nJan 2021 - Present\nMar 2017 - Dec 2020\n\n"], ["Mesa Verde Home Care\nJan 2021 - Present\n", "Mesa Verde Home Care\n"], ["Corner Star Market\nMar 2017 - Dec 2020\n", "Corner Star Market\n"])],
  ["all dates after the jobs", AIDE, damage(AIDE, ["Mesa Verde Home Care\nJan 2021 - Present\n", "Mesa Verde Home Care\n"], ["Corner Star Market\nMar 2017 - Dec 2020\n", "Corner Star Market\n"], ["opened\n\nSkills", "opened\n\nJan 2021 - Present\nMar 2017 - Dec 2020\n\nSkills"])],
];

const CLASSES: [string, Case[]][] = [
  ["1 wrapped lines", WRAPPED], ["2 bullet signs", BULLETS], ["3 characters", CHARACTERS], ["4 page furniture", FURNITURE],
  ["5 glued words", GLUED], ["6 columns", COLUMNS], ["7 headings", HEADINGS], ["8 LinkedIn", LINKED],
];

describe("the clean résumés", () => {
  it.each(Object.entries(JOBS))("%s", (_, jobs) => {
    expect(picture(jobs[0]![0]).jobs.map(job => job.slice(0, 2))).toEqual(jobs.map(job => job.slice(1)));
    expect(picture(jobs[0]![0]).jobs.every(job => job[3] && job[4] && !job[5] && job.length >= 8)).toBe(true);
  });
  it("LinkedIn", () => {
    expect(picture(LINKEDIN)).toMatchObject({ name: "Dina Crowe", skills: ["Patrol", "Report Writing", "First Aid"], jobs: [
      ["Security Guard", "Granite Tower Management", "Omaha, Nebraska", "2019-1", "now", "Walk the building every two hours and write the night report."],
      ["Lobby Attendant", "Prairie Medical Center", "Omaha, Nebraska", "2015-3", "2018-12", "Greeted visitors and signed in deliveries."],
    ] });
  });
});

describe.each(CLASSES)("%s", (_, cases) => {
  it.each(cases)("%s", (_, clean, damaged) => {
    expect(picture(damaged)).toEqual(picture(clean));
  });
});

describe("several kinds of damage at once", () => {
  const read = (source: string) => picture(source);
  it("a stylist's designed template", () => {
    const parsed = read("TARA QUILL\nHair Stylist\ntara.quill@example.test · 602-555-0147\n\nP ROFILE\nStylist with a loyal book of clients who enjoys colour work and\ntraining juniors on the salon floor.\n\nE XPERIENCE\n\nSenior Stylist — Velvet Chair Salon\nJune 2019 – Present\n\uF0B7 Cut, colour and style hair for an average of nine clients a\nday\n\uF0B7 Run the Saturday training hour for\ntwo juniors\nPage 1 of 2\nTARA QUILL\nHair Stylist\n\uF0B7 Order colour stock from two suppliers\n\nStylist — Main Street Barbers\n2015 – 2019\n\uF0B7 Swept, washed and prepped stations\n\nE DUCATION\nArizona Beauty Academy, 2015\n");
    expect(parsed.summary).toEqual(["Stylist with a loyal book of clients who enjoys colour work and training juniors on the salon floor."]);
    expect(parsed.jobs).toEqual([
      ["Senior Stylist", "Velvet Chair Salon", null, "2019-6", "now", "", "Cut, colour and style hair for an average of nine clients a day", "Run the Saturday training hour for two juniors", "Order colour stock from two suppliers"],
      ["Stylist", "Main Street Barbers", null, "2015-", "2019-", "", "Swept, washed and prepped stations"],
    ]);
    expect(parsed.schools.map(school => school[0])).toEqual(["Arizona Beauty Academy"]);
  });

  it("a welder's PDF", () => {
    const parsed = read("Hugo Farrow\nhugo.farrow@example.test\n(918) 555-0133\n\nWork Experience________________\n\nWelder\nRed Fork Fabrication, Tulsa, OK\nFeb 2017\u2011Present\n•Weld pipe and struc-\ntural steel to print, keeping re-\nwork under two percent\n•Set up jigs for a two-\nperson crew\n•Pass every six-\nmonth X-ray inspection\n\nShop Hand\nOsage Tank & Trailer, Tulsa, OK\nAug 2013\u2011Jan 2017\n•Drove the shop truck to the\nBroken Arrow yard twice a week\n\nSkills________________\nMIG, TIG, Stick\n");
    expect(parsed.jobs).toEqual([
      ["Welder", "Red Fork Fabrication", "Tulsa, OK", "2017-2", "now", "", "Weld pipe and structural steel to print, keeping rework under two percent", "Set up jigs for a two-person crew", "Pass every six-month X-ray inspection"],
      ["Shop Hand", "Osage Tank & Trailer", "Tulsa, OK", "2013-8", "2017-1", "", "Drove the shop truck to the Broken Arrow yard twice a week"],
    ]);
    expect(parsed.skills).toEqual(["MIG", "TIG", "Stick"]);
  });

  it("a farm hand's text with its breaks lost", () => {
    const parsed = read("Ola Brandt\nola.brandt@example.test\n701-555-0155\n\nExperienceHeavy Equipment Operator, Prairie Gravel IncApril 2016 – PresentRun loaders and graders on county road jobs\n• Grease and inspect machines daily\n\nFarm Hand, Lund FarmsMay 2011 – March 2016\n• Milked eighty cows twice a day • Fixed fence and hauled hay • Drove the grain truck at harvest\n\nSkillsGrader, Loader, Backhoe\nEducationFargo South High School, 2011\n");
    expect(parsed.jobs).toEqual([
      ["Heavy Equipment Operator", "Prairie Gravel Inc", null, "2016-4", "now", "", "Run loaders and graders on county road jobs", "Grease and inspect machines daily"],
      ["Farm Hand", "Lund Farms", null, "2011-5", "2016-3", "", "Milked eighty cows twice a day", "Fixed fence and hauled hay", "Drove the grain truck at harvest"],
    ]);
    expect(parsed.skills).toEqual(["Grader", "Loader", "Backhoe"]);
    expect(parsed.schools.map(school => school[0])).toEqual(["Fargo South High School"]);
  });
});

describe("columns that cannot be put back", () => {
  const codes = (source: string) => { const result = parseResume(source); return [...result.diagnostics, ...reviewImportedResume(result, source)].map(item => item.code); };
  it("does not deal out dates when there are not as many as jobs", () => {
    const source = damage(AIDE, ["Experience\n\n", "Experience\n\nJan 2021 - Present\nMar 2017 - Dec 2020\n2015 - 2017\n\n"], ["Mesa Verde Home Care\nJan 2021 - Present\n", "Mesa Verde Home Care\n"], ["Corner Star Market\nMar 2017 - Dec 2020\n", "Corner Star Market\n"]);
    expect(picture(source).jobs.filter(job => job[0]).map(job => job.slice(0, 5))).toEqual([["Home Health Aide", "Mesa Verde Home Care", null, "", ""], ["Cashier", "Corner Star Market", null, "", ""]]);
    expect(codes(source).filter(code => code === "import-review-dates")).toHaveLength(2);
  });
  it("says it is unsure when a sidebar runs between the lines of a job", () => {
    const source = damage(AIDE, ["Home Health Aide\nMesa", "Skills\nHome Health Aide\nFirst aid\nMesa"], ["Cashier\nCorner", "Cashier\nLanguages\nCorner"], ["\nSkills\nFirst aid, Meal preparation, Driving\n", ""]);
    expect(codes(source).some(code => /unsure|untitled|import-review/.test(code))).toBe(true);
  });
});

describe("clean text that looks like damage", () => {
  const head = "Mia Holt\nmia.holt@example.test | 303-555-0186\n\nExperience\n\n";
  const jobs = (body: string) => picture(head + body).jobs.map(job => job.slice(0, 2));

  it("keeps employers whose names begin with a section title", () => {
    expect(jobs("Recruiter\nCareerBuilder\n2019 - 2022\n- Called applicants\n\nProgram Aide\nEducationSuperHighway\n2016 - 2019\n- Filed reports\n\nTeacher Aide\nSkillsFuture\n2014 - 2016\n- Helped students\n"))
      .toEqual([["Recruiter", "CareerBuilder"], ["Program Aide", "EducationSuperHighway"], ["Teacher Aide", "SkillsFuture"]]);
  });
  it("keeps somebody who works under their own name, and an employer called Page One", () => {
    expect(jobs("Handyman\nMia Holt\n2015 - 2022\n- Fixed doors\n\nBookseller\nPage One\n2012 - 2015\n- Stocked shelves\n")).toEqual([["Handyman", "Mia Holt"], ["Bookseller", "Page One"]]);
  });
  it("keeps ratings out of the page numbers", () => {
    expect(picture(head + "Cook, Pine Lodge, 2015 - 2022\n- Cooked\n\nLanguages\nEnglish\n5/5\nSpanish\n3/5\n").languages.join()).toContain("5/5");
  });
  it("does not join the next job to an unfinished bullet", () => {
    expect(jobs("Cook, Copper Pot Diner\n- Ran the grill\n- Kept the cooler labelled and\nDishwasher, Harbor Fish House\n- Washed pots\n")).toEqual([["Cook", "Copper Pot Diner"], ["Dishwasher", "Harbor Fish House"]]);
  });
  it("does not read separators between jobs as bullets", () => {
    expect(jobs("Cook\nCopper Pot Diner\n2019 - 2021\n- Ran the grill\n–\nDishwasher\nHarbor Fish House\n2017 - 2019\n- Washed pots\n–\nCashier\nCorner Star Market\n2015 - 2017\n- Counted the drawer\n"))
      .toEqual([["Cook", "Copper Pot Diner"], ["Dishwasher", "Harbor Fish House"], ["Cashier", "Corner Star Market"]]);
  });
  it("does not join a remark to bullets that happen to be equally long", () => {
    const body = "Teacher Aide, Alder School, 2016 - 2019\n- Helped small groups of children learn to read every single morning\n- Walked children to the bus and waited until each one was collected\n- Prepared art supplies, cleaned tables and set out the reading books\n- Took the register, answered the door and called parents about absence\nSeasonal position\n";
    expect(picture(head + body).jobs[0]!.at(-1)).toBe("Took the register, answered the door and called parents about absence");
  });
});

describe("editing a job in a damaged paste", () => {
  const edit = (source: string, index: number, change: Partial<ReturnType<typeof fieldsOf>>) => {
    const result = rewriteJob(source, "auto", index, { ...fieldsOf(source, index), ...change });
    if (!result.ok) throw Error(result.reason);
    return result.source;
  };
  const fieldsOf = (source: string, index: number) => {
    const found = findJobEdits(source, parseResume(source)).find(job => job.index === index);
    if (!found) throw Error("This job can't be edited");
    return found.fields;
  };
  // A wrapped bullet, a page break inside another, odd bullet signs and a repeated name, above and inside both jobs.
  const PASTE = damage(bullets(DRIVER, "\uF0B7"),
    ["daily route of eighteen", "daily route of\nPage 1 of 2\neighteen"], ["signed receipts", "signed re-\nceipts"], ["with a sit-down", "with a\nsit-\ndown"], ["\n\nWarehouse", "\n\nJoan Pickett | Page 2\n\nWarehouse"]);

  it("reads as the clean text does", () => expect(picture(PASTE)).toEqual(picture(DRIVER)));

  it("writes a changed heading over the right lines and leaves the rest of the paste as it was", () => {
    const next = edit(PASTE, 1, { role: "Forklift Operator" });
    expect(next.slice(0, PASTE.indexOf("Warehouse Worker"))).toBe(PASTE.slice(0, PASTE.indexOf("Warehouse Worker")));
    expect(next.slice(next.indexOf("\uF0B7Loaded"))).toBe(PASTE.slice(PASTE.indexOf("\uF0B7Loaded")));
    expect(picture(next)).toEqual(picture(DRIVER.replace("Warehouse Worker", "Forklift Operator")));
  });
  it("replaces all the lines of the bullets", () => {
    const next = edit(PASTE, 0, { highlights: ["Drive a box truck", "Check the tires"] });
    expect(picture(next).jobs[0]!.slice(6)).toEqual(["Drive a box truck", "Check the tires"]);
    expect(next).not.toMatch(/eighteen|ceipts/);
    expect(picture(next).jobs[1]).toEqual(picture(DRIVER).jobs[1]);
  });
  it("swaps, and swaps back", () => {
    const swap = (source: string) => { const result = swapJob(source, "auto", 1); if (!result.ok) throw Error(result.reason); return result.source; };
    const once = swap(PASTE);
    expect(picture(once).jobs[1]!.slice(0, 2)).toEqual(["Tamarack Supply Co", "Warehouse Worker"]);
    expect(picture(swap(once))).toEqual(picture(DRIVER));
  });
  it("edits a job whose date was glued to its employer", () => {
    const source = damage(AIDE, ["Mesa Verde Home Care\nJan 2021", "Mesa Verde Home CareJan 2021"]);
    expect(picture(edit(source, 0, { company: "Sunrise Home Care" }))).toEqual(picture(AIDE.replace("Mesa Verde", "Sunrise")));
  });
  it("refuses, changing nothing, when the heading shares its line with something else", () => {
    const glued = damage(DRIVER, ["Present\n- Drive", "PresentDrive"]);
    expect(findJobEdits(glued, parseResume(glued)).map(job => job.index)).toEqual([1]);
    expect(rewriteJob(glued, "auto", 0, { role: "Driver", company: "Sagebrush Freight", location: "", start: "01/2020", end: "Present", highlights: [] })).toMatchObject({ ok: false });
  });
});
