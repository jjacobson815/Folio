import { describe, expect, it } from "vitest";
import { formatRange } from "./dates";
import { parseResume } from "./index";
import { findJobEdits } from "./job-edit";

const identity = "Dana Whitlock\ndana@example.test\n\n";
const parse = (body: string) => parseResume(identity + body).resume;
const jobs = (body: string) => parse(body).experience.map(job => [job.role, job.company, formatRange(job.period)]);

describe("rows of date, employer and title columns", () => {
  const rows = "2019 - 2023  Bixby Towing  Tankerman\n2016 - 2019  Alder Barge Line  Line handler\n2014 - 2016  Rialto Ferry  Ticket taker\n";
  const expected = [["Tankerman", "Bixby Towing", "2019 – 2023"], ["Line handler", "Alder Barge Line", "2016 – 2019"], ["Ticket taker", "Rialto Ferry", "2014 – 2016"]];
  const school = "Education\nPine River High School, 2013\n";

  it.each(["Experience", "ON THE RIVER", "Boats I've worked", "Time on the Water"])("under %s", (heading) => {
    for (const body of [`${heading}\n\n${rows}\n${school}`, `${school}\n${heading}\n\n${rows}`]) {
      expect(jobs(body)).toEqual(expected);
      expect(parse(body).education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
    }
  });

  it("does not turn rows of schools into jobs", () => {
    const parsed = parse("Education\n\n2013 - 2015  Lake College  Welding\n2009 - 2013  Pine River High School  Diploma\n");
    expect(parsed.experience).toEqual([]);
    expect(parsed.education).toHaveLength(2);
  });
});

describe("a dated line above plain sentences", () => {
  it.each([
    ["Work", "2019 - present, milker, Alder Dairy, Wells ME\nTwice a day milking. Cleaned the parlor. Never missed a shift\n2015 - 2019, picker, Bixby Orchards, Wells ME\nApples and peaches. Drove tractor. Helped sell at the stand\n"],
    ["Farm work", "2019 to now: Alder Dairy, milker\nMilked 200 cows twice a day, cleaned the parlor\n\n2015 to 2019: Bixby Orchards, picker\nPicked apples and peaches in season\n"],
    ["Work I've done", "2019-now Alder Dairy, Wells ME, milker\nI milked 200 cows twice a day\nand cleaned the parlor after.\n2015-2019 Bixby Orchards, Wells ME, picker\nI picked apples and peaches in season.\n"],
  ])("under %s", (heading, body) => {
    expect(jobs(heading + "\n\n" + body)).toEqual([["milker", "Alder Dairy", "2019 – Present"], ["picker", "Bixby Orchards", "2015 – 2019"]]);
  });

  const dates = [["2019 to now", "2015 to 2019", "2015 – 2019"], ["2021-Present", "2018-21", "2018 – 2021"], ["2019 - 2023", "2015", "2015"], ["(2019 - 2023)", "(2015 - 2019)", "2015 – 2019"]];
  const heads = [["Trimmer, Bixby Packing", "Box maker, Alder Foods"], ["Bixby Packing, Wells ME, trimmer", "Alder Foods, Wells ME, box maker"], ["Trimmer, Bixby Packing, Dayton, OH", "Box maker, Alder Foods, Dayton, OH"], ["Bixby Packing - Trimmer", "Alder Foods - Box maker"]];
  it.each(dates.flatMap(([first, second, shown]) => [", ", ": ", ". ", " | ", "  "].flatMap(sep => heads.map(([a, b]) => [`${first}${sep}${a}`, `${second}${sep}${b}`, shown!]))))("%s / %s", (first, second, shown) => {
    for (const gap of ["", "\n"]) {
      const read = parse(`Work\n\n${first}\nTrimmed cuts to spec, kept knives sharp, worked in the cold\n${gap}${second}\nFolded boxes and stacked pallets\n`).experience;
      expect(read.map(job => [job.role.toLowerCase(), job.company, job.summary])).toEqual([
        ["trimmer", "Bixby Packing", "Trimmed cuts to spec, kept knives sharp, worked in the cold"], ["box maker", "Alder Foods", "Folded boxes and stacked pallets"]]);
      expect(formatRange(read[1]!.period)).toBe(shown);
    }
  });

  it("reads 2018-09 as a month, not a span", () => {
    expect(formatRange(parse("Work\n\nTrimmer, Bixby Packing, 2018-09 to 2019-03\n- Trimmed\n").experience[0]!.period)).toBe("Sep 2018 – Mar 2019");
  });

  it("starts a job at each line written like the one above, also with one year", () => {
    expect(jobs("Experience\n\nDoor security for Club Vertigo (06/2016 - 08/2018)\nChecked IDs\nBouncer for Rialto (2015)\nChecked IDs at the side door\n"))
      .toEqual([["Door security", "Club Vertigo", "Jun 2016 – Aug 2018"], ["Bouncer", "Rialto", "2015"]]);
  });
});

describe("other ways to divide a header", () => {
  it.each([
    ["Trimmer / Bixby Packing / 2016 - 2019", "Trimmer", "Bixby Packing"],
    ["Bixby Packing: Trimmer (2016 - 2019)", "Trimmer", "Bixby Packing"],
    ["Trimmer, Bixby Packing\n2016 - 2019", "Trimmer", "Bixby Packing"],
    ["Company: Bixby Packing\nJob title: Trimmer\nDates: 2016 - 2019", "Trimmer", "Bixby Packing"],
    ["Self-employed - lawn care\n2016 - 2019", "lawn care", ""],
  ])("%j", (header, role, company) => {
    expect(parse(`Experience\n\n${header}\n- Did the work\n`).experience).toMatchObject([{ role, company, summary: null, highlights: ["Did the work"] }]);
  });

  it("gives a second title below the same employer that employer", () => {
    expect(jobs("Experience\n\nRialto Inn, Dayton, OH\nBell captain, 2021 - 2023\n- Led bells\nBellhop, 2019 - 2021\n- Carried bags\n\nOak Lodge\nValet, 2016 - 2019\n- Parked\n").map(job => job.slice(0, 2)))
      .toEqual([["Bell captain", "Rialto Inn"], ["Bellhop", "Rialto Inn"], ["Valet", "Oak Lodge"]]);
  });

  it("does not make column labels or a remark part of the first job", () => {
    const rows = "2019 - 2023  Bixby Towing  Tankerman\nTied off barges\n2016 - 2019  Alder Barge Line  Line handler\nHandled lines\n";
    for (const above of ["Dates  Boat  Job", "all on the Ohio, 28 days on"]) {
      expect(jobs(`River work\n${above}\n${rows}`).map(job => job.slice(0, 2))).toEqual([["Tankerman", "Bixby Towing"], ["Line handler", "Alder Barge Line"]]);
    }
    expect(parse(`River work\nall on the Ohio\n${rows}`).experience.map(job => job.summary)).toEqual(["all on the Ohio Tied off barges", "Handled lines"]);
  });
});

describe("jobs without dates", () => {
  it("separates a stacked job from the one above", () => {
    const parsed = parse("Work Experience\n\nTrimmer\nBixby Packing\n2019 - 2023\nTrimmed cuts and kept knives sharp.\n\nBox maker\nAlder Foods\nFolded boxes and swept up.\n");
    expect(parsed.experience).toMatchObject([
      { role: "Trimmer", company: "Bixby Packing", summary: "Trimmed cuts and kept knives sharp." },
      { role: "Box maker", company: "Alder Foods", summary: "Folded boxes and swept up." }]);
  });

  it.each([
    ["no full stops", "Rialto Inn, Dayton, OH\nOvernight desk\n2016 - 2019\nChecked in late guests\n\nFern Market\nCashier\nWorked the register nights\n", [["Overnight desk", "Rialto Inn"], ["Cashier", "Fern Market"]]],
    ["title in no list, employer with its place", "Trimmer\nBixby Packing, Dayton, OH\n2016 - 2019\ntrimmed cuts all shift\n\nCleanup crew\nAlder Foods, Dayton, OH\nhosed down the floor\n", [["Trimmer", "Bixby Packing"], ["Cleanup crew", "Alder Foods"]]],
    ["employers in capitals", "RIALTO INN\nNight Auditor, 2016 - 2019\nChecked in late guests\n\nOAK LODGE\nFront Desk\nChecked guests in and out\n\nFERN MARKET\nCashier, 2011\nRang sales\n", [["Night Auditor", "Rialto INN"], ["Front Desk", "OAK Lodge"], ["Cashier", "Fern Market"]]],
  ])("separates it with %s", (_name, body, expected) => {
    const parsed = parse("Employment\n\n" + body);
    expect(parsed.experience.map(job => [job.role, job.company])).toEqual(expected);
    expect(parsed.experience.every(job => job.summary)).toBe(true);
  });

  it.each([
    ["Box maker, Alder Foods (no dates)", "no dates"],
    ["Box maker, Alder Foods (don't remember exact dates)", "don't remember exact dates"],
    ["Box maker\nAlder Foods, dates not available", "dates not available"],
    ["Box maker | Alder Foods | dates unknown", "dates unknown"],
  ])("keeps the note out of the employer: %j", (header, note) => {
    const source = identity + `Experience\n\nTrimmer, Bixby Packing, 2019 - 2023\n- Trimmed cuts\n\n${header}\n- Folded boxes\n`;
    const parsed = parseResume(source);
    expect(parsed.resume.experience[1]).toMatchObject({ role: "Box maker", company: "Alder Foods", highlights: ["Folded boxes"] });
    expect(formatRange(parsed.resume.experience[1]!.period)).toBe(note);
    expect(parsed.diagnostics.some(d => d.code === "experience-undated")).toBe(true);
    expect(findJobEdits(source, parsed)[1]?.fields).toMatchObject({ start: "", end: "" });
  });
});

describe("an employer with its street address", () => {
  it.each([
    ["Box maker\nAlder Foods, 44 W 3rd St, Dayton, OH 45402\n2016 - 2019", "44 W 3rd St, Dayton, OH 45402"],
    ["Box maker\nAlder Foods\n44 W 3rd St\nDayton OH\n2016 - 2019", "44 W 3rd St, Dayton OH"],
    ["Box maker, Alder Foods, 2016 - 2019\n1200 Mill Road, Dayton, OH 45402", "1200 Mill Road, Dayton, OH 45402"],
    ["Box maker, Alder Foods 44 W 3rd St Dayton OH, 2016 - 2019", "44 W 3rd St Dayton OH"],
    ["Box maker, Alder Foods, 9 Canal Street, 2016 - 2019", "9 Canal Street"],
    ["Alder Foods, 44 West Third Street, Dayton\nBox maker, 2016 - 2019", "44 West Third Street, Dayton"],
  ])("%j", (header, location) => {
    expect(parse(`Experience\n\n${header}\n- Folded boxes\n`).experience).toMatchObject([{ role: "Box maker", company: "Alder Foods", location, summary: null }]);
  });

  it("keeps a name that starts with a number", () => {
    expect(jobs("Experience\n\n3 Rivers Mill\nBox maker, 2014 - 2016\n- Sorted\n")).toEqual([["Box maker", "3 Rivers Mill", "2014 – 2016"]]);
  });
});

describe("employers whose name mentions a job or a client", () => {
  it.each([
    ["Front desk, The Painted Nurse, 2019 - 2023", "Front desk", "The Painted Nurse"],
    ["Towel attendant, Captain Bixby's Resort, 2014 - 2016", "Towel attendant", "Captain Bixby's Resort"],
    ["Alder Staffing (placed at Oak Mills)\nPacker\n2016 - 2019", "Packer", "Alder Staffing (placed at Oak Mills)"],
    ["Picker | Bixby Staffing (client: Rialto Warehouse) | 2019 - 2023", "Picker", "Bixby Staffing (client: Rialto Warehouse)"],
    ["Driver Depot (Alder Logistics) - Package handler\n2019 - 2021", "Package handler", "Driver Depot (Alder Logistics)"],
    ["Physician's Assistant, Alder Clinic, 2014 - 2016", "Physician's Assistant", "Alder Clinic"],
  ])("%j", (header, role, company) => {
    expect(jobs(`Experience\n\n${header}\n- Helped\n`)[0]!.slice(0, 2)).toEqual([role, company]);
  });
});

describe("jobs stacked over several lines", () => {
  const heads: Record<string, (title: string, employer: string, date: string) => string> = {
    "title, employer, date": (t, e, d) => `${t}\n${e}\n${d}`,
    "title above employer and date": (t, e, d) => `${t}\n${e}, ${d}`,
    "employer above title and date": (t, e, d) => `${e}\n${t}, ${d}`,
    "employer and date in columns above the title": (t, e, d) => `${e}   ${d}\n${t}`,
    "title and bracketed date above employer": (t, e, d) => `${t} (${d})\n${e}`,
    "date on top": (t, e, d) => `${d}\n${t}\n${e}`,
  };
  const places = ["", ", Dayton, OH", " - Dayton, OH", ", Dayton OH"];
  const texts = [["Trimmed cuts, kept things clean", "folded boxes and swept up"], ["Trimmed cuts and kept things clean.", "Folded boxes. Swept up."]];
  it.each(Object.entries(heads).flatMap(([name, head]) => places.map(place => [name, place, head] as const)))("%s, place %j", (_, place, head) => {
    for (const second of ["2015 - 2019", "2015", "Summer 2015"]) for (const [one, two] of texts) for (const gap of ["\n", ""]) {
      const read = parse(`Work Experience\n\n${head("Trimmer", "Bixby Packing" + place, "2019 - 2023")}\n${one}\n${gap}${head("Box maker", "Alder Foods" + place, second)}\n${two}\n`).experience;
      expect(read.map(job => [job.role, job.company, job.summary])).toEqual([["Trimmer", "Bixby Packing", one], ["Box maker", "Alder Foods", two]]);
      expect(formatRange(read[1]!.period)).toBe(second.replace(" - ", " – "));
    }
  });

  it.each([["Trimmer, Bixby Packing, 2019 - 2023", "Box maker, Alder Foods"], ["Trimmer at Bixby Packing (2019 - 2023)", "Box maker at Alder Foods"],
    ["Bixby Packing | Trimmer | 2019 - 2023", "Alder Foods | Box maker"], ["Trimmer\nBixby Packing - Dayton, OH\n2019 - 2023", "Box maker\nAlder Foods - Dayton, OH"]])("%j then %j without dates", (first, second) => {
    const read = parse(`Work\n\n${first}\nTrimmed cuts and kept things clean.\n\n${second}\nFolded boxes. Swept up.\n`).experience;
    expect(read.map(job => [job.role, job.company, job.summary])).toEqual([["Trimmer", "Bixby Packing", "Trimmed cuts and kept things clean."], ["Box maker", "Alder Foods", "Folded boxes. Swept up."]]);
  });

  it.each(["Trained new hires at the Dayton plant", "Knives, saws and grinders", "Perfect attendance, 2021", "Safety award, 2022\nFor two years without an injury", "Ran the night line at Bixby Two\nand closed on weekends"])("keeps a separate paragraph with its job: %j", (paragraph) => {
    for (const head of ["Trimmer, Bixby Packing, 2019 - 2023", "Trimmer\nBixby Packing\n2019 - 2023", "Trimmer at Bixby Packing (2019 - 2023)"]) {
      const read = parse(`Work\n\n${head}\nTrimmed cuts and kept things clean.\n\n${paragraph}\n`).experience;
      expect(read.map(job => [job.role, job.company])).toEqual([["Trimmer", "Bixby Packing"]]);
      expect(read[0]!.summary).toContain(paragraph.split("\n")[0]);
    }
  });
});
