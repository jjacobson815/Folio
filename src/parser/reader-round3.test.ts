import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const identity = "Dana Whitlock\n207-555-0133\ndana@example.test\n\n";
const read = (body: string) => parseResume(identity + body);
const parse = (body: string) => read(body).resume;
const jobs = (body: string) => parse(body).experience.map(job => [job.role, job.company]);
const skills = (body: string) => parse(body).skills.filter(group => !group.inferred).flatMap(group => group.items);
const codes = (body: string) => read(body).diagnostics.map(item => item.code);

const work = "Net mender, Harbor Tugs Inc, 2019 - 2023\n- Mended nets and stood watch\n\nBox maker, Bixby Packing, 2015 - 2019\n- Folded and stacked cartons\n";
const both = [["Net mender", "Harbor Tugs Inc"], ["Box maker", "Bixby Packing"]];
const school = "Pine River High School, 2014\n";

describe("headings written as a remark", () => {
  it.each([
    ["Places I have worked", "What I'm good at", "Where I went to school"],
    ["Places I have worked:", "What I'm good at:", "Where I went to school:"],
    ["where i have been working", "what i can do", "where i studied"],
    ["Jobs I've Had Over the Years", "Things I Do Well", "How I Got My Schooling"],
  ])("%s / %s / %s", (first, second, third) => {
    const body = `${first}\n\n${work}\n${second}\n\nknots, splicing, painting\n\n${third}\n\n${school}`;
    expect(jobs(body)).toEqual(both);
    expect(skills(body)).toEqual(["knots", "splicing", "painting"]);
    expect(parse(body).education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
  });

  it("over jobs that give one year or season each", () => {
    expect(jobs("Work I've done\n\nNet mender, Harbor Tugs Inc, Summer 2021\n- Mended nets\n\nBox maker, Bixby Packing, 2017\n- Folded cartons\n")).toEqual(both);
  });

  it("over something dated that is not a job", () => {
    for (const about of ["I have worked on boats since 2015. I like early starts.", "Boats since 2015", "Food handler card, 2021\nHard work"]) {
      const body = `What I bring\n${about}\n\nExperience\n${work}`;
      expect(jobs(body)).toEqual(both);
      expect(JSON.stringify(parse(body))).toContain(about.slice(0, 12));
    }
  });

  it.each(["Have my own truck", "Ask me about night shifts", "I can work any shift"])("keeps the remark %s", (remark) => {
    for (const body of [`${remark}\n\nExperience\n${work}`, `Experience\n${work}\n${remark}\n\nSkills\nknots, splicing\n`, `Experience\n${work}\n${remark}\n`]) {
      expect(jobs(body)).toEqual(both);
      expect(JSON.stringify(parse(body))).toContain(remark);
    }
  });

  it("does not take a sentence about the writer for a heading", () => {
    const text = JSON.stringify(parse(`My goal is steady work\n\nWhat I studied\nDiploma, ${school}\nWhere I've been\n${work}`));
    expect(text).toContain("My goal is steady work");
  });
});

describe("a heading with no blank line above it", () => {
  it.each(["Education", "School", "EDUCATION:"])("%s straight below the last job", (heading) => {
    const body = `Experience\n${work.trimEnd()}\n${heading}\n${school}`;
    expect(jobs(body)).toEqual(both);
    expect(parse(body).education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
    expect(parse(body).experience[1]!.highlights).toEqual(["Folded and stacked cartons"]);
  });

  it("closes a job with no bullets", () => {
    const body = "Work\nNet mender, Harbor Tugs Inc, 2019 - 2023\nBox maker, Bixby Packing, 2015 - 2019\nSkills\nknots, splicing, painting\n";
    expect(jobs(body)).toEqual(both);
    expect(skills(body)).toEqual(["knots", "splicing", "painting"]);
  });
});

describe("one line that carries its own label", () => {
  it.each(["Skills", "Shop skills", "Good at", "Key skills"])("%s: a, b, c at the end", (label) => {
    for (const gap of ["", "\n"]) {
      const body = `Experience\n${work}${gap}${label}: knots, splicing, painting\n`;
      expect(jobs(body)).toEqual(both);
      expect(skills(body)).toEqual(["knots", "splicing", "painting"]);
    }
  });

  it("keeps long items and unknown labels", () => {
    const long = JSON.stringify(parse(`Experience\n${work}\nSkills: knots, keeping an old diesel engine running all winter long, painting\n`));
    expect(long).toContain("keeping an old diesel engine running all winter long");
    const other = parse(`Experience\n${work}\nEquipment: capstan, band saw, pallet jack\n`);
    expect(other.experience.map(job => [job.role, job.company])).toEqual(both);
    for (const word of ["capstan", "band saw", "pallet jack"]) expect(JSON.stringify(other)).toContain(word);
  });

  it("reads languages and schooling the same way", () => {
    const parsed = parse(`Experience\n${work}\nEducation: Diploma, Pine River High School, 2014\nLanguages: English, Portuguese\n`);
    expect(parsed.experience).toHaveLength(2);
    expect(parsed.education).toMatchObject([{ institution: "Pine River High School" }]);
    expect(parsed.languages.map(item => item.language)).toEqual(["English", "Portuguese"]);
  });
});

describe("lines with no heading below the last job", () => {
  it("are a list, a licence and a language in a résumé that has some headings", () => {
    const parsed = parse(`Education\n${school}\nExperience\n${work}\nknots, splicing, painting\n\nForklift operator certificate, 2020\n\nI speak English and Portuguese\n`);
    expect(parsed.experience.map(job => [job.role, job.company, job.highlights])).toEqual([[...both[0]!, ["Mended nets and stood watch"]], [...both[1]!, ["Folded and stacked cartons"]]]);
    expect(parsed.skills.filter(group => !group.inferred).flatMap(group => group.items)).toEqual(["knots", "splicing", "painting"]);
    expect(parsed.certifications).toHaveLength(1);
    expect(parsed.languages.map(item => item.language)).toEqual(["English", "Portuguese"]);
  });

  it("are not one more job when they only say something about the writer", () => {
    for (const remark of ["Willing to relocate", "Can work nights and weekends", "Clean driving record"]) {
      expect(jobs(`Experience\n${work}\n${remark}\n`)).toEqual(both);
      expect(JSON.stringify(parse(`Experience\n${work}\n${remark}\n`).extras)).toContain(remark);
    }
    expect(parse(`Experience\n${work}\nGreaser, Moonbeam\n`).experience).toHaveLength(3);
  });

  it("keep a sentence about a language in full", () => {
    for (const body of [`Experience\n${work}\nI grew up speaking Polish\n`, `Experience\n${work}\nLanguages\nPolish with my family and at the market\n`]) {
      expect(jobs(body)).toEqual(both);
      expect(JSON.stringify(parse(body))).toMatch(/I grew up speaking Polish|Polish with my family and at the market/);
    }
  });

  it("stay with the job when the other jobs have such a line too", () => {
    const each = (header: string) => `${header}\n\nknots, splicing, painting\n`;
    expect(parse(`Experience\n${each("Net mender, Harbor Tugs Inc, 2019 - 2023")}\n${each("Box maker, Bixby Packing, 2015 - 2019")}`).experience).toHaveLength(2);
    expect(skills(`Experience\n${each("Net mender, Harbor Tugs Inc, 2019 - 2023")}\n${each("Box maker, Bixby Packing, 2015 - 2019")}`)).toEqual([]);
  });

  it("do not end a list whose last job is at a school", () => {
    expect(jobs("Net mender\nHarbor Tugs Inc, 2019 - 2023\nCashier\nPine River High School, Dayton, OH, 2015 - 2019\n\nPine River High School, 2014\n"))
      .toEqual([["Net mender", "Harbor Tugs Inc"], ["Cashier", "Pine River High School"]]);
  });
});

describe("a remark about time away from work", () => {
  it.each([
    "2019 to 2021: I was home caring for my mother.",
    "Took time off from 2019 to 2021 to raise my kids.",
    "(2019 - 2021 out of work, family illness)",
  ])("%s", (remark) => {
    const result = read(`Experience\n\nNet mender, Harbor Tugs Inc, 2021 - 2023\n- Mended nets\n\n${remark}\n\nBox maker, Bixby Packing, 2015 - 2019\n- Folded cartons\n`);
    expect(result.resume.experience.map(job => [job.role, job.company])).toEqual(both);
    expect(JSON.stringify(result.resume.extras)).toContain(remark.replace(/[().]/g, "").slice(-12));
    expect(JSON.stringify(result.resume.experience)).not.toMatch(/mother|kids|illness/);
  });

  it("leaves paid care work and chosen titles as jobs", () => {
    expect(jobs("Experience\n\nHome Health Aide, Alder Home Care, 2019 - 2021\n- Cared for families at home\n\nBox maker, Bixby Packing, 2015 - 2019\n- Folded cartons\n"))
      .toEqual([["Home Health Aide", "Alder Home Care"], ["Box maker", "Bixby Packing"]]);
    expect(parse("Experience\n\nStay at Home Parent, 2019 - 2021\n\nBox maker, Bixby Packing, 2015 - 2019\n").experience).toHaveLength(2);
  });
});

describe("schooling under a less common word", () => {
  it.each(["Academics", "Schooling", "Diplomas", "Degrees", "BOOK LEARNING"])("%s", (heading) => {
    const body = `Experience\n\n${work}\n${heading}\n\n${school}`;
    expect(jobs(body)).toEqual(both);
    expect(parse(body).education.map(entry => entry.institution)).toEqual(["Pine River High School"]);
  });
});

describe("a résumé with no headings", () => {
  const body = "Box maker for Alder Foods, 44 West Third Street, Dayton, OH\nMarch 2019 to June 2022\nFolded cartons and loaded trucks.\n\nTrimmer for Bixby Packing, 9 Mill Road, Dayton, OH\nMay 2015 to February 2019\nTrimmed cuts to spec.\n\nVolunteer at the Marlow food shelf, 2014 to 2015\n";
  it("reads the title and employer beside a street address", () => {
    expect(jobs(body)).toEqual([["Box maker", "Alder Foods"], ["Trimmer", "Bixby Packing"]]);
  });
  it("keeps volunteering as written, not as a job", () => {
    expect(JSON.stringify(parse(body).extras)).toContain("Marlow food shelf");
  });
});

describe("the order of title and employer", () => {
  it("is settled by all the jobs of a section", () => {
    const entry = (header: string) => `${header}\nI kept the place running and trained new people.\n1. Opened the shop each morning\n2. Closed out the till\n`;
    expect(jobs(`Experience\n\n${entry("Moonbeam | Assistant Manager | 2020 - 2023")}\n${entry("Pelican Point | Cashier | 2017 - 2020")}\n${entry("Marlow | Greaser | 2015 - 2017")}`))
      .toEqual([["Assistant Manager", "Moonbeam"], ["Cashier", "Pelican Point"], ["Greaser", "Marlow"]]);
  });
});

describe("a city and state in small letters", () => {
  it("is the location when it stands with the contact details", () => {
    expect(parseResume(`Dana Whitlock\ndayton, oh\n207-555-0133\ndana@example.test\n\nExperience\n${work}`).resume.basics.contact.location).toMatch(/dayton, oh/i);
  });
});

describe("technologies named in passing", () => {
  const technologies = (line: string) => parse(`Experience\n\nNet mender, Harbor Tugs Inc, 2019 - 2023\n- ${line}\n`).experience[0]!.technologies;
  it("are not read out of everyday words", () => {
    expect(technologies("Helped guests express concerns and go home happy")).toEqual([]);
    expect(technologies("Swift service, and never let the line rust")).toEqual([]);
  });
  it("still count when they are plainly tools", () => {
    expect(technologies("Built the booking site with React, Express and PostgreSQL")).toEqual(expect.arrayContaining(["React", "Express", "PostgreSQL"]));
    expect(technologies("Moved the stock sheets into PostgreSQL")).toEqual(["PostgreSQL"]);
  });
  it("and are always kept in a skills list", () => {
    expect(skills(`Experience\n${work}\nSkills\nGo, Swift, Rust\n`)).toEqual(["Go", "Swift", "Rust"]);
  });
});

describe("the notice that title and employer may be swapped", () => {
  const unsure = "job-title-employer-unsure";
  const two = (a: string, b: string) => `Experience\n\n${a}\n- Kept things in order\n\n${b}\n- Helped out where needed\n`;
  it.each([
    ["the word at", "Greaser at Moonbeam, 2019 - 2023", "Trimmer at Pelican, 2015 - 2019"],
    ["a consistent order", "Office Manager | Moonbeam | 2019 - 2023", "Cashier | Pelican | 2015 - 2019"],
    ["kinds of employer", "Harbor Tugs Inc - Net mender\n2019 - 2023", "Tidewater Marine LLC - Winch Operator\n2015 - 2019"],
    ["stacked lines", "Deck Hand\nMoonbeam, Dayton, OH\n2019 - 2023", "Cook\nPelican, Dayton, OH\n2015 - 2019"],
  ])("stays silent with %s", (_, a, b) => {
    expect(codes(two(a, b))).not.toContain(unsure);
  });

  it("speaks up when nothing says which is which", () => {
    expect(codes(two("Moonbeam | Pelican | 2019 - 2023", "Lantern | Marlow | 2015 - 2019"))).toContain(unsure);
  });

  it("says so when a job has no title", () => {
    const result = read("Experience\n\nHarbor Tugs Inc\n2019 - 2023\n- Mended nets\n");
    expect(result.resume.experience).toMatchObject([{ role: "", company: "Harbor Tugs Inc" }]);
    expect(result.diagnostics.map(item => item.code)).toContain("experience-untitled");
  });
});
