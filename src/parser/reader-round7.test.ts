import { describe, expect, it } from "vitest";
import { findJobEdits, rewriteJob, type JobFields } from "./job-edit";
import { parseResume } from "./index";
import { takeLeftTable } from "./side-sections";
import type { DateValue } from "./types";

/**
 * A fourth round of shapes that were misread, clean ones first (U) and then damage from copy and paste (D). Every
 * résumé here is invented. "reads" gives their right reading; "keeps" are look-alikes that must read as they always did.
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

describe("U2 a row of columns without dates", () => {
  describe("reads", () => table([
    ["below a dated row", work("Lift Operator    Powder Saddle Resort    2023-Present\nLoad riders onto the quad chair and watch for loose straps.\n\nSnow Shoveler    Alpine Roof Crew\nCleared cabin roofs and chipped ice from walkways."),
      { jobs: [["Lift Operator", "Powder Saddle Resort", "Load riders onto the quad chair and watch for loose straps."], ["Snow Shoveler", "Alpine Roof Crew", "Cleared cabin roofs and chipped ice from walkways."]], dates: ["2023-now", "-"] }],
    ["with tabs", work("Ticket Seller\tOrpheum Arcade\t2022-Present\nCount the float and stamp wrist bands at the gate.\n\nCoat Checker\tVelvet Room\nTagged coats and returned them at closing."),
      { jobs: [["Ticket Seller", "Orpheum Arcade", "Count the float and stamp wrist bands at the gate."], ["Coat Checker", "Velvet Room", "Tagged coats and returned them at closing."]], dates: ["2022-now", "-"] }],
    ["between two dated rows", work("Ferry Deckhand    Corbel Island Line    2022 - Present\nHandle lines at both landings through the winter.\n\nNet Mender    Gullwing Fishery\nPatched torn seine panels before each opener.\n\nCrab Picker    Tolland Seafood    2016 - 2018\nPicked and packed crab for the morning trucks."),
      { jobs: [["Ferry Deckhand", "Corbel Island Line", "Handle lines at both landings through the winter."], ["Net Mender", "Gullwing Fishery", "Patched torn seine panels before each opener."], ["Crab Picker", "Tolland Seafood", "Picked and packed crab for the morning trucks."]], dates: ["2022-now", "-", "2016-2018"] }],
    ["two in a row", work("Bell Ringer    Carillon Tower    2021 - Present\nRing the noon peal and oil the headstocks.\n\nRope Splicer    Northgate Cordage\nSpliced mooring eyes and whipped rope ends.\n\nPew Polisher    Hollow Creek Chapel\nWaxed the oak pews before each feast day."),
      { jobs: [["Bell Ringer", "Carillon Tower", "Ring the noon peal and oil the headstocks."], ["Rope Splicer", "Northgate Cordage", "Spliced mooring eyes and whipped rope ends."], ["Pew Polisher", "Hollow Creek Chapel", "Waxed the oak pews before each feast day."]] }],
  ]));
  describe("keeps", () => table([
    ["a description in two columns", work("Dock Hand    Pell Marina    2020 - Present\nMove boats between the slips every morning.\n\nForklift    pallet jack\nUsed both daily on the pier."), { dates: ["2020-now"] }],
    ["a row with no gap above it", work("Dock Hand    Pell Marina    2020 - Present\nMove boats between the slips every morning.\nNight Crew    West Pier\nUsed both cranes on the pier."), { dates: ["2020-now"] }],
    ["a line that is no row", work("Dock Hand    Pell Marina    2020 - Present\nMove boats between the slips every morning.\n\nWest Pier and Fuel Dock\nKept both open through the storm season."), { dates: ["2020-now"] }],
    ["a row that nothing follows", work("Dock Hand    Pell Marina    2020 - Present\nMove boats between the slips every morning.\n\nForklift    Pallet Jack"), { dates: ["2020-now"] }],
  ]));
});

describe("U3 a remark about time away", () => {
  const gap = (remark: string) => work(`Florist Assistant        2023 - Present
Petal & Stem, Macon, GA
- Condition cut stems and fill standing orders.

${remark}

Greenhouse Helper        2018 - 2021
Dogwood Nursery, Macon, GA
- Potted seedlings and hauled flats.`);
  const jobs: Job[] = [["Florist Assistant", "Petal & Stem", "Condition cut stems and fill standing orders."], ["Greenhouse Helper", "Dogwood Nursery", "Potted seedlings and hauled flats."]];
  const kept = (remark: string): Reading => ({ jobs, extras: ["Additional information", remark] });
  describe("reads", () => table([
    "Was off from early 2021 until late 2022 while my uncle got well.",
    "Put paid work on hold from 2021 to 2022 while our daughter was small.",
    "Stayed away from mid-2021 through late 2022 while a knee healed.",
    "Took from 2021 until early 2023 off to finish building a house.",
    "Raised a newborn and helped a grandmother move from 2021 to 2022.",
    "Paused paid work between spring 2021 and 2022 for a family illness.",
  ].map((remark): Case => [remark, gap(remark), kept(remark)])));
  describe("keeps", () => table([
    ["a duty with its years", work("Nanny        2018 - 2023\nPell Family, Macon, GA\n- Cook and plan the week.\n\nLooked after two children and their cousin from 2019 to 2021.\n\nCamp Aide        2015 - 2018\nDogwood Camp, Macon, GA\n- Led hikes."),
      { extras: [] }],
    ["a bullet about away games", work("Team Driver        2018 - 2023\nPell Hockey Club, Macon, GA\n- Was away with the junior team from 2019 to 2021 for every match.\n- Washed the bus."),
      { jobs: [["Team Driver", "Pell Hockey Club", "Was away with the junior team from 2019 to 2021 for every match.", "Washed the bus."]], extras: [] }],
    ["a job caring for a relative", work("Florist Assistant        2023 - Present\nPetal & Stem, Macon, GA\n- Condition cut stems.\n\nFamily Caregiver        2021 - 2022\nPrivate Home, Macon, GA\n- Cooked and drove for a grandmother."),
      { dates: ["2023-now", "2021-2022"], extras: [] }],
  ]));
});

describe("U4 a job headed \"Promoted from\"", () => {
  describe("reads", () => table([
    ["employer first", work("Marlin Cove Marina - Dock Supervisor\n05/2022 to Present | Destin, FL\n- Schedule the fuel dock crew.\nPromoted from Slip Steward\n03/2020 to 04/2022 | Destin, FL\n- Tied off visiting boats and pumped fuel."),
      { jobs: [["Dock Supervisor", "Marlin Cove Marina", "Schedule the fuel dock crew."], ["Slip Steward", "Marlin Cove Marina", "Tied off visiting boats and pumped fuel."]], dates: ["2022-now", "2020-2022"], places: ["Destin, FL", "Destin, FL"] }],
    ["with years", work("Pinecrest Stables - Yard Manager\n2023 to Present | Ocala, FL\n- Plan turnout for twenty horses.\nPromoted from Groom\n2020 to 2023 | Ocala, FL\n- Brushed and tacked lesson ponies."),
      { jobs: [["Yard Manager", "Pinecrest Stables", "Plan turnout for twenty horses."], ["Groom", "Pinecrest Stables", "Brushed and tacked lesson ponies."]] }],
    ["with a gap, and another job below", work("Shift Baker, Larkin Bread Co\nMarch 2021 - Present\n- Run the deck ovens.\n\nPromoted from Bread Slicer\nJune 2019 - March 2021\n- Sliced and bagged rye.\n\nDish Room Aide, Alder House\n2017 - 2019\n- Ran the dish line."),
      { jobs: [["Shift Baker", "Larkin Bread Co", "Run the deck ovens."], ["Bread Slicer", "Larkin Bread Co", "Sliced and bagged rye."], ["Dish Room Aide", "Alder House", "Ran the dish line."]] }],
    ["twice", work("Tarn Quarry - Pit Foreman\n2022 - Present | Barre, VT\n- Plan the blasts.\nPromoted from Drill Operator\n2019 - 2022 | Barre, VT\n- Drilled bench holes.\nPromoted from Stone Sorter\n2017 - 2019 | Barre, VT\n- Graded slabs."),
      { jobs: [["Pit Foreman", "Tarn Quarry", "Plan the blasts."], ["Drill Operator", "Tarn Quarry", "Drilled bench holes."], ["Stone Sorter", "Tarn Quarry", "Graded slabs."]] }],
  ]));
  describe("keeps", () => table([
    ["a bullet that says so", work("Pinecrest Stables - Yard Manager\n2020 to Present | Ocala, FL\n- Promoted from Groom after six months\n- Plan turnout."), { jobs: [["Yard Manager", "Pinecrest Stables", "Promoted from Groom after six months", "Plan turnout."]] }],
    ["a line of text that says so", work("Pinecrest Stables - Yard Manager\n2020 to Present | Ocala, FL\nPromoted from Groom after six months.\n- Plan turnout."), { jobs: [["Yard Manager", "Pinecrest Stables", "Promoted from Groom after six months.", "Plan turnout."]] }],
  ]));
  it("does not reach back over years between", () => {
    const [, second] = parseResume(work("Pinecrest Stables - Yard Manager\n2023 to Present | Ocala, FL\n- Plan turnout.\nPromoted from Groom\n2012 to 2014 | Boise, ID\n- Brushed ponies.")).resume.experience;
    expect(second!.company).not.toBe("Pinecrest Stables");
  });
});

describe("D1 a side column dealt out between the lines", () => {
  describe("reads", () => table([
    ["a list with a title of its own, and a school among the jobs", `Lucan Ashgrove
My kit
lucan.ashgrove@example.test | 208-555-0191 | Nampa, ID
froes, drawknives, shaving horse
Summary
steam box, spoke shave
Chair maker who turns green wood into seating.
Education
Work History
Owyhee Craft Center, Certificate, 2016
Chair Maker - Heron Bench Works
2019 to Present | Nampa, ID
- Rive oak billets and shave spindles to fit.`, { name: "Lucan Ashgrove", phone: "208-555-0191", city: "Nampa, ID", skills: ["froes", "drawknives", "shaving horse", "steam box", "spoke shave"], summary: ["Chair maker who turns green wood into seating."],
      jobs: [["Chair Maker", "Heron Bench Works", "Rive oak billets and shave spindles to fit."]], schools: [["Owyhee Craft Center", "Certificate", "2016"]] }],
    ["a heading over a bullet of the job", `Maren Solvik
Skills
maren.solvik@example.test | 701-555-0128 | Minot, ND
wool grading, hand shears
Experience
dye baths, carding
Fleece Sorter | Bluestem Fiber Mill | Minot, ND | 2022 - Present
- Grade incoming fleeces by staple length and crimp.
Education
- Bag sorted lots and label them for the scouring line.
Dakota Prairie College - Textile Certificate, 2021`, { name: "Maren Solvik", phone: "701-555-0128", city: "Minot, ND", skills: ["wool grading", "hand shears", "dye baths", "carding"],
      jobs: [["Fleece Sorter", "Bluestem Fiber Mill", "Grade incoming fleeces by staple length and crimp.", "Bag sorted lots and label them for the scouring line."]], schools: [["Dakota Prairie College", "Textile Certificate", "2021"]] }],
    ["a school below the name", `Ferris "Fitz" Oakhollow
Sweetgrass Valley High School, 2020
fitz.oakhollow@example.test | 406-555-0177 | Butte, MT
Fence Builder, Ridgepole Ranch Supply
Butte, MT  2021 - Present
- Set corner braces and stretch wire on leased pasture.`, { name: "Ferris \"Fitz\" Oakhollow", phone: "406-555-0177", schools: [["Sweetgrass Valley High School", null, "2020"]], jobs: [["Fence Builder", "Ridgepole Ranch Supply", "Set corner braces and stretch wire on leased pasture."]] }],
    ["a school with its diploma below the name, and a jobs heading", `Odell Brisco
Tarn Valley College - Masonry Diploma, 2018
odell.brisco@example.test | 802-555-0143 | Barre, VT

Work History
Stone Setter, Granite Row Memorials
2019 - Present
- Set headstones on poured footings.`, { name: "Odell Brisco", phone: "802-555-0143", city: "Barre, VT", schools: [["Tarn Valley College", "Masonry Diploma", "2018"]], jobs: [["Stone Setter", "Granite Row Memorials", "Set headstones on poured footings."]] }],
    ["languages over the contact line", `Ilse Varga
Languages
ilse.varga@example.test | 503-555-0166 | Salem, OR
Hungarian, German

Work History
Hop Picker, Willamette Yard Farms
2020 - Present
- Train vines and cut bines at harvest.`, { name: "Ilse Varga", phone: "503-555-0166", city: "Salem, OR", languages: ["Hungarian", "German"], jobs: [["Hop Picker", "Willamette Yard Farms", "Train vines and cut bines at harvest."]] }],
    ["the heading of the schools below the one of the jobs", `Ilse Varga
Skills
ilse.varga@example.test | 503-555-0166 | Salem, OR
bine cutting, baling
Work History
Education
Hop Picker, Willamette Yard Farms
2020 - Present
- Train vines and cut bines at harvest.
Pine High School, Diploma, 2019
Cider Presser, Orchard Lane Press
2018 - 2020
- Pressed and racked cider.`, { phone: "503-555-0166", skills: ["bine cutting", "baling"], schools: [["Pine High School", "Diploma", "2019"]],
      jobs: [["Hop Picker", "Willamette Yard Farms", "Train vines and cut bines at harvest."], ["Cider Presser", "Orchard Lane Press", "Pressed and racked cider."]] }],
  ]));
  describe("keeps", () => table([
    ["somebody else's address inside a job", work("Baker, Hill Bakery, 2018 - 2022\n• Shaped loaves\nmanager.pell@hillbakery.test | 555-0199"), { phone: "555-0142" }],
    ["a tagline that is a list", `Ada Quill\nBaker\nada.quill@example.test | 555-0142\n\nSummary\nBread, pastry, cakes\n\nExperience\nBaker, Hill Bakery, 2018 - 2022\n• Shaped loaves`, { summary: ["Bread, pastry, cakes"], skills: [], jobs: [["Baker", "Hill Bakery", "Shaped loaves"]] }],
    ["a job at a school below the name", `Ada Quill\nCafeteria Aide, Pine High School, 2020\nada.quill@example.test | 555-0142\n\nExperience\nBaker, Hill Bakery, 2018 - 2022\n• Shaped loaves`, { schools: [] }],
    ["bulleted schools above a plain one", work("Baker, Hill Bakery, 2018 - 2022\n- Shaped loaves\nEducation\n- Certificate in Baking, Oak College, 2017\nPine High School, 2012"), { jobs: [["Baker", "Hill Bakery", "Shaped loaves"]] }],
  ]));
});

describe("D2 bars left behind by a column on the right", () => {
  describe("reads", () => table([
    ["bars at the end of headings", `Oona Brackwater | Licenses
oona.brackwater@example.test | Pool Operator Card
302-555-0187 | Dover, DE | Skills
Summary | water testing, pump repair
Pool technician who keeps club and hotel pools clear. |
|
Work History |
Pool Technician - Lanternfish Aquatics
2021 - Present | Dover, DE
- Balance chlorine and acid levels at nine hotel pools.
Filter Cleaner - Sandbar Swim Club
2018 - 2021 | Lewes, DE
- Backwashed sand filters every Friday.`, { phone: "302-555-0187", city: "Dover, DE", papers: ["Pool Operator Card"], skills: ["water testing", "pump repair"], summary: ["Pool technician who keeps club and hotel pools clear."],
      jobs: [["Pool Technician", "Lanternfish Aquatics", "Balance chlorine and acid levels at nine hotel pools."], ["Filter Cleaner", "Sandbar Swim Club", "Backwashed sand filters every Friday."]] }],
    ["a nickname in the name", `Perpetua "Pip" Underhay | Abilities
pip.underhay@example.test | saddle stitching, edge paint
802-555-0164 | Barre, VT | pattern cutting

Work History
Leather Cutter - Copperleaf Saddlery
2020 - Present | Barre, VT
- Cut belt blanks from full hides.`, { name: "Perpetua \"Pip\" Underhay", phone: "802-555-0164", city: "Barre, VT", skills: ["saddle stitching", "edge paint", "pattern cutting"], summary: [], jobs: [["Leather Cutter", "Copperleaf Saddlery", "Cut belt blanks from full hides."]] }],
    ["a diploma and its year", `Ansel Thorne | Abilities
ansel.thorne@example.test | ridge vents, flashing
603-555-0133 | Keene, NH | copper work

Work History | Schooling
Tinsmith, Weathervane Metal Co | Monadnock Trade Institute
2019 - Present | Diploma, 2018
- Fold standing seams for porch roofs. |`, { skills: ["ridge vents", "flashing", "copper work"], jobs: [["Tinsmith", "Weathervane Metal Co", "Fold standing seams for porch roofs."]], dates: ["2019-now"], schools: [["Monadnock Trade Institute", "Diploma", "2018"]] }],
    ["a section that is no list", `Hollis Penrose | Abilities
hollis.penrose@example.test | tile cutting, grouting
907-555-0174 | Sitka, AK | floor levelling
| Community
Profile | Tide Watch Society
Tile setter for boats and bathhouses who | shore monitor (2020-Present)
works cleanly. |
|
Experience |
Tile Setter for Driftwood Baths
2021 to Present
- Lay mosaic floors in changing rooms.`, { phone: "907-555-0174", city: "Sitka, AK", skills: ["tile cutting", "grouting", "floor levelling"], summary: ["Tile setter for boats and bathhouses who works cleanly."], jobs: [["Tile Setter", "Driftwood Baths", "Lay mosaic floors in changing rooms."]], extras: ["Community", "Tide Watch Society shore monitor (2020-Present)"] }],
    ["a header on one line below a heading with its bar", `Teo Marchetti | Skills
teo.marchetti@example.test | rigging, signaling
555-010-4433 | splicing
Work History |
2017 - Present: Rigger, Dunmore Hoist (Toledo, OH)
- Set slings for bridge beams.
2014 - 2017: Yard Hand, Pell Steel (Toledo, OH)
- Stacked plate by grade.`, { skills: ["rigging", "signaling", "splicing"], jobs: [["Rigger", "Dunmore Hoist", "Set slings for bridge beams."], ["Yard Hand", "Pell Steel", "Stacked plate by grade."]], dates: ["2017-now", "2014-2017"] }],
    ["a list that begins below the name", `Ivo Tarrant
ivo.tarrant@example.test | Skills
555-010-6620 | Toledo, OH | hide tanning
Summary | lacing, burnishing
Saddler who works from old patterns. |
Work History |
Saddler, Pell Tack Shop
2018 - Present
- Stitch and burnish bridles.`, { name: "Ivo Tarrant", phone: "555-010-6620", city: "Toledo, OH", skills: ["hide tanning", "lacing", "burnishing"], summary: ["Saddler who works from old patterns."], jobs: [["Saddler", "Pell Tack Shop", "Stitch and burnish bridles."]] }],
    ["volunteering beside the jobs", `Teo Marchetti | Skills
teo.marchetti@example.test | rigging, signaling
555-010-4433 | Volunteer
Summary | Toledo Food Shelf
Rigger with a steady hand. | sorter (2019-Present)
Work History |
Rigger, Dunmore Hoist
2017 - Present
- Set slings for bridge beams.`, { skills: ["rigging", "signaling"], summary: ["Rigger with a steady hand."], jobs: [["Rigger", "Dunmore Hoist", "Set slings for bridge beams."]], extras: ["Volunteer", "Toledo Food Shelf sorter (2019-Present)"] }],
  ]));
  describe("keeps", () => table([
    ["a header that ends with a bar", work("Rigger |\nDunmore Hoist | 2017 - Present\n• Set slings"), { jobs: [["Rigger", "Dunmore Hoist", "Set slings"]] }],
    ["job headers with bars of their own below a column", `Teo Marchetti | Skills\nteo.marchetti@example.test | rigging, signaling\n\nWork History\nRigger | Dunmore Hoist | 2017 - Present\n• Set slings\nYard Hand | Pell Steel | 2014 - 2017\n• Stacked plate`,
      { skills: ["rigging", "signaling"], jobs: [["Rigger", "Dunmore Hoist", "Set slings"], ["Yard Hand", "Pell Steel", "Stacked plate"]] }],
  ]));
});

describe("D3 a school between the jobs", () => {
  const glass = (row: string, second = "Shop Sweeper\nPenny Lane Glassworks\n2018-2020\n- Cleared cullet bins at closing.") => work(`Glass Cutter\nSunmere Art Glass\n2021 - Present\n- Score and break sheet glass for leaded panels.\n${row}\n${second}`);
  const jobs: Job[] = [["Glass Cutter", "Sunmere Art Glass", "Score and break sheet glass for leaded panels."], ["Shop Sweeper", "Penny Lane Glassworks", "Cleared cullet bins at closing."]];
  describe("reads", () => table([
    ["set off by gaps", glass("\nMillbrook Trade College - Stained Glass Certificate, 2020\n"), { jobs, schools: [["Millbrook Trade College", "Stained Glass Certificate", "2020"]] }],
    ["with no gaps", glass("Millbrook Trade College, Diploma, 2017"), { jobs, schools: [["Millbrook Trade College", "Diploma", "2017"]] }],
    ["over a job without dates", work("Bell Hanger, Carillon & Sons\nRome, NY\n2022-Present\n- Rehang church bells and grease the headstocks.\nHollow Creek High School, Diploma, 2021\nRope Splicer, Northgate Marine Cordage\nRome, NY\n- Spliced mooring eyes and whipped rope ends."),
      { jobs: [["Bell Hanger", "Carillon & Sons", "Rehang church bells and grease the headstocks."], ["Rope Splicer", "Northgate Marine Cordage", "Spliced mooring eyes and whipped rope ends."]], schools: [["Hollow Creek High School", "Diploma", "2021"]], skills: [] }],
    ["over a job of one season", work("Kite Maker, Windward Loft\n2021 - Present\n- Sew spars and bridles for show kites.\nPine High School, Diploma, 2020\nBeach Raker, Tolland Shore Parks\nSummer 2019\n- Raked and bagged weed at dawn."),
      { jobs: [["Kite Maker", "Windward Loft", "Sew spars and bridles for show kites."], ["Beach Raker", "Tolland Shore Parks", "Raked and bagged weed at dawn."]], schools: [["Pine High School", "Diploma", "2020"]] }],
    ["above the first job, beside schools of their own", work("Tarn Valley College - Masonry Diploma, 2018\nStone Setter, Granite Row Memorials\n2019 - Present\n- Set headstones on poured footings.", "\nEducation\nPine High School, 2014"),
      { jobs: [["Stone Setter", "Granite Row Memorials", "Set headstones on poured footings."]], schools: [["Pine High School", null, "2014"], ["Tarn Valley College", "Masonry Diploma", "2018"]] }],
    ["which leaves the order of the other rows alone", work("Oarsman    Greyheron River Lines    March 2022 - Present\n- Row the supply skiff between camps.\nAshby Training Center - Advanced Ropework Certificate, 2022\nSaddler's Mate    Mounted Patrol\n2017-2021\n- Shod the patrol horses."),
      { jobs: [["Oarsman", "Greyheron River Lines", "Row the supply skiff between camps."], ["Saddler's Mate", "Mounted Patrol", "Shod the patrol horses."]], schools: [["Ashby Training Center", "Advanced Ropework Certificate", "2022"]] }],
  ]));
  describe("keeps", () => table([
    ["a teacher at a school", glass("\nSubstitute Teacher, Elm Ridge Academy, 2020\n"), { jobs: [jobs[0]!, ["Substitute Teacher", "Elm Ridge Academy"], jobs[1]!], schools: [] }],
    ["a student's job", glass("\nStockroom Aide - Cobblestone Polytechnic, 2019\n"), { jobs: [jobs[0]!, ["Stockroom Aide", "Cobblestone Polytechnic"], jobs[1]!], schools: [] }],
    ["a clerk who writes certificates", glass("\nCertificate Clerk, Elm Ridge College, 2019\n- Printed and mailed diplomas.\n"), { jobs: [jobs[0]!, ["Certificate Clerk", "Elm Ridge College", "Printed and mailed diplomas."], jobs[1]!], schools: [] }],
    ["a school with duties below it", glass("\nElm Ridge College, Certificate Office, 2019\n- Printed and mailed diplomas.\n"), { schools: [] }],
    ["a cadet", glass("\nPolice Academy - Cadet, 2018\n"), { schools: [] }],
  ]));
});

describe("D4 a side column on the left", () => {
  describe("reads", () => table([
    ["beside the name and a wrapped summary", `Abilities | Wren Quillfoyle
gold leaf, hand lettering | wren.quillfoyle@example.test | 406-555-0119 | Missoula, MT
vinyl masking |
brush care | Summary
| Sign painter who works from a scaffold or bench and keeps
Schooling | every layout on file.
Flathead Valley Community College |
A.A.S. in Graphic Design, 2017 | Work History
| Sign Painter, Tamsin Letterworks
| Helena, MT
| 03/2021 to
| Present
| - Letter shopfront windows from paper patterns.
| - Gild house numbers on transom glass.`, { name: "Wren Quillfoyle", phone: "406-555-0119", city: "Missoula, MT", skills: ["gold leaf", "hand lettering", "vinyl masking", "brush care"], summary: ["Sign painter who works from a scaffold or bench and keeps every layout on file."],
      schools: [["Flathead Valley Community College", "A.A.S., Graphic Design", "2017"]], jobs: [["Sign Painter", "Tamsin Letterworks", "Letter shopfront windows from paper patterns.", "Gild house numbers on transom glass."]], dates: ["2021-now"], places: ["Helena, MT"] }],
    ["with bullets beside the list", `Languages | Ignatius Vell
Dutch, Portuguese | ignatius.vell@example.test | 207-555-0142
| Work History
Skills | Kayak Guide - Tidewell Outfitters, Bath, ME (2022 - Present)
wet exits, chart reading | - Brief paddlers on the tide tables before launch.`, { name: "Ignatius Vell", phone: "207-555-0142", languages: ["Dutch", "Portuguese"], skills: ["wet exits", "chart reading"], jobs: [["Kayak Guide", "Tidewell Outfitters", "Brief paddlers on the tide tables before launch."]], dates: ["2022-now"] }],
    ["with job headers that have bars of their own", `Skills | Maud Ellery
felting | maud.ellery@example.test | 555-010-7719
blocking | Work History
trimming | Hatter | Brim & Crown | 2019 - Present
| - Block fur felt over wooden forms.
Education | - Sew sweatbands by hand.
Pine High School, 2015 |
| Glove Cutter | Alder Leather | 2015 - 2019
| - Cut and paired kid gloves.`, { name: "Maud Ellery", phone: "555-010-7719", skills: ["felting", "blocking", "trimming"], schools: [["Pine High School", null, "2015"]], jobs: [["Hatter", "Brim & Crown", "Block fur felt over wooden forms.", "Sew sweatbands by hand."], ["Glove Cutter", "Alder Leather", "Cut and paired kid gloves."]], dates: ["2019-now", "2015-2019"] }],
    ["that ends above the last job", `Licenses | Maud "Mo" Ellery
Forklift Operator License | maud.ellery@example.test | 555-010-7719
| Work History
| Hatter, Brim & Crown, 2019 - Present
| - Block fur felt over wooden forms.
Glove Cutter | Alder Leather | 2015 - 2019
- Cut and paired kid gloves.`, { name: "Maud \"Mo\" Ellery", papers: ["Forklift Operator License"], jobs: [["Hatter", "Brim & Crown", "Block fur felt over wooden forms."], ["Glove Cutter", "Alder Leather", "Cut and paired kid gloves."]] }],
  ]));
  describe("keeps", () => table([
    ["labels with a bar", `${HEAD}Skills | Sauces, pastry\nLanguages | Dutch, Welsh\n\nExperience\nCook | Copper Pot | 2019 - 2022\n• Ran the grill`, { name: "Ada Quill", jobs: [["Cook", "Copper Pot", "Ran the grill"]] }],
    ["a header line with four cells", work("Cook | Copper Pot | Marfa, TX | 2019 - 2022\n• Ran the grill\nBaker | Alder Mill | Marfa, TX | 2016 - 2019\n• Shaped loaves"), { jobs: [["Cook", "Copper Pot", "Ran the grill"], ["Baker", "Alder Mill", "Shaped loaves"]], places: ["Marfa, TX", "Marfa, TX"] }],
  ]));
});

describe("D4 a table with the side column in its left cell", () => {
  const INES = `Ines Varkonyi
Bangor, ME | 207-555-0163 | ines.varkonyi@example.test
Certifications\tEmployment
ServSafe Manager\tBakery Shift Lead
CPR and First Aid\tPenobscot Bread Company, Bangor, ME
Skills\tAugust 2020 - Present
Laminated doughs\t- Mix and shape 300 loaves before the 6 a.m. truck
Wholesale ordering\t- Train weekend counter staff on the register
Inventory counts\tBarista
\tKenduskeag Coffee Roasters, Bangor, ME
\tJune 2017 - July 2020
\t- Pulled espresso through the morning commuter rush
\t- Closed the register and cleaned the grinders
\tEducation
\tEastern Maine Community College
\tAssociate Degree in Culinary Arts, 2017`;
  const INES_CLEAN = `Ines Varkonyi
Bangor, ME | 207-555-0163 | ines.varkonyi@example.test

Employment
Bakery Shift Lead
Penobscot Bread Company, Bangor, ME
August 2020 - Present
- Mix and shape 300 loaves before the 6 a.m. truck
- Train weekend counter staff on the register
Barista
Kenduskeag Coffee Roasters, Bangor, ME
June 2017 - July 2020
- Pulled espresso through the morning commuter rush
- Closed the register and cleaned the grinders

Education
Eastern Maine Community College
Associate Degree in Culinary Arts, 2017

Certifications
ServSafe Manager
CPR and First Aid

Skills
Laminated doughs
Wholesale ordering
Inventory counts`;
  const ines: Reading = { name: "Ines Varkonyi", phone: "207-555-0163", city: "Bangor, ME", summary: [], skills: ["Laminated doughs", "Wholesale ordering", "Inventory counts"], papers: ["ServSafe Manager", "CPR and First Aid"], extras: [],
    schools: [["Eastern Maine Community College", "Associate Degree, Culinary Arts", "2017"]], dates: ["2020-now", "2017-2020"], places: ["Bangor, ME", "Bangor, ME"],
    jobs: [["Bakery Shift Lead", "Penobscot Bread Company", "Mix and shape 300 loaves before the 6 a.m. truck", "Train weekend counter staff on the register"], ["Barista", "Kenduskeag Coffee Roasters", "Pulled espresso through the morning commuter rush", "Closed the register and cleaned the grinders"]] };

  // The side column is the longer one, and one of its headings stands beside the jobs.
  const LONG = `Osric Tillenby
osric.tillenby@example.test | 541-555-0128 | Bend, OR
Languages\tWork History
Norwegian\tArborist, Highline Tree Care
Spanish\tMay 2021 - Present
Skills\t- Climb and prune mature oaks beside power lines
Rope rigging\t- Write removal estimates for homeowners
Stump grinding\tGroundskeeper, Juniper Ridge Golf Club
Chainsaw repair\tMarch 2018 - April 2021
Plant identification\t- Mowed greens and repaired irrigation heads
Volunteer\t
Riverbend Trail Crew\t
Education\t
Cascade Valley College\t
Certificate in Forestry, 2018\t`;
  const osric: Reading = { name: "Osric Tillenby", phone: "541-555-0128", city: "Bend, OR", languages: ["Norwegian", "Spanish"], skills: ["Rope rigging", "Stump grinding", "Chainsaw repair", "Plant identification"], extras: ["Volunteer", "Riverbend Trail Crew"],
    schools: [["Cascade Valley College", "Certificate, Forestry", "2018"]], dates: ["2021-now", "2018-2021"],
    jobs: [["Arborist", "Highline Tree Care", "Climb and prune mature oaks beside power lines", "Write removal estimates for homeowners"], ["Groundskeeper", "Juniper Ridge Golf Club", "Mowed greens and repaired irrigation heads"]] };

  // The side column begins below the first lines of the main one, and has gaps.
  const LOW = `Thessaly Bramwick
603-555-0174 | thessaly.bramwick@example.test
\tProfile
\tDispatcher who keeps forty trucks moving through winter storms.
Skills\tExperience
Route planning\tFreight Dispatcher
Radio traffic\tGranite Notch Hauling, Concord, NH
\t2019 - Present
\t- Assign loads to forty drivers across three states
Awards\t- Track hours of service and rest breaks
Dispatcher of the Year, 2022\tWarehouse Clerk
\tMerrimack Cold Storage, Nashua, NH
\t2015 - 2019
\t- Checked in pallets and printed bills of lading`;
  const thessaly: Reading = { name: "Thessaly Bramwick", phone: "603-555-0174", summary: ["Dispatcher who keeps forty trucks moving through winter storms."], skills: ["Route planning", "Radio traffic"], dates: ["2019-now", "2015-2019"], places: ["Concord, NH", "Nashua, NH"],
    jobs: [["Freight Dispatcher", "Granite Notch Hauling", "Assign loads to forty drivers across three states", "Track hours of service and rest breaks"], ["Warehouse Clerk", "Merrimack Cold Storage", "Checked in pallets and printed bills of lading"]] };

  // The name and contact lines are in the table, job headers have a tab before their dates, and the list has bullets.
  const WHOLE = `Skills\tCorwin Haldane
• Hem finishing\tcorwin.haldane@example.test
• Pattern grading\t802-555-0119
• Zipper repair\tWork Experience
Education\tTailor\t2020 - Present
Otter Creek High School, 2014\tMaple Street Alterations
\t- Fit wedding gowns and mark hems for the sewing room
\tPresser\t2016 - 2020
\tLakeside Dry Cleaners
\t- Pressed two hundred shirts a day on steam units`;
  const corwin: Reading = { name: "Corwin Haldane", phone: "802-555-0119", skills: ["Hem finishing", "Pattern grading", "Zipper repair"], schools: [["Otter Creek High School", null, "2014"]], dates: ["2020-now", "2016-2020"],
    jobs: [["Tailor", "Maple Street Alterations", "Fit wedding gowns and mark hems for the sewing room"], ["Presser", "Lakeside Dry Cleaners", "Pressed two hundred shirts a day on steam units"]] };

  const barred = (source: string) => source.replace(/^\t/gm, "| ").replace(/\t$/gm, " |").replace(/\t/g, " | ");
  const cases: Case[] = [["the main column longer", INES, ines], ["the side column longer", LONG, osric], ["a side heading further down", LOW, thessaly], ["the name in the table", WHOLE, corwin]];
  describe("reads tabs", () => table(cases));
  describe("reads bars", () => table(cases.map(([name, source, expected]): Case => [name, barred(source), expected])));
  describe("reads", () => table([
    ["the last tab trimmed off", LONG.trimEnd(), osric],
    ["a gap in the table", INES.replace("\nSkills\t", "\n\t\nSkills\t"), ines],
    ["a job in one column below the table", `${INES.split("\n\tEducation")[0]}\n\nOven Hand\tPell Bakery\t2015 - 2017\n- Loaded the deck ovens`,
      { skills: ines.skills, papers: ines.papers, dates: ["2020-now", "2017-2020", "2015-2017"], jobs: [...ines.jobs!, ["Oven Hand", "Pell Bakery", "Loaded the deck ovens"]] }],
  ]));
  it("reads as the version in one column does", () => {
    const parsed = (source: string) => {
      const { basics, experience, education, certifications, skills } = parseResume(source).resume;
      return JSON.parse(JSON.stringify({ basics, experience, education, certifications, skills }, (key, value) => key === "id" ? undefined : value));
    };
    expect(parsed(INES)).toEqual(parsed(INES_CLEAN));
    expect(parsed(barred(INES))).toEqual(parsed(INES_CLEAN));
    expect(parsed(INES).basics.headline).not.toMatch(/Certifications|Employment/);
  });
  it("leaves out referees in the side column", () => {
    const source = INES.replace("Inventory counts\tBarista\n\tKend", "References\tBarista\nIdris Vaughan, Shop Owner\tKend").replace("\n\tJune", "\n608-555-0110\tJune");
    const result = parseResume(source);
    expect(JSON.stringify(result.resume)).not.toMatch(/Idris|0110/);
    expect(read(source, { jobs: [] })).toEqual({ jobs: ines.jobs });
  });
  describe("keeps", () => table([
    ["dates set apart by a tab", work("Barista\tJune 2017 - July 2020\nKenduskeag Coffee Roasters\n- Pulled espresso all morning\nOven Hand\tMay 2015 - June 2017\nPell Bakery\n- Loaded the deck ovens", "\nSkills\nLatte art\nInventory counts"),
      { jobs: [["Barista", "Kenduskeag Coffee Roasters", "Pulled espresso all morning"], ["Oven Hand", "Pell Bakery", "Loaded the deck ovens"]], dates: ["2017-2020", "2015-2017"], skills: ["Latte art", "Inventory counts"] }],
    ["rows of jobs with tabs", work("Barista\tPell Coffee\t2019 - 2021\n\t- Pulled espresso all morning\n\t- Cleaned the grinders\nOven Hand\tPell Bakery\t2015 - 2017\n\t- Loaded the deck ovens"),
      { jobs: [["Barista", "Pell Coffee", "Pulled espresso all morning", "Cleaned the grinders"], ["Oven Hand", "Pell Bakery", "Loaded the deck ovens"]], dates: ["2019-2021", "2015-2017"] }],
    ["the jobs in the left cell", `Ines Okoro\nines.okoro@example.test | 555-010-7781\nExperience\tSkills\nPastry Cook, Larch Street Bakery\tLamination\n2019 - Present\tSugar work\n- Laminate croissant dough before dawn\tLanguages\n- Glaze and box the wedding orders\tIgbo`,
      { name: "Ines Okoro", skills: ["Lamination", "Sugar work"], languages: ["Igbo"], jobs: [["Pastry Cook", "Larch Street Bakery", "Laminate croissant dough before dawn", "Glaze and box the wedding orders"]] }],
  ]));
  // Too little to tell a table by, or headings in the margin: nothing is moved, whatever the reading.
  it.each([
    ["three rows", `${HEAD}Skills\tExperience\nLatte art\tBarista, Pell Coffee, 2019 - 2021\nInventory\t- Pulled espresso all morning\n`],
    ["labels in the margin", `${HEAD}Skills\tLatte art, inventory\nExperience\tBarista, Pell Coffee, 2019 - 2021\n\t- Pulled espresso all morning\n\t- Cleaned the grinders\nEducation\tPine High School, 2015\n`],
    ["a table with no jobs in it", `${HEAD}Skills\tEducation\nLatte art\tPine High School\nInventory\t2011 - 2015\nOrdering\t- Ran the school store every day\nBaking\tHonor roll\n`],
    ["a table of skills", `${HEAD}Skills\tLatte art\nBaking\tInventory\nOrdering\tScheduling\nCleaning\tCash handling\nPlating\tMenus\n\nExperience\nBarista, Pell Coffee, 2019 - 2021\n- Pulled espresso all morning\n`],
  ])("moves nothing in %s", (_name, source) => {
    const lines = source.replace(/\t/g, "    ").split("\n").map((raw, index) => ({ number: index + 1, last: index + 1, raw }));
    expect(takeLeftTable(lines)).toEqual({ main: lines, side: [], referees: [] });
  });
  it("reads thousands of tabs at once", () => {
    for (const rows of ["\t\n".repeat(2000), "\t".repeat(5000), "\tx\n".repeat(2000), "a\t".repeat(5000), "Skills\t\nx\n".repeat(2000), "Skills\tExperience\n".repeat(2000), "Baking\t2019 - Present\n".repeat(2000)]) {
      for (const source of [rows, `${INES}\n${rows}`, INES.replace("\nSkills", `\n${rows}\nSkills`)]) {
        const start = performance.now();
        parseResume(source);
        expect(performance.now() - start, JSON.stringify(rows.slice(0, 20))).toBeLessThan(1000);
      }
    }
  }, 30_000);
});

describe("referees in a side column", () => {
  it.each([
    ["on the right", "Ivo Tarrant | Skills\nivo.tarrant@example.test | hide tanning\n555-010-6620 | lacing\nWork History | References\nSaddler, Pell Tack Shop | Idris Vaughan, Shop Owner\n2018 - Present | 608-555-0110\n- Stitch and burnish bridles. |\n- Order hides twice a year. |"],
    ["on the left", "Skills | Ivo Tarrant\nhide tanning, lacing | ivo.tarrant@example.test | 555-010-6620\n| Work History\nReferences | Saddler, Pell Tack Shop\nIdris Vaughan, Shop Owner | 2018 - Present\n608-555-0110 | - Stitch and burnish bridles.\n| - Order hides twice a year."],
  ])("%s are left out and take nothing along", (_name, source) => {
    const result = parseResume(source);
    expect(JSON.stringify(result.resume)).not.toMatch(/Idris|0110|Shop Owner/);
    expect(result.diagnostics.map(item => item.code)).toContain("references-omitted");
    expect(read(source, { name: "", phone: "", skills: [], jobs: [] })).toEqual({ name: "Ivo Tarrant", phone: "555-010-6620", skills: ["hide tanning", "lacing"], jobs: [["Saddler", "Pell Tack Shop", "Stitch and burnish bridles.", "Order hides twice a year."]] });
  });
});

describe("D5 a title or employer broken over two lines", () => {
  describe("reads", () => table([
    ["a title between the employer and the dates", work("Juniper Hill Apiary\nHoney\nExtractor\n04/2022 to Present\n- Uncap frames and spin supers on the radial extractor.\n\nFernwood Orchards\nBee Yard Helper\n2020-2022\n- Fed syrup to weak colonies in early spring."),
      { jobs: [["Honey Extractor", "Juniper Hill Apiary", "Uncap frames and spin supers on the radial extractor."], ["Bee Yard Helper", "Fernwood Orchards", "Fed syrup to weak colonies in early spring."]] }],
    ["either half beside a dash", work("Brindle & Daughters - Cheese\nCave Turner\n06/2021 to Present | Ithaca, NY\n- Turn and brine aging wheels twice a day.\n\nHarrow Gate\nCreamery - Milk Receiver\n2019-2021 | Cortland, NY\n- Logged tank temperatures at each pickup.\n\nOxbow Dairy - Parlor Hand\n2017-2019 | Homer, NY\n- Prepped and dipped cows before milking."),
      { jobs: [["Cheese Cave Turner", "Brindle & Daughters", "Turn and brine aging wheels twice a day."], ["Milk Receiver", "Harrow Gate Creamery", "Logged tank temperatures at each pickup."], ["Parlor Hand", "Oxbow Dairy", "Prepped and dipped cows before milking."]], dates: ["2021-now", "2019-2021", "2017-2019"] }],
    ["inside a row of columns", work("Tall Pines Lumber Mill    Kiln Drying\nOperator    Eugene, OR    02/2022 to Present\n- Stack green boards on stickers and watch moisture readings.\n\nCedar Run\nMillworks    Edge Sander    Salem, OR    2019-2022\n- Sanded stair treads to final grit."),
      { jobs: [["Kiln Drying Operator", "Tall Pines Lumber Mill", "Stack green boards on stickers and watch moisture readings."], ["Edge Sander", "Cedar Run Millworks", "Sanded stair treads to final grit."]], places: ["Eugene, OR", "Salem, OR"], dates: ["2022-now", "2019-2022"] }],
    ["either side of \"at\"", work("Glitter Tattoo\nArtist at Gilded Kite Party Rentals\n05/2022 to Present\n• Twist arches and table pieces for weekend events.\n\nStilt Walker at Gilded Kite Party\nRentals\n2019-2022\n• Greeted guests at street fairs."),
      { jobs: [["Glitter Tattoo Artist", "Gilded Kite Party Rentals", "Twist arches and table pieces for weekend events."], ["Stilt Walker", "Gilded Kite Party Rentals", "Greeted guests at street fairs."]] }],
    ["beside a comma, among whole ones", work("Upholstery\nStitcher, Damson Chair Works\n2021 - Present\n- Sew welted seat covers.\n\nWebbing Installer, Pell Sofa Shop\n2018 - 2021\n- Stretched jute webbing.\n\nFoam Cutter, Pell Sofa Shop\n2016 - 2018\n- Cut cushions to pattern."),
      { jobs: [["Upholstery Stitcher", "Damson Chair Works", "Sew welted seat covers."], ["Webbing Installer", "Pell Sofa Shop", "Stretched jute webbing."], ["Foam Cutter", "Pell Sofa Shop", "Cut cushions to pattern."]] }],
    ["an employer behind \"for\"", work("Hedge Trimmer for Bramble Lane\nGardens\n2021 - Present\n- Shape yew and box twice a year.\n\nLeaf Raker for Bramble Lane Gardens\n2019 - 2021\n- Raked paths before opening."),
      { jobs: [["Hedge Trimmer", "Bramble Lane Gardens", "Shape yew and box twice a year."], ["Leaf Raker", "Bramble Lane Gardens", "Raked paths before opening."]] }],
    ["behind the dates", work("2021 - Present:\nCandle Dipper, Tallow Row (Ames, IA)\n- Dip tapers in batches of forty.\n\n2018 - 2021: Wick Braider, Tallow Row (Ames, IA)\n- Braided cotton wick by the spool."),
      { jobs: [["Candle Dipper", "Tallow Row", "Dip tapers in batches of forty."], ["Wick Braider", "Tallow Row", "Braided cotton wick by the spool."]], dates: ["2021-now", "2018-2021"] }],
  ]));
  describe("keeps", () => table([
    ["an employer over a title and dates, one with its place", work("Harrow Gate\nMilk Receiver\nCortland, NY\n2019 - 2021\n- Logged tanks.\n\nOxbow Dairy\nParlor Hand\n2017 - 2019\n- Dipped cows."),
      { jobs: [["Milk Receiver", "Harrow Gate", "Logged tanks."], ["Parlor Hand", "Oxbow Dairy", "Dipped cows."]] }],
    ["a department below the employer", work("Store Clerk\nAlder Foods\nProduce Department\n2019 - 2021\n- Culled fruit.\n\nCart Attendant\nAlder Foods\n2017 - 2019\n- Pushed carts."),
      { jobs: [["Store Clerk", "Alder Foods", "Produce Department", "Culled fruit."], ["Cart Attendant", "Alder Foods", "Pushed carts."]] }],
    ["jobs stacked in the same way", work("Pine\nBaker\n2019 - 2021\n- Shaped loaves.\n\nOak\nBrewer\n2017 - 2019\n- Milled grain."), { jobs: [["Baker", "Pine", "Shaped loaves."], ["Brewer", "Oak", "Milled grain."]] }],
    ["an employer over a title in another layout", work("Harlan Hospital\nDock Clerk - Receiving\n2021 - Present\n- Signed for freight.\n\nCart Attendant - Alder Foods\n2017 - 2021\n- Pushed carts."), { dates: ["2021-now", "2017-2021"], jobs: [["Dock Clerk", "Harlan Hospital", "Receiving", "Signed for freight."], ["Cart Attendant", "Alder Foods", "Pushed carts."]] }],
    ["an employer over a title and dates on one line", work("Rialto Inn\nBell Captain, 2021 - 2023\n- Led bells.\nBellhop, 2019 - 2021\n- Carried bags.\n\nOak Lodge\nValet, 2016 - 2019\n- Parked cars."), { dates: ["2021-2023", "2019-2021", "2016-2019"], jobs: [["Bell Captain", "Rialto Inn", "Led bells."], ["Bellhop", "Rialto Inn", "Carried bags."], ["Valet", "Oak Lodge", "Parked cars."]] }],
    ["a heading above a row", work("Weekend Work\nCook    Copper Pot    Marfa, TX    2019 - 2022\n- Ran the grill.\n\nBaker    Alder Mill    Marfa, TX    2016 - 2019\n- Shaped loaves."), { dates: ["2019-2022", "2016-2019"], places: ["Marfa, TX", "Marfa, TX"], jobs: [["Cook", "Copper Pot", "Weekend Work", "Ran the grill."], ["Baker", "Alder Mill", "Shaped loaves."]] }],
  ]));
});

describe("D8 hyphen bullets behind a full stop on one line", () => {
  describe("reads", () => table([
    ["three", work("Chimney Sweep - Copperbeck Hearth Service\n2021 to Present\n- Brush flues and vacuum smoke shelves in older homes. - Photograph cracked liners for the written estimate. - Seal masonry crowns before the first hard frost."),
      { jobs: [["Chimney Sweep", "Copperbeck Hearth Service", "Brush flues and vacuum smoke shelves in older homes.", "Photograph cracked liners for the written estimate.", "Seal masonry crowns before the first hard frost."]] }],
    ["two below a row of columns", work("Wick Trimmer    Tallowmere Candle Co    Ames, IA    2022-Present\n- Trim and center wicks on every poured jar. - Pack gift sets into crates for the holiday market."),
      { jobs: [["Wick Trimmer", "Tallowmere Candle Co", "Trim and center wicks on every poured jar.", "Pack gift sets into crates for the holiday market."]] }],
    ["and wrapped", work("Tailor, Hem House, 2019 - Present\n- Fit suits for forty clients a month. - Order thread and buttons\nfrom two mills. - Closed the shop on weekend nights.\n- Press every finished suit twice."),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month.", "Order thread and buttons from two mills.", "Closed the shop on weekend nights.", "Press every finished suit twice."]] }],
    ["the last without its stop", work("Tailor, Hem House, 2019 - Present\n- Fit suits for forty clients a month. - Closed the shop on weekend nights"),
      { jobs: [["Tailor", "Hem House", "Fit suits for forty clients a month.", "Closed the shop on weekend nights"]] }],
  ]));
  describe("keeps", () => table([
    ["a short note", work("Porter, Hem House, 2019 - Present\n- Ran the desk most evenings. - Note: nights only."), { jobs: [["Porter", "Hem House", "Ran the desk most evenings. - Note: nights only."]] }],
    ["days of the week", work("Porter, Hem House, 2019 - Present\n- Ran the front desk alone Mon. - Fri. and trained the new night staff."), { jobs: [["Porter", "Hem House", "Ran the front desk alone Mon. - Fri. and trained the new night staff."]] }],
    ["an initial", work("Porter, Hem House, 2019 - Present\n- Kept the stores on Dock A. - Dock B was closed for the whole of that year."), { jobs: [["Porter", "Hem House", "Kept the stores on Dock A. - Dock B was closed for the whole of that year."]] }],
  ]));
});

describe("D9 side sections above the name", () => {
  const work = "Work History\nKiln Loader - Slate Point Pottery\n2020 - Present\n- Stack bisque ware on the kiln cars.";
  const jobs: Job[] = [["Kiln Loader", "Slate Point Pottery", "Stack bisque ware on the kiln cars."]];
  describe("reads", () => table([
    ["below references", `Skills\nreed knotting, bellows repair\nLanguages\nWelsh, English\nReferences\nIdris Vaughan, Shop Owner, 608-555-0110\n\nSeren Pugh-Vale\nseren.pughvale@example.test\n608-555-0135\nViroqua WI\n\nWork History\nBluebell Reed Organ Shop\nOrgan Tuner\n2021 - Present\n- Voice reeds and replace bellows cloth.`,
      { name: "Seren Pugh-Vale", phone: "608-555-0135", city: "Viroqua WI", skills: ["reed knotting", "bellows repair"], languages: ["Welsh", "English"], jobs: [["Organ Tuner", "Bluebell Reed Organ Shop", "Voice reeds and replace bellows cloth."]] }],
    ["below a school", `Skills\nglaze mixing, kiln loading\nEducation\nLarkmoor Community College - Ceramics Certificate, 2019\n\nBryony Hask\nbryony.hask@example.test | 715-555-0149 | Ashland, WI\n\n${work}`,
      { name: "Bryony Hask", phone: "715-555-0149", city: "Ashland, WI", skills: ["glaze mixing", "kiln loading"], schools: [["Larkmoor Community College", "Ceramics Certificate", "2019"]], jobs }],
    ["with a nickname, over a summary", `Languages\nDutch, Welsh\n\nBryony "Bee" Hask\n715-555-0149 | bryony.hask@example.test\n\nSummary\nPotter who fires three kilns a week.\n\n${work}`,
      { name: "Bryony \"Bee\" Hask", phone: "715-555-0149", languages: ["Dutch", "Welsh"], summary: ["Potter who fires three kilns a week."], jobs }],
  ]));
  it("never takes a referee for the owner", () => {
    for (const source of [
      `Skills\nglaze mixing, kiln loading\nReferences\n\nIdris Vaughan\n608-555-0110 | shop@example.test\n\nMara Pell\n608-555-0111\n\n${work}`,
      `Skills\nglaze mixing, kiln loading\nReferences\n\nIdris Vaughan\nidris.vaughan@example.test\n\nMara Pell\nmara.pell@example.test\n\n${work}`,
      `Bryony Hask\nbryony.hask@example.test\n\nReferences\n\nIdris Vaughan\nidris.vaughan@example.test | 608-555-0110\n\n${work}`,
    ]) expect(JSON.stringify(parseResume(source).resume)).not.toMatch(/Idris|Mara|0110|0111/);
  });
  describe("keeps", () => table([
    ["a header at the top", `Bryony Hask\nbryony.hask@example.test | 715-555-0149\n\nSkills\nglaze mixing, kiln loading\n\n${work}`, { name: "Bryony Hask", phone: "715-555-0149", jobs }],
  ]));
});

describe("D10 a space lost before a season and its year", () => {
  describe("reads", () => table([
    ["summer", work("Berry Picker,Thistledown Farm\nHood River, ORSummer 2021\n- Picked marionberries into shallow flats."), { jobs: [["Berry Picker", "Thistledown Farm", "Picked marionberries into shallow flats."]], dates: ["2021-2021"], places: ["Hood River, OR"] }],
    ["fall", work("Trail Builder,Larchmont Parks\nBend, ORFall 2019\n- Cut switchbacks with hand tools."), { jobs: [["Trail Builder", "Larchmont Parks", "Cut switchbacks with hand tools."]], dates: ["2019-2019"], places: ["Bend, OR"] }],
    ["winter, below another job", work("Baker, Alder Mill\nBend, OR 2020 - Present\n- Shape loaves by hand.\n\nLift Attendant,Powder Saddle Resort\nBend, ORWinter 2019\n- Bumped chairs for beginners."), { jobs: [["Baker", "Alder Mill", "Shape loaves by hand."], ["Lift Attendant", "Powder Saddle Resort", "Bumped chairs for beginners."]], dates: ["2020-now", "2019-2019"] }],
  ]));
  describe("keeps", () => table([
    ["a name with capitals inside", work("Nurse Aide, MDSpring Clinic, 2019 - 2021\n- Took vitals."), { jobs: [["Nurse Aide", "MDSpring Clinic", "Took vitals."]] }],
  ]));
});

describe("D11 a skill divided by a hyphen at the end of its line", () => {
  const skills = (list: string) => `${HEAD}Skills\n${list}\n`;
  describe("reads", () => table([
    ["once", skills("Rope access, rigging checks, anchor testing, work order man-\nagement"), { skills: ["Rope access", "rigging checks", "anchor testing", "work order management"] }],
    ["on two lines", skills("Soldering, cable splicing, fault find-\ning, site safety brief-\nings"), { skills: ["Soldering", "cable splicing", "fault finding", "site safety briefings"] }],
    ["under bullets", skills("• Hoof trim-\nming\n• Hay bal-\ning"), { skills: ["Hoof trimming", "Hay baling"] }],
    ["and the list goes on", skills("Knife skills, inven-\ntory counts, menu writing\nPlating"), { skills: ["Knife skills", "inventory counts", "menu writing", "Plating"] }],
  ]));
  describe("keeps", () => table([
    ["a hyphen of its own", skills("Knife skills, menu writing, cross-\ntraining, full-\ntime scheduling"), { skills: ["Knife skills", "menu writing", "cross-training", "full-time scheduling"] }],
    ["one that is written elsewhere", skills("Pre-shift meetings, menu writing, pre-\nshift tastings"), { skills: ["Pre-shift meetings", "menu writing", "pre-shift tastings"] }],
  ]));
});

describe("D12 duties that lost their signs but not their indent", () => {
  describe("reads", () => table([
    ["three", work("Clock Winder, Meridian Tower Trust\nKingston, NY\nMarch 2022 - Present\n Wind the tower movement every Monday and record its drift.\n Oil the strike train and check the suspension spring for wear.\n Set the four dials after each daylight saving change."),
      { jobs: [["Clock Winder", "Meridian Tower Trust", "Wind the tower movement every Monday and record its drift.", "Oil the strike train and check the suspension spring for wear.", "Set the four dials after each daylight saving change."]] }],
    ["two", work("Street Sweeper, Borough of Larkspur\nTrenton, NJ\nJune 2021 - Present\n Sweep the market square before the stalls open.\n Empty the litter bins along the river walk."),
      { jobs: [["Street Sweeper", "Borough of Larkspur", "Sweep the market square before the stalls open.", "Empty the litter bins along the river walk."]] }],
    ["in two jobs", work("Toll Collector, Pell Bridge Authority\n2021 - Present\n Make change and log every wide load.\n Close the lanes when wind passes the limit.\n\nFerry Usher, Corbel Island Line\n2018 - 2021\n Count walk-on riders at each landing.\n Hand out vests before rough crossings."),
      { jobs: [["Toll Collector", "Pell Bridge Authority", "Make change and log every wide load.", "Close the lanes when wind passes the limit."], ["Ferry Usher", "Corbel Island Line", "Count walk-on riders at each landing.", "Hand out vests before rough crossings."]] }],
  ]));
  it("keeps a description as one", () => {
    const read = (body: string) => parseResume(work(`Clock Winder, Meridian Tower Trust\nMarch 2022 - Present\n${body}`)).resume.experience.map(job => job.highlights.length);
    expect(read("Wind the tower movement every Monday.\nOil the strike train each spring.")).toEqual([0]);
    expect(read(" Wind the tower movement every Monday and record\n its drift. Oil the strike train and check the spring\n for wear.")).toEqual([0]);
    expect(read(" Tends the clock for a trust that owns four towers in town.\n The work is seasonal and shared with two others.\n- Oil the strike train.\n- Set the dials.")).toEqual([2]);
  });
});

describe("a brand written with a capital inside", () => {
  describe("reads", () => table([
    ["in a column of its own", work("Payments Tester    Harborline MediTech    March 2023 - Present\n- Run the nightly regression suite."), { jobs: [["Payments Tester", "Harborline MediTech", "Run the nightly regression suite."]] }],
    ["the same behind a bar", work("Night Cleaner | Alder BioTech | 2019 - 2021\n- Mopped the labs."), { jobs: [["Night Cleaner", "Alder BioTech", "Mopped the labs."]] }],
  ]));
  describe("keeps", () => table([
    ["a title that lost its space", work("BinderyHelper    Oak Mill    March 2023 - Present\n- Fold signatures."), { jobs: [["Bindery Helper", "Oak Mill", "Fold signatures."]] }],
  ]));
});

describe("long rows of signs", () => {
  it.each([
    ["bars", "|".repeat(5000)], ["spaced bars", "| ".repeat(5000)], ["hyphens", "-".repeat(5000)], ["spaced hyphens", "- ".repeat(5000)], ["tabs", "\t".repeat(2000)],
    ["tabs between letters", "a\t".repeat(2000)], ["cells", "Skills | ".repeat(2000)], ["stops and hyphens", "- " + "Did the work. - ".repeat(1500)], ["commas", "a, ".repeat(4000)],
    ["lines led by bars", "| Skills\n".repeat(3000)], ["short lines", "Honey\nExtractor\n".repeat(1500)],
  ])("%s are read at once", (_name, row) => {
    for (const source of [row, `Skills | Ada Quill\n${row}\nada.quill@example.test\n`, work(`Cook, Copper Pot, 2019 - 2022\n${row}\n- Ran the grill`)]) {
      const start = performance.now();
      parseResume(source);
      expect(performance.now() - start).toBeLessThan(1000);
    }
  });
});

describe("job edits in repaired jobs", () => {
  const baker = "Baker | Alder Mill | 2016 - 2019\n• Shaped loaves by hand\n";
  const cases: [name: string, source: string][] = [
    ["a school between the jobs", work(`Cook | Copper Pot | 2019 - 2022\n• Ran the grill on weekends\nPine High School, Diploma, 2018\n${baker}`)],
    ["bullets behind stops", work(`Cook | Copper Pot | 2019 - 2022\n- Ran the grill on weekends. - Ordered fish from the harbor. - Trained two new line cooks.\n\n${baker}`)],
    ["a title on two lines", work("Harrow Gate\nCreamery - Milk Receiver\n2019 - 2021 | Cortland, NY\n- Logged tanks.\n\nOxbow Dairy - Parlor Hand\n2017 - 2019 | Homer, NY\n- Dipped cows.")],
    ["a job without dates", work("Bell Ringer    Carillon Tower    2021 - Present\nRing the noon peal and oil the headstocks.\n\nRope Splicer    Northgate Cordage\nSpliced mooring eyes and whipped rope ends.")],
    ["a title promoted from another", work("Pinecrest Stables - Yard Manager\n2023 to Present | Ocala, FL\n- Plan turnout.\nPromoted from Groom\n2020 to 2023 | Ocala, FL\n- Brushed ponies.")],
    ["a column on the left", "Skills | Ada Quill\nfelting | ada.quill@example.test\n| Experience\n| Cook, Copper Pot, 2019 - 2022\n| • Ran the grill on weekends\n| Baker, Alder Mill, 2016 - 2019\n| • Shaped loaves by hand"],
    ["a table with the side column in its left cell", `${HEAD}Skills\tExperience\nFelting\tCook, Copper Pot, 2019 - 2022\nDyeing\t• Ran the grill on weekends\n\tBaker, Alder Mill, 2016 - 2019\n\t• Shaped loaves by hand`],
  ];
  // An edit is either refused or changes that job and nothing else.
  it.each(cases)("%s", (_name, source) => {
    const before = parseResume(source);
    for (const edit of findJobEdits(source, before)) {
      expect(rewriteJob(source, "auto", edit.index, edit.fields)).toEqual({ ok: true, source });
      const wanted: JobFields[] = [{ ...edit.fields, role: "Night Porter" }, { ...edit.fields, highlights: [...edit.fields.highlights, "Swept the floor"] }];
      for (const fields of wanted) {
        const result = rewriteJob(source, "auto", edit.index, fields);
        if (!result.ok) continue;
        const after = parseResume(result.source).resume;
        expect(after.experience).toHaveLength(before.resume.experience.length);
        expect(after.education).toEqual(before.resume.education);
        after.experience.forEach((job, i) => { if (i !== edit.index) expect(job).toEqual(before.resume.experience[i]); });
      }
    }
  });
});
