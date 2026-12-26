import { parseResume } from "./index";
import { isLoneDate, parseDateToken, wholePeriod } from "./dates";
import { META_LINE_RE } from "./entries";
import { interpretEntrySection, interpretExperience, MOVE_NOTE } from "./interpret";
import { readLines, isContentLine, leavesJob, type SourceLine } from "./lines";
import { omitReferenceLines } from "./references";
import { segment } from "./segment";
import { normalizeSource, smartCase } from "./text";
import type { FormatPreference, ParseResult, WorkExperience } from "./types";

export interface JobFields {
  role: string;
  company: string;
  location: string;
  start: string;
  end: string;
  highlights: string[];
}

export interface JobEdit {
  index: number;
  fields: JobFields;
  firstLine: number;
  lastLine: number;
  headerLast: number;
  bulletFirst: number | null;
  bulletLast: number | null;
  heading: string;
  /** Lines between the bullets that belong to another section. */
  asides?: number[];
}

export function jobFields(job: WorkExperience): JobFields {
  return { role: job.role, company: job.company, location: job.location ?? "",
    start: job.period?.start?.year ? job.period.start.raw : "", end: job.period && !isLoneDate(job.period) ? job.period.end?.raw ?? "" : "", highlights: [...job.highlights] };
}

/** "2018" as both start and end is the same as "2018" alone. */
export function loneDate({ start, end }: Pick<JobFields, "start" | "end">): boolean {
  return isLoneDate({ start: parseDateToken(start), end: parseDateToken(end) });
}

const lastOf = (line: SourceLine) => line.last ?? line.number;
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const lineParts = (source: string) => source.match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean) ?? [];
const physicalBlank = (line: string) => /^[ \t]*(?:\r\n|\r|\n)?$/.test(line);

/** Use the parser's actual entry order and boundaries, not a substring search for a title.
 * Decline inferred sections, shared source lines, and ambiguous bullet/metadata ownership. */
export function findJobEdits(source: string, result: ParseResult): JobEdit[] {
  if (result.format === "json" || result.detected.format === "json") return [];
  const lines = readLines(normalizeSource(source));
  const physicalLines = lineParts(source);
  // A pasted line can hold several of the reader's lines, and one of those can take in several pasted lines.
  const byNumber = new Map<number, SourceLine[]>();
  for (const line of lines) for (let number = line.number; number <= lastOf(line); number++) byNumber.set(number, [...(byNumber.get(number) ?? []), line]);
  const at = (number: number): readonly SourceLine[] => byNumber.get(number) ?? [];
  const isContentAt = (number: number) => at(number).some(isContentLine);
  const lastOfNumber = (number: number) => Math.max(number, ...at(number).map(lastOf));
  const outline = segment(omitReferenceLines(lines).lines);
  if (outline.inferred) return [];
  const entries = outline.sections.filter(s => s.kind === "experience").flatMap(section =>
    interpretEntrySection(section, "experience").map(entry => ({ section, entry })));
  const retained = entries.filter(({ entry }) => {
    const job = interpretExperience(entry);
    return Boolean(job.role || job.company || job.highlights.length || job.summary);
  });
  if (retained.length !== result.resume.experience.length) return [];
  return retained.flatMap(({ section, entry }, index) => {
    const parsed = interpretExperience(entry);
    const job = result.resume.experience[index]!;
    if (!equal({ id: job.id, ...parsed, role: smartCase(parsed.role), company: smartCase(parsed.company) }, job)) return [];
    const firstLine = entry.line;
    const headerLast = entry.header.length ? lastOfNumber(entry.header.at(-1)!.line) : 0;
    if (!headerLast || firstLine <= section.line || entry.header[0]?.line !== firstLine) return [];
    const first = at(firstLine)[0];
    // The heading shares its line with a section title or a duty: it can't be rewritten without them.
    if (at(firstLine).length > 1 || at(headerLast).length > 1) return [];
    if (!first || first.kind === "bullet" || first.style === "setext") return [];
    // Word paragraph spacing can leave actual blank physical lines between
    // parser-owned header tokens. Retain only strictly ordered, unlinked
    // anchors and prove all intervening lines are whitespace-only, not a
    // section marker, separator, prose, or a normalized-away character.
    if (entry.header.some((line, i) => line.links.length ||
        (i > 0 && line.line <= entry.header[i - 1]!.line))) return [];
    const headerAnchors = new Set(entry.header.map(line => line.line));
    for (let number = firstLine; number <= headerLast; number++) {
      if (at(number).some(line => headerAnchors.has(line.number))) continue;
      if (at(number).some(line => line.kind !== "blank") || physicalLines[number - 1] === undefined || !physicalBlank(physicalLines[number - 1]!)) return [];
    }
    const next = entries.find(({ section: owner, entry: other }) => owner === section && other.line > firstLine);
    if (entries.some(({ entry: other }) => other !== entry && other.line === firstLine)) return [];
    const sectionEnd = section.lines.length ? lastOf(section.lines.at(-1)!) : headerLast;
    const max = next ? next.entry.line - 1 : sectionEnd;
    let lastLine = max;
    while (lastLine > headerLast && !isContentAt(lastLine)) lastLine--;
    if (lastLine < headerLast || lastLine > physicalLines.length) return [];
    // A plain bullet block may be rewritten; preserve every other physical line in the job.
    const bulletFirst = entry.bullets[0]?.line ?? null;
    let bulletLast = entry.bullets.length ? lastOfNumber(entry.bullets.at(-1)!.line) : null;
    if (bulletFirst !== null && bulletLast !== null) {
      if (entry.bullets.some(b => META_LINE_RE.test(b.text) || b.links.length)) return [];
      const nextBody = entry.body.find(b => b.line > bulletLast!);
      const limit = nextBody ? nextBody.line - 1 : lastLine;
      const continues = (line: SourceLine | undefined) => line?.kind === "text" && (line.indent >= 2 || /^[a-z(&%$0-9]/.test(line.text));
      while (bulletLast < limit && continues(at(bulletLast + 1)[0])) bulletLast = lastOfNumber(bulletLast + 1);
      const physical = lines.filter(line => line.number >= bulletFirst && line.number <= bulletLast! && !leavesJob(line));
      const anchors = new Set(entry.bullets.map(b => b.line));
      if (physical.some(l => anchors.has(l.number) ? l.kind !== "bullet" :
        l.kind !== "blank" && !continues(l))) return [];
      if (entry.body.some(b => b.line >= bulletFirst && b.line <= bulletLast!)) return [];
    }
    const heading = first.kind === "heading" ? "#".repeat(first.level) + " " : "";
    const own = bulletFirst === null ? [] : lines.filter(line => leavesJob(line) && line.number >= bulletFirst && line.number <= bulletLast!);
    // Beside a bullet, on its own line of the text: the bullets can't be rewritten without it.
    if (own.some(line => at(line.number).length > 1)) return [];
    // A section goes back whole, below the single items, which would otherwise look like more of it.
    const asides = own.toSorted((a, b) => Number(a.aside !== "skill") - Number(b.aside !== "skill")).map(line => line.number);
    return [{ index, fields: jobFields(job), firstLine, lastLine, headerLast, bulletFirst, bulletLast, heading, ...(asides.length ? { asides } : {}) }];
  });
}

export type JobEditResult = { ok: true; source: string } | { ok: false; reason: string };

/** Reparse before returning any change. If the parser would change another job or field,
 * refuse the edit instead of silently corrupting the user's source. */
export function rewriteJob(source: string, preference: FormatPreference, index: number, fields: JobFields): JobEditResult {
  return rewrite(source, preference, index, fields, null);
}

/** `held` is set when this job is only being kept as it was read while a neighbour changes, with whether it was unsure. */
function rewrite(source: string, preference: FormatPreference, index: number, fields: JobFields, held: { unsure: boolean } | null): JobEditResult {
  const before = parseResume(source, preference);
  const edit = findJobEdits(source, before).find(job => job.index === index);
  const fail = (reason: string): JobEditResult => ({ ok: false, reason });
  if (!edit) return fail("Folio couldn't safely locate this job in the text.");
  if (equal(edit.fields, fields)) return { ok: true, source };
  const clean = (value: string) => value.trim().replace(/\s+/g, " ");
  if ([fields.role, fields.company, fields.location, fields.start, fields.end, ...fields.highlights].some(v => /[\r\n]/.test(v))) return fail("Use one line per field and bullet.");
  const requested = { role: clean(fields.role), company: clean(fields.company), location: clean(fields.location),
    start: clean(fields.start), end: clean(fields.end), highlights: fields.highlights.map(clean).filter(Boolean) };
  if (loneDate(requested)) requested.end = "";
  const old = before.resume.experience[index]!;
  const start = requested.start ? parseDateToken(requested.start) : null;
  const end = requested.end ? parseDateToken(requested.end) : null;
  if ((requested.start && (!start || start.isPresent || !start.year)) ||
    (requested.end && (!end || !requested.start))) return fail("Enter a start and end such as Jan 2020 and Present, or leave both blank.");
  if (!requested.role && !requested.company) return fail("Enter a title or employer.");
  const parts = lineParts(source);
  const eol = parts[edit.firstLine - 1]?.match(/\r\n|\r|\n$/)?.[0] ?? "\n";
  const replace = (first: number, last: number, replacement: string[]) => {
    const ending = last >= first ? parts[last - 1]?.match(/(?:\r\n|\r|\n)$/)?.[0] ?? "" : eol;
    parts.splice(first - 1, Math.max(0, last - first + 1), ...(replacement.length ? [replacement.join(eol) + ending] : []));
  };
  if (!equal(requested.highlights, edit.fields.highlights)) {
    if (edit.bulletFirst !== null && edit.bulletLast !== null) {
      // Letters stand for bullets only while enough of them are left for the other jobs.
      const sign = /^\s*(?!o)([\p{Ll}Ø])\s+(?=[\p{Lu}\d])/u.exec(parts[edit.bulletFirst - 1]!)?.[1] ?? "-";
      const bullets = requested.highlights.map(b => `${sign} ${b}`);
      // Below a short bullet nobody takes them for the end of its sentence.
      const at = bullets.slice(0, -1).reduce((best, bullet, i) => bullet.length < bullets[best]!.length ? i : best, 0);
      bullets.splice(at + 1, 0, ...(edit.asides ?? []).map(number => parts[number - 1]!.replace(/[\r\n]+$/, "")));
      replace(edit.bulletFirst, edit.bulletLast, bullets);
    }
    else if (requested.highlights.length) {
      const last = edit.lastLine - 1;
      if (!/(?:\r\n|\r|\n)$/.test(parts[last]!)) parts[last] += eol;
      parts.splice(edit.lastLine, 0, requested.highlights.map(b => "- " + b).join(eol) + eol);
    }
  }
  const titleOrEmployerChanged = requested.role !== edit.fields.role || requested.company !== edit.fields.company;
  // Swapping the two answers the reader's "which is which?", so prefer a heading that leaves no doubt about it.
  const wantedUnsure = held ? held.unsure : requested.role === edit.fields.company && requested.company === edit.fields.role ? false : null;
  const headerChanged = titleOrEmployerChanged || (["location", "start", "end"] as const).some(key => requested[key] !== edit.fields[key]);
  const withHeader = (header: string): string => {
    const next = [...parts];
    const ownedHeader = next.slice(edit.firstLine - 1, edit.headerLast);
    // Canonicalize only the owned header tokens. Keep every physical blank
    // byte (including mixed line endings) in order, and leave the rest
    // of the source untouched. The full reparse below remains mandatory.
    const retainedBlanks = ownedHeader.filter(physicalBlank);
    const ending = (retainedBlanks.length ? ownedHeader[0] : ownedHeader.at(-1))?.match(/(?:\r\n|\r|\n)$/)?.[0] ?? "";
    next.splice(edit.firstLine - 1, ownedHeader.length, edit.heading + header + ending, ...retainedBlanks);
    return next.join("");
  };
  const followsJobs = (parsed: ParseResult) => !parsed.resume.basics.headline || parsed.diagnostics.some(d => d.code === "headline-fallback");
  const unsureAt = (parsed: ParseResult, line: number) => parsed.diagnostics.some(d => d.code === "job-title-employer-unsure" && d.line === line);
  const read = (written: string): JobEditResult & { unsure?: boolean } => {
    let candidate = written;
    let after = parseResume(candidate, preference);
    if (titleOrEmployerChanged && !held) {
      // The other jobs may have leaned on this heading for their own order. Hold them to what they were read as.
      const lines = new Map(findJobEdits(source, before).map(job => [job.index, job.firstLine]));
      for (const [other, job] of before.resume.experience.entries()) {
        const now = after.resume.experience[other];
        if (other === index || !now || now.role === job.role && now.company === job.company) continue;
        const kept = rewrite(candidate, preference, other, jobFields(job), { unsure: unsureAt(before, lines.get(other) ?? 0) });
        if (!kept.ok) break;
        candidate = kept.source;
        after = parseResume(candidate, preference);
      }
    }
    const target = after.resume.experience[index];
    if (!target || !equal(jobFields(target), requested)) return fail("Folio couldn't read those fields exactly. Try a different title, location or date format.");
    const expected = structuredClone(before.resume);
    expected.experience[index] = { ...old, role: requested.role, company: requested.company, location: requested.location || null,
      period: start || end ? wholePeriod({ start, end }) : null, highlights: requested.highlights };
    // Only changes to parser-derived values caused by editing the job may follow the edit.
    if (followsJobs(before) && followsJobs(after)) expected.basics.headline = after.resume.basics.headline;
    if (before.resume.skills.every(s => s.inferred) && after.resume.skills.every(s => s.inferred)) expected.skills = after.resume.skills;
    if (!equal(requested.highlights, edit.fields.highlights)) expected.experience[index]!.technologies = target.technologies;
    if (!equal(expected, after.resume)) return fail("This edit would also change other résumé information. Nothing was saved.");
    return { ok: true, source: candidate, unsure: unsureAt(after, edit.firstLine) };
  };
  if (!headerChanged) {
    const result = read(parts.join(""));
    return result.ok ? { ok: true, source: result.source } : result;
  }
  // The reader weighs the words of a header, so the plain "title | employer" line can be read the other way
  // round. Then write the same facts in a form that says which is which.
  let accepted: string | null = null;
  let refusal: JobEditResult | null = null;
  // "(promoted from Cashier)" is no part of the title, but it stays behind the new one.
  const note = requested.role && MOVE_NOTE.exec(lineParts(source).slice(edit.firstLine - 1, edit.headerLast).join(""))?.[0].trim();
  for (const header of headerSpellings(note ? { ...requested, role: `${requested.role} ${note}` } : requested, old.employmentType)) {
    const result = read(withHeader(header));
    if (!result.ok) refusal ??= result;
    else if (wantedUnsure === null || result.unsure === wantedUnsure) return { ok: true, source: result.source };
    else accepted ??= result.source;
  }
  return accepted !== null ? { ok: true, source: accepted } : refusal!;
}

/** Ways to write one job heading, plainest first. */
function headerSpellings({ role, company, location, start, end }: JobFields, employmentType: string | null): string[] {
  const date = [start, end].filter(Boolean).join(" – ");
  const line = (...names: string[]) => [...names, location, employmentType, date].filter(Boolean).join(" | ");
  const plain = line(role, company);
  if (role && company) return [plain, line(`${role} at ${company}`), line(company, role)];
  if (!role) return [plain];
  // A title with no employer: "Moonbeam Riser: — 2020 – 2022" leaves the employer's place visibly empty.
  const qualifier = [location, employmentType].filter(Boolean);
  if (qualifier.length > 1) return [plain];
  const name = qualifier.length ? `${role} (${qualifier[0]})` : role;
  return [plain, `${name}: — ${date}`.trim(), `${name}: ( ) ${date}`.trim()];
}

/** Exchange a job's title and employer, as the same kind of edit a person makes in the job form. */
export function swapJob(source: string, preference: FormatPreference, index: number): JobEditResult {
  const edit = findJobEdits(source, parseResume(source, preference)).find(job => job.index === index);
  if (!edit) return { ok: false, reason: "Folio couldn't safely locate this job in the text." };
  return rewriteJob(source, preference, index, swappedFields(edit.fields));
}

export const swappedFields = (fields: JobFields): JobFields => ({ ...fields, role: fields.company, company: fields.role });

/** "Baker at Corner Bakery", for naming the job a control acts on. */
export function jobName({ role, company }: Pick<JobFields, "role" | "company">, index: number): string {
  return [role.trim(), company.trim()].filter(Boolean).join(" at ") || `job ${index + 1}`;
}

/** Move only the existing, parser-owned physical lines. Reparse the whole
 * candidate and refuse when a heading inside the block would reinterpret
 * another section or the owner contact. No raw text is rewritten or guessed. */
export function moveJobToExtra(source: string, preference: FormatPreference, index: number): JobEditResult {
  const fail = (reason: string): JobEditResult => ({ ok: false, reason });
  const before = parseResume(source, preference);
  const edit = findJobEdits(source, before).find(e => e.index === index);
  if (!edit) return fail("Folio couldn't find the exact lines for this job. Edit the original résumé text instead.");
  const parts = lineParts(source);
  const block = parts.slice(edit.firstLine - 1, edit.lastLine).join("");
  if (!block.trim()) return fail("There are no exact lines to move.");
  const remainder = parts.slice(0, edit.firstLine - 1).concat(parts.slice(edit.lastLine)).join("");
  const eol = parts[edit.firstLine - 1]?.match(/(?:\r\n|\r|\n)$/)?.[0] ?? source.match(/\r\n|\r|\n/)?.[0] ?? "\n";
  const blockText = readLines(normalizeSource(block)).filter(isContentLine).map(l => l.text).join(" ").replace(/\s+/g, " ").trim();
  const expected = structuredClone(before.resume);
  expected.experience.splice(index, 1);
  expected.experience = expected.experience.map((job, i) => ({ ...job, id: "experience-" + i }));
  const inferredHeadline = before.diagnostics.some(d => d.code === "headline-fallback");
  const inferredSkills = before.resume.skills.every(s => s.inferred);
  // A known custom heading works in both formats; a top-level Markdown
  // heading keeps the original subordinate Markdown job heading inside it.
  const headings = before.format === "markdown" ? ["# Additional information", "Additional information"] : ["Additional information", "# Additional information"];
  for (const heading of headings) {
    const candidate = remainder + (remainder ? eol + eol : "") + heading + eol + block;
    const after = parseResume(candidate, preference);
    const extra = after.resume.extras.at(-1);
    if (after.resume.extras.length !== before.resume.extras.length + 1 || !extra ||
        extra.title.toLowerCase() !== "additional information" ||
        extra.items.join(" ").replace(/\s+/g, " ").trim() !== blockText) continue;
    const wanted = structuredClone(expected);
    wanted.extras.push(extra);
    if (inferredHeadline && (after.diagnostics.some(d => d.code === "headline-fallback") || !after.resume.basics.headline))
      wanted.basics.headline = after.resume.basics.headline;
    if (inferredSkills && after.resume.skills.every(s => s.inferred)) wanted.skills = after.resume.skills;
    if (equal(wanted, after.resume)) return { ok: true, source: candidate };
  }
  return fail("Folio couldn't move these exact lines without changing other résumé information. Edit the original text instead. Nothing was saved.");
}
