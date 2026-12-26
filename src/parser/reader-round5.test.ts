import { describe, expect, it } from "vitest";
import { findJobEdits, rewriteJob, type JobFields } from "./job-edit";
import { reviewImportedResume } from "./import-review";
import { parseResume } from "./index";
import type { DateValue } from "./types";

/**
 * More damage of copy and paste, found by its general shape. Every résumé here is invented. "reads" are damaged or
 * unusual ones with their right reading; "keeps" are clean look-alikes that the repairs must leave as they are.
 */

const date = (value: DateValue | null | undefined) => !value ? "" : value.isPresent ? "now" : String(value.year ?? value.raw);
const plain = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

type Job = [title: string, employer: string, ...duties: string[]];
interface Reading {
  name?: string;
  jobs?: Job[];
  dates?: string[];
  places?: (string | null)[];
  skills?: string[];
  schools?: [school: string, degree: string | null, year: string][];
  papers?: string[];
  languages?: string[];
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
    // A summary counts as one more duty, so that nothing can hide in it.
    jobs: resume.experience.map((job): Job => [job.role, job.company, ...(job.summary ? [plain(job.summary)] : []), ...job.highlights.map(plain)]),
    dates: resume.experience.map(job => `${date(job.period?.start)}-${date(job.period?.end)}`),
    places: resume.experience.map(job => job.location),
    skills: resume.skills.filter(group => !group.inferred).flatMap(group => group.items),
    schools: resume.education.map(entry => [entry.institution, entry.degree, date(entry.period?.end)]),
    papers: resume.certifications.map(entry => entry.name),
    languages: resume.languages.map(entry => entry.language),
    unsure: result.diagnostics.filter(item => item.code === "job-title-employer-unsure").length,
  };
  const order = (items: string[]) => items.toSorted();
  all.skills = order(all.skills);
  return Object.fromEntries((Object.keys(wanted) as (keyof Reading)[]).map(key => [key, all[key]]));
}
const table = (cases: Case[]) => it.each(cases)("%s", (_name, source, expected) => {
  expect(read(source, expected)).toEqual({ ...expected, ...(expected.skills ? { skills: expected.skills.toSorted() } : {}) });
});

const LOCKS = (one = "", two = "") => work(`Locksmith, Northshore Lock & Key
April 2019 to Present
• Rekey commercial cylinders for property managers across three counties
${one}• Cut transponder keys from the mobile van
• Log every service call before leaving the lot
${two}• Train two new hires on lockout calls`, "\nSkills\nKey cutting, Van driving\n");
const LOCK_JOB: Job = ["Locksmith", "Northshore Lock & Key", "Rekey commercial cylinders for property managers across three counties", "Cut transponder keys from the mobile van",
  "Log every service call before leaving the lot", "Train two new hires on lockout calls"];

describe("P1 side-column items between the lines of a job", () => {
  describe("reads", () => table([
    ["one with a capital", LOCKS("Master key charting\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "Master key charting"] }],
    ["one in small letters", LOCKS("", "vault door repair\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "vault door repair"] }],
    ["both", LOCKS("Master key charting\n", "vault door repair\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "Master key charting", "vault door repair"] }],
    ["two in a row", LOCKS("Master key charting\nsafe opening\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "Master key charting", "safe opening"] }],
    ["names in capitals, when there are several", LOCKS("Lock Picking\n", "Safe Opening\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "Lock Picking", "Safe Opening"] }],
    ["one between the halves of a broken bullet", work(`Florist, Petal Lane, 2018 - Present
• Arrange wedding and funeral flowers to order for about forty
cold storage care
families a month and deliver them on the day
• Water and trim stock before the doors open every single morning
Ribbon work
• Take telephone orders`, "\nSkills\nWreaths, Bouquets\n"),
      { jobs: [["Florist", "Petal Lane", "Arrange wedding and funeral flowers to order for about forty families a month and deliver them on the day", "Water and trim stock before the doors open every single morning", "Take telephone orders"]], skills: ["Wreaths", "Bouquets", "cold storage care", "Ribbon work"] }],
    ["below the dates, when another stands between bullets", work(`Dental Assistant | Elm Dental | 2017 - 2022
Tray setup
• Seat patients and pass instruments during fillings and crowns
Digital x-rays
• Sterilize the rooms after every visit`, "\nSkills\nCharting, Scheduling\n"),
      { jobs: [["Dental Assistant", "Elm Dental", "Seat patients and pass instruments during fillings and crowns", "Sterilize the rooms after every visit"]], skills: ["Charting", "Scheduling", "Tray setup", "Digital x-rays"] }],
    ["between plain sentences", work(`Shepherd, Lund Farms
2015 - 2020
Moved four hundred ewes between the summer and winter pastures.
Hoof trimming
Helped the vet with lambing every spring and kept the records.`, "\nSkills\nFencing, Shearing\n"),
      { jobs: [["Shepherd", "Lund Farms", "Moved four hundred ewes between the summer and winter pastures.", "Helped the vet with lambing every spring and kept the records."]], skills: ["Fencing", "Shearing", "Hoof trimming"] }],
    ["where the résumé has no other skills", work(`Roofer, Peak Exteriors, 2016 - 2021
• Tear off and replace asphalt shingles on two-storey homes in all weather
Gutter fitting
• Set up ladders and harnesses
chimney flashing
• Load the dump trailer`),
      { jobs: [["Roofer", "Peak Exteriors", "Tear off and replace asphalt shingles on two-storey homes in all weather", "Set up ladders and harnesses", "Load the dump trailer"]], skills: ["Gutter fitting", "chimney flashing"] }],
    ["one below a long bullet, where long bullets are alike", work(`Buyer, Oak Mill, 2018 - 2022
• Compared quotes from forty lumber yards and kept the ledger of all orders
Vendor scorecards
• Walked the yard each morning to count boards and marked what had to be cut
• Settled claims for warped or split boards with the mills that had sent them
• Taught two clerks to read grade stamps, moisture meters and delivery notes`, "\nSkills\nLedgers, Grading\n"),
      { jobs: [["Buyer", "Oak Mill", "Compared quotes from forty lumber yards and kept the ledger of all orders", "Walked the yard each morning to count boards and marked what had to be cut", "Settled claims for warped or split boards with the mills that had sent them", "Taught two clerks to read grade stamps, moisture meters and delivery notes"]], skills: ["Ledgers", "Grading", "Vendor scorecards"] }],
    ["a language", LOCKS("Master key charting\n", "Polish\n"), { jobs: [LOCK_JOB], skills: ["Key cutting", "Van driving", "Master key charting"], languages: ["Polish"] }],
    ["a lone name that could be anything keeps the job whole, and says so", LOCKS("Night Desk\n"),
      { jobs: [["Locksmith", "Northshore Lock & Key", "Night Desk", ...LOCK_JOB.slice(2)]], unsure: 1 }],
  ]));
  describe("keeps", () => table([
    ["a wrapped bullet that ends in a few words", work(`Night Porter, Alder Hotel, 2018 - 2022
• Carried bags and answered calls at the front desk for the night
shift crew
• Cleaned the lobby and locked the side doors at eleven every night
• Set out breakfast
`), { jobs: [["Night Porter", "Alder Hotel", "Carried bags and answered calls at the front desk for the night shift crew", "Cleaned the lobby and locked the side doors at eleven every night", "Set out breakfast"]] }],
    ["an unfinished bullet, however short", work(`Baker, Hill Bakery, 2018 - 2022
• Mixed and shaped forty kinds of bread and pastry for the morning trade
• Cleaned the ovens and the
proofing cabinets
• Trained staff`), { jobs: [["Baker", "Hill Bakery", "Mixed and shaped forty kinds of bread and pastry for the morning trade", "Cleaned the ovens and the proofing cabinets", "Trained staff"]] }],
    ["the next job, with its date on the line below", work(`Cook, Copper Pot, 2019 - 2022
• Ran the grill station during dinner service for two hundred guests
Dishwasher
Harbor Fish House
2016 - 2019
• Washed pots`), { jobs: [["Cook", "Copper Pot", "Ran the grill station during dinner service for two hundred guests"], ["Dishwasher", "Harbor Fish House", "Washed pots"]] }],
    ["a second undated job on one line", work(`Cook, Copper Pot, 2019 - 2022
• Ran the grill
Dishwasher, Harbor Fish House
• Washed pots`), { jobs: [["Cook", "Copper Pot", "Ran the grill"], ["Dishwasher", "Harbor Fish House", "Washed pots"]] }],
    ["the employer below a dated title", work(`Cook, 2019 - 2022
Copper Pot
• Ran the grill
• Kept the walk-in cooler labelled and rotated through the week
Waiter, 2016 - 2019
Harbor Fish House
• Took orders`), { jobs: [["Cook", "Copper Pot", "Ran the grill", "Kept the walk-in cooler labelled and rotated through the week"], ["Waiter", "Harbor Fish House", "Took orders"]] }],
    ["text broken twice, at two widths", work(`Coder, Oak Mill, 2018 - 2022
• Designed queues and dashboards for the shop floor that lowered
support tickets for missed
dispatch notices by half in the first year and kept them there
• Wrote tests
• Shaped the plan`), { jobs: [["Coder", "Oak Mill", "Designed queues and dashboards for the shop floor that lowered support tickets for missed dispatch notices by half in the first year and kept them there", "Wrote tests", "Shaped the plan"]] }],
    ["labels and remarks inside a job, which stay there", work(`Grocer, Oak Market, 2018 - 2022
• Opened the store
Produce department
• Stocked greens`, "\nSkills\nTills, Ladders\n"), { jobs: [["Grocer", "Oak Market", "Produce department", "Opened the store", "Stocked greens"]], skills: ["Tills", "Ladders"], unsure: 1 }],
    ["the skills section itself", `${HEAD}Experience\nCook, Copper Pot, 2019 - 2022\n• Ran the grill\n\nSkills\n• Knife work\nStock taking\n• Grilling\n`, { jobs: [["Cook", "Copper Pot", "Ran the grill"]], skills: ["Knife work", "Stock taking", "Grilling"] }],
  ]));
});

describe("P1 a wrapped bullet is not a side-column item", () => {
  /** Short bullets whose signs differ. */
  const crew = (one: string, two = "", tail = "") => work(`Rigger, Harbor Hoist, 2018 - 2022
• Inspect slings and shackles before the first lift of every working day
${one}
§ Signal the crane from the deck
${two}■ Keep the load log`, tail);
  const LISTED = "\nSkills\nKnots, Splicing\n";
  const lines: [name: string, first: string, tail: string][] = [
    ["a preposition", "Move steel plate", "for crews of three"],
    ["a preposition and two words", "Move steel plate", "across the yard"],
    ["a conjunction", "Move steel plate", "and pipe"],
    ["an article", "Climb and grease", "the tower sheaves weekly"],
    ["a link in the middle", "Move steel plate and pipe", "bundles to the barge"],
    ["five words", "Move steel plate", "from the barge to shore"],
    ["a noun after a number", "Set up lifts for six", "barge crews"],
    ["a noun after a figure", "Move and stack about 180,000", "steel plates"],
    ["a noun after a preposition", "Set the anchors for", "barge crews"],
    ["a comma", "Move steel plate, chain,", "pipe bundles"],
    ["a number", "Move steel plate for", "3 barge crews"],
    ["a number after a noun", "Move steel plate at", "99 percent accuracy"],
    ["a name after a preposition", "Move steel plate for", "Cascade barge crews"],
    ["a name after a figure", "Set up lifts across 9", "European yards"],
  ];
  describe.each([["with a list of skills", LISTED, ["Knots", "Splicing"]], ["without one", "", []]] as const)("%s", (_name, tail, skills) => {
    it.each(lines)("%s", (_kind, first, rest) => {
      for (const sign of ["•", "§", "➢", "\uf0b7", "-"]) {
        expect(read(crew(`${sign} ${first}\n${rest}`, "", tail), { jobs: [], skills: [], languages: [] })).toEqual({
          jobs: [["Rigger", "Harbor Hoist", "Inspect slings and shackles before the first lift of every working day", `${first} ${rest}`, "Signal the crane from the deck", "Keep the load log"]], skills: [...skills], languages: [],
        });
      }
    });
  });
  const wrapped = ["Inspect slings and shackles before the first lift of every working day", "Move steel plate for crews of three", "Signal the crane from the deck", "Keep the load log"];
  describe("reads", () => table([
    ["nothing shows but small letters, and no list they could come from", crew("• Move and stack\nsteel plates"), { jobs: [["Rigger", "Harbor Hoist", wrapped[0]!, "Move and stack steel plates", ...wrapped.slice(2)]], skills: [] }],
    ["one sentence broken early makes the others doubtful", crew("• Move steel plate\nfor crews of three", "barge winches\n", LISTED), { jobs: [["Rigger", "Harbor Hoist", wrapped[0]!, wrapped[1]!, "Signal the crane from the deck barge winches", wrapped[3]!]], skills: ["Knots", "Splicing"] }],
    ["a true item beside a wrapped bullet still moves", crew("• Move steel plate\nfor crews of three", "Load charts and tables\n", LISTED), { jobs: [["Rigger", "Harbor Hoist", ...wrapped]], skills: ["Knots", "Splicing", "Load charts and tables"] }],
    ["true items beside mixed signs still move", crew("➢ Move steel plate every morning", "Wire rope splicing\n", LISTED), { jobs: [["Rigger", "Harbor Hoist", wrapped[0]!, "Move steel plate every morning", ...wrapped.slice(2)]], skills: ["Knots", "Splicing", "Wire rope splicing"] }],
  ]));
  describe("keeps", () => table([
    ["an undated job below a bullet that ends in a figure", work("Cook, Copper Pot, 2019 - 2022\n• Grew dinner covers to 60\nDishwasher, Harbor Fish House\n• Washed pots"), { jobs: [["Cook", "Copper Pot", "Grew dinner covers to 60"], ["Dishwasher", "Harbor Fish House", "Washed pots"]] }],
  ]));
});

/** Invented résumés, each clean and as a paste of it with several kinds of damage at once. */
const PAIRS: [name: string, clean: string, ...damaged: string[]][] = [
  ["aide", `Marisol Quintero
Tucson, AZ | 520-555-0144 | marisol.quintero@example.com

Summary
Home health aide with nine years of experience caring for older adults in their homes, including dementia care and medication reminders.

Experience

Home Health Aide
Saguaro Home Care, Tucson, AZ
March 2019 – Present
• Care for four regular clients each week, including bathing, meals and light housekeeping
• Record vital signs and report changes to the supervising nurse the same day
• Trained six new aides on safe lifting and transfer techniques

Caregiver
Desert Bloom Assisted Living, Tucson, AZ
June 2015 – February 2019
• Helped twelve residents with daily routines on the evening shift
• Led a weekly music hour that families asked to keep going

Education
Pima Community College
Certificate, Nursing Assistant, 2015

Skills
Dementia care, Safe transfers, CPR, Meal preparation, Spanish
`, `Marisol Quintero
Tucson, AZ | 520-555-0144 |
marisol.quintero@example.com

Summary
Home health aide with nine years of experience
caring for older adults in their homes,
including dementia care and medication
reminders.

Experience

Home Health Aide
Saguaro Home Care, Tucson, AZ
March 2019 –\u00a0Present
\uf0b7 Care for four regular clients each week,
including bathing, meals and light housekeeping
\uf0b7 Record vital signs and report changes to the
supervising nurse the same day
\uf0b7 Trained six new aides on safe lifting and
transfer techniques

Caregiver
Desert Bloom Assisted Living, Tucson, AZ
June 2015 –\u00a0February 2019
\uf0b7 Helped twelve residents with daily routines on
Marisol Quintero
Page 2 of 2
the evening shift
\uf0b7 Led a weekly music hour that families asked to
keep going

Education
Pima Community College
Certificate, Nursing Assistant, 2015

Skills
Dementia care, Safe transfers, CPR, Meal
preparation, Spanish
`],
  ["driver", `DEVON ABARA
Columbus, Ohio
614-555-0188
devon.abara@example.com

WORK HISTORY

Forklift Operator, Buckeye Freight Depot
2021 - Present
- Load and unload about forty trailers per shift
- Keep a clean safety record across three years

Warehouse Associate, Northgate Supply
2018 - 2021
- Picked and packed orders at 99 percent accuracy
- Ran the weekly cycle counts for two aisles

EDUCATION
Westland High School, Diploma, 2017

SKILLS
Sit-down forklift, Reach truck, RF scanner, Pallet jack
`, `DEVON ABARA
Columbus, Ohio
614-555-0188
devon.abara@example.com

W O R K   H I S T O R Y
_______________

Forklift Operator, Buckeye Freight Depot2021 — Present
o Load and unload about forty trailers per shift
o Keep a clean safety record across three years

Warehouse Associate, Northgate Supply
2018 - 2021
•
Picked and packed orders at 99 percent accu-
racy
•
Ran the weekly cycle counts for two aisles

EDUCATION:
==========
Westland High School, Diploma, 2017

SKILLSSit-down forklift, Reach truck, RF scanner, Pallet jack
`],
  ["cook", `Priya Raman
Line Cook
Portland, OR · priya.raman@example.com · 503-555-0102

Experience
Line Cook
The Copper Ladle
Portland, OR
2022 – Present
• Run the grill station for 180 covers on weekend nights
• Cut food waste by a fifth by reworking prep lists

Prep Cook
Alder Street Diner
Portland, OR
2019 – 2022
• Prepared sauces, stocks and vegetables for two services a day

Dishwasher
Alder Street Diner
Portland, OR
2018 – 2019
• Kept the dish pit moving through Sunday brunch rushes

Education
Oregon Culinary Institute, Diploma in Culinary Arts, 2018

Skills
Grill, Sauté, Knife work, Inventory, ServSafe
`, `Priya Raman
Line Cook
Portland, OR · priya.raman@example.com · 503-555-0102

Experience
Line Cook
The Copper Ladle
Portland, OR
• Run the grill station for 180 covers on weekend nights
• Cut food waste by a fifth by reworking prep lists

Prep Cook
Alder Street Diner
Portland, OR
• Prepared sauces, stocks and vegetables for two services a day

Dishwasher
Alder Street Diner
Portland, OR
• Kept the dish pit moving through Sunday brunch rushes

2022 – Present
2019 – 2022
2018 – 2019

Education
Oregon Culinary Institute, Diploma in Culinary Arts, 2018

Skills
Grill, Sauté, Knife work, Inventory, ServSafe
`],
  ["electrician", `Tomasz Wierzbicki
Electrician
Buffalo, NY | 716-555-0170

Experience
Journeyman Electrician | Lakefront Electric | 2017 – Present
• Wire new homes and small offices from rough-in to final inspection
• Read blueprints and plan conduit runs for crews of three
• Mentor two apprentices through their state hours

Apprentice Electrician | Niagara Power Services | 2013 – 2017
• Installed lighting, panels and outlets under a master electrician

Licenses
New York Journeyman Electrician License
OSHA 30

Education
Erie Trade School, Electrical Technology Certificate, 2013
`, `Tomasz Wierzbicki
Electrician
Buffalo, NY | 716-555-0170

Experience

- 1 -

Journeyman Electrician | Lakefront Electric\t2017‑Present
• Wire new homes and small of\ufb01ces from rough-in to \ufb01nal
inspection
• Read blueprints and plan conduit runs
for crews of three
§ Mentor two apprentices through their state hours

Apprentice Electrician | Niagara Power Services | 2013 – 2017
➢ Installed lighting, panels and outlets under a master electrician

Licenses
New York Journeyman Electrician License
OSHA 30

Education
Erie Trade School, Electrical Technology Certificate, 2013
`],
];
const SIDEBAR = `Contact
503-555-0102
priya.raman@example.com
Portland, OR
Skills
Grill
Sauté
Knife work
Inventory
ServSafe
Priya Raman
Line Cook

Experience
Line Cook
The Copper Ladle
Portland, OR
2022 – Present
• Run the grill station for 180 covers on weekend nights
• Cut food waste by a fifth by reworking prep lists

Prep Cook
Alder Street Diner
Portland, OR
2019 – 2022
• Prepared sauces, stocks and vegetables for two services a day

Dishwasher
Alder Street Diner
Portland, OR
2018 – 2019
• Kept the dish pit moving through Sunday brunch rushes

Education
Oregon Culinary Institute, Diploma in Culinary Arts, 2018
`;

describe("a damaged paste reads like the clean résumé", () => {
  const everything = { jobs: [], dates: [], places: [], schools: [], papers: [], skills: [], languages: [] };
  it.each(PAIRS)("%s", (_name, clean, damaged) => {
    const wanted = read(clean, everything);
    expect(wanted.jobs!.length).toBeGreaterThan(1);
    expect(read(damaged!, everything)).toEqual(wanted);
  });
  it("cook, with a side column first: only the name and headline join the skills", () => {
    const { skills, ...wanted } = read(PAIRS[2]![1], everything), got = read(SIDEBAR, everything);
    expect(got).toMatchObject(wanted);
    expect(got.skills!.filter(item => !["Priya Raman", "Line Cook"].includes(item))).toEqual(skills);
  });
});

describe("P2 glued words", () => {
  describe("reads", () => table([
    ["a title of two words", work("BinderyLead, Oak Mill Printing\n2019 to Present\n• Set up the binder"), { jobs: [["Bindery Lead", "Oak Mill Printing", "Set up the binder"]] }],
    ["the last two words of a longer title", work("Senior PressHelper | Oak Mill Printing | 2016 - 2019\n• Loaded paper"), { jobs: [["Senior Press Helper", "Oak Mill Printing", "Loaded paper"]] }],
    ["a title above its employer", work("FrontDesk Clerk\nPine Lodge\n2016 - 2019\n• Checked guests in\n\nFront Desk Lead\nPine Lodge\n2019 - 2021\n• Led the desk"), { jobs: [["Front Desk Clerk", "Pine Lodge", "Checked guests in"], ["Front Desk Lead", "Pine Lodge", "Led the desk"]] }],
    ["a title below an address", work("Granite Ledger Printing, 9 Foundry Rd, Tacoma, WA\nParkingAttendant | 2016 - 2019\n• Parked cars"), { jobs: [["Parking Attendant", "Granite Ledger Printing", "Parked cars"]] }],
    ["an employer spelled apart elsewhere", `${HEAD}Summary\nFive years at Quillfeather Press on long and short runs.\n\nExperience\nBinder, QuillfeatherPress\n2019 to Present\n• Set up the binder`, { jobs: [["Binder", "Quillfeather Press", "Set up the binder"]] }],
    ["an employer that ends in a business word, beside a glued title", work("KennelAttendant, BrackenfieldBoarding Services\n2019 to Present\n• Walked dogs\nPetGroomer Assistant, Hazelwood Clinic\n2017 - 2019\n• Bathed dogs\nYardWorker, MossgroveFarm\n2015 - 2017\n• Raked"),
      { jobs: [["Kennel Attendant", "BrackenfieldBoarding Services", "Walked dogs"], ["PetGroomer Assistant", "Hazelwood Clinic", "Bathed dogs"], ["Yard Worker", "Mossgrove Farm", "Raked"]], unsure: 2 }],
    ["a comma that lost its space", work("Bindery Lead,Oak Mill Printing\n2019 to Present\n• Folded,stitched and trimmed booklets"), { jobs: [["Bindery Lead", "Oak Mill Printing", "Folded, stitched and trimmed booklets"]] }],
  ]));
  describe("keeps", () => table([
    ["brands and products", work("SharePoint Administrator, FreshWorks, 2019 - 2022\n• Ran PowerPoint and QuickBooks training\n\nDevOps Engineer, BrightPath Telecom, 2016 - 2019\n• Kept iOS builds green"),
      { jobs: [["SharePoint Administrator", "FreshWorks", "Ran PowerPoint and QuickBooks training"], ["DevOps Engineer", "BrightPath Telecom", "Kept iOS builds green"]], unsure: 0 }],
    ["names of people", work("Nanny\nMcKenzie Family\n2019 - 2022\n• Drove DeShawn to school\n\nGardener, LaRoche Estate, 2016 - 2019\n• Pruned roses"), { jobs: [["Nanny", "McKenzie Family", "Drove DeShawn to school"], ["Gardener", "LaRoche Estate", "Pruned roses"]] }],
    ["small words glued in a sentence, which nothing here can prove", work("Printer, Oak Mill, 2016 - 2019\n• Washed 7trays after eachrun"), { jobs: [["Printer", "Oak Mill", "Washed 7trays after eachrun"]] }],
    ["glued skills", work("Clerk, Oak Mill, 2016 - 2019\n• Filed", "\nSkills\nWordPerfect, AutoCAD, TeamLead\n"), { skills: ["WordPerfect", "AutoCAD", "TeamLead"] }],
  ]));
});

describe("P3 bullet signs turned into letters", () => {
  const diver = (sign: string) => work(`Aquarium Diver — 05/2020 to Present
Salt Flat Aquarium, Yuma, AZ
${sign}Scrub acrylic panels and siphon the gravel beds in the reef tank be-
fore opening
${sign}Hand-feed rays during two daily talks
${sign}Log salinity readings and flag pump faults to the life support
team`);
  const jobs: Job[] = [["Aquarium Diver", "Salt Flat Aquarium", "Scrub acrylic panels and siphon the gravel beds in the reef tank before opening", "Hand-feed rays during two daily talks", "Log salinity readings and flag pump faults to the life support team"]];
  describe("reads", () => table([
    ...["u ", "q ", "n ", "v ", "l ", "§ ", "Ø ", "ü ", "q", "Ø"].map((sign): Case => [`"${sign}"`, diver(sign), { jobs }]),
    ["over two jobs", work("Cook, Copper Pot, 2019 - 2022\nn Ran the grill\nn Ordered 40 kinds of produce\n\nWaiter, Harbor House, 2016 - 2019\nn Took orders\nn 24 tables on a busy night"),
      { jobs: [["Cook", "Copper Pot", "Ran the grill", "Ordered 40 kinds of produce"], ["Waiter", "Harbor House", "Took orders", "24 tables on a busy night"]] }],
  ]));
  describe("keeps", () => table([
    ["a letter that comes once or twice", work("Clerk, Oak Mill, 2016 - 2019\n• Filed the case of Dunn\nv. Smith\n• Sorted plans\nn Drew maps"), { jobs: [["Clerk", "Oak Mill", "Filed the case of Dunn v. Smith", "Sorted plans n Drew maps"]] }],
    ["lettered lists and articles", work("Clerk, Oak Mill, 2016 - 2019\nA Team player.\nA Good listener.\nA Careful filer."), { jobs: [["Clerk", "Oak Mill", "A Team player. A Good listener. A Careful filer."]] }],
    ["products that begin with a small letter", work("Seller, Oak Mill, 2016 - 2019\n• Sold phones", "\nSkills\niPhone repair\niPad repair\niMac repair\n"), { skills: ["iPhone repair", "iPad repair", "iMac repair"] }],
  ]));
});

describe("P4 a school or course read as a licence", () => {
  describe("reads", () => table([
    ["initials of a school", `${HEAD}Education\nOrleans BOCES - Locksmithing Certificate, 2015\n`, { schools: [["Orleans BOCES", "Locksmithing Certificate", "2015"]], papers: [] }],
    ["an unusual kind of school", `${HEAD}Education\nThe Glasshouse Guild | Certificate in Lampworking | 2018\n`, { schools: [["The Glasshouse Guild", "Certificate", "2018"]], papers: [] }],
    ["a course under Coursework", `${HEAD}Coursework:\nIronwood Trade Workshop - Safe Technician Course, 2018\n`, { schools: [["Ironwood Trade Workshop", "Safe Technician Course", "2018"]], papers: [] }],
    ["a programme under Training", work("Weaver, Loom House, 2016 - 2019\n• Wove rugs", "\nTraining\nNorth Fork Weavers - Loom Repair Program, 2014\n"), { schools: [["North Fork Weavers", "Loom Repair Program", "2014"]], papers: [] }],
  ]));
  describe("keeps", () => table([
    ["cards and certificates under Education", `${HEAD}Education\nPine High School, 2012\nFood Handler Card, expires 2027\nCPR Certificate - Red Cross, 2021\nRed Cross - CPR Certificate, 2023\n`, { schools: [["Pine High School", null, "2012"]], papers: ["Food Handler Card", "CPR Certificate", "Red Cross"] }],
    ["cards under Training", work("Weaver, Loom House, 2016 - 2019\n• Wove rugs", "\nTraining\nForklift operator card, 2021\nCounty Health - Food Handler Course, renewed 2022\n"), { schools: [] }],
  ]));
});

describe("P5 a town whose name is also a job word", () => {
  describe("reads", () => table([
    ["over several jobs", work("Cedar Loom Upholstery, 410 Alder St, Baker City, OR\nUpholsterer | 2019 to Present\n• Strip and re-tie spring seats\n\nHollis Interiors, 22 Mill Rd, Baker City, OR\nStitcher | 2016 - 2019\n• Sewed covers"),
      { jobs: [["Upholsterer", "Cedar Loom Upholstery", "Strip and re-tie spring seats"], ["Stitcher", "Hollis Interiors", "Sewed covers"]], places: ["410 Alder St, Baker City, OR", "22 Mill Rd, Baker City, OR"] }],
    ["one word", work("Fern & Finch, 8 Lake Ave, Mason, OH\nGlazier | 2019 to Present\n• Cut glass"), { jobs: [["Glazier", "Fern & Finch", "Cut glass"]], places: ["8 Lake Ave, Mason, OH"] }],
    ["without a street", work("Fern & Finch, Carpenter, WY\nGlazier | 2019 to Present\n• Cut glass"), { jobs: [["Glazier", "Fern & Finch", "Cut glass"]], places: ["Carpenter, WY"] }],
    ["a street with no kind of street in its name", work("Fern & Finch, 118 Broadway, Cook, MN\nGlazier | 2019 to Present\n• Cut glass"), { jobs: [["Glazier", "Fern & Finch", "Cut glass"]] }],
    ["after a dash", work("Fern & Finch - Captain Cook, HI\nGlazier | 2019 to Present\n• Cut glass"), { jobs: [["Glazier", "Fern & Finch", "Cut glass"]], places: ["Captain Cook, HI"] }],
  ]));
  describe("keeps", () => table([
    ["a title and its letters", work("Nurse, RN | Oak Hospital | 2019 to Present\n• Gave care"), { jobs: [["Nurse, RN", "Oak Hospital", "Gave care"]] }],
  ]));
});

describe("P6 a job dated by its season", () => {
  describe("reads", () => table([
    ["below another in columns", `${HEAD}Honey Extractor\tJuniper Ridge Apiary\t04/2021 to Present\nUncap frames, run the radial extractor, and filter into settling tanks.\nApple Sorter\tBellweather Farms\tFall 2016\nPicked and crated apples and hauled bins to the cold room.\n`,
      { jobs: [["Honey Extractor", "Juniper Ridge Apiary", "Uncap frames, run the radial extractor, and filter into settling tanks."], ["Apple Sorter", "Bellweather Farms", "Picked and crated apples and hauled bins to the cold room."]], dates: ["2021-now", "2016-2016"] }],
    ["one year, under a heading", work("Lift Operator\tMount Hale\t2018 - 2020\nLoaded guests onto the chair and kept the ramp clear.\nTree Planter\tNorth Fork Nursery\t2015\nPlanted seedlings on burned slopes with a crew of ten."),
      { jobs: [["Lift Operator", "Mount Hale", "Loaded guests onto the chair and kept the ramp clear."], ["Tree Planter", "North Fork Nursery", "Planted seedlings on burned slopes with a crew of ten."]], dates: ["2018-2020", "2015-2015"] }],
  ]));
  describe("keeps", () => table([
    ["a promotion told in a sentence", work("Lift Operator\tMount Hale\t2018 - 2020\nLoaded guests onto the chair and kept the ramp clear.\nPromoted to lead in Fall 2019"), { jobs: [["Lift Operator", "Mount Hale", "Loaded guests onto the chair and kept the ramp clear.", "Promoted to lead in Fall 2019"]] }],
  ]));
});

describe("P7 headings in everyday words", () => {
  const job = "Cook, Copper Pot, 2019 - 2022\n• Ran the grill";
  const jobs: Job[] = [["Cook", "Copper Pot", "Ran the grill"]];
  describe("reads", () => table([
    ["study and gear", work(job, "\nWhere I Studied\nTwin Ports Trade Center - Security Hardware Program, 2014\n\nGear I Run\nHPC code machine, plug followers\n"), { jobs, schools: [["Twin Ports Trade Center", "Security Hardware Program", "2014"]], skills: ["HPC code machine", "plug followers"] }],
    ["tools beside a skills section", work(job, "\nSkills\nSauces, Stocks\n\nEducation\nPine High School, 2012\n\nEquipment I Use\nTilt skillet, steam kettle\n"), { jobs, schools: [["Pine High School", null, "2012"]], skills: ["Sauces", "Stocks", "Tilt skillet", "steam kettle"] }],
    ["machines", work(job, "\nMachines Operated\nTilt skillet, steam kettle, dough sheeter\n"), { jobs, skills: ["Tilt skillet", "steam kettle", "dough sheeter"] }],
    ["how I learned", work(job, "\nHow I Learned the Trade\nHarbor Kitchens - Line Cook Program, 2016\n"), { jobs, schools: [["Harbor Kitchens", "Line Cook Program", "2016"]] }],
  ]));
  describe("keeps", () => table([
    ["a label for one job's own list", work("Cook, Copper Pot, 2019 - 2022\n• Ran the grill\n\nEquipment Used\nTilt skillet, steam kettle\n\nWaiter, Harbor House, 2016 - 2019\n• Took orders"), { skills: [] }],
    ["an employer that sells tools", work("Cook, Copper Pot, 2019 - 2022\n• Ran the grill\n\nTool Barn\nStock Clerk, 2016 - 2019\n• Filled shelves"), { jobs: [["Cook", "Copper Pot", "Ran the grill"], ["Stock Clerk", "Tool Barn", "Filled shelves"]] }],
  ]));
});

describe("P8 titles that no list knows", () => {
  describe("reads", () => table([
    ["employer first", work("Clearwater Eye Room — Optician (06/2021 to Present)\nBoise, ID\n• Fit and adjust orders at pickup\n\nFern & Finch — Optometric Tech (2018-2021)\nNampa, ID\n• Verified lens powers"), { jobs: [["Optician", "Clearwater Eye Room", "Fit and adjust orders at pickup"], ["Optometric Tech", "Fern & Finch", "Verified lens powers"]] }],
    ["a studio and a bar", work("Bluebell Studio — Ceramicist (2019 - 2022)\n• Threw pots\n\nThorn & Thistle — Sound Tech (2016 - 2019)\n• Ran the desk"), { jobs: [["Ceramicist", "Bluebell Studio", "Threw pots"], ["Sound Tech", "Thorn & Thistle", "Ran the desk"]] }],
  ]));
  describe("keeps", () => table([
    ["title first", work("Pet Stylist — Fern & Finch (2018 - 2021)\n• Clipped\n\nBather — Clearwater Dog Spa (2016 - 2018)\n• Washed"), { jobs: [["Pet Stylist", "Fern & Finch", "Clipped"], ["Bather", "Clearwater Dog Spa", "Washed"]] }],
    ["a department with an ampersand", work("Shipping & Receiving — Alder Foods (2018 - 2021)\n• Loaded trucks"), { jobs: [["Shipping & Receiving", "Alder Foods", "Loaded trucks"]] }],
  ]));
});

describe("P9 words split across lines", () => {
  const wrapped = (one: string, two: string) => work(`Aide, Oak House, 2018 - 2022\n• ${one}\n${two}\n• Kept the log`);
  const joined = (text: string): Reading => ({ jobs: [["Aide", "Oak House", text, "Kept the log"]] });
  describe("reads", () => table([
    ["weekend", wrapped("Covered the front desk and phones on every other week-", "end and holiday"), joined("Covered the front desk and phones on every other weekend and holiday")],
    ["birthday", wrapped("Baked a cake and decorated the hall for each birth-", "day party"), joined("Baked a cake and decorated the hall for each birthday party")],
    ["outside", wrapped("Walked residents round the garden and sat with them out-", "side when it was warm"), joined("Walked residents round the garden and sat with them outside when it was warm")],
    ["warehouse", wrapped("Carried boxes from the delivery trucks to the back ware-", "house shelves"), joined("Carried boxes from the delivery trucks to the back warehouse shelves")],
    ["a product split at its capital", wrapped("Publish translated intake packets and discharge sheets to Share-", "Point for three clinics"), joined("Publish translated intake packets and discharge sheets to Share-Point for three clinics")],
    ["the same, written whole elsewhere", work("Aide, Oak House, 2018 - 2022\n• Publish translated intake packets and discharge sheets to Share-\nPoint for three clinics\n• Kept the SharePoint log"), { jobs: [["Aide", "Oak House", "Publish translated intake packets and discharge sheets to SharePoint for three clinics", "Kept the SharePoint log"]] }],
    ["a sentence with commas", work("Zoo Keeper, Pine Park, 2018 - 2022\nWeigh feed, rake yards, and check the otter fen-\ncing."), { jobs: [["Zoo Keeper", "Pine Park", "Weigh feed, rake yards, and check the otter fencing."]] }],
  ]));
  describe("keeps", () => table([
    ["same-day", wrapped("Answered calls and booked every request for a same-", "day visit"), joined("Answered calls and booked every request for a same-day visit")],
    ["high-end", wrapped("Sold and wrapped gifts and watches at a busy high-", "end counter"), joined("Sold and wrapped gifts and watches at a busy high-end counter")],
    ["follow-up", wrapped("Called every patient within two days for a follow-", "up visit"), joined("Called every patient within two days for a follow-up visit")],
    ["on-site", wrapped("Fixed printers and screens for clients with on-", "site visits"), joined("Fixed printers and screens for clients with on-site visits")],
    ["a job below a line that ends in a dash", work("Aide, Oak House, 2018 - 2022\n• Kept the log -\nCook, Copper Pot, 2015 - 2018\n• Ran the grill"), { jobs: [["Aide", "Oak House", "Kept the log -"], ["Cook", "Copper Pot", "Ran the grill"]] }],
  ]));
});

describe("P10 later titles under one employer", () => {
  const roles = (employer: string, first = "• Plan the weekly dive rota") => work(`${employer}\nDive Supervisor | 05/2022 to Present\n${first}\nDive Technician | 2019 to 2022\n• Scrubbed viewing panels`);
  const jobs: Job[] = [["Dive Supervisor", "Salt Flat Aquarium", "Plan the weekly dive rota"], ["Dive Technician", "Salt Flat Aquarium", "Scrubbed viewing panels"]];
  describe("reads", () => table([
    ["an address", roles("Salt Flat Aquarium, 88 Pier Road, Yuma, AZ"), { jobs, places: ["88 Pier Road, Yuma, AZ", "88 Pier Road, Yuma, AZ"] }],
    ["a place after a dash", roles("Salt Flat Aquarium - Yuma, AZ"), { jobs, places: ["Yuma, AZ", "Yuma, AZ"] }],
    ["a place after a bar", roles("Salt Flat Aquarium | Yuma, AZ"), { jobs, places: ["Yuma, AZ", "Yuma, AZ"] }],
    ["below a wrapped bullet", roles("Salt Flat Aquarium, Yuma, AZ", "• Plan the weekly dive rota for six volunteers and two staff divers on\nrotation"), { jobs: [["Dive Supervisor", "Salt Flat Aquarium", "Plan the weekly dive rota for six volunteers and two staff divers on rotation"], jobs[1]!], places: ["Yuma, AZ", "Yuma, AZ"] }],
  ]));
  describe("keeps", () => table([
    ["a later job with its own employer", work("Salt Flat Aquarium, 88 Pier Road, Yuma, AZ\nDive Supervisor | 05/2022 to Present\n• Plan the rota\nDive Technician, Reef House | 2019 to 2022\n• Scrubbed panels"), { jobs: [["Dive Supervisor", "Salt Flat Aquarium", "Plan the rota"], ["Dive Technician", "Reef House", "Scrubbed panels"]] }],
    ["a title after a gap", work("Salt Flat Aquarium | Yuma, AZ\nDive Supervisor | 05/2022 to Present\n• Plan the rota\n\nDive Technician | 2019 to 2022\n• Scrubbed panels"), { jobs: [["Dive Supervisor", "Salt Flat Aquarium", "Plan the rota"], ["Dive Technician", "", "Scrubbed panels"]] }],
  ]));
});

describe("P11 a note in brackets beside a school", () => {
  const school = (line: string) => `${HEAD}Education\n${line}\n`;
  describe("reads", () => table([
    ["when it will finish", school("Denfeld High School (on track to finish 2028)"), { schools: [["Denfeld High School", null, "2028"]] }],
    ["several phrases", school("Lake College - Welding Diploma (in progress, two terms left, done May 2027)"), { schools: [["Lake College", "Welding Diploma", "2027"]] }],
    ["one word and a date", school("Lake College (expected May 2027)"), { schools: [["Lake College", null, "2027"]] }],
    ["on a line of its own", school("Lake College\nAssociate of Arts in History (evenings, should graduate 2027)"), { schools: [["Lake College", "Associate of Arts", "2027"]] }],
  ]));
  describe("keeps", () => table([
    ["a campus", school("Lake College (Duluth campus), Welding Diploma, 2019"), { schools: [["Lake College (Duluth campus)", "Welding Diploma", "2019"]] }],
    ["how it was taught", school("Lake College, Welding Diploma (Online), 2019"), { schools: [["Lake College", "Welding Diploma (Online)", "2019"]] }],
    ["only a year", school("Denfeld High School (2015)"), { schools: [["Denfeld High School", null, "2015"]] }],
  ]));
});

describe("P12 a name and page number", () => {
  const paged = (line: string, owner = "Ada Quill") => LOCKS(`${line}\n`).replace("Ada Quill", owner);
  describe("reads", () => table([
    ["after a bar", paged("Ada Quill | 2"), { jobs: [LOCK_JOB] }],
    ["before a dash", paged("2 - Ada Quill"), { jobs: [LOCK_JOB] }],
    ["with a nickname", paged('Adaline "Ada" Quill | Page 2', 'Adaline "Ada" Quill'), { jobs: [LOCK_JOB] }],
    ["with letters behind the name", paged("Ada Quill, CPA | 2", "Ada Quill, CPA"), { jobs: [LOCK_JOB] }],
    ["with the nickname left out", paged("Adaline Quill | 2", 'Adaline "Ada" Quill'), { jobs: [LOCK_JOB] }],
  ]));
  describe("keeps", () => table([
    ["work under one's own name", work("Handyman\nAda Quill | 2019 - 2022\n• Fixed doors"), { jobs: [["Handyman", "Ada Quill", "Fixed doors"]] }],
  ]));
});

describe("P13 a language at the end of a list of skills with no heading", () => {
  const list = (line: string) => `${HEAD}Locksmith, Northshore Lock & Key, 2019 to Present\n• Cut keys from the van\n\n${line}\n`;
  describe("reads", () => table([
    ["one", list("Safe servicing, key cutting, Somali"), { skills: ["Safe servicing", "key cutting"], languages: ["Somali"] }],
    ["one with its level", list("Safe servicing, key cutting, fluent Polish"), { skills: ["Safe servicing", "key cutting"], languages: ["Polish"] }],
  ]));
  describe("keeps", () => table([
    ["work with a language", list("Safe servicing, key cutting, Spanish cuisine"), { skills: ["Safe servicing", "key cutting", "Spanish cuisine"], languages: [] }],
    ["what someone listed under Skills", `${HEAD}Skills\nSafe servicing, key cutting, Somali\n`, { skills: ["Safe servicing", "key cutting", "Somali"] }],
  ]));
});

describe("P14 a note about a licence", () => {
  const paper = (line: string) => `${HEAD}Certifications\n${line}\n`;
  describe("reads", () => table([
    ["after the year", paper("Confined Space Card - issued 2022 (does not lapse)"), { papers: ["Confined Space Card - issued 2022 (does not lapse)"] }],
    ["after a bare year", paper("Notary Public, 2021 (renewal pending)"), { papers: ["Notary Public, 2021 (renewal pending)"] }],
  ]));
  describe("keeps", () => table([
    ["an issuer and a year", paper("Boiler License - City of Duluth, 2022"), { papers: ["Boiler License"] }],
    ["an issuer in brackets", paper("Food Manager (County Health), 2022"), { papers: ["Food Manager"] }],
  ]));
});

describe("P15 a title written twice", () => {
  describe("reads", () => table([
    ["before the employer", work("Library Page, Ashgrove Public Library, 12 Elm St, Duluth, MN\nLibrary Page | 2019 to 2021\n• Shelved books"), { jobs: [["Library Page", "Ashgrove Public Library", "Shelved books"]] }],
    ["with no address", work("Deckhand, Gull Ferries\nDeckhand | 2019 to 2021\n• Tied lines"), { jobs: [["Deckhand", "Gull Ferries", "Tied lines"]] }],
  ]));
  describe("keeps", () => table([
    ["an employer that begins with the same word", work("Library Services, Duluth, MN\nLibrary Assistant | 2019 to 2021\n• Shelved books"), { jobs: [["Library Assistant", "Library Services", "Shelved books"]] }],
  ]));
});

describe("P16 a name in small letters", () => {
  const named = (name: string, email: string) => `${name}\nBangor, ME | 207-555-0137 | ${email}\n\nExperience\nCook, Copper Pot, 2019 - 2022\n• Ran the grill\n`;
  describe("reads", () => table([
    ["with an initial", named("ingrid t. solheim", "ingrid.solheim@example.test"), { name: "Ingrid T. Solheim" }],
    ["an email with one initial", named("noor el amin", "namin88@example.test"), { name: "Noor El Amin" }],
  ]));
  describe("keeps", () => table([
    ["a line that is not the name", named("careful line cook", "ingrid.solheim@example.test"), { name: "Ingrid Solheim" }],
  ]));
});

describe("editing a job in such a paste", () => {
  const fieldsOf = (source: string, index: number) => findJobEdits(source, parseResume(source)).find(job => job.index === index)?.fields;
  const edit = (source: string, index: number, change: Partial<JobFields>) => {
    const result = rewriteJob(source, "auto", index, { ...fieldsOf(source, index)!, ...change });
    if (!result.ok) throw Error(result.reason);
    return result.source;
  };
  const source = LOCKS("Master key charting\n", "vault door repair\n");

  it("rewrites the heading and leaves side-column items where they were", () => {
    const next = edit(source, 0, { role: "Lead Locksmith" });
    expect(next.slice(next.indexOf("• Rekey"))).toBe(source.slice(source.indexOf("• Rekey")));
    expect(read(next, { jobs: [], skills: [] })).toEqual({ ...read(source, { skills: [] }), jobs: [["Lead Locksmith", ...LOCK_JOB.slice(1)]] });
  });
  it("rewrites the bullets without losing a side-column item", () => {
    const next = edit(source, 0, { highlights: ["Rekey cylinders for property managers in three counties", "Log every call", "Cut keys"] });
    expect(read(next, { jobs: [], skills: [] })).toEqual({ ...read(source, { skills: [] }), jobs: [["Locksmith", "Northshore Lock & Key", "Rekey cylinders for property managers in three counties", "Log every call", "Cut keys"]] });
  });
  it("rewrites a job whose bullets were letters, and one with glued words", () => {
    const letters = work("Cook, Copper Pot, 2019 - 2022\nn Ran the grill\nn Ordered produce\n\nPressHelper, Oak Mill, 2016 - 2019\nn Loaded paper");
    const next = edit(edit(letters, 1, { company: "Elm Mill" }), 0, { highlights: ["Ran the grill", "Ordered fish"] });
    expect(read(next, { jobs: [] })).toEqual({ jobs: [["Cook", "Copper Pot", "Ran the grill", "Ordered fish"], ["Press Helper", "Elm Mill", "Loaded paper"]] });
  });
  it("rewrites a later title under a shared employer after a page footer was dropped", () => {
    const paged = work("Reef House, Yuma, AZ\nDiver | 2021 - 2023\n• Fed the rays\nAda Quill | 2\n• Logged salinity\n\nCook, Copper Pot, 2016 - 2019\n• Ran the grill");
    expect(read(edit(paged, 1, { role: "Line Cook" }), { jobs: [] })).toEqual({ jobs: [["Diver", "Reef House", "Fed the rays", "Logged salinity"], ["Line Cook", "Copper Pot", "Ran the grill"]] });
  });
  it("offers no confident reading of a fragment that could be a name", () => {
    const unsure = LOCKS("Night Desk\n");
    expect(reviewImportedResume(parseResume(unsure), unsure).map(item => item.code)).toContain("import-review-title");
  });
});
