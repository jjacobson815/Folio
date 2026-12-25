import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { parseResume } from "./index";
import { normalizeSource } from "./text";
import { tokenize } from "./lines";
import { omitReferenceLines } from "./references";
import { segment } from "./segment";
import { interpretEntrySection } from "./interpret";
import { META_LINE_RE, LINK_LINE_RE } from "./entries";

const words = (s: string) => (s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
function strings(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.entries(value).filter(([key])=>key!=="id").flatMap(([,entry])=>strings(entry));
  return [];
}
it("D118 retains each meaningful word from every owned job line in the 60 fictional corpus resumes", () => {
  const root = new URL("./corpus/", import.meta.url);
  const files = readdirSync(root).filter(name=>name.endsWith(".txt")).sort();
  const missing: Array<{file:string;job:number;line:number;words:string[]}>=[];
  let total = 0;
  for (const file of files) {
    const source = readFileSync(new URL(file,root),"utf8");
    const outline = segment(omitReferenceLines(tokenize(normalizeSource(source))).lines);
    const entries = outline.sections.filter(section=>section.kind==="experience").flatMap(section=>interpretEntrySection(section,"experience"));
    const jobs = parseResume(source).resume.experience;
    expect(entries.length, file).toBe(jobs.length);
    for (const [index, entry] of entries.entries()) {
      total++;
      const job = jobs[index]!;
      const output = new Set(strings(job).flatMap(words));
      for (const line of [...entry.header,...entry.body,...entry.bullets]) {
        let text = line.text.replace(META_LINE_RE, "$2").replace(LINK_LINE_RE, "$2");
        // A duration annotation duplicates a date range already stored as period.
        if (job.period?.start && job.period.end && entry.header.includes(line)) {
          text = text.replace(/\s*(?:·\s*|\()(?:\d+\s+(?:yrs?|years?)(?:\s+\d+\s+(?:mos?|months?))?|\d+\s+(?:mos?|months?))\)?$/i,"");
        }
        const separators = entry.header.includes(line) && job.role && job.company ? ["at","with"] : [];
        if (entry.header.includes(line) && job.period?.start) separators.push("to","since");
        const absent = [...new Set(words(text).filter(word=>!output.has(word)&&!separators.includes(word)))];
        if (absent.length) missing.push({ file,job:index+1,line:line.line,words:absent });
      }
    }
  }
  expect(files).toHaveLength(60);
  expect(total).toBe(143);
  expect(missing).toEqual([]);
});
