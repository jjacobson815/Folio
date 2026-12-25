import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { findJobEdits, rewriteJob } from "./job-edit";
import { importResumeFile, INITIAL_IMPORT_STATE } from "@/store/import-action";
import { INITIAL_STATE, usePortfolioStore } from "@/store/portfolio-store";

const files = ["01-single.docx","02-two-column.docx","03-table.docx","04-text-box.docx","05-header.docx","06-footer.docx",
  "07-icons-right-dates.docx","08-two-pages.docx","17-repeated-header-footer.docx"];
const lineParts = (source: string) => source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
const physicalBlank = (line: string) => /^[ \t]*(?:\r\n|\r|\n)?$/.test(line);
afterEach(() => usePortfolioStore.setState(INITIAL_STATE));

describe("D109 edit parser-owned Word headers with genuine paragraph gaps", () => {
  it.each(files)("%s allows safe edits and preserves original unrelated bytes", async (file) => {
    const bytes = readFileSync(new URL("./d93-fixtures/" + file, import.meta.url));
    const state = await importResumeFile(INITIAL_IMPORT_STATE, new File([new Uint8Array(bytes)], file));
    expect(state.status).toBe("success");
    const source = usePortfolioStore.getState().source;
    const before = parseResume(source);
    const edits = findJobEdits(source, before);
    expect(edits).toHaveLength(before.resume.experience.length);
    expect(edits.length).toBeGreaterThan(0);
    for (const edit of edits) {
      expect(rewriteJob(source, "auto", edit.index, edit.fields)).toEqual({ ok:true, source });
      const changed = { ...edit.fields, company: edit.fields.company + " Group" };
      const result = rewriteJob(source, "auto", edit.index, changed);
      expect(result.ok, JSON.stringify(result)).toBe(true);
      if (!result.ok) continue;
      const original = lineParts(source);
      const prefix = original.slice(0, edit.firstLine - 1).join("");
      const suffix = original.slice(edit.headerLast).join("");
      const originalBlanks = original.slice(edit.firstLine - 1, edit.headerLast).filter(physicalBlank);
      expect(originalBlanks.length).toBeGreaterThan(0);
      expect(result.source.startsWith(prefix)).toBe(true);
      expect(result.source.endsWith(suffix)).toBe(true);
      const replacement = result.source.slice(prefix.length, result.source.length - suffix.length);
      expect(lineParts(replacement).filter(physicalBlank)).toEqual(originalBlanks);
      const after = parseResume(result.source).resume;
      expect(after.experience[edit.index]?.company).toBe(changed.company);
      expect(after.experience.filter((_,i)=>i!==edit.index)).toEqual(before.resume.experience.filter((_,i)=>i!==edit.index));
    }
  });
  it.each(["***", "\u200b", "\u00a0"])("does not treat %j as a physical blank header gap", gap => {
    const source = "Mara Example\nEXPERIENCE\nAnalyst | Fictional Company\n" + gap + "\n2021 – 2024\n- Built sample reports.";
    expect(parseResume(source).resume.experience).toHaveLength(1);
    expect(findJobEdits(source,parseResume(source))).toEqual([]);
  });
  it("preserves mixed CRLF/LF and whitespace-only paragraph bytes", () => {
    const source = "Mara Example\r\n\r\nEXPERIENCE\r\nAnalyst | Fictional Company\r\n \t \n2021 – 2024\r\n\r\n- Built sample reports.\r\n\r\nSKILLS\nExcel\n";
    const parsed = parseResume(source);
    const edit = findJobEdits(source,parsed)[0]!;
    expect(edit).toBeDefined();
    const changed = rewriteJob(source,"auto",edit.index,{...edit.fields,role:"Senior Analyst"});
    expect(changed).toEqual({ok:true,source:"Mara Example\r\n\r\nEXPERIENCE\r\nSenior Analyst | Fictional Company | 2021 – 2024\r\n \t \n\r\n- Built sample reports.\r\n\r\nSKILLS\nExcel\n"});
  });
});
