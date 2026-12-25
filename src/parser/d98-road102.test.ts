import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const identity = "Mara Example\nmara@example.test\n\nEDUCATION\n";

describe("D98: plain lines within education must not invent schools", () => {
  it.each([
    ["Activities", "Debate club, choir"],
    ["Interests", "Chess, running"],
  ])("preserves the one school after %s", (heading, detail) => {
    const resume = parseResume(identity + "BA History, State University, 2014\n" + heading + "\n" + detail).resume;
    expect(resume.education.map((entry) => entry.institution)).toEqual(["State University"]);
    expect(JSON.stringify(resume.education)).toContain(detail);
    expect(resume.extras).toHaveLength(0);
  });

  it.each([
    ["Activities", "Debate club, choir", "\n\nCentral High School\nDiploma, 2010"],
    ["Volunteer Work", "Tutored students in math", "\nDiploma | Central High School | 2010"],
  ])("does not carry %s details into the next school", (heading, detail, nextSchool) => {
    const source = identity + "State University\nBA History, 2010 - 2014\n" + heading + "\n" + detail + nextSchool;
    const resume = parseResume(source).resume;
    expect(resume.education.map((entry) => entry.institution)).toEqual(["State University", "Central High School"]);
    expect(JSON.stringify(resume.education[0])).toContain(detail);
    expect(JSON.stringify(resume.education[1])).not.toContain(detail);
    expect(resume.extras).toHaveLength(0);
  });

  it("preserves main's ambiguous unseparated two-line school data without moving volunteer detail", () => {
    const source = identity + "State University\nBA History, 2010 - 2014\nVolunteer Work\nTutored students in math\nCentral High School\nDiploma, 2010";
    const [first, second] = parseResume(source).resume.education;
    expect(first?.institution).toBe("State University");
    expect(first?.details).toEqual(["Volunteer Work", "Tutored students in math", "Central High School"]);
    expect(second?.institution).toBe("");
    expect(second?.degree).toBe("Diploma");
    expect(second?.field).toBeNull();
  });
});
