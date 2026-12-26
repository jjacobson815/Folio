import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const resume = (...jobs: string[]) => `Dana Whitlock\ndana@example.test\n\nExperience\n\n${jobs.join("\n\n")}\n`;
const read = (...jobs: string[]) => parseResume(resume(...jobs)).resume.experience.map(job => [job.role, job.company]);

describe("one-line headers with the dates in brackets", () => {
  it.each([
    ["for", ["Groundskeeper for Alder Creek Golf Course (May 2019 - Present)\n- Mowed greens", "Lot attendant for Bixby (2016 - 2019)\n- Parked cars", "Event setup for various temp agencies (2014 - 2016)\n- Set up chairs"],
      [["Groundskeeper", "Alder Creek Golf Course"], ["Lot attendant", "Bixby"], ["Event setup", "various temp agencies"]]],
    ["for, one job", ["Door greeter for Moonbeam (2019 - 2022)\n- Greeted guests"], [["Door greeter", "Moonbeam"]]],
    ["at", ["Fence builder at Bixby (2016 - 2019)\n- Built fences", "Wood splitter at the Alder place (2012 - 2016)\n- Split wood"],
      [["Fence builder", "Bixby"], ["Wood splitter", "the Alder place"]]],
    ["comma", ["Fence builder, Bixby and Sons (2016 - 2019)\n- Built fences", "Wood splitter, Alder Creek (2012 - 2016)\n- Split wood"],
      [["Fence builder", "Bixby and Sons"], ["Wood splitter", "Alder Creek"]]],
    ["dash, employer first", ["Bixby Fencing — Fence builder (2016 - 2019)\n- Built fences", "Alder Creek Ranch — Ranch hand (2012 - 2016)\n- Fed cattle"],
      [["Fence builder", "Bixby Fencing"], ["Ranch hand", "Alder Creek Ranch"]]],
  ])("%s", (_name, jobs, expected) => {
    expect(read(...jobs)).toEqual(expected);
  });
});
