import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const identity = "Nora Quill\nnora@example.test\n\n";
const jobs = "Cashier | Fern Market | 2019 - 2022\n- Balanced the till every night\n\nDishwasher | Oak Diner | 2016 - 2019\n- Kept the line moving\n";
const school = "Pine River High School, 2015\n";
const skills = "Cash handling, forklift, inventory\n";
const parse = (text: string) => parseResume(text).resume;
const jobsOf = (text: string) => parse(text).experience.map(job => [job.role, job.company]);
const items = (text: string) => parse(text).skills.flatMap(group => group.items);
const bothJobs = [["Cashier", "Fern Market"], ["Dishwasher", "Oak Diner"]];

describe("headings recognised by shape and content", () => {
  it.each([
    "Places I've Worked", "Previous Jobs", "What I did before", "MY WORK SO FAR", "Past Employers:", "Paid work",
    "Expereince", "Work Hsitory", "Proffesional Experience", "EMPLOYMNET",
  ])("%s opens the job list", (heading) => {
    const parsed = parse(identity + heading + "\n\n" + jobs + "\nEducation\n" + school);
    expect(parsed.experience.map(job => [job.role, job.company])).toEqual(bothJobs);
    expect(parsed.experience.map(job => job.highlights.length)).toEqual([1, 1]);
    expect(parsed.education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
  });

  it.each(["Schooling", "Where I went to school", "School", "SCHOOL", "My Studies", "Eductaion", "Edcation"])("%s after the jobs opens education", (heading) => {
    const parsed = parse(identity + "Experience\n" + jobs + "\n" + heading + "\n" + school);
    expect(parsed.experience.map(job => [job.role, job.company])).toEqual(bothJobs);
    expect(parsed.experience.at(-1)?.summary).toBeNull();
    expect(parsed.education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
  });

  it.each(["What I'm good at", "Things I can do", "My strengths", "Abilities", "Skillls", "SKLILS", "Key Skils"])("%s opens skills", (heading) => {
    const text = identity + "Experience\n" + jobs + "\nEducation\n" + school + "\n" + heading + "\n" + skills;
    expect(items(text)).toHaveLength(3);
    expect(parse(text).education).toHaveLength(1);
    expect(jobsOf(text)).toEqual(bothJobs);
  });

  it("reads a whole résumé with only unlisted headings", () => {
    const parsed = parse(identity + "Jobs I've held\n\n" + jobs + "\nSchooling\n" + school + "\nI am good at\n" + skills + "\nWhat I do for fun\nTrail running\n");
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.skills.flatMap(group => group.items)).toHaveLength(3);
    expect(parsed.extras).toMatchObject([{ title: "What I do for fun", items: ["Trail running"] }]);
  });

  it("accepts an underlined heading and one directly below the contact line", () => {
    expect(jobsOf(identity + "Jobs I have held\n----------------\n" + jobs)).toEqual(bothJobs);
    expect(jobsOf("Nora Quill\nnora@example.test\nPrevious jobs\n" + jobs)).toEqual(bothJobs);
  });

  it("does not read dated jobs as skills because the title is one letter from Skills", () => {
    const text = identity + "Summary\nReliable.\n\nSklils\n" + jobs;
    expect(parse(text).skills.filter(group => !group.inferred)).toEqual([]);
    expect(JSON.stringify(parse(text))).toContain("Fern Market");
  });

  it("keeps sentences under a skills-like heading, which the skills list would drop", () => {
    const parsed = parse(identity + "Experience\n" + jobs + "\nMy strengths\n\n- I show up on time every single day of the week\n\nEducation\n" + school);
    expect(JSON.stringify(parsed)).toContain("I show up on time every single day of the week");
  });

  it("keeps volunteer work out of paid experience", () => {
    const parsed = parse(identity + "Experience\n" + jobs + "\nVolunteer Jobs\nReader, City Library, 2012 - 2014\n- Read to children\n");
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.extras[0]).toMatchObject({ title: "Volunteer Jobs", items: ["Reader, City Library, 2012 - 2014", "Read to children"] });
  });
});

describe("lines that must not become a heading", () => {
  const work = (entry: string) => identity + "Experience\n" + jobs + "\n" + entry;
  it.each([
    ["Veterinary Assistant", "Mesa Animal Clinic, Yuma, AZ\nJan 2022 - Present\n- Held animals", "Mesa Animal Clinic"],
    ["Job Coach", "Harbor Services, Dayton, OH\n2012 - 2014\n- Helped clients", "Harbor Services"],
    ["Social Work", "Harbor House, Dayton, OH\n2012 - 2014\n- Helped families", "Harbor House"],
    ["Work Study", "Pine River College\n2012 - 2014\n- Filed forms", "Pine River College"],
    ["Training Coordinator", "Pine River College\n2012 - 2014\n- Ran classes", "Pine River College"],
    ["School Bus Driver", "Pine River School District\n2012 - 2014\n- Drove route 4", "Pine River School District"],
    ["Career Services", "Pine River College\n2012 - 2014\n- Booked rooms", "Pine River College"],
  ])("title %s", (title, rest, employer) => {
    const parsed = parse(work(title + "\n" + rest + "\n"));
    expect(parsed.experience).toHaveLength(3);
    expect(parsed.experience[2]).toMatchObject({ role: title, company: employer });
    expect(parsed.education).toEqual([]);
    expect(parsed.extras).toEqual([]);
  });

  it.each(["Community Kitchen", "Skillset Staffing", "WORKSPACE"])("employer %s", (employer) => {
    const parsed = parse(work(employer + "\nCook\n2012 - 2014\n- Cooked lunch\n"));
    expect(parsed.experience).toHaveLength(3);
    expect(parsed.experience[2]?.role).toBe("Cook");
    expect(parsed.experience[2]?.company.toLowerCase()).toBe(employer.toLowerCase());
  });

  it("a school whose name is on its own line", () => {
    const parsed = parse(identity + "Education\n\nTrinity School\nDiploma, 2010\n\nExperience\n" + jobs);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.education[0]?.institution).toBe("Trinity School");
  });

  it("a headline between the contact line and the jobs", () => {
    expect(parse(identity + "Dependable Kitchen Hand\n\nExperience\n" + jobs).basics.headline).toBe("Dependable Kitchen Hand");
  });

  it("a skills line that belongs to a job", () => {
    const parsed = parse(identity + "Experience\nCashier | Fern Market | 2019 - 2022\nSkills: Excel, Word\n\nDishwasher | Oak Diner | 2016 - 2019\n- Kept the line moving\n");
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.skills.filter(group => !group.inferred)).toEqual([]);
  });
});

describe("nothing above the first heading is lost", () => {
  it("makes a dated line with bullets an entry", () => {
    const parsed = parse("Nora Quill\nnora@example.test\nCrew lead for the river cleanup, 2020 - 2021\n- Signed up 40 people\n- Hauled two tons of trash\n\nExperience\n" + jobs);
    expect(parsed.experience).toHaveLength(3);
    expect(parsed.experience[0]?.highlights).toEqual(["Signed up 40 people", "Hauled two tons of trash"]);
    expect(parsed.experience[0]?.role).toContain("Crew lead");
  });

  it("keeps one that is not a job as an extra section under its own first line", () => {
    const parsed = parse("Nora Quill\nnora@example.test\nVolunteer, River Cleanup, 2020 - 2021\n- Signed up 40 people\n\nExperience\n" + jobs);
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.extras).toMatchObject([{ title: "Volunteer, River Cleanup, 2020 - 2021", items: ["Signed up 40 people"] }]);
  });

  it("reads employer, title and date lines together", () => {
    const parsed = parse(identity + "Cashier\nFern Market\n2019 - 2022\n- Balanced the till\n\nDiploma, Pine River High School, 2015\n\nSkills\n" + skills);
    expect(parsed.experience).toMatchObject([{ role: "Cashier", company: "Fern Market" }]);
    expect(parsed.education).toMatchObject([{ institution: "Pine River High School" }]);
  });

  it("keeps short lines, bullets and prose, also beside a Summary section", () => {
    const text = JSON.stringify(parse("Nora Quill\nCook\nnora@example.test\nReliable\n- Early riser\n- Own car\n\nI enjoy a busy kitchen.\n\nSummary\nTen years on the line.\n\nExperience\n" + jobs));
    for (const kept of ["Cook", "Reliable", "Early riser", "Own car", "I enjoy a busy kitchen.", "Ten years on the line."]) expect(text).toContain(kept);
  });

  it("does not take a headline with a year for a job", () => {
    const parsed = parse("Nora Quill\nnora@example.test\nLine cook since 2010\n\nExperience\n" + jobs);
    expect(parsed.basics.headline).toBe("Line cook since 2010");
    expect(parsed.experience).toHaveLength(2);
  });
});

describe("top block and inline sections", () => {
  it("splits a contact line on spaced hyphens", () => {
    const { headline, contact } = parse("Nora Quill\nnora@example.test - 303-555-0142 - Boulder, CO\n\nExperience\n" + jobs).basics;
    expect(contact).toMatchObject({ email: "nora@example.test", phone: "303-555-0142", location: "Boulder, CO" });
    expect(headline).not.toContain("303");
  });

  it("leaves a hyphenated headline whole", () => {
    expect(parse("Nora Quill\nLine Cook - Pastry\nnora@example.test\n\nExperience\n" + jobs).basics.headline).toBe("Line Cook - Pastry");
  });

  it.each(["Boulder, CO 80301", "Boulder CO 80301-1234", "14 Elm St, Boulder, CO 80301"])("%s is a location", (place) => {
    const { headline, contact } = parse("Nora Quill\n" + place + "\nnora@example.test\nLine Cook\n\nExperience\n" + jobs).basics;
    expect(contact.location).toBe(place);
    expect(contact.phone).toBeNull();
    expect(headline).toBe("Line Cook");
  });

  it.each([["education", "Education\n" + school], ["experience", "Experience\n" + jobs]])("reads inline Skills and License lines after %s", (_, section) => {
    const parsed = parse(identity + section + "\nLicense: CDL Class A\n\nSkills: pallet jack, order picking, shrink wrap\n");
    expect(parsed.skills.flatMap(group => group.items)).toHaveLength(3);
    expect(parsed.certifications.map(entry => entry.name)).toEqual(["CDL Class A"]);
  });
});
