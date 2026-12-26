import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractTextFromPdf } from "./document-import";
import manifest from "./fixtures/pdf-columns/manifest.json";

/** Invented people and employers, printed to PDF from Chromium. */
describe("PDF résumés with two columns, and one-column look-alikes", () => {
  it.each(manifest)("$file: $layout", async fixture => {
    const bytes = readFileSync(new URL("./fixtures/pdf-columns/" + fixture.file, import.meta.url));
    const { resume } = parseResume(await extractTextFromPdf(new Uint8Array(bytes).buffer));
    const { contact } = resume.basics;
    expect({
      name: resume.basics.name, email: contact.email, phone: contact.phone, location: contact.location,
      jobs: resume.experience.map(job => ({ role: job.role, company: job.company,
        start: job.period?.start?.raw, end: job.period?.end?.raw, bullets: job.highlights })),
      education: resume.education.map(entry => entry.institution),
      skills: resume.skills.flatMap(group => group.items).sort(),
      languages: resume.languages.map(entry => entry.language),
    }).toEqual({
      name: fixture.name, email: fixture.email, phone: fixture.phone, location: fixture.location,
      jobs: fixture.jobs, education: fixture.education, skills: [...fixture.skills].sort(), languages: fixture.languages,
    });
  });

  it("reads each column on its own, over both pages", async () => {
    const bytes = readFileSync(new URL("./fixtures/pdf-columns/two-pages-both.pdf", import.meta.url));
    const lines = (await extractTextFromPdf(new Uint8Array(bytes).buffer)).split("\n").filter(Boolean);
    const at = (text: string) => lines.findIndex(line => line.includes(text));
    const sidebar = ["CONTACT", "SKILLS", "LANGUAGES", "Spanish"].map(at);
    const jobs = ["EXPERIENCE", "Saltbrush Electric", "Bramble & Co", "Nettlefold Trust", "EDUCATION"].map(at);
    expect(sidebar.every(index => index >= 0)).toBe(true);
    expect([...sidebar, ...jobs]).toEqual([...sidebar, ...jobs].toSorted((a, b) => a - b));
  });
});
