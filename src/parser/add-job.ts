import { parseResume } from "./index";
import { parseDateToken } from "./dates";
import { findJobEdits, jobFields, loneDate, type JobFields, type JobEditResult } from "./job-edit";
import { readLines } from "./lines";
import { omitReferenceLines } from "./references";
import { segment } from "./segment";
import { normalizeSource } from "./text";
import type { FormatPreference, WorkExperience } from "./types";

export const emptyJob = (): JobFields => ({ role: "", company: "", location: "", start: "", end: "", highlights: [] });
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const dateOrder = (job: WorkExperience) => job.period?.start?.year ? job.period.start.year * 12 + (job.period.start.month ?? 1) : null;

export function addJob(source: string, preference: FormatPreference, fields: JobFields): JobEditResult {
  const fail = (reason: string): JobEditResult => ({ ok: false, reason });
  const before = parseResume(source, preference);
  if (before.format === "json" || before.detected.format === "json") return fail("This format doesn't support adding a job safely.");
  if ([fields.role, fields.company, fields.location, fields.start, fields.end, ...fields.highlights].some(v => /[\r\n|]/.test(v))) return fail("Use one line per field and bullet.");
  const clean = (v: string) => v.trim().replace(/\s+/g, " ");
  const requested = { role: clean(fields.role), company: clean(fields.company), location: clean(fields.location),
    start: clean(fields.start), end: clean(fields.end), highlights: fields.highlights.map(clean).filter(Boolean) };
  if (loneDate(requested)) requested.end = "";
  const start = requested.start ? parseDateToken(requested.start) : null;
  const end = requested.end ? parseDateToken(requested.end) : null;
  if (!requested.role && !requested.company) return fail("Enter a title or employer.");
  if ((requested.start && (!start || start.isPresent || !start.year)) || (requested.end && (!end || !start))) return fail("Enter valid dates or leave both blank.");
  const eol = source.match(/\r\n|\r|\n/)?.[0] ?? "\n";
  const header = [requested.role, requested.company, requested.location, [requested.start, requested.end].filter(Boolean).join(" – ")].filter(Boolean).join(" | ");
  const edits = findJobEdits(source, before);
  const outline = segment(omitReferenceLines(readLines(normalizeSource(source))).lines);
  const jobs = before.resume.experience;
  let candidate: string;
  let index = 0;
  if (!jobs.length) {
    if (outline.inferred || outline.sections.some(s => s.kind === "experience")) return fail("Folio couldn't locate a safe empty experience section.");
    const heading = before.format === "markdown" ? "## Experience" : "EXPERIENCE";
    candidate = source + (source ? eol + eol : "") + heading + eol + header + eol + requested.highlights.map(b => "- " + b).join(eol) + eol;
  } else {
    if (edits.length !== jobs.length || outline.inferred) return fail("Folio couldn't locate every job with certainty.");
    const dates = jobs.map(dateOrder);
    const ascending = dates.every((d, i) => i === 0 || d !== null && dates[i-1] !== null && d >= dates[i-1]!);
    const descending = dates.every((d, i) => i === 0 || d !== null && dates[i-1] !== null && d <= dates[i-1]!);
    const date = start?.year ? start.year * 12 + (start.month ?? 1) : null;
    if ((!ascending && !descending) || date === null || dates.some(v => v === null)) index = end?.isPresent ? 0 : jobs.length;
    else {
      index = dates.findIndex(d => ascending && !descending ? d! > date : d! < date);
      if (index < 0) index = jobs.length;
    }
    const parts = source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
    const edit = edits[Math.min(index, edits.length - 1)]!;
    const offset = index < jobs.length ? edit.firstLine - 1 : edit.lastLine;
    if (offset && !/(?:\r\n|\r|\n)$/.test(parts[offset-1]!)) parts[offset-1] += eol;
    const block = [edit.heading + header, ...requested.highlights.map(b => "- " + b)].join(eol);
    parts.splice(offset, 0, eol + block + eol + eol);
    candidate = parts.join("");
  }
  const after = parseResume(candidate, preference);
  const target = after.resume.experience[index];
  if (!target || !same(jobFields(target), requested) || after.resume.experience.length !== jobs.length + 1)
    return fail("Folio couldn't read the new job exactly. Try a different title, employer or date.");
  const expected = structuredClone(before.resume);
  expected.experience.splice(index, 0, target);
  expected.experience = expected.experience.map((job, i) => ({ ...job, id: "experience-" + i }));
  // The new job may update inferred headline or inferred skills, but never explicit fields.
  if (!before.resume.basics.headline || before.diagnostics.some(d => d.code === "headline-fallback"))
    if (after.diagnostics.some(d => d.code === "headline-fallback")) expected.basics.headline = after.resume.basics.headline;
  if (before.resume.skills.every(s => s.inferred) && after.resume.skills.every(s => s.inferred)) expected.skills = after.resume.skills;
  if (!same(after.resume, expected)) return fail("Adding this job would change other résumé information. Nothing was saved.");
  return { ok: true, source: candidate };
}
