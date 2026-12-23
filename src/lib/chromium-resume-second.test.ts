import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractTextFromPdf } from "./document-import";
import manifest from "./fixtures/chromium-resumes-second/manifest.json";

describe("Chromium résumé second-pass layouts", () => {
  it.each(manifest)("$file", async fixture => {
    const bytes = readFileSync(new URL("./fixtures/chromium-resumes-second/" + fixture.file, import.meta.url));
    const source = await extractTextFromPdf(new Uint8Array(bytes).buffer);
    const { resume } = parseResume(source);
    const actual = {
      name: resume.basics.name, email: resume.basics.contact.email, location: resume.basics.contact.location,
      jobs: resume.experience.map(e => ({ role:e.role, company:e.company, start:e.period?.start?.year ?? null,
        end:e.period?.end?.year ?? null, bullets:e.highlights })),
      skills: resume.skills.flatMap(s => s.items).sort(), education: resume.education.map(e => e.institution),
    };
    const expected = { name:fixture.name, email:fixture.email, location:fixture.location, jobs:fixture.jobs,
      skills:[...fixture.skills].sort(), education:fixture.education };
    if (process.env.FOLIO_IMPORT_EVIDENCE === "1") console.log(JSON.stringify({file:fixture.file, source, actual, expected}));
    expect(actual).toEqual(expected);
    if (fixture.layout === "summary") {
      for (const job of resume.experience) expect(job.summary).toContain("Responsible for patient care and daily coordination on the ward.");
    }
  });
});
