import { describe, expect, it } from "vitest";
import { findJobEdits, rewriteJob, type JobFields } from "./job-edit";
import { parseResume } from "./index";
import type { DateValue } from "./types";

/**
 * A third round of damage from copy and paste, found by its general shape. Every résumé here is invented. "reads"
 * are damaged résumés with their right reading; "keeps" are clean look-alikes that must read as they always did.
 */

const date = (value: DateValue | null | undefined) => !value ? "" : value.isPresent ? "now" : String(value.year ?? value.raw);
const plain = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

type Job = [title: string, employer: string, ...duties: string[]];
interface Reading {
  name?: string;
  phone?: string | null;
  city?: string | null;
  summary?: string[];
  jobs?: Job[];
  dates?: string[];
  places?: (string | null)[];
  skills?: string[];
  schools?: [school: string, degree: string | null, year: string][];
  papers?: string[];
  languages?: string[];
  extras?: string[];
  unsure?: number;
}
type Case = [name: string, source: string, expected: Reading];

const HEAD = "Ada Quill\nada.quill@example.test | 555-0142\n\n";
const work = (body: string, tail = "") => `${HEAD}Experience\n${body}\n${tail}`;

function read(source: string, wanted: Reading): Reading {
  const result = parseResume(source);
  const { resume } = result;
  const all: Required<Reading> = {
    name: resume.basics.name,
    phone: resume.basics.contact.phone,
    city: resume.basics.contact.location,
    summary: resume.basics.summary,
    // A summary counts as one more duty, so that nothing can hide in it.
    jobs: resume.experience.map((job): Job => [job.role, job.company, ...(job.summary ? [plain(job.summary)] : []), ...job.highlights.map(plain)]),
    dates: resume.experience.map(job => `${date(job.period?.start)}-${date(job.period?.end)}`),
    places: resume.experience.map(job => job.location),
    skills: resume.skills.filter(group => !group.inferred).flatMap(group => group.items).toSorted(),
    schools: resume.education.map(entry => [entry.institution, [entry.degree, entry.field].filter(Boolean).join(", ") || null, date(entry.period?.end)]),
    papers: resume.certifications.map(entry => entry.name),
    languages: resume.languages.map(entry => entry.language),
    extras: resume.extras.flatMap(extra => [extra.title, ...extra.items]),
    unsure: result.diagnostics.filter(item => item.code === "job-title-employer-unsure").length,
  };
  return Object.fromEntries((Object.keys(wanted) as (keyof Reading)[]).map(key => [key, all[key]]));
}
const table = (cases: Case[]) => it.each(cases)("%s", (_name, source, expected) => {
  expect(read(source, expected)).toEqual({ ...expected, ...(expected.skills ? { skills: expected.skills.toSorted() } : {}) });
});

/** A beekeeper with two jobs and a gap after the second bullet, after the first job, and after the last. */
const BEES = (inside = "", between = "", tail = "") => work(`Beekeeper
Lantern Hill Apiary | 2020 to Present
• Inspect sixty hives for mites every second week
• Move colonies to the orchards before bloom
${inside}• Bottle and label honey for the farm stand
${between}Orchard Hand
Tolliver Fruit Growers | 2016 to 2020
• Pruned young pear trees through the winter`, tail);
const BEE_JOBS: Job[] = [
  ["Beekeeper", "Lantern Hill Apiary", "Inspect sixty hives for mites every second week", "Move colonies to the orchards before bloom", "Bottle and label honey for the farm stand"],
  ["Orchard Hand", "Tolliver Fruit Growers", "Pruned young pear trees through the winter"]];

describe("Q1 a side section pasted into the jobs", () => {
  describe("reads", () => table([
    ["languages between bullets", BEES("Languages\nDutch, Portuguese (conversational)\n"), { jobs: BEE_JOBS, languages: ["Dutch", "Portuguese"] }],
    ["in capitals", BEES("LANGUAGES\nDutch, Portuguese\n"), { jobs: BEE_JOBS, languages: ["Dutch", "Portuguese"] }],
    ["skills on two lines", BEES("Skills\nSmoker use, Hive building\nHoney grading\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building", "Honey grading"] }],
    ["skills one to a line", BEES("Skills\nSmoker use\nHive building\nHoney grading\nTruck driving\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building", "Honey grading", "Truck driving"] }],
    ["a certificate", BEES("Certifications\nMaster Beekeeper Program, Level One\n"), { jobs: BEE_JOBS, skills: [], unsure: 0 }],
    ["licences", BEES("Licenses\nPesticide Applicator License\nClass B Driver License\n"), { jobs: BEE_JOBS, papers: ["Pesticide Applicator License", "Class B Driver License"] }],
    ["a school", BEES("Education\nHarrow Valley Community College\nCertificate in Horticulture, 2015\n"), { jobs: BEE_JOBS, schools: [["Harrow Valley Community College", "Certificate, Horticulture", "2015"]] }],
    ["between two jobs", BEES("", "Certifications\nWilderness First Aid\n"), { jobs: BEE_JOBS, papers: ["Wilderness First Aid"] }],
    ["skills between two jobs", BEES("", "Skills\nSmoker use, Hive building\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building"] }],
    ["two sections in a row", BEES("Skills\nSmoker use, Hive building\nLanguages\nDutch\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building"], languages: ["Dutch"] }],
    ["one inside and one between", BEES("Languages\nDutch\n", "Skills\nSmoker use, Hive building\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building"], languages: ["Dutch"] }],
    ["beside a section of the same kind", BEES("Skills\nSmoker use, Hive building\n", "", "\nSkills\nHoney grading\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building", "Honey grading"] }],
    ["with items under another sign", BEES("Skills\n- Smoker use\n- Hive building\n"), { jobs: BEE_JOBS, skills: ["Smoker use", "Hive building"] }],
    ["in the last job", work("Ferry Deckhand, Corbel Island Line, 2019 - Present\n- Handle lines at both landings\nLanguages\nTagalog, English\n- Direct cars to their lanes", "\nEducation\nPine High School, 2012\n"),
      { jobs: [["Ferry Deckhand", "Corbel Island Line", "Handle lines at both landings", "Direct cars to their lanes"]], languages: ["Tagalog", "English"], schools: [["Pine High School", null, "2012"]] }],
    ["below a page mark", BEES("Page 1 of 2\nLanguages\nDutch\n"), { jobs: BEE_JOBS, languages: ["Dutch"] }],
    ["under numbered jobs in one line", work("Piano Tuner | Ostrava Music Hall | 2018 - Present\n* Tune the stage grand before each concert\n* Replace worn hammers and strings\nCertifications\nRegistered Piano Technician\nInstrument Repairer | Bellows & Reed | 2013 - 2018\n* Patched accordion bellows"),
      { jobs: [["Piano Tuner", "Ostrava Music Hall", "Tune the stage grand before each concert", "Replace worn hammers and strings"], ["Instrument Repairer", "Bellows & Reed", "Patched accordion bellows"]], papers: ["Registered Piano Technician"] }],
  ]));
  describe("keeps", () => table([
    ["a label over bullets of the job", BEES("Achievements\n• Won the county honey prize twice\n"), { jobs: [["Beekeeper", "Lantern Hill Apiary", "Inspect sixty hives for mites every second week", "Move colonies to the orchards before bloom"], ["", "Achievements", "Won the county honey prize twice", "Bottle and label honey for the farm stand"], BEE_JOBS[1]!] }],
    ["real sections with no gaps between them", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves\nSkills\nLamination, Scoring\nEducation\nPine High School, 2012\nLanguages\nDutch"),
      { jobs: [["Baker", "Hill Bakery", "Shaped loaves"]], skills: ["Lamination", "Scoring"], schools: [["Pine High School", null, "2012"]], languages: ["Dutch"] }],
    ["a bulleted skills section at the end", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves\nSkills\n• Lamination\n• Scoring"), { jobs: [["Baker", "Hill Bakery", "Shaped loaves"]], skills: ["Lamination", "Scoring"] }],
    ["a skills section after a gap, then bulleted tools", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves", "\nSkills\nBaking and pastry\n• Lamination\n• Scoring\n"), { jobs: [["Baker", "Hill Bakery", "Shaped loaves"]], skills: ["Baking and pastry", "Lamination", "Scoring"] }],
    ["schools with their own bullets", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves", "\nEducation\nPine High School, 2012\n• Honor roll\n"), { jobs: [["Baker", "Hill Bakery", "Shaped loaves"]], schools: [["Pine High School", null, "2012"]] }],
    ["an employer named like a heading", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves\nRecognition\nStore Clerk\n2015 - 2018\n• Stocked"), { jobs: [["Baker", "Hill Bakery", "Shaped loaves"], ["Store Clerk", "Recognition", "Stocked"]] }],
  ]));
});

describe("Q2 two columns read row by row", () => {
  const PAINTER = "Wren Quillfoyle";
  describe("reads", () => table([
    ["a list beside the contact lines", `${PAINTER} | Abilities
wren.quillfoyle@example.test | gold leaf, hand lettering
406-555-0119 | Missoula, MT | vinyl masking

Profile | Schooling
Sign painter who works from scaffold or bench. | Flathead Valley Community College, A.A.S. in Graphic Design, 2017

Experience
Sign Painter, Copper Rail Signs, 2018 - Present
• Letter shop windows`, { name: PAINTER, phone: "406-555-0119", city: "Missoula, MT", summary: ["Sign painter who works from scaffold or bench."], skills: ["gold leaf", "hand lettering", "vinyl masking"], schools: [["Flathead Valley Community College", "A.A.S., Graphic Design", "2017"]], jobs: [["Sign Painter", "Copper Rail Signs", "Letter shop windows"]] }],
    ["licences beside the name", `Teo Marchetti | Licenses
teo.marchetti@example.test | Crane Operator License
555-010-4433 | Forklift Operator License

Experience
Rigger, Dunmore Hoist, 2017 - Present
• Set slings for bridge beams`, { name: "Teo Marchetti", phone: "555-010-4433", papers: ["Crane Operator License", "Forklift Operator License"], jobs: [["Rigger", "Dunmore Hoist", "Set slings for bridge beams"]] }],
    ["a school beside the first job", `Ines Okoro
ines.okoro@example.test | 555-010-7781

Experience | Education
Pastry Cook, Larch Street Bakery, 2019 - Present | Tidewater Culinary Institute, Diploma, 2018
• Laminate croissant dough before dawn
• Glaze and box the wedding orders`, { jobs: [["Pastry Cook", "Larch Street Bakery", "Laminate croissant dough before dawn", "Glaze and box the wedding orders"]], dates: ["2019-now"], schools: [["Tidewater Culinary Institute", "Diploma", "2018"]] }],
    ["a tab between the columns", `Ines Okoro\tSkills
ines.okoro@example.test\tLamination
555-010-7781\tSugar work

Experience\tLanguages
Pastry Cook, Larch Street Bakery\tIgbo
2019 - Present\tFrench
• Laminate croissant dough before dawn`, { name: "Ines Okoro", phone: "555-010-7781", skills: ["Lamination", "Sugar work"], languages: ["Igbo", "French"], jobs: [["Pastry Cook", "Larch Street Bakery", "Laminate croissant dough before dawn"]] }],
    ["a wide gap, down the side of the jobs", `Hollis Vane
hollis.vane@example.test | 555-010-2290

Experience                                                  Skills
Glazier, Northlight Windows                                 Lead cutting
2018 - Present                                              Putty work
• Cut and set church glass                                  Scaffold safety
• Seal storm panes before winter
Glass Apprentice, Alder Panes
2015 - 2018
• Swept and sorted cullet`, { skills: ["Lead cutting", "Putty work", "Scaffold safety"], jobs: [["Glazier", "Northlight Windows", "Cut and set church glass", "Seal storm panes before winter"], ["Glass Apprentice", "Alder Panes", "Swept and sorted cullet"]], dates: ["2018-now", "2015-2018"] }],
    ["a side column with two headings and a gap", `Hollis Vane\tSkills
Glazier\tLead cutting
hollis.vane@example.test\tPutty work
\tLanguages
Summary\tWelsh
Cuts and sets stained glass for old churches.\tEnglish

Experience
Glazier, Northlight Windows, 2018 - Present
• Cut church glass`, { name: "Hollis Vane", skills: ["Lead cutting", "Putty work"], languages: ["Welsh", "English"], summary: ["Cuts and sets stained glass for old churches."], jobs: [["Glazier", "Northlight Windows", "Cut church glass"]] }],
    ["a lost space after a comma beside it", `Teo Marchetti | Skills
teo.marchetti@example.test | rigging, signaling

Experience | Education
Rigger,Dunmore Hoist, 2017 - Present | Lakeside Technical College, Certificate in Rigging, 2016
• Set slings for bridge beams`, { skills: ["rigging", "signaling"], schools: [["Lakeside Technical College", "Certificate, Rigging", "2016"]], jobs: [["Rigger", "Dunmore Hoist", "Set slings for bridge beams"]] }],
  ]));
  describe("keeps", () => table([
    ["contact lines and a headline", `Teo Marchetti | Rigger\nteo.marchetti@example.test | 555-010-4433 | Toledo, OH\n\nExperience\nRigger | Dunmore Hoist | 2017 - Present\n• Set slings`,
      { name: "Teo Marchetti", phone: "555-010-4433", city: "Toledo, OH", jobs: [["Rigger", "Dunmore Hoist", "Set slings"]], skills: [] }],
    ["a headline that is also a heading", `Teo Marchetti | Software\nteo.marchetti@example.test | 555-010-4433 | Toledo, OH\n\nExperience\nTester | Dunmore Labs | 2017 - Present\n• Wrote tests`,
      { name: "Teo Marchetti", phone: "555-010-4433", city: "Toledo, OH", jobs: [["Tester", "Dunmore Labs", "Wrote tests"]] }],
    ["a department named like a heading", work("Program Manager | Education\nHarbor Science Museum | 2017 - 2020\n• Ran the school visits\n\nGuide | Harbor Science Museum | 2015 - 2017\n• Led tours"),
      { jobs: [["Program Manager", "Education", "Harbor Science Museum", "Ran the school visits"], ["Guide", "Harbor Science Museum", "Led tours"]], schools: [] }],
    ["dates set to the right", work("Rigger                                     2017 - Present\nDunmore Hoist                              Toledo, OH\n• Set slings"), { jobs: [["Rigger", "Dunmore Hoist", "Set slings"]], places: ["Toledo, OH"], dates: ["2017-now"] }],
    ["a grid of skills", work("Rigger, Dunmore Hoist, 2017 - Present\n• Set slings", "\nSkills\nKnots          Splicing          Signaling\nLoad charts    Welding           Languages\n"), { skills: ["Knots", "Splicing", "Signaling", "Load charts", "Welding", "Languages"] }],
    ["the heading of a combined section", `${HEAD}Education | Certifications\nPine High School, 2012\n\nExperience\nRigger | Dunmore Hoist | 2017 - Present\n• Set slings`, { jobs: [["Rigger", "Dunmore Hoist", "Set slings"]] }],
  ]));
});

describe("Q3 hyphen bullets run together", () => {
  describe("reads", () => table([
    ["three on a line", work("Chimney Sweep - Copperbeck Hearth Service\n2021 to Present\n- Brush flues and vacuum smoke shelves in older homes- Photograph cracked liners for the estimate- Seal crowns before first frost"),
      { jobs: [["Chimney Sweep", "Copperbeck Hearth Service", "Brush flues and vacuum smoke shelves in older homes", "Photograph cracked liners for the estimate", "Seal crowns before first frost"]] }],
    ["in two jobs", work("Tailor, Hem House, 2019 - Present\n- Fit suits for forty clients a month- Order thread and buttons twice yearly\n- Press\nPresser, Alder Cleaners, 2016 - 2019\n- Steamed shirts for hotel guests nightly- Tagged and bagged finished orders daily"),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month", "Order thread and buttons twice yearly", "Press"], ["Presser", "Alder Cleaners", "Steamed shirts for hotel guests nightly", "Tagged and bagged finished orders daily"]] }],
    ["after a stop, a number and a bracket", work("Tailor, Hem House, 2019 - Present\n- Fit suits for forty clients a month.- Cut waste on cloth by 15%- Trained three new hires (all part-time)- Closed the shop on weekends"),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month.", "Cut waste on cloth by 15%", "Trained three new hires (all part-time)", "Closed the shop on weekends"]] }],
    ["and wrapped", work("Tailor, Hem House, 2019 - Present\n- Fit suits for forty clients a month- Order thread and buttons\nfrom two mills- Closed the shop on weekends"),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month", "Order thread and buttons from two mills", "Closed the shop on weekends"]] }],
    ["with an asterisk", work("Tailor, Hem House, 2019 - Present\n* Fit suits for forty clients a month* Order thread and buttons twice yearly"),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month", "Order thread and buttons twice yearly"]] }],
  ]));
  describe("keeps", () => table([
    ["words that share an ending", work("Tailor, Hem House, 2019 - Present\n- Led full- and part-time staff on the A- and B-shift every week"), { jobs: [["Tailor", "Hem House", "Led full- and part-time staff on the A- and B-shift every week"]] }],
    ["capitals that share an ending", work("Tailor, Hem House, 2019 - Present\n- Covered the North- South route"), { jobs: [["Tailor", "Hem House", "Covered the North- South route"]] }],
    ["a title in a line with no bullet", work("Tailor- Hem House, 2019 - Present\n- Fit suits"), { dates: ["2019-now"] }],
    ["a dash after a few words", work("Tailor, Hem House, 2019 - Present\n- Special projects- Rebuilt the cutting table for the shop"), { jobs: [["Tailor", "Hem House", "Special projects- Rebuilt the cutting table for the shop"]] }],
  ]));
});

describe("Q5 jobs with nothing below their headers", () => {
  describe("reads", () => table([
    ["title at employer over place and dates", work("Glass Cutter at Sunmere Art Glass\nBurlington, VT | 2021 - Present\nKiln Loader at Slate Point Pottery\nBurlington, VT | 2018 - 2021"),
      { jobs: [["Glass Cutter", "Sunmere Art Glass"], ["Kiln Loader", "Slate Point Pottery"]], dates: ["2021-now", "2018-2021"], places: ["Burlington, VT", "Burlington, VT"] }],
    ["three of them, one with bullets", work("Usher at Orpheum Hall\nSalem, OR | 2021 - Present\n• Seat late guests\nTicket Taker at Rowan Cinema\nSalem, OR | 2019 - 2021\nRide Operator at Pike Fair\nAlbany, OR | 2017 - 2019\nCaddie at Fir Links\nAlbany, OR | 2015 - 2017\n• Carried bags"),
      { jobs: [["Usher", "Orpheum Hall", "Seat late guests"], ["Ticket Taker", "Rowan Cinema"], ["Ride Operator", "Pike Fair"], ["Caddie", "Fir Links", "Carried bags"]], dates: ["2021-now", "2019-2021", "2017-2019", "2015-2017"] }],
    ["with commas", work("Usher, Orpheum Hall\nSalem, OR | 2021 - Present\nTicket Taker, Rowan Cinema\nSalem, OR | 2019 - 2021"), { jobs: [["Usher", "Orpheum Hall"], ["Ticket Taker", "Rowan Cinema"]], dates: ["2021-now", "2019-2021"] }],
    ["with the dates first", work("Usher at Orpheum Hall\n2021 - Present | Salem, OR\nTicket Taker at Rowan Cinema\n2019 - 2021 | Salem, OR"), { jobs: [["Usher", "Orpheum Hall"], ["Ticket Taker", "Rowan Cinema"]], dates: ["2021-now", "2019-2021"] }],
  ]));
  describe("keeps", () => table([
    ["a sentence and a dated remark", work("Glass Cutter at Sunmere Art Glass\nBurlington, VT | 2021 - Present\nTrained at the county yard\nLed the night crew in 2022"), { dates: ["2021-now"] }],
    ["a line about the job", work("Glass Cutter at Sunmere Art Glass\nBurlington, VT | 2021 - Present\nWorked at the kiln most nights\n• Cut panes"), { jobs: [["Glass Cutter", "Sunmere Art Glass", "Worked at the kiln most nights", "Cut panes"]] }],
  ]));
});

describe("Q6 schooling with an unusual provider", () => {
  const under = (title: string, line: string) => work("Farrier, Elm Forge, 2016 - 2019\n• Shod horses", `\n${title}\n${line}\n`);
  describe("reads", () => table([
    ["an apprenticeship and its level", under("Training", "Cascade Farriers Guild Apprenticeship, Level 2, 2024"), { schools: [["Cascade Farriers Guild Apprenticeship", "Level 2", "2024"]], papers: [] }],
    ["the same in small letters", under("training", "Tri-County Pipefitters Apprenticeship, Year 3, 2021"), { schools: [["Tri-County Pipefitters Apprenticeship", "Year 3", "2021"]], papers: [] }],
    ["initials and a programme", under("Education", "Teton County TVI, Marine Canvas Program, 2016"), { schools: [["Teton County TVI", "Marine Canvas Program", "2016"]], papers: [] }],
    ["a town and a diploma", under("Education", "Harlan RVTC, Welding Technology Diploma, 2014"), { schools: [["Harlan RVTC", "Welding Technology Diploma", "2014"]], papers: [] }],
    ["a workshop and its course", under("Training", "Ember Row Workshop, Blade Forging Course, 2019"), { schools: [["Ember Row Workshop", "Blade Forging Course", "2019"]], papers: [] }],
  ]));
  describe("keeps", () => table([
    ["cards under Training", under("Training", "Forklift Operator Card, Level 2, 2024\nFirst Aid, Red Cross, 2022"), { schools: [], papers: ["Forklift Operator Card", "First Aid"] }],
    ["a certificate and who gave it", under("Certifications", "Welding Certificate, Harlan Trade Board, 2020"), { schools: [], papers: ["Welding Certificate"] }],
    ["a school with a comma", under("Education", "University of Wisconsin, Stevens Point, 2016"), { schools: [["University of Wisconsin, Stevens Point", null, "2016"]] }],
  ]));
});

describe("Q7 a second title under the same employer", () => {
  const canvas = (indent: string, dash = "--") => work(`Marram Canvas Co ${dash} Loft Foreman (Astoria, OR)        April 2022 - Present
- Cut panels from the plotter
- Assign repair tickets to three stitchers
${indent}Sail Stitcher (Astoria, OR)        June 2019 - March 2022
- Hand-sewed bolt ropes and clew rings`);
  const jobs: Job[] = [["Loft Foreman", "Marram Canvas Co", "Cut panels from the plotter", "Assign repair tickets to three stitchers"], ["Sail Stitcher", "Marram Canvas Co", "Hand-sewed bolt ropes and clew rings"]];
  describe("reads", () => table([
    ["indented", canvas("  "), { jobs, dates: ["2022-now", "2019-2022"], places: ["Astoria, OR", "Astoria, OR"] }],
    ["at the margin", canvas(""), { jobs, dates: ["2022-now", "2019-2022"] }],
    ["after an en dash", canvas("    ", "–"), { jobs }],
    ["with tabs, and another employer below", work("Pell Dairy - Herd Manager (Tulare, CA)\t2020 - Present\n• Track calving dates\n  Milker (Tulare, CA)\t2017 - 2020\n• Milked two hundred cows\nHay Barn Feeds - Yard Hand (Visalia, CA)\t2015 - 2017\n• Stacked bales"),
      { jobs: [["Herd Manager", "Pell Dairy", "Track calving dates"], ["Milker", "Pell Dairy", "Milked two hundred cows"], ["Yard Hand", "Hay Barn Feeds", "Stacked bales"]] }],
  ]));
  describe("keeps", () => table([
    ["indented text that goes on", work("Pell Dairy - Herd Manager (Tulare, CA)        2020 - Present\n- Track calving dates for the whole herd and\n  plan the breeding calendar for 2021 - 2022\n- Order feed"), { jobs: [["Herd Manager", "Pell Dairy", "Track calving dates for the whole herd and plan the breeding calendar for 2021 - 2022", "Order feed"]] }],
    ["a job with its own employer", work("Pell Dairy - Herd Manager (Tulare, CA)        2020 - Present\n- Track calving dates\n  Hay Barn Feeds - Yard Hand (Tulare, CA)        2015 - 2017\n- Stacked bales"), { jobs: [["Herd Manager", "Pell Dairy", "Track calving dates"], ["Yard Hand", "Hay Barn Feeds", "Stacked bales"]] }],
    ["another town", work("Pell Dairy - Herd Manager (Tulare, CA)        2020 - Present\n- Track calving dates\nHay Barn (Boise, ID)        2015 - 2017\n- Stacked bales"), { jobs: [["Herd Manager", "Pell Dairy", "Track calving dates"], ["", "Hay Barn", "Stacked bales"]] }],
  ]));
});

describe("Q8 a title broken over two lines", () => {
  describe("reads", () => table([
    ["before the employer", work("Antique Clock\nRestorer, Pendulum House - Marfa, TX (01/2020\nto Present)\n• Rebush worn pivot holes"), { jobs: [["Antique Clock Restorer", "Pendulum House", "Rebush worn pivot holes"]], dates: ["2020-now"], places: ["Marfa, TX"] }],
    ["with the employer on a third line", work("Community Garden\nCoordinator\nPlum Street Commons - Dayton, OH\n2019 - 2022\n• Assigned plots"), { jobs: [["Community Garden Coordinator", "Plum Street Commons", "Assigned plots"]], places: ["Dayton, OH"] }],
    ["with the dates on the line", work("Night Shift Packing\nSupervisor, Larkin Bread Co, 2019 - 2022\n• Ran the ovens"), { jobs: [["Night Shift Packing Supervisor", "Larkin Bread Co", "Ran the ovens"]] }],
    ["written whole for another job", work("Piano\nTuner, Ostrava Hall, 2019 - 2022\n• Tuned the grand\n\nPiano Tuner, Bellows Hall, 2016 - 2019\n• Tuned uprights"), { jobs: [["Piano Tuner", "Ostrava Hall", "Tuned the grand"], ["Piano Tuner", "Bellows Hall", "Tuned uprights"]] }],
  ]));
  describe("keeps", () => table([
    ["employer over title", work("Pendulum House\nRestorer\n2019 - 2022\n• Rebushed clocks\n\nBrass Lantern\nCook\n2016 - 2019\n• Fried fish"), { jobs: [["Restorer", "Pendulum House", "Rebushed clocks"], ["Cook", "Brass Lantern", "Fried fish"]] }],
    ["employer over title and place", work("Pendulum House\nManager, Marfa, TX\n2019 - 2022\n• Kept the books"), { jobs: [["Manager", "Pendulum House", "Kept the books"]] }],
    ["employer over title and dates", work("Pendulum House\nManager, 2019 - 2022\n• Kept the books"), { jobs: [["Manager", "Pendulum House", "Kept the books"]] }],
    ["employer over title and department", work("Harlan Hospital\nSupervisor, Food Services, 2019 - 2022\n• Planned menus"), { jobs: [["Supervisor, Food Services", "Harlan Hospital", "Planned menus"]] }],
    ["title over employer", work("Clock Restorer\nPendulum House\n2019 - 2022\n• Rebushed clocks"), { jobs: [["Clock Restorer", "Pendulum House", "Rebushed clocks"]] }],
  ]));
});

describe("Q9 an unspaced hyphen between title and employer", () => {
  describe("reads", () => table([
    ["over the dates", work("Puppet Builder-Moonlantern Theatre\nAugust 2020 - Present\n• Carve foam heads and rig rod arms"), { jobs: [["Puppet Builder", "Moonlantern Theatre", "Carve foam heads and rig rod arms"]] }],
    ["with a hyphen in the employer", work("Line Cook-Hart-Dell Kitchen\n2019 - 2021\n• Ran the grill\n\nDelivery Driver-Alder Foods\n2016 - 2019\n• Drove the van"), { jobs: [["Line Cook", "Hart-Dell Kitchen", "Ran the grill"], ["Delivery Driver", "Alder Foods", "Drove the van"]] }],
    ["a title that no list knows, beside others", work("Set Carpenter-Moonlantern Theatre\n2019 - 2021\n• Built flats\n\nWig Stylist-Alder Opera House\n2016 - 2019\n• Set curls"), { jobs: [["Set Carpenter", "Moonlantern Theatre", "Built flats"], ["Wig Stylist", "Alder Opera House", "Set curls"]] }],
    ["with the dates on the line", work("Line Cook-Hart Street Kitchen, 2019 - 2021\n• Ran the grill"), { jobs: [["Line Cook", "Hart Street Kitchen", "Ran the grill"]] }],
  ]));
  describe("keeps", () => table([
    ["titles with a hyphen", work("Assistant-Manager, Alder Foods\n2019 - 2021\n• Ran the floor\n\nEditor-in-Chief, Harbor Weekly\n2016 - 2019\n• Ran the desk"), { jobs: [["Assistant-Manager", "Alder Foods", "Ran the floor"], ["Editor-in-Chief", "Harbor Weekly", "Ran the desk"]] }],
    ["names with a hyphen", work("Cashier\nCoca-Cola Bottling\n2019 - 2021\n• Rang sales\n\nClerk\nHart-Dell Kitchen\n2016 - 2019\n• Filed"), { jobs: [["Cashier", "Coca-Cola Bottling", "Rang sales"], ["Clerk", "Hart-Dell Kitchen", "Filed"]] }],
    ["two titles in one", work("Owner-Operator\nBlue Heron Hauling\n2019 - 2021\n• Hauled gravel\n\nDriver-Warehouse Associate\nAlder Foods\n2016 - 2019\n• Loaded trucks"), { jobs: [["Owner-Operator", "Blue Heron Hauling", "Hauled gravel"], ["Driver-Warehouse Associate", "Alder Foods", "Loaded trucks"]] }],
  ]));
});

describe("Q10 dates broken before their dash", () => {
  const cobbler = (one: string, two: string) => work(`Cobbler, Ninth Street Shoe Hospital - Kalispell, MT ${one}\n${two}\n• Resole welted boots and stitch torn uppers`);
  const jobs: Job[] = [["Cobbler", "Ninth Street Shoe Hospital", "Resole welted boots and stitch torn uppers"]];
  describe("reads", () => table([
    ["in brackets", cobbler("(Sept. 2021", "– now)"), { jobs, dates: ["2021-now"] }],
    ["with a hyphen", cobbler("| May 2019", "- June 2021"), { jobs, dates: ["2019-2021"] }],
    ["with a word", cobbler("(2019", "to Present)"), { jobs, dates: ["2019-now"] }],
    ["on lines of their own", work("Cobbler\nNinth Street Shoe Hospital\nMarch 2019\n– April 2021\n• Resole welted boots"), { jobs: [["Cobbler", "Ninth Street Shoe Hospital", "Resole welted boots"]], dates: ["2019-2021"] }],
  ]));
  describe("keeps", () => table([
    ["a bullet that starts with a year", work("Cobbler, Shoe Hospital, 2019\n- 2019 award for service\n- Resoled boots"), { jobs: [["Cobbler", "Shoe Hospital", "2019 award for service", "Resoled boots"]] }],
    ["a finished range", work("Cobbler, Shoe Hospital, 2016 - 2019\n- 2021\n- Resoled boots"), { dates: ["2016-2019"] }],
  ]));
});

describe("Q11 a heading straight below a line about references", () => {
  const refs = (body: string) => work("Diver, Reef House, 2019 - 2022\n• Fed the rays", `\nReferences\n${body}`);
  describe("reads", () => table([
    ["licences", refs("Available on request.\nLicenses\nPool Operator License #PO-2291"), { papers: ["Pool Operator License #PO-2291"], extras: [] }],
    ["languages", refs("Available upon request\nLanguages\nDutch, Welsh"), { languages: ["Dutch", "Welsh"], extras: [] }],
    ["with no heading of their own", work("Diver, Reef House, 2019 - 2022\n• Fed the rays", "\nReferences available upon request\nTraining\nLakeside Technical College, Diving Certificate, 2018"), { schools: [["Lakeside Technical College", "Diving Certificate", "2018"]] }],
  ]));
  it("keeps a label among real referees hidden", () => {
    const text = JSON.stringify(parseResume(refs("Mara Pell, Manager, 555-010-3344\nLanguages\nTomas Reed, 555-010-9988")).resume);
    expect(text).not.toMatch(/Mara|Tomas|9988|3344/);
    const mixed = JSON.stringify(parseResume(refs("Available on request.\nLicenses\nTomas Reed, 555-010-9988")).resume);
    expect(mixed).not.toMatch(/Tomas|9988/);
  });
});

describe("Q12 a note about a promotion behind a title", () => {
  describe("reads", () => table([
    ["moved up", work("Snowmaker (moved up to Slope Lead) | Osprey Notch Ski Area | 2018 - 2020\n• Set fan guns overnight"), { jobs: [["Snowmaker", "Osprey Notch Ski Area", "moved up to Slope Lead", "Set fan guns overnight"]] }],
    ["promoted from, on two lines", work("Shift Lead (promoted from Cashier)\nAlder Foods\n2018 - 2020\n• Closed the store"), { jobs: [["Shift Lead", "Alder Foods", "promoted from Cashier", "Closed the store"]] }],
  ]));
  describe("keeps", () => table([
    ["what kind of job it was", work("Nurse Aide (Night Shift) | Oak House | 2018 - 2020\n• Took vitals\n\nNurse Aide (PRN) | Elm House | 2016 - 2018\n• Took vitals"), { jobs: [["Nurse Aide (Night Shift)", "Oak House", "Took vitals"], ["Nurse Aide (PRN)", "Elm House", "Took vitals"]] }],
  ]));
});

describe("gaps, bars and titles between the rows", () => {
  const jobs: Job[] = [["Cook", "Copper Pot", "Ran the grill on weekends"], ["Baker", "Alder Mill", "Shaped loaves by hand"]];
  const cook = "Cook | Copper Pot | 2019 - 2022\n• Ran the grill on weekends", baker = "Baker | Alder Mill | 2016 - 2019\n• Shaped loaves by hand";
  describe("reads", () => table([
    ["languages with a gap on both sides", work(`${cook}\n\nLanguages\nDutch, Welsh\n\n${baker}`), { jobs, languages: ["Dutch", "Welsh"] }],
    ["skills with a gap on both sides", work(`${cook}\n\nSkills\nSauces, Pastry\n\n${baker}`), { jobs, skills: ["Sauces", "Pastry"] }],
    ["a column by bars from the name down into the jobs", "Ada Quill | Skills\nada.quill@example.test | Sauces\n\nExperience | Pastry\nCook, Copper Pot | Grilling\n2019 - 2022\n• Ran the grill on weekends\n\nBaker, Alder Mill\n2016 - 2019\n• Shaped loaves by hand",
      { name: "Ada Quill", jobs, skills: ["Sauces", "Pastry", "Grilling"] }],
    ["a rank over the rest of a title", work("Senior Wig\nStylist | Moonlantern Opera | 2019 - 2022\n• Set curls\n\nBaker | Alder Mill | 2016 - 2019\n• Shaped loaves by hand"), { jobs: [["Senior Wig Stylist", "Moonlantern Opera", "Set curls"], jobs[1]!] }],
    ["a title over an employer with its kind of work", work("Harbor Seal\nTrainer\nBlue Heron · Full-time\n2019 - 2022\n• Fed the seals"), { jobs: [["Harbor Seal Trainer", "Blue Heron", "Fed the seals"]] }],
    ["a title that could be an employer, as unsure", work("Silver Harp\nTuner | Moonlantern | 2019 - 2022\n• Tuned harps\n\nBaker | Alder Mill | 2016 - 2019\n• Shaped loaves by hand"), { unsure: 1 }],
  ]));
  describe("keeps", () => table([
    ["skills that end the jobs", work(`${cook}\n\nSkills\nSauces, Pastry\n\nEducation\nPine High School, 2012`), { jobs: jobs.slice(0, 1), skills: ["Sauces", "Pastry"], schools: [["Pine High School", null, "2012"]] }],
    ["papers with their own dates that end the jobs", work(`${cook}\n\nCertifications\nFood Safety Certificate\n\nServSafe Alcohol | City Guild | 2019 - 2022`), { jobs: jobs.slice(0, 1) }],
    ["a contact line with bars under the name", `Ada Quill | Cook\nada.quill@example.test | 555-0142 | Marfa, TX\n\nExperience\n${cook}`, { name: "Ada Quill", jobs: jobs.slice(0, 1), phone: "555-0142" }],
    ["a rank in an employer's name over its division", work("General Harbor\nSupervisor, Dredging Division, 2019 - 2022\n• Ran the crew"), { jobs: [["Supervisor, Dredging Division", "General Harbor", "Ran the crew"]] }],
    ["an employer over a title and a dated line with its length", work("Tarn Digital Foods\nPacker\nFebruary 2018 - December 2019 (1 year 11 months)\n• Packed boxes"), { jobs: [["Packer", "Tarn Digital Foods", "Packed boxes"]], unsure: 0 }],
  ]));
  it("reads a long row of signs before a word at once", () => {
    const start = performance.now();
    parseResume(work(`${"* ".repeat(60)}x\n${"*".repeat(60)}x\n${cook}`));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("job edits in repaired jobs", () => {
  const baker = "Baker | Alder Mill | 2016 - 2019\n• Shaped loaves by hand\n";
  const cases: [name: string, source: string, editable?: number[]][] = [
    ["a section between the bullets", work(`Cook | Copper Pot | 2019 - 2022\n• Ran the grill on weekends\nLanguages\nDutch, Welsh\n• Ordered fish from the harbor\n\n${baker}`)],
    ["a section between the jobs", work(`Cook | Copper Pot | 2019 - 2022\n• Ran the grill on weekends\n\nLanguages\nDutch, Welsh\n\n${baker}`)],
    // The rows of the first job hold parts of the other column, so it cannot be edited alone.
    ["a second column", `Ada Quill\nada.quill@example.test\n\nExperience | Skills\nCook, Copper Pot | Sauces\n2019 - 2022 | Grilling\n• Ran the grill on weekends | Pastry\n\n${baker}`, [1]],
    ["bullets run together", work(`Cook | Copper Pot | 2019 - 2022\n- Ran the grill on weekends- Ordered fish from the harbor- Trained two line cooks\n\n${baker}`)],
    ["a title on two lines", work(`Antique Clock\nRestorer, Pendulum House - Marfa, TX (01/2020\nto Present)\n• Rebush worn pivot holes\n\n${baker}`)],
    ["dates on two lines", work(`Cobbler, Shoe Hospital - Kalispell, MT (Sept. 2021\n– now)\n• Resole welted boots\n\n${baker}`)],
    ["a hyphen between title and employer", work(`Line Cook-Hart Street Kitchen\n2019 - 2021\n• Ran the grill\n\n${baker}`)],
    ["a note behind the title", work(`Snowmaker (moved up to Slope Lead) | Osprey Notch Ski Area | 2018 - 2020\n• Set fan guns overnight\n\n${baker}`)],
    ["a note behind a title of its own line", work(`Shift Lead (promoted from Cashier)\nAlder Foods\n2018 - 2020\n• Closed the store\n\n${baker}`)],
    ["a second title below the employer", work("Harbor Aquarium, Kalispell, MT\nSenior Diver          2020 - 2022\n• Fed the rays\n   Diver          2018 - 2020\n   • Cleaned the tanks\n")],
  ];
  it.each(cases)("%s", (_name, source, editable = [0, 1]) => {
    const before = parseResume(source);
    const edits = findJobEdits(source, before);
    expect(edits.map(edit => edit.index)).toEqual(editable);
    for (const edit of edits) {
      expect(rewriteJob(source, "auto", edit.index, edit.fields)).toEqual({ ok: true, source });
      const wanted: JobFields[] = [{ ...edit.fields, role: "Night Porter" }, { ...edit.fields, highlights: [...edit.fields.highlights, "Swept the floor"] }, { ...edit.fields, highlights: [] }];
      for (const fields of wanted) {
        const result = rewriteJob(source, "auto", edit.index, fields);
        // Without duties a job may no longer show as one behind a section: then the edit is refused, and nothing is lost.
        if (!fields.highlights.length && !result.ok) continue;
        expect(result.ok, JSON.stringify([fields, result])).toBe(true);
        if (!result.ok) continue;
        const after = parseResume(result.source);
        expect(findJobEdits(result.source, after).find(job => job.index === edit.index)?.fields).toEqual(fields);
        const rest = ({ resume }: typeof after) => [resume.skills.filter(group => !group.inferred), resume.languages, resume.basics.contact, resume.experience.map((job, i) => i === edit.index ? job.summary : job)];
        expect(rest(after)).toEqual(rest(before));
      }
    }
  });
});
