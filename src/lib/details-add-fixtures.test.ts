import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { detailsFields, rewriteDetails } from "@/parser/details-edit";
import { addJob } from "@/parser/add-job";
import { jobFields } from "@/parser/job-edit";
import { extractTextFromPdf, extractTextFromDocx } from "./document-import";

const dirs = ["chromium-resumes", "chromium-resumes-second", "d35", "real-resumes"];
const fixtures = dirs.flatMap(dir => readdirSync(new URL("./fixtures/" + dir, import.meta.url))
  .filter(file => /\.(pdf|docx)$/.test(file)).map(file => dir + "/" + file));
const newJob = { role: "Office Assistant", company: "Example Clinic", location: "", start: "2010", end: "2011", highlights: ["Organized records"] };
describe("details and adding jobs against imported file fixtures", () => {
  it.each(fixtures)("%s", async file => {
    const bytes = new Uint8Array(readFileSync(new URL("./fixtures/" + file, import.meta.url))).buffer;
    if (file.endsWith("06-scanned.pdf")) {
      await expect(extractTextFromPdf(bytes)).rejects.toThrow("No selectable text"); return;
    }
    const source = await (file.endsWith(".pdf") ? extractTextFromPdf(bytes) : extractTextFromDocx(bytes));
    const before = parseResume(source);
    const fields = detailsFields(before.resume);
    expect(rewriteDetails(source, "auto", fields)).toEqual({ ok: true, source });
    const edited = rewriteDetails(source, "auto", {...fields, name: "Rowan Example"});
    expect(edited.ok, JSON.stringify(edited)).toBe(true);
    if (edited.ok) {
      const expected = structuredClone(before.resume); expected.basics.name = "Rowan Example";
      expect(parseResume(edited.source).resume).toEqual(expected);
    } else { expect(edited.reason).toContain("Nothing was saved"); }
    const added = addJob(source, "auto", newJob);
    expect(added.ok, JSON.stringify(added)).toBe(true);
    if (added.ok) {
      const after = parseResume(added.source).resume;
      const fields = after.experience.map(jobFields);
      const index = fields.findIndex(f => JSON.stringify(f) === JSON.stringify(newJob));
      expect(index).toBeGreaterThanOrEqual(0);
      expect(after.experience.filter((_,i) => i !== index).map((job,i) => ({ ...job, id: "experience-" + i }))).toEqual(before.resume.experience.map((job,i) => ({ ...job, id: "experience-" + i })));
    } else { expect(added.reason.length).toBeGreaterThan(0); }
  });
});
