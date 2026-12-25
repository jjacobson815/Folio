import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const chosen = ["01","02","03","04","05","07","08","12","16","17","18","19","22","23","26","30","31","33","37","44"];
const fixtures = readdirSync(new URL("./corpus/", import.meta.url)).filter(file => chosen.includes(file.slice(0, 2))).sort();
describe("D107 ordinary fictional résumés without paragraph gaps", () => {
  it.each(fixtures)("%s preserves structured content", (file) => {
    const source = readFileSync(new URL("./corpus/" + file, import.meta.url), "utf8");
    const compact = source.split(/\r?\n/).filter(line => line.trim()).join("\n");
    const spaced = parseResume(source);
    const tight = parseResume(compact);
    expect(tight.resume).toEqual(spaced.resume);
    expect(tight.stats).toEqual(spaced.stats);
  });

  it.each(["Interests", "Hobbies", "Hobbies & Interests"])("ends a skills list at a standalone %s heading", (heading) => {
    const source = "Mara Example\nSkills\nExcel, Word\n" + heading + "\nChess, running";
    const parsed = parseResume(source).resume;
    expect(parsed.skills.flatMap(group => group.items)).toEqual(["Excel", "Word"]);
    expect(parsed.extras.map(extra => extra.items)).toEqual([["Chess, running"]]);
  });

  it("keeps the whole dated job after an ambiguous volunteer label and retains the text", () => {
    const source = "Mara Example\nExperience\nCashier, Corner Shop, 2018 - 2020\n- Balanced drawers.\nVolunteer Work\nServed at the shelter\nWaiter, Blue Cafe, 2014 - 2015\n- Served meals.";
    const parsed = parseResume(source).resume;
    expect(parsed.experience.map(job => [job.role, job.company])).toEqual([["Cashier","Corner Shop"],["Waiter","Blue Cafe"]]);
    expect(JSON.stringify(parsed.experience[0])).toContain("Volunteer Work");
    expect(JSON.stringify(parsed.experience[0])).toContain("Served at the shelter");
    expect(parsed.experience[1]?.highlights).toEqual(["Served meals."]);
  });
});
