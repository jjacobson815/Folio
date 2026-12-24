import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const identity = "Taylor Example\ntaylor@example.com\n\nEXPERIENCE\n";
const before = "Cook | Riverside Diner | 2020 - Present\n- Catered corporate events for\n";
const after = "\n- Baked bread.";

describe("D49: employer names that resemble locations", () => {
  it.each([
    ["Smith", "Smith, London, Ltd"],
    ["Hill", "Hill, Boston, Partners"],
    ["Acme", "Acme, Toronto, Inc"],
    ["Bright", "Bright, Austin, LLC"],
  ].flatMap(([wrap, employer]) => ["at", "@"].flatMap(separator => ["\n", "\n\n"].map(gap => [wrap, employer, separator, gap] as const))))(
    "keeps legal name %s / %s (%s, %j)", (wrap, employer, separator, gap) => {
      const jobs = parseResume(identity + before + wrap + gap + "Baker " + separator + " " + employer + " | 2016 - 2019" + after).resume.experience;
      expect(jobs.map(job => [job.role, job.company])).toEqual([["Cook", "Riverside Diner"], ["Baker", employer]]);
      expect(jobs[0]!.highlights).toEqual(["Catered corporate events for " + wrap]);
    }
  );
  it.each(["London, UK", "Austin, TX", "Toronto, Ontario", "Dayton, Ohio", "Vancouver, BC", "Berlin, Germany", "Munich, Bavaria", "Mumbai, Maharashtra", "Seattle, King County", "London, Camden"])(
    "keeps genuine employer location %s out of the previous bullet", location => {
      const jobs = parseResume(identity + before + "Hill Bakery, " + location + "\nBaker at Hill Bakery | 2016 - 2019" + after).resume.experience;
      expect(jobs.map(job => [job.role, job.company])).toEqual([["Cook", "Riverside Diner"], ["Baker", "Hill Bakery"]]);
      expect(jobs[0]!.highlights).toEqual(["Catered corporate events for"]);
    }
  );
});
