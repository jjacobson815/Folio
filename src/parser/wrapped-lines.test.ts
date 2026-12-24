import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const resume = (experience: string) =>
  `Dana Example\nDayton, OH | dana@example.com\n\nExperience\n${experience}\n\nEducation\nWright State University, 2012\n`;
const jobs = (experience: string) =>
  parseResume(resume(experience)).resume.experience.map((job) => [job.role, job.company, job.location, job.highlights]);

describe("wrapped bullets next to job headers", () => {
  it.each([
    ["indented", "- Led a group of five people\n  working on billing systems"],
    ["flush left", "- Led a group of five people\nworking on billing systems"],
    ["indented capitals", "- Moved patients between wards at\n  Oakridge Hospital"],
  ])("keeps an %s line that ends in an organization word in its bullet", (_, bullet) => {
    const text = bullet.slice(2).replace(/\n\s*/, " ");
    expect(jobs(`Team Lead | Orbit | 2015 - 2019\n${bullet}\n- Wrote internal guides`)).toEqual([
      ["Team Lead", "Orbit", null, [text, "Wrote internal guides"]],
    ]);
  });

  it.each(["\n", "\n\n"])("keeps a wrapped last bullet above the next dated job (separator %j)", (separator) => {
    expect(jobs(`Cook | Riverside Diner | 2020 - Present\n- Cooked breakfast for two hundred\nguests every weekend${separator}Baker | Hill Bakery | 2016 - 2019\n- Baked bread`)).toEqual([
      ["Cook", "Riverside Diner", null, ["Cooked breakfast for two hundred guests every weekend"]],
      ["Baker", "Hill Bakery", null, ["Baked bread"]],
    ]);
  });

  it("does not turn the last unmarked sentence into the next job's employer", () => {
    expect(jobs("Engineer | Northwind Labs | 2019 - Present\nBuilt payment tools used by partners across several regions.\nReduced page load time by half.\n\nTeam Lead | Orbit | 2015 - 2019\n- Wrote internal guides")
      .map((job) => job.slice(0, 2))).toEqual([["Engineer", "Northwind Labs"], ["Team Lead", "Orbit"]]);
  });
});

describe("employer lines with a full state name", () => {
  it.each(["OR", "Oregon"])("separates the employer from Portland, %s", (state) => {
    expect(jobs(`Teacher, Grade 4\nLincoln Elementary, Portland, ${state}\n2017 - 2023\n- Taught reading`)).toEqual([
      ["Teacher, Grade 4", "Lincoln Elementary", `Portland, ${state}`, ["Taught reading"]],
    ]);
  });
});

it("reads 'title at employer' when more header lines follow", () => {
  expect(jobs("Line Cook at Riverside Diner (2020 - Present)\nDayton, OH\n- Cooked breakfast")).toEqual([
    ["Line Cook", "Riverside Diner", "Dayton, OH", ["Cooked breakfast"]],
  ]);
});

describe("a whole 'title at employer | dates' header", () => {
  it.each([
    ["Guests every weekend", "\n"], ["Guests every weekend", "\n\n"],
    ["For the whole company", "\n"], ["For the whole company", "\n\n"],
    ["Guests, every weekend", "\n"], ["Guests, every weekend", "\n\n"],
    ["Manager, owner and guests", "\n"], ["Lead cooks | every weekend", "\n\n"],
    ["Guests in Dayton, OH", "\n"], ["Guests in Dayton, OH", "\n\n"],
  ])("leaves the capitalized wrap %j in the bullet above it (separator %j)", (wrap, separator) => {
    expect(jobs(`Cook | Riverside Diner | 2020 - Present\n- Cooked breakfast for two hundred\n${wrap}${separator}Baker at Hill Bakery | 2016 - 2019\n- Baked bread`)
      .map((job) => job.slice(0, 2))).toEqual([["Cook", "Riverside Diner"], ["Baker", "Hill Bakery"]]);
  });

  it.each(["\n", "\n\n"])("does not take the start of a longer employer name for that employer (separator %j)", (separator) => {
    expect(jobs(`Cook | Riverside Diner | 2020 - Present\n- Catered corporate events for\nAmazon${separator}Baker at Amazon Logistics | 2016 - 2019\n- Baked bread`)
      .map((job) => job.slice(0, 2))).toEqual([["Cook", "Riverside Diner"], ["Baker", "Amazon Logistics"]]);
  });

  it.each([
    ["Smith", "Smith, Jones & Co"], ["Smith", "Smith, Jones & Co, Dayton, OH"], ["Hill", "Hill (Holdings) Ltd"], ["North", "North - South Freight"],
  ])("does not take %j for the employer %j", (wrap, employer) => {
    for (const separator of ["\n", "\n\n"]) {
      const source = (end: string) => `Cook | Riverside Diner | 2020 - Present\n- Catered corporate events for${end}${separator}Baker at ${employer} | 2016 - 2019\n- Baked bread`;
      expect(jobs(source(`\n${wrap}`))[1]).toEqual(jobs(source(""))[1]);
    }
  });

  it.each(["Hill Bakery", "Hill Bakery, Dayton, OH"])("does not add %j to the bullet when it is that header's employer", (line) => {
    const read = jobs(`Cook | Riverside Diner | 2020 - Present\n- Cooked breakfast\n${line}\nBaker at Hill Bakery | 2016 - 2019\n- Baked bread`);
    expect(read[0]).toEqual(["Cook", "Riverside Diner", null, ["Cooked breakfast"]]);
    expect(read[1]!.slice(0, 2)).toEqual(["Baker", "Hill Bakery"]);
  });

  it("still accepts the employer on a line of its own above it", () => {
    expect(jobs("Orbit Labs\nEngineer at Orbit Labs | 2019 - Present\n- Built tools\nHill Bakery\nBaker at Hill Bakery | 2016 - 2019\n- Baked bread")).toEqual([
      ["Engineer", "Orbit Labs", null, ["Built tools"]],
      ["Baker", "Hill Bakery", null, ["Baked bread"]],
    ]);
  });
});

it.each(["ohio", "Ohio", "OHIO", "OH"])("separates the employer from a state written as %s", (state) => {
  expect(jobs(`Baker\nHill Bakery, Dayton, ${state}\n2016 - 2019\n- Baked bread`)).toEqual([
    ["Baker", "Hill Bakery", `Dayton, ${state}`, ["Baked bread"]],
  ]);
});
