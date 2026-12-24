import { describe, expect, it } from "vitest";
import { parseResume } from "../../parser";
import { sitePrivacyFilter } from "./site-options";
import { renderSite } from "./render-site";

const resumeWith = (contactLine: string, summary = "Registered nurse.") => parseResume(
  `Avery Sample\n${contactLine}\n\nSummary\n${summary}\n\nExperience\nNurse, Sample Hospital\nJan 2020 - Present\n- Cared for 20 patients\n`,
).resume;
const digitsOf = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/\D/g, "");

describe("website privacy for numbers the reader did not label as the phone", () => {
  it.each([
    ["Sampleville, CA / (408) 555-0107 / avery@example.com", "4085550107"],
    ["Avery Sample, RN, 408.555.0107", "4085550107"],
    ["Nurse | 4085550107", "4085550107"],
    ["Nurse / 1-408-555-0107", "4085550107"],
    ["Nurse / 408‑555‑0107", "4085550107"],
    ["Nurse / +44 20 7946 0958", "2079460958"],
    ["Tel 020 7946 0958", "2079460958"],
  ])("removes %s when the phone is hidden", (line, digits) => {
    const resume = resumeWith(line);
    expect(digitsOf(renderSite(resume))).not.toContain(digits);
    expect(digitsOf(renderSite(resume, { privacy: { phone: true } }))).toContain(digits);
  });

  it("removes a second number from a sentence and keeps the rest", () => {
    const resume = resumeWith("(408) 555-0107", "Call 408-555-0199 or mobile: 4085550198 any time.");
    const html = renderSite(resume);
    expect(digitsOf(html)).not.toMatch(/4085550(?:107|198|199)/);
    expect(html).toContain("any time.");
  });

  it("does not leave dangling separators in the headline", () => {
    const resume = resumeWith("(408) 555-0107");
    resume.basics.headline = "Registered Nurse / (408) 555-0199 /";
    expect(sitePrivacyFilter(resume).sanitizedResume().basics.headline).toBe("Registered Nurse");
  });

  it.each([
    "Managed $1,250,000 across 2015-2020 and 2021-2024.",
    "NPI 1234567890, licence RN-204-88121, ISBN 978-0-306-40615-7.",
    "Grew sales from 100 000 to 450 000 units, +35% in 2019.",
    "Published in Cell 2019 176 1234-1245.",
    "Room 408, 555 patients, 0107 hours.",
    "Paper 10.1000/182-555-12345 and part 12-408-555-010799.",
  ])("keeps ordinary numbers: %s", sentence => {
    expect(sitePrivacyFilter(resumeWith("(408) 555-0107")).text(sentence)).toBe(sentence);
  });

  it.each(["Sampleville, OH 45036", "Sampleville, TX, USA"])("removes the full contact location %s from sentences", location => {
    const resume = resumeWith("(408) 555-0107", "x");
    resume.basics.contact.location = location;
    resume.basics.summary = [`Based in ${location} since 2019.`];
    const html = renderSite(resume, { privacy: { location: false } });
    expect(html).not.toContain(location);
    expect(html).toContain("since 2019.");
  });
});
