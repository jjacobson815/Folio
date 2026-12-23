import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { findJobEdits, rewriteJob } from "@/parser/job-edit";
import { extractTextFromPdf, extractTextFromDocx } from "./document-import";

const dirs = ["chromium-resumes", "chromium-resumes-second", "d35", "real-resumes"];
const fixtures = dirs.flatMap(dir => readdirSync(new URL("./fixtures/" + dir, import.meta.url))
  .filter(file => /\.(pdf|docx)$/.test(file)).map(file => dir + "/" + file));

describe("job editor against all imported file fixtures", () => {
  it.each(fixtures)("%s", async file => {
    const bytes = new Uint8Array(readFileSync(new URL("./fixtures/" + file, import.meta.url))).buffer;
    if (file.endsWith("06-scanned.pdf")) {
      await expect(extractTextFromPdf(bytes)).rejects.toThrow("No selectable text");
      return;
    }
    const source = await (file.endsWith(".pdf") ? extractTextFromPdf(bytes) : extractTextFromDocx(bytes));
    const parsed = parseResume(source);
    const edits = findJobEdits(source, parsed);
    expect(edits).toHaveLength(parsed.resume.experience.length);
    for (const edit of edits) {
      expect(rewriteJob(source, "auto", edit.index, edit.fields)).toEqual({ ok: true, source });
      const fields = { ...edit.fields, company: "Example Company" };
      const result = rewriteJob(source, "auto", edit.index, fields);
      expect(result.ok, JSON.stringify(result)).toBe(true);
      if (result.ok) {
        const after = parseResume(result.source);
        expect(after.resume.experience[edit.index]?.company).toBe("Example Company");
        expect(after.resume.experience.filter((_, i) => i !== edit.index)).toEqual(parsed.resume.experience.filter((_, i) => i !== edit.index));
      }
    }

  });
});
