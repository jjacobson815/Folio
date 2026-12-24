import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

describe("PR31 review: column-aligned compound titles", () => {
  it("carries the explicit employer while keeping both titles whole", () => {
    const source = "Morgan Example\nmorgan@example.com\n\nEXPERIENCE\nACME CORP, Boston, MA\nEngineer / Team Lead      2019 - 2021\n- Organized a fictional release.\n\nMechanic / Shop Foreman      2016 - 2019\n- Maintained fictional equipment.";
    const jobs = parseResume(source).resume.experience;
    expect(jobs.map(j => [j.role, j.company])).toEqual([
      ["Engineer / Team Lead", "Acme Corp"],
      ["Mechanic / Shop Foreman", "Acme Corp"],
    ]);
  });
});
