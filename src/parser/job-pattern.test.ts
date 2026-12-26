import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { reviewImportedResume } from "./import-review";
import { findJobEdits } from "./job-edit";
import { decideJobPatterns, readHeaderSlots } from "./job-pattern";

const UNSURE = "job-title-employer-unsure";
const resume = (...jobs: string[]) =>
  `Robin Sample\nrobin@example.test\n\nExperience\n${jobs.map((job) => `${job}\n- Did the work.\n`).join("\n")}`;
const read = (...jobs: string[]) => parseResume(resume(...jobs)).resume.experience.map((job) => [job.role, job.company, job.location]);
const unsureLines = (source: string) => parseResume(source).diagnostics.filter((d) => d.code === UNSURE).map((d) => d.line);

/** Each section is one person's way of writing jobs; most titles are in no word list. */
const sections: ReadonlyArray<[string, string[], Array<[string, string, string | null]>]> = [
  ["employer and place, then title", ["Copper Kettle Creamery, Boise, ID\nCheese Turner\n2020 - Present", "Snake River Hatchery, Twin Falls, ID\nFish Culturist\n2016 - 2020"],
    [["Cheese Turner", "Copper Kettle Creamery", "Boise, ID"], ["Fish Culturist", "Snake River Hatchery", "Twin Falls, ID"]]],
  ["place on only one of the jobs", ["Copper Kettle Creamery, Boise, ID\nCheese Turner\n2020 - Present", "Snake River Hatchery\nPond Hand\n2016 - 2020"],
    [["Cheese Turner", "Copper Kettle Creamery", "Boise, ID"], ["Pond Hand", "Snake River Hatchery", null]]],
  ["title, employer and place in one list", ["Usher, Gem Theater, Reno, NV\n2020 - Present", "Coat Checker, Alpine Lodge, Reno, NV\n2016 - 2020"],
    [["Usher", "Gem Theater", "Reno, NV"], ["Coat Checker", "Alpine Lodge", "Reno, NV"]]],
  ["employer, place and title in one list", ["Gem Theater, Reno, NV, Usher\n2020 - Present", "Alpine Lodge, Sparks, Nevada, Coat Checker\n2016 - 2020"],
    [["Usher", "Gem Theater", "Reno, NV"], ["Coat Checker", "Alpine Lodge", "Sparks, Nevada"]]],
  ["street address before the title", ["Alpine Lodge, 88 W Pine Rd, Reno, NV 89501, Coat Checker\n2016 - 2020"],
    [["Coat Checker", "Alpine Lodge", "88 W Pine Rd, Reno, NV 89501"]]],
  ["place with no comma, title with a specialty", ["Alpine Lodge, Reno NV, Lift Runner, Night Crew\n2016 - 2020"],
    [["Lift Runner, Night Crew", "Alpine Lodge", "Reno NV"]]],
  ["employer | place, title", ["Alpine Lodge | Reno, NV, Coat Checker\n2016 - 2020"], [["Coat Checker", "Alpine Lodge", "Reno, NV"]]],
  ["one known title carries the others", ["Birchwood | Line Cook | 2020 - Present", "Rowan House | Pie Crimper | 2018 - 2020", "Juniper | Larder Hand | 2016 - 2018"],
    [["Line Cook", "Birchwood", null], ["Pie Crimper", "Rowan House", null], ["Larder Hand", "Juniper", null]]],
  ["one known employer shape carries the others", ["2020 - Present    Tidewater Diving Services    Hull Scrubber", "2016 - 2020    Pelican Point    Net Mender"],
    [["Hull Scrubber", "Tidewater Diving Services", null], ["Net Mender", "Pelican Point", null]]],
  ["title first in columns", ["Hull Scrubber          Tidewater Diving Services          2020 - Present", "Net Mender          Pelican Point          2016 - 2020"],
    [["Hull Scrubber", "Tidewater Diving Services", null], ["Net Mender", "Pelican Point", null]]],
  ["title at employer", ["Goat Herder at Thistle Farm, 2020 - Present", "Milk Tester at Clover Dairy, 2016 - 2020"],
    [["Goat Herder", "Thistle Farm", null], ["Milk Tester", "Clover Dairy", null]]],
  ["title for an organisation", ["Houseparent for Haven Foundation\n2020 - Present", "Nanny for the Whitlock Family\n2016 - 2020"],
    [["Houseparent", "Haven Foundation", null], ["Nanny", "the Whitlock Family", null]]],
  ["two jobs at one employer", ["Marlin Resort\nPool Hand\n2021 - Present", "Marlin Resort\nTowel Folder\n2019 - 2021", "Camp Osprey\nCanoe Hand\n2017 - 2019"],
    [["Pool Hand", "Marlin Resort", null], ["Towel Folder", "Marlin Resort", null], ["Canoe Hand", "Camp Osprey", null]]],
  ["possessive employer names", ["Marlowe's\nSeam Ripper\n2020 - Present", "Ottoline's\nHem Presser\n2016 - 2020"],
    [["Seam Ripper", "Marlowe's", null], ["Hem Presser", "Ottoline's", null]]],
  ["family business", ["Voss & Sons\nHod Carrier\n2020 - Present", "Lind & Daughters\nStone Dresser\n2016 - 2020"],
    [["Hod Carrier", "Voss & Sons", null], ["Stone Dresser", "Lind & Daughters", null]]],
  ["remote after the employer", ["Quillfeather (Remote)\nCaptioner\n2020 - Present", "Inkwell (Remote)\nProofer\n2016 - 2020"],
    [["Captioner", "Quillfeather", "Remote"], ["Proofer", "Inkwell", "Remote"]]],
  ["known title above its place", ["Cashier, Reno, NV\nHarrow Market\n2020 - Present", "Shelf Runner, Reno, NV\nBriar Market\n2016 - 2020"],
    [["Cashier", "Harrow Market", "Reno, NV"], ["Shelf Runner", "Briar Market", "Reno, NV"]]],
  ["title with a specialty that is also a business word", ["Senior Software Engineer, Payments\nAlder\n2020 - Present", "Software Engineer, Logistics\nElm\n2016 - 2020"],
    [["Senior Software Engineer, Payments", "Alder", null], ["Software Engineer, Logistics", "Elm", null]]],
  ["legal suffix after a comma", ["Alder, Inc.\nPress Feeder\n2020 - Present", "Elm, LLC\nBander\n2016 - 2020"],
    [["Press Feeder", "Alder, Inc.", null], ["Bander", "Elm, LLC", null]]],
];

describe("title and employer are read once per section", () => {
  it.each(sections)("%s", (_name, jobs, expected) => {
    expect(read(...jobs)).toEqual(expected);
  });

  it("keeps a job whose own words firmly say it was written the other way round", () => {
    expect(read("Harrow Hospital\nCashier\n2020 - Present", "Briar Hospital\nCook\n2018 - 2020", "Bartender\nRowan Hospital\n2016 - 2018"))
      .toEqual([["Cashier", "Harrow Hospital", null], ["Cook", "Briar Hospital", null], ["Bartender", "Rowan Hospital", null]]);
  });

  it("does not take 'at' inside a title for an employer", () => {
    expect(read("Stay at Home Parent\n2016 - 2020")[0]).toEqual(["", "Stay at Home Parent", null]);
  });

  it("drops no header text when a job has more parts than a title and an employer", () => {
    const [job] = parseResume(resume("Alpine Lodge, Reno, NV, Coat Checker | Winter crew | 2016 - 2020")).resume.experience;
    expect(JSON.stringify(job)).toContain("Winter crew");
    expect(job).toMatchObject({ role: "Coat Checker", company: "Alpine Lodge", location: "Reno, NV" });
  });
});

describe("a close call is reported, a clear one is not", () => {
  const unknown = resume("Glimmer\nVelvet\n2020 - Present", "Cobalt\nSaffron\n2016 - 2020");

  it("keeps the per-job reading and reports the job's line when nothing tells the parts apart", () => {
    expect(parseResume(unknown).resume.experience.map((job) => [job.role, job.company])).toEqual([["Glimmer", "Velvet"], ["Cobalt", "Saffron"]]);
    expect(unsureLines(unknown)).toEqual([5, 10]);
    expect(parseResume(unknown).diagnostics.find((d) => d.code === UNSURE)?.level).toBe("info");
  });

  it("reports a swap that rests on the place alone", () => {
    expect(unsureLines(resume("Territory Rep, Reno, NV\nGlimmer\n2020 - Present"))).toEqual([5]);
  });

  it("asks for a check in the import review, at the job's line", () => {
    const issues = reviewImportedResume(parseResume(unknown), unknown);
    expect(issues.map(({ message, line }) => [message, line])).toEqual([5, 10].map((line) =>
      ["Check this job: Folio wasn't sure which part is the job title and which is the employer.", line]));
  });

  it.each([
    ["Cashier | Harrow Market | 2020 - Present"],
    ["Harrow Market, Reno, NV\nCashier\n2020 - Present"],
    ["Goat Herder at Thistle Farm, 2020 - Present"],
    ["Gem Theater, Reno, NV, Front Gate\n2020 - Present"],
    ["Senior Engineer | Alder Inc | Remote | 2020 - Present"],
    ["Alder Hospital\nPatient Sitter\n2020 - Present"],
  ])("stays quiet for %j", (job) => {
    expect(unsureLines(resume(job))).toEqual([]);
  });

  it("leaves a re-read job editable, with the fields the résumé shows", () => {
    const source = resume("Copper Kettle Creamery, Boise, ID\nCheese Turner\n2020 - Present");
    expect(findJobEdits(source, parseResume(source))[0]?.fields).toMatchObject({ role: "Cheese Turner", company: "Copper Kettle Creamery", location: "Boise, ID" });
  });
});

describe("readHeaderSlots", () => {
  const values = (...lines: string[][]) => readHeaderSlots(lines).slots.map((slot) => [slot.value, slot.place?.text ?? null]);

  it("sets places aside and joins them to the part before", () => {
    expect(values(["Alpine Lodge", "Reno, NV"], ["Coat Checker"])).toEqual([["Alpine Lodge", "Reno, NV"], ["Coat Checker", null]]);
    expect(values(["Alpine Lodge, Suite Hotel, Reno, NV"], ["Coat Checker"])).toEqual([["Alpine Lodge, Suite Hotel", "Reno, NV"], ["Coat Checker", null]]);
    expect(values(["Reno, NV"], ["Alpine Lodge"], ["Coat Checker"])).toEqual([["Alpine Lodge", null], ["Coat Checker", null]]);
  });

  it("divides at a comma only when nothing else divides the header", () => {
    expect(values(["Teacher, Grade 4"], ["Alder Elementary"])).toEqual([["Teacher, Grade 4", null], ["Alder Elementary", null]]);
    expect(values(["Coat Checker, Alpine Lodge"])).toEqual([["Coat Checker", null], ["Alpine Lodge", null]]);
    expect(values(["Alder, Inc."])).toEqual([["Alder, Inc.", null]]);
    expect(values(["Voss, Lind, Hart"])).toEqual([["Voss, Lind, Hart", null]]);
  });

  it("gives no decision for a header with a single part", () => {
    const header = readHeaderSlots([["Alpine Lodge"]]);
    expect(decideJobPatterns([{ header, current: { role: "", company: "Alpine Lodge" } }, { header: null, current: { role: "", company: "" } }]))
      .toEqual([{ arrangement: null, unsure: false }, { arrangement: null, unsure: false }]);
  });
});

describe("“title for employer” on one line", () => {
  const only = (...jobs: string[]) => read(...jobs).map(([role, company]) => [role, company]);

  it.each([
    ["Bus Monitor for Sawtooth Joint School District, 2015 to now", "Bus Monitor", "Sawtooth Joint School District"],
    ["Meter Reader for the City of Reno, 2010 - 2015", "Meter Reader", "the City of Reno"],
    ["Choir Accompanist for Grace Lutheran Church, 2010 - 2015", "Choir Accompanist", "Grace Lutheran Church"],
    ["Hay Baler for Dry Creek Farms, Boise, ID, 2010 - 2015", "Hay Baler", "Dry Creek Farms"],
  ])("%s", (job, role, company) => {
    expect(only(job)).toEqual([[role, company]]);
    expect(unsureLines(resume(job))).toEqual([]);
  });

  it("follows the section's other jobs when the employer's name shows nothing, and says so", () => {
    const source = resume("Prep Hand at Copper Kettle, 2018 - Present", "Hay Baler for Ridgeline, 2015 - 2018");
    expect(parseResume(source).resume.experience.map(j => [j.role, j.company])).toEqual([["Prep Hand", "Copper Kettle"], ["Hay Baler", "Ridgeline"]]);
    expect(unsureLines(source)).toEqual([8]);
  });

  it.each([
    ["Director for Operations, 2015 - 2019", "Director for Operations", ""],
    ["Nurse for Elementary School, 2015 - 2019", "Nurse for Elementary School", ""],
    ["Habitat for Humanity, 2015 - 2019", "", "Habitat for Humanity"],
  ])("keeps “%s” whole and reports it", (job, role, company) => {
    expect(only(job)).toEqual([[role, company]]);
    expect(unsureLines(resume(job))).toEqual([5]);
  });

  it("does not divide inside a title or a name that has the other part beside it", () => {
    expect(only("Advocate for Children, County Court, 2008 - 2010")).toEqual([["Advocate for Children", "County Court"]]);
    expect(only("Carpenter, Habitat for Humanity, 2008 - 2010")).toEqual([["Carpenter", "Habitat for Humanity"]]);
    expect(only("Habitat for Humanity\nCarpenter\n2008 - 2010")).toEqual([["Carpenter", "Habitat for Humanity"]]);
    expect(only("Director for Operations | Alder Group | 2008 - 2010")).toEqual([["Director for Operations", "Alder Group"]]);
    expect(only("Coordinator for Health Services | Alder Group | 2008 - 2010")).toEqual([["Coordinator for Health Services", "Alder Group"]]);
    expect(only("Center for Family Services, 2008 - 2010")).toEqual([["", "Center for Family Services"]]);
  });
});
