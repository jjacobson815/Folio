import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const headers = [
  ["pipe", "Cook | City Kitchen | Dayton, OH\n2016 - 2017"],
  ["separate", "Cook\nCity Kitchen\n2016 - 2017"],
  ["comma", "Cook, City Kitchen\n2016 - 2017"],
] as const;
const sentences = ["Cooked meals for 200 guests.", "Ran the till.", "Washed dishes."];

describe("D112 short job descriptions", () => {
  for (const [shape, header] of headers) {
    for (const count of [1, 2, 3]) {
      for (const gap of ["\n", "\n\n"]) {
        it(`${shape} preserves ${count} sentences with ${gap.length - 1} blank lines`, () => {
          const source = "Mara Example\nExperience\n" + header + gap + sentences.slice(0, count).join(gap);
          const jobs = parseResume(source).resume.experience;
          expect(jobs).toHaveLength(1);
          expect(jobs[0]).toMatchObject({ role: "Cook", company: "City Kitchen", summary: sentences.slice(0, count).join(" ") });
        });
      }
    }
  }

  it.each(["Ran the till.", "I served guests.", "Washed dishes."])("retains a lone short sentence: %s", sentence => {
    const source = "Mara Example\nExperience\nCook, City Kitchen\n2016 - 2017\n" + sentence;
    expect(parseResume(source).resume.experience[0]).toMatchObject({ role: "Cook", company: "City Kitchen", summary: sentence });
  });

  it("keeps a title-cased organization with a period as the employer", () => {
    const source = "Mara Example\nExperience\nEngineer 2016 - 2017\n\nUnited Foods Inc.\n- Built tools.";
    expect(parseResume(source).resume.experience[0]).toMatchObject({ role: "Engineer", company: "United Foods Inc.", highlights: ["Built tools."] });
  });

  it("does not turn a following dated job into description", () => {
    const source = "Mara Example\nExperience\nCook, City Kitchen\n2016 - 2017\nRan the till.\nCashier | Corner Shop\n2018 - 2019\nHelped guests.";
    const jobs = parseResume(source).resume.experience;
    expect(jobs.map(({role, company, summary}) => [role, company, summary])).toEqual([
      ["Cook", "City Kitchen", "Ran the till."], ["Cashier", "Corner Shop", "Helped guests."],
    ]);
  });
});
