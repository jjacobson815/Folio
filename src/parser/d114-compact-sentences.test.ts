import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const examples = [
  ["Cashier","Corner Shop","Ran the till.","BA History, State University, 2014"],
  ["Cook","City Kitchen","Cooked meals for 200 guests.","Diploma, River College, 2013"],
  ["Waiter","Blue Harbor","Served meals.","BS Business, State University, 2012"],
  ["Driver","River Transit","Delivered orders.","BA History, State University, 2014"],
  ["Caregiver","Green Haven","Helped residents.","Diploma, River College, 2013"],
  ["Nurse","Gray Clinic","Checked vital signs.","BS Nursing, State University, 2012"],
  ["Electrician","Brightline Electric","Repaired circuits.","Diploma, River College, 2013"],
  ["Barista","Morning Coffee","Made hot drinks.","BA History, State University, 2014"],
  ["Painter","Pine Workshop","Painted walls.","Diploma, River College, 2013"],
  ["Roofer","Green Oak","Replaced shingles.","BA History, State University, 2014"],
  ["Tutor","Clear Learning","Taught arithmetic.","BS Mathematics, State University, 2012"],
  ["Janitor","River Campus","Cleaned floors.","Diploma, River College, 2013"],
  ["Barber","Clip Corner","Styled hair.","BA History, State University, 2014"],
  ["Plumber","Harbor Plumbing","Repaired valves.","Diploma, River College, 2013"],
  ["Accountant","Crest Ledger","Checked invoices.","BS Accounting, State University, 2012"],
  ["Mechanic","Oak Auto","Changed tires.","Diploma, River College, 2013"],
  ["Stocker","Neighborhood Market","Stocked shelves.","BA History, State University, 2014"],
  ["Phlebotomist","Gray Clinic","Collected samples.","BS Biology, State University, 2012"],
  ["Security Guard","Stone Gate","Checked doors.","Diploma, River College, 2013"],
  ["Photographer","Clear Lens","Made portraits.","BA Arts, State University, 2014"],
] as const;

describe("D114 compact sentence-based résumé transitions", () => {
  it.each(examples)("%s at %s keeps the work, education, skills and interests", (role, company, sentence, school) => {
    const spaced = [
      "Mara Example", "", "Experience", role + " | " + company + " | Dayton, OH",
      "2016 - 2017", sentence, "", "Education", school,
      "", "Skills", "Excel, Word, Spanish", "", "Interests", "Chess, running",
    ].join("\n");
    const tight = spaced.split("\n").filter(Boolean).join("\n");
    const expected = parseResume(spaced);
    expect(expected.resume.experience).toHaveLength(1);
    expect(expected.resume.experience[0]).toMatchObject({role, company, summary:sentence});
    expect(expected.resume.education).toHaveLength(1);
    expect(expected.resume.skills.flatMap(g => g.items)).toEqual(["Excel", "Word", "Spanish"]);
    expect(expected.resume.extras.map(e=>e.items)).toEqual([["Chess, running"]]);
    expect(parseResume(tight).resume).toEqual(expected.resume);
    expect(parseResume(tight).stats).toEqual(expected.stats);
  });

  it("preserves D107 ambiguous in-job activity label followed by a real job", () => {
    const source = "Mara Example\nExperience\nCashier, Corner Shop, 2018 - 2020\n- Balanced drawers.\nVolunteer Work\nServed at the shelter\nWaiter, Blue Cafe, 2014 - 2015\n- Served meals.";
    const resume = parseResume(source).resume;
    expect(resume.experience.map(job=>job.role)).toEqual(["Cashier","Waiter"]);
    expect(JSON.stringify(resume.experience[0])).toContain("Served at the shelter");
  });

  it("keeps an internal Education label without independent school and degree evidence", () => {
    const source = "Mara Example\nExperience\nTeacher | Blue Campus\n2016 - 2017\nTaught classes.\nEducation\nPrepared lesson plans.";
    const resume = parseResume(source).resume;
    expect(resume.education).toHaveLength(0);
    expect(JSON.stringify(resume)).toContain("Prepared lesson plans.");
  });
});
