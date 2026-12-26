import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { extractTextFromDocx, extractTextFromPdf } from "@/lib/document-import";
import { emptyResume, parseResume } from "./index";
import { tokenize, isContentLine } from "./lines";
import { omitReferenceLines } from "./references";
import { segment } from "./segment";
import { classifySectionTitle, normalizeHeading } from "./sections";
import { normalizeSource } from "./text";

const roots = ["src/parser/corpus", "src/parser/d93-fixtures", "src/lib/fixtures"];
function files(root: string): string[] {
  return readdirSync(root, {withFileTypes:true}).flatMap(entry => {
    const path = resolve(root, entry.name);
    return entry.isDirectory() ? files(path) : /\.(txt|docx|pdf)$/i.test(path) ? [path] : [];
  }).sort();
}
const paths = roots.flatMap(files);
const stopwords = new Set("a an and as at by for from in is it of on or the to with".split(" "));
const words = (value: string) => (value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => !stopwords.has(word));
function strings(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.entries(value).filter(([key])=>key!=="id").flatMap(([,entry])=>strings(entry));
  return [];
}
type Candidate = { line: number; text: string; missing: string[]; allMissing: boolean };
function audit(source: string, actual = parseResume(source).resume): { checked: number; candidates: Candidate[]; excludedReferences: number } {
  const original = tokenize(normalizeSource(source));
  const filtered = omitReferenceLines(original).lines;
  const output = new Set(strings(actual).flatMap(words));
  const outline = segment(filtered);
  const headings = new Set(outline.sections.map(section=>section.line));
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  let checked = 0;
  for (const line of filtered.filter(isContentLine)) {
    // Only actual section boundaries and repeated identical content; not job
    // titles that happen to have heading typography. Inline headings with
    // actual text remain eligible for auditing.
    if (headings.has(line.number) && outline.sections.some(s=>s.line===line.number && !s.lines.some(l=>l.number===line.number))) continue;
    // Conventional document banners and styled section labels are not narrative.
    if (/^(?:curriculum vitae|résumé|resume|cv)$/.test(normalizeHeading(line.text)) ||
        (line.style !== null && classifySectionTitle(line.text, {allowKeywords:true}))) continue;
    const tokens = [...new Set(words(line.text))];
    if (!tokens.length) continue;
    const key = tokens.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    checked++;
    const missing = tokens.filter(word=>!output.has(word));
    if (missing.length) candidates.push({line:line.number,text:line.text,missing,allMissing:missing.length===tokens.length});
  }
  const contentCount = original.filter(isContentLine).length;
  return {checked,candidates,excludedReferences:contentCount-filtered.filter(isContentLine).length};
}

describe("D115 file-backed synthetic résumé loss audit", () => {
  it("does not report references but reports an ordinary line genuinely absent from the result", () => {
    const result = audit("Mara Example\nExperience\nCook | City Kitchen\n2016 - 2017\nCooked meals.\nReferences\nHidden Person\nprivate@example.test");
    expect(result.excludedReferences).toBeGreaterThan(0);
    expect(result.candidates.some(c=>c.text.includes("Hidden Person"))).toBe(false);
    expect(result.candidates.some(c=>c.text==="Cooked meals.")).toBe(false);
    const dropped = audit("Mara Example\nExperience\nPrepared sample dishes.\nReferences\nHidden Person\nprivate@example.test", emptyResume());
    expect(dropped.candidates).toContainEqual({line:3,text:"Prepared sample dishes.",missing:["prepared","sample","dishes"],allMissing:true});
    expect(dropped.candidates.some(c=>/Hidden Person|private@/.test(c.text))).toBe(false);
  });
  it("audits every checked-in text and document fixture", async () => {
    const rows = [];
    const unreadable = [];
    for (const path of paths) {
      const file = relative(process.cwd(), path).replace(/\\/g, "/");
      let source: string;
      try {
        const bytes = readFileSync(path);
        const buffer = new Uint8Array(bytes).buffer;
        source = file.endsWith(".pdf") ? await extractTextFromPdf(buffer) :
          file.endsWith(".docx") ? await extractTextFromDocx(buffer) : bytes.toString("utf8");
      } catch (error) {
        unreadable.push({file,error:error instanceof Error ? error.message : String(error)});
        continue;
      }
      rows.push({file,...audit(source)});
    }
    expect(paths.length).toBeGreaterThanOrEqual(113);
    expect(rows.length + unreadable.length).toBe(paths.length);
    expect(unreadable.map(r=>r.file)).toEqual(["src/lib/fixtures/real-resumes/06-scanned.pdf"]);
    if (process.env.D115_REPORT) writeFileSync(process.env.D115_REPORT, JSON.stringify({rows,unreadable},null,2));
  }, 30000);
});
