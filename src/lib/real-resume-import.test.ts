import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseResume } from "@/parser";
import { importResumeFile, INITIAL_IMPORT_STATE } from "@/store/import-action";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";
import expected from "./fixtures/real-resumes/manifest.json";

afterEach(() => usePortfolioStore.setState(INITIAL_STATE));

describe("fictional real PDF and DOCX resumes", () => {
  it.each(expected)("$file ($layout)", async (entry) => {
    const bytes = readFileSync(new URL("./fixtures/real-resumes/" + entry.file, import.meta.url));
    const file = new File([new Uint8Array(bytes)], entry.file);
    usePortfolioStore.getState().setSource("Previous resume");
    const result = await importResumeFile(INITIAL_IMPORT_STATE, file);
    const source = usePortfolioStore.getState().source;
    if (entry.scanned) {
      if (process.env.FOLIO_IMPORT_EVIDENCE === "1") console.log(JSON.stringify({ file: entry.file, ...result, previousPreserved: source === "Previous resume" }));
      expect(result.status).toBe("error");
      expect(result.message).toMatch(/no selectable text/i);
      expect(result.message).toMatch(/paste/i);
      expect(source).toBe("Previous resume");
      return;
    }
    expect(result.status).toBe("success");
    const { resume } = parseResume(source);
    const actual = {
      name: resume.basics.name, email: resume.basics.contact.email, location: resume.basics.contact.location,
      phone: resume.basics.contact.phone, website: resume.basics.contact.website,
      jobs: resume.experience.map(e => ({ role: e.role, company: e.company, start: e.period?.start?.year ?? null, end: e.period?.end?.year ?? null })),
      education: resume.education.map(e => ({ institution: e.institution, year: e.period?.end?.year ?? e.period?.start?.year ?? null })),
      skills: resume.skills.flatMap(e => e.items).sort(),
    };
    const want = { name: entry.name, email: entry.email, location: entry.location,
      phone: entry.phone, website: entry.website, jobs: entry.jobs, education: entry.education, skills: [...entry.skills].sort() };
    if (process.env.FOLIO_IMPORT_EVIDENCE === "1") console.log(JSON.stringify({ file: entry.file, actual, expected: want, source }));
    expect(actual).toEqual(want);
    if (entry.file === "04-two-page.pdf") {
      expect(source.match(/Riley Sample/g)).toHaveLength(1);
      expect(source).not.toMatch(/Page [12] of 2/);
    }
  });
});
