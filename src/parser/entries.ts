import { classifySectionTitle, isPortfolioExtraSectionTitle } from "./sections";
import { isEmployerLocationLike, isLocationLike, isStreetAddress } from "./contact";
import { columnText, findDateRange, hasAnyDate, hasDateRange, removeDateText, splitNoDatesNote } from "./dates";
import { isDegree, looksLikeInstitution, type JobReading } from "./interpret";
import { namesJob } from "./job-pattern";
import { isContentLine, type SourceLine } from "./lines";
import { splitParts } from "./organizations";
import { endsLikeTitle, roleScore } from "./roles";
import { extractBareUrls, wordCount, type InlineLink } from "./text";

export interface EntryLine {
  text: string;
  links: InlineLink[];
  line: number;
  strong: boolean;
  raw?: string;
  /** The last original line it takes in, when that is not `line`. */
  last?: number;
}

/** A titled block inside a section: header lines (title, org, dates), prose body and highlight bullets. */
export interface RawEntry {
  header: EntryLine[];
  body: EntryLine[];
  bullets: EntryLine[];
  line: number;
  /** Explicit LinkedIn employer-group context, separate from source line ownership. */
  groupedEmployer?: { company: string; location: string | null; employmentType: string };
  /** The header's meaning once all the section's jobs were read together (interpretEntrySection). */
  reading?: JobReading;
  /** Which header part is the title and which the employer was a close call. */
  titleEmployerUnsure?: boolean;
}

/** "Stack: React, Go" / "Built with: …" lines carry metadata rather than narrative. */
export const META_LINE_RE =
  /^(tech(?:nologies)?|tech stack|stack|tools|tooling|built with|skills|environment|keywords|languages & tools|made with)\s*[:\-–—]\s*(.+)$/i;
export const LINK_LINE_RE = /^(links?|repo(?:sitory)?|source|source code|code|demo|live|live demo|website|url|site|app)\s*[:\-–—]\s*(.+)$/i;

export function toEntryLine(line: SourceLine): EntryLine {
  return { text: line.text, links: line.links, line: line.number, strong: line.strong, raw: line.raw, ...(line.last ? { last: line.last } : {}) };
}

/** Narrative sentences rather than title-like fragments. */
export function isProse(text: string): boolean {
  const words = wordCount(text);
  return (/[.!?]$/.test(text) && words > 8) || words > 18 || (text.length > 120 && !hasAnyDate(text));
}

const INNER_SENTENCE = /(?<!\b(?:corp|dept|univ|blvd|assn|assoc|bros|natl|elem))(?<=\p{Ll}{3})[.!?]\s+\p{Lu}/iu;
const COLUMN_LABEL = /^(?:dates?|years?|when|company|employer|where|place|location|title|job title|position|job|role|what)$/i;
const CONNECTOR = /^(?:a|an|and|at|by|de|del|for|in|la|of|on|the|to|with)$/;

/** "Milked 200 cows. Fed calves" and "Picked apples.", but not "Bank of America." or "Kroger Co.". */
export function readsAsSentence(text: string): boolean {
  return INNER_SENTENCE.test(text) || /[.!?]$/.test(text) && text.split(/\s+/).slice(1).some(word => /^\p{Ll}/u.test(word) && !CONNECTOR.test(word));
}

/** "Worked the register nights": more than a name, with or without a full stop. */
export const describesWork = (text: string) => /^\p{Ll}/u.test(text) || text.split(/\s+/).slice(1).some(word => /^\p{Ll}/u.test(word) && !CONNECTOR.test(word));

/** How a header that fits on one line divides its title from its employer, with a single date at its end. */
function oneLineStyle(text: string): string | null {
  const found = findDateRange(text);
  const first = found && /^\(?$/.test(text.slice(0, found.index));
  if (!found || !first && (!/^\s*\)?$/.test(text.slice(found.index + found.text.length)) || !/^\p{Lu}/u.test(text))) return null;
  const rest = removeDateText(text, found).replace(/^[\s,|)–—-]+|[\s,|(–—-]+$/g, "");
  const divider = /\s*\||\s+[-–—]\s+|\s(?:at|for|@)\s|,\s/i.exec(rest);
  return divider && wordCount(rest) <= 14 ? (first ? "date " : "") + divider[0].trim().toLowerCase() + (text.endsWith(")") ? ")" : "") : null;
}

/** Whether a header line is only its date, or ends with it, and in brackets or not. */
function datePlace(text: string): string | null {
  const found = findDateRange(text);
  if (!found || !/^\s*\)?$/.test(text.slice(found.index + found.text.length))) return null;
  const before = text.slice(0, found.index).trim();
  return (before.replace("(", "") ? "end" : "alone") + (before.endsWith("(") ? " ()" : "");
}

/** "Box maker, Alder Foods" below a job written "Trimmer, Bixby Packing, 2019 - 2023": the same line without its dates. */
function sameLineUndated(above: string, text: string): boolean {
  const style = oneLineStyle(above)?.replace(/^date |\)$/g, "").trim();
  const divider = style && !hasAnyDate(text) ? /\s*\||\s+[-–—]\s+|\s(?:at|for|@)\s|,\s/i.exec(text) : null;
  if (!divider || divider[0].trim().toLowerCase() !== style) return false;
  const last = text.slice(divider.index + divider[0].length).split(/\s*\|\s*/).at(-1)!.trim();
  const first = text.slice(0, divider.index).trim();
  return /^\p{Lu}/u.test(last) && namesJob(first, last);
}

/** The cells of a line set in columns, without the one that holds its dates. */
function namedCells(line: Pick<EntryLine, "raw" | "text">): string[] {
  const cells = (line.raw ?? "").trim().split(/ {3,}|\t+/);
  return cells.length < 2 ? [] : cells.filter(cell => !hasAnyDate(cell));
}

/** "Snow Shoveler    Alpine Roof Crew" below a job written "Lift Operator    Powder Resort    2023 - Present": the same row without its dates. */
function sameRowUndated(above: EntryLine, line: SourceLine): boolean {
  const cells = namedCells(line);
  return cells.length >= 2 && !hasAnyDate(line.text) && !line.links.length && cells.length === namedCells(above).length &&
    cells.every(cell => /^\p{Lu}/u.test(cell) && !/[\d.!?:]/.test(cell) && wordCount(cell) <= 6 && !describesWork(cell)) &&
    (namesJob(cells[0]!, cells[1]!) || endsLikeTitle(cells[0]!) || endsLikeTitle(cells[1]!));
}

/** How many lines from here on are whole sentences set in by the same little space, one to a line, with nothing signed below them. */
function indentedSentences(lines: readonly SourceLine[], from: number, margin: number): number {
  const { indent } = lines[from]!;
  let end = from;
  while (indent > margin && lines[end]?.kind === "text" && lines[end]!.indent === indent) {
    const { text } = lines[end]!;
    if (!/^\p{Lu}.*[\p{Ll}\d)%][.!]$/u.test(text) || wordCount(text) < 4 || !describesWork(text) || INNER_SENTENCE.test(text) || hasDateRange(text)) return 0;
    end++;
  }
  return lines.slice(end).find(isContentLine)?.kind === "bullet" ? 0 : end - from;
}

/** What a header line is made of, in order: "L|D" for "Salem, OR | 2019 - 2021", "at" for "Usher at Orpheum Hall". */
function lineShape(text: string): string {
  const dates = findDateRange(text);
  const parts = dates ? splitParts(removeDateText(text, dates).replace(/^[\s,|(–—-]+|[\s,|(–—-]+$/g, "")) : splitParts(text);
  const shape = parts.map(part => isLocationLike(part) ? "L" : /\s(?:at|@)\s/.test(part) ? "at" : /,\s/.test(part) ? "list" : "X").join("|");
  return dates ? (dates.index === 0 ? "D|" + shape : shape + "|D") : shape;
}

function isUrlOnly(line: SourceLine): boolean {
  if (!line.links.length) return false;
  let remainder = line.text;
  for (const link of line.links) remainder = remainder.replace(link.label, "").replace(link.url, "");
  for (const url of extractBareUrls(remainder)) remainder = remainder.replace(url, "");
  return remainder.replace(/[\s|•·,;:()[\]\-–—]/g, "").length <= 3;
}

const TITLED_TEXT_RE = /^(.{2,48}?)\s+(?:—|–|-|:)\s+\S/;

/** "- **Nebula** — …" or "- Nebula — …": a bullet that names something before describing it. */
function isTitledBullet(line: SourceLine): boolean {
  if (/^\s*(?:[-*+•]|\d{1,2}[.)])\s+(?:\*\*|__)/.test(line.raw)) return true;
  const match = TITLED_TEXT_RE.exec(line.text);
  return Boolean(match && wordCount(match[1] ?? "") <= 5);
}

/** Hard-wrapped bullet text: the next physical line is indented or starts lowercase. */
function isContinuation(line: SourceLine): boolean {
  return line.indent >= 2 || /^[a-z(&%$0-9]/.test(line.text);
}

function nextContentLine(lines: readonly SourceLine[], index: number): SourceLine | null {
  for (let cursor = index + 1; cursor < lines.length; cursor++) {
    const candidate = lines[cursor];
    if (candidate && isContentLine(candidate)) return candidate;
  }
  return null;
}

const TITLE_AT_EMPLOYER_RE = /^(.+?)\s+(?:at|@)\s+(\S.*)$/i;

/** Whether two lines name the same employer, allowing a location after either one but not more of a name. */
function sameEmployer(first: string, second: string): boolean {
  const [short, long] = [first, second].map((name) => name.trim().toLowerCase()).toSorted((a, b) => a.length - b.length) as [string, string];
  if (!short || !long.startsWith(short)) return false;
  // Keep the original case, because a two-letter region must be capitals.
  const rest = (first.trim().length > second.trim().length ? first : second).trim().slice(short.length);
  return !rest || (/^\s*[,|(–—-]/.test(rest) && isEmployerLocationLike(rest.replace(/^[\s,|(–—-]+|[\s,|)]+$/g, "")));
}

/** The employer in a dated line that already names both: "Baker at Hill Bakery | 2016 - 2019". */
function wholeHeaderEmployer(text: string): string | null {
  const match = hasDateRange(text) ? TITLE_AT_EMPLOYER_RE.exec(text) : null;
  if (!match || !roleScore(match[1]!)) return null;
  const dates = findDateRange(match[2]!);
  return (dates ? removeDateText(match[2]!, dates) : match[2]!).replace(/[\s,|(–—-]+$/, "");
}

/** Whether the line is a name with its date range set apart from it in a column on the right. */
export function datedColumn(line: Pick<EntryLine, "raw" | "text">): boolean {
  const match = /^\s*(\p{Lu}.*?)(?: {3,}|\t+)(\S.*)$/u.exec(line.raw ?? "");
  const dates = match && hasDateRange(match[2]!) && !hasAnyDate(match[1]!) && !isProse(match[1]!) ? findDateRange(match[2]!) : null;
  return dates !== null && dates.text.length >= match![2]!.replace(/^\(|\)?\s*$/g, "").length;
}

/** Physical columns for an indented role followed by its own date range. */
export function datedRoleColumn(line: Pick<EntryLine, "raw"> | undefined): number | null {
  const raw = line?.raw;
  if (!raw) return null;
  const match = /^(\s{2,})(\S.*?)\s{3,}(\S.*)$/.exec(raw);
  if (!match || !findDateRange(match[3]!) || findDateRange(match[2]!) ||
      /[,|]|\s(?:at|@)\s|\s[-–—]\s/.test(match[2]!)) return null;
  return match[1]!.length;
}

function appendText(target: EntryLine, line: SourceLine) {
  target.text = `${target.text} ${line.text}`.trim();
  target.links = [...target.links, ...line.links];
  target.last = line.last ?? line.number;
}

/**
 * Groups a section's lines into entries. Rules, in priority order:
 * 1. Markdown sub-headings (and top-level bullets that own nested bullets) always open an entry.
 * 2. Metadata lines ("Stack: …", bare URLs) attach to the current entry's body.
 * 3. After an entry has content, a non-prose line starts the next entry.
 * 4. A second date range inside a header means a new entry ("Engineer, Beta (2018–2020)").
 * 5. Otherwise short lines extend the header (company line, role line, date line), prose goes to the body.
 */
type CompleteWorkHeader = { acceptsField: (text: string) => boolean };
export function groupEntries(lines: readonly SourceLine[], mode?: "experience" | "projects" | "education",
  inspectWorkHeader?: (entry: RawEntry) => CompleteWorkHeader | null): RawEntry[] {
  const entries: RawEntry[] = [];
  let current: RawEntry | null = null;
  let currentHeadingLevel: number | null = null;
  let gap = false;
  /** Indentation of the current entry's first line: its siblings start in the same column. */
  let entryIndent = 0;
  /** True while bullets without a printed marker are being collected. */
  let glyphlessRun = false;

  /** The first line below a run of duties that lost their signs and kept their indent. */
  let signlessEnd = 0;

  /** True when the active entry's title came from a top-level bullet ("- **Nebula** — …"). */
  let startedByBullet = false;
  // Only preserve a role column once a physical employer/role pair establishes it.
  let sharedRoleIndent: number | null = null;
  const ownerColumn = (entry: RawEntry | null): number | null => {
    if (entry?.header.length === 2) {
      const [owner, role] = entry.header;
      if (owner?.raw !== undefined && owner.raw === owner.raw.trim() &&
          !findDateRange(owner.text) && !isLocationLike(owner.text)) return datedRoleColumn(role);
    }
    return entry?.header.length === 1 && datedRoleColumn(entry.header[0]) === sharedRoleIndent
      ? sharedRoleIndent : null;
  };
  const start = (line: SourceLine): RawEntry => {
    const previousIndent = ownerColumn(current);
    sharedRoleIndent = previousIndent !== null && datedRoleColumn(line) === previousIndent ? previousIndent : null;
    const entry: RawEntry = { header: [toEntryLine(line)], body: [], bullets: [], line: line.number };
    entries.push(entry);
    current = entry;
    entryIndent = line.indent;
    glyphlessRun = false;
    currentHeadingLevel = line.kind === "heading" ? line.level : null;
    startedByBullet = line.kind === "bullet";
    return entry;
  };
  const ensure = (line: SourceLine): RawEntry => {
    if (current) return current;
    const entry: RawEntry = { header: [], body: [], bullets: [], line: line.number };
    entries.push(entry);
    current = entry;
    currentHeadingLevel = null;
    return entry;
  };
  const hasContent = (entry: RawEntry) => entry.body.length > 0 || entry.bullets.length > 0;
  const headerHasDate = (entry: RawEntry) => entry.header.some((header) => hasAnyDate(header.text) ||
    mode === "experience" && splitNoDatesNote(header.text) !== null);
  // Only re-evaluate when the actual header changes. The interpreter, rather
  // than a second list of title/prose shapes, confirms which fields it has.
  let checkedEntry: RawEntry | null = null;
  let checkedLength = -1;
  let checkedWork: CompleteWorkHeader | null = null;
  function completeWork(entry: RawEntry): CompleteWorkHeader | null {
    if (entry !== checkedEntry || entry.header.length !== checkedLength) {
      checkedEntry = entry;
      checkedLength = entry.header.length;
      checkedWork = inspectWorkHeader?.(entry) ?? null;
    }
    return checkedWork;
  }
  /** Where the previous content line was placed; continuation lines follow it there. */
  let placement: "header" | "body" | "meta" | "bullet" | null = null;
  /** The current entry, while it is a job known to be complete in one or two lines with no dates. */
  let undatedJob: RawEntry | null = null;
  let undatedLines = 2;
  /** What was written above a row of columns, added to its job once the job is read. */
  const remarks = new Map<RawEntry, EntryLine>();
  /** A date range, or in a job list what stands in for one: a note that there is none, or one year where the job above has its own. */
  const opensDated = (text: string, line?: SourceLine): boolean => {
    if (hasDateRange(text)) return true;
    if (mode !== "experience" || !hasAnyDate(text) && splitNoDatesNote(text) === null) return false;
    if (splitNoDatesNote(text) !== null) return true;
    const above = current as RawEntry | null;
    if (above?.header.length !== 1) return false;
    const style = oneLineStyle(text);
    if (style !== null && oneLineStyle(above.header[0]!.text) === style) return true;
    // The same columns, with the date in the same one.
    const columns = line && !readsAsSentence(text) ? columnText(line) : text, job = columnText({ ...above.header[0]! });
    return columns !== text && job !== above.header[0]!.text && columns.split("|").length === job.split("|").length && oneLineStyle(columns) !== null && oneLineStyle(columns) === oneLineStyle(job);
  };

  /** Whether the lines from `from` stack up like the header of the job above, with their date in the same place. */
  const repeatsStack = (from: number): boolean => {
    const above = current as RawEntry | null;
    if (mode !== "experience" || !above || above.header.length < 2) return false;
    const dated = above.header.findIndex(header => findDateRange(header.text) !== null);
    const place = dated < 0 ? null : datePlace(above.header[dated]!.text);
    if (!place) return false;
    for (let offset = 0; offset < above.header.length; offset++) {
      const candidate = lines[from + offset];
      if (!candidate || !isContentLine(candidate) || candidate.kind !== "text" || wordCount(candidate.text) > 10 ||
          readsAsSentence(candidate.text) || !/^[(\p{Lu}\d]/u.test(candidate.text) ||
          (offset === dated ? datePlace(candidate.text) !== place : hasAnyDate(candidate.text))) return false;
    }
    return true;
  };

  /** The same for a header of two lines whose words settle nothing: "Usher at Orpheum Hall" over "Salem, OR | 2019 - 2021", twice. */
  const repeatsShape = (from: number): boolean => {
    const above = (current as RawEntry | null)?.header, pair = lines.slice(from, from + 2);
    return mode === "experience" && above?.length === 2 && pair.length === 2 && pair.every(other => other.kind === "text" && wordCount(other.text) <= 10) &&
      !hasAnyDate(pair[0]!.text) && hasDateRange(pair[1]!.text) && /^\p{Lu}/u.test(pair[0]!.text) && !describesWork(pair[0]!.text) && !readsAsSentence(pair[0]!.text) &&
      /at|list|\|/.test(lineShape(pair[0]!.text)) && /L/.test(lineShape(pair[1]!.text)) && pair.every((other, i) => lineShape(other.text) === lineShape(above[i]!.text));
  };

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (!line) continue;
    if (!isContentLine(line)) {
      gap = true;
      continue;
    }
    const active = current as RawEntry | null;
    if (line.aside === "name" && active) {
      active.body.push(toEntryLine(line));
      active.titleEmployerUnsure = true;
      placement = "body";
      gap = false;
      continue;
    }
    const activeUndated = active !== null && active === (undatedJob as RawEntry | null);

    if (line.kind === "heading") {
      if (active && !hasContent(active) && currentHeadingLevel !== null && line.level > currentHeadingLevel) {
        active.header.push(toEntryLine(line));
      } else {
        start(line);
      }
      placement = "header";
    } else if (line.kind === "bullet") {
      const next = nextContentLine(lines, index);
      const ownsNested = line.level === 0 && next?.kind === "bullet" && next.level > line.level;
      // A top-level bullet following a bullet-titled entry is that entry's sibling, not its highlight.
      const siblingOfBulletEntry = line.level === 0 && startedByBullet;
      if ((ownsNested || siblingOfBulletEntry) && (!isProse(line.text) || isTitledBullet(line))) {
        start(line);
        placement = "header";
      } else {
        ensure(line).bullets.push(toEntryLine(line));
        placement = "bullet";
        glyphlessRun = false;
      }
    } else {
      const text = line.text;
      const meta = META_LINE_RE.test(text) || LINK_LINE_RE.test(text) || isUrlOnly(line);
      const entryLabel = !!active && headerHasDate(active) && (
        mode === "experience" && line.style !== null && line.text.endsWith(":") && !hasDateRange(text) &&
        classifySectionTitle(text, { allowKeywords: true })?.kind === "experience" &&
        !hasDateRange(nextContentLine(lines, index)?.text ?? "") ||
        mode === "experience" && !gap &&
        isPortfolioExtraSectionTitle(text)
      );
      const lastBullet = active?.bullets.at(-1);
      const lastBody = active?.body.at(-1);
      const sentence = (/[.!?]$/.test(text) || readsAsSentence(text)) && !hasDateRange(text);
      // Glyphless Word/PDF bullets: after a dated header, recognize runs
      // of action sentences. Indented lowercase lines remain continuations.
      const actionStart = /^(?:Led|Built|Ran|Wrote|Made|Grew|Drove|Oversaw|Taught|Kept|Took|Won|[A-Z][a-z]+(?:ed|ing))\b/;
      const action = (value: string) => actionStart.test(value)
        && wordCount(value) >= 6 && !hasDateRange(value);
      const anotherAction = () => {
        for (let i = index + 1; i < lines.length && i <= index + 3; i++) {
          const next = lines[i]!;
          if (!isContentLine(next) || next.kind !== "text" || hasDateRange(next.text)) break;
          if (action(next.text)) return true;
          if (!isContinuation(next)) break;
        }
        return false;
      };
      const next = nextContentLine(lines, index);
      // Flush below the text above and set off from the text below: the end of a job, not the top of the next.
      const closesJob = mode === "experience" && !gap && next !== null && describesWork(text) && !opensDated(text, line) &&
        (next.number > line.number + 1 || repeatsStack(index + 1) && !repeatsStack(index) ||
          // The next line is a whole header, written like the one-line header of this job.
          active?.header.length === 1 && oneLineStyle(next.text) !== null && oneLineStyle(next.text) === oneLineStyle(active.header[0]!.text));
      const nextDatedHeader = next?.kind === "text" && !closesJob && opensDated(next.text, next);
      const organization = /\b(?:inc|llc|ltd|limited|corp|corporation|company|co|group|hospital|schools?|university|college|logistics|services|systems|solutions|partners|agency|bank|clinic)\.?(?=\s*(?:$|[,|]))/i;
      // A wrapped line can end in an organization word ("billing systems") or sit just above
      // the next dated job. Headers start a new column-aligned line, and not in lowercase.
      // A same-column title with its own date is a promotion, even when a
      // bullet immediately precedes it. A different/deeper column or ordinary
      // dated narrative remains a continuation.
      const roleColumn = datedRoleColumn(line);
      const dates = roleColumn !== null ? findDateRange(text) : null;
      const sameOwnerRole = mode === "experience" && !!active && roleColumn !== null &&
        roleColumn === ownerColumn(active) && dates !== null && /^[A-Z]/.test(text) &&
        roleScore(removeDateText(text, dates)) > 0 && !isProse(removeDateText(text, dates));
      const wrapped = !sameOwnerRole && !(mode === "experience" && datedColumn(line)) && !gap && (placement === "bullet" || placement === "body") &&
        (/^[a-z(&%$]/.test(text) && !(text.startsWith("(") && opensDated(text, line)) || line.indent > entryIndent);
      // "Baker at Hill Bakery | 2016 - 2019" is a whole header, so an undated line flush below a bullet
      // and above it can only be that bullet's wrapped text, unless it is the same employer's own line.
      const nextEmployer = !gap && placement === "bullet" && !hasAnyDate(text) ? wholeHeaderEmployer(next?.text ?? "") : null;
      const aboveWholeHeader = nextEmployer !== null && !sameEmployer(nextEmployer, text);
      const headerEvidence = !wrapped && !aboveWholeHeader && (opensDated(text, line) || Boolean(nextDatedHeader) ||
        (!sentence && (organization.test(text) || /[,|]\s*[^,|]+,\s*[A-Z]{2}\s*$/.test(text))));
      const glyphless = mode === "experience" && !!active && headerHasDate(active) && !gap &&
        !meta && !headerEvidence && action(text) && (line.indent >= 2 || placement === "bullet" || anotherAction());

      if (mode === "experience" && active && !gap && placement === "header" && headerHasDate(active) && !hasContent(active)) {
        const run = indentedSentences(lines, index, entryIndent);
        if (run >= 2) signlessEnd = index + run;
      }

      const lead = active?.header[0];
      if (!active) {
        start(line);
        placement = "header";
      } else if (mode === "experience" && lead && active.header.length === 1 && !hasContent(active) && !headerHasDate(active) &&
          columnText(line).split("|").length > 2 && columnText(line) !== text) {
        // A row of columns names its own title and employer, so the line above it is a remark or the column labels.
        entries.pop();
        const row = start(line);
        const cells = (lead.raw ?? lead.text).trim().split(/ {2,}|\s*[|/]\s*/);
        if (!(cells.length > 1 && cells.some(cell => COLUMN_LABEL.test(cell)) && cells.every(cell => wordCount(cell) <= 2))) remarks.set(row, lead);
        placement = "header";
      } else if (entryLabel) {
        active.body.push(toEntryLine(line));
        placement = "body";
      } else if (mode === "experience" && !gap && placement === "body" && lastBody &&
          isPortfolioExtraSectionTitle(lastBody.text) && !hasAnyDate(text) &&
          /^[A-Z][a-z]+(?:ed|ing)\b/.test(text) && nextDatedHeader &&
          /[,|]/.test(next!.text) && roleScore(next!.text.split(/[,|]/, 1)[0]!) > 0) {
        // Keep an ambiguous activity description with its label, rather than
        // using it as the title of a following complete, dated job header.
        active.body.push(toEntryLine(line));
        placement = "body";
      } else if (meta) {
        active.body.push(toEntryLine(line));
        placement = "meta";
      } else if (mode === "experience" && hasContent(active) && headerEvidence &&
          (opensDated(text, line) || nextDatedHeader) && !sentence) {
        start(line);
        placement = "header";
      } else if (glyphless || index < signlessEnd || (glyphlessRun && !gap && placement === "bullet" && sentence && !isContinuation(line))) {
        active.bullets.push(toEntryLine(line));
        placement = "bullet";
        glyphlessRun = true;
      } else if (!gap && placement === "bullet" && lastBullet && (isContinuation(line) || aboveWholeHeader) &&
          !(mode === "experience" && headerEvidence)) {
        appendText(lastBullet, line);
      } else if (!gap && placement === "body" && lastBody && (isContinuation(line) || sentence) && !repeatsStack(index)) {
        if (isContinuation(line)) appendText(lastBody, line);
        else active.body.push(toEntryLine(line));
      } else if (mode === "experience" && hasContent(active) && text.includes("|") && !sentence &&
          hasDateRange(nextContentLine(lines, index)?.text ?? "")) {
        // A long title | employer header is still a header when followed by
        // its own explicit range, not narrative for the preceding job.
        start(line);
        placement = "header";
      } else if (mode === "experience" && placement !== "bullet" &&
          (activeUndated ? active.header.length >= undatedLines : headerHasDate(active) && completeWork(active))) {
        const work = activeUndated ? { acceptsField: isLocationLike } : completeWork(active)!;
        // A genuine new entry still starts at its own range or a title /
        // employer pair with independent date evidence. A gap on its own is
        // not proof that a short description is another job.
        const afterNext = next ? nextContentLine(lines, lines.indexOf(next)) : null;
        const upcomingDatedPair = !sentence && !closesJob && next?.kind === "text" &&
          afterNext?.kind === "text" && hasDateRange(afterNext.text) &&
          !hasDateRange(next.text) && (roleScore(text) > 0 || roleScore(next.text) > 0 || namesJob(text, next.text));
        const nextRange = nextDatedHeader ? findDateRange(next!.text) : null;
        const nextOwnDate = nextRange && !sentence &&
          (!wholeHeaderEmployer(next!.text) && (roleScore(text) > 0 || organization.test(text) ||
            !removeDateText(next!.text, nextRange).trim()));
        const undatedEmployerPair = gap && line.style === "caps" && next?.kind === "text" &&
          roleScore(next.text) > 0 && afterNext?.kind === "bullet";
        // Title and employer on two lines like the job above, but nobody wrote the dates: something about
        // the job has to follow, or nothing at all.
        const beforeDate = active.header.findIndex(header => hasAnyDate(header.text));
        const nextDate = next ? findDateRange(next.text) : null;
        const undatedStack = gap && !sentence && (beforeDate >= 0 && active.header.length > 1 || activeUndated) && next?.kind === "text" && next.number === line.number + 1 &&
          namesJob(text, nextDate ? removeDateText(next.text, nextDate) : next.text) && (!afterNext || afterNext.number > next.number + 1 || afterNext.kind === "bullet" ||
            isProse(afterNext.text) || describesWork(afterNext.text) || isLocationLike(afterNext.text));
        const undatedLine = gap && !sentence && active.header.length === 1 && next !== null && next.number === line.number + 1 &&
          !hasAnyDate(next.text) && sameLineUndated(active.header[0]!.text, text);
        const undatedRow = gap && active.header.length === 1 && hasContent(active) && next !== null && next.number === line.number + 1 &&
          !hasAnyDate(next.text) && describesWork(next.text) && sameRowUndated(active.header[0]!, line);
        const explicitHeader = !sentence && !isProse(text) && roleScore(text) > 0 &&
          (gap || /[,|]|\s(?:at|@)\s/.test(text));
        // A separated employer may have an intervening store/location or
        // short organization description before the role and its own dates.
        // Require nearby date evidence before any bullet, not a title word.
        let nearbyNewDate = false;
        if (gap && !sentence && !isProse(text)) {
          let seen = 0;
          for (let cursor = index + 1; cursor < lines.length && seen < 3; cursor++) {
            const candidate = lines[cursor]!;
            if (!isContentLine(candidate)) continue;
            if (candidate.kind === "bullet") break;
            seen++;
            if (hasDateRange(candidate.text)) { nearbyNewDate = true; break; }
          }
        }
        if ((!sentence && opensDated(text, line)) || repeatsStack(index) || repeatsShape(index) || undatedLine || undatedRow || upcomingDatedPair || nextOwnDate || undatedEmployerPair || undatedStack || explicitHeader || nearbyNewDate) {
          start(line);
          if (undatedRow || (undatedStack || undatedLine) && !nextOwnDate && !upcomingDatedPair && !nearbyNewDate) {
            undatedJob = current;
            undatedLines = undatedLine || undatedRow ? 1 : 2;
          }
          placement = "header";
        } else if (placement === "header" && work.acceptsField(text)) {
          active.header.push(toEntryLine(line));
          placement = "header";
        } else {
          // The title, employer and date range are already accounted for.
          // Retain every remaining line as description, regardless of length,
          // punctuation or whether it begins with a verb.
          active.body.push(toEntryLine(line));
          placement = "body";
        }
      } else if (hasContent(active)) {
        if ((isProse(text) || (sentence && placement !== "bullet")) && !hasDateRange(text)) {
          active.body.push(toEntryLine(line));
          placement = "body";
        } else {
          start(line);
          placement = "header";
        }
      } else if (hasAnyDate(text) && headerHasDate(active) || repeatsShape(index)) {
        start(line);
        placement = "header";
      } else if (isProse(text) || mode === "experience" && headerHasDate(active) && readsAsSentence(text)) {
        active.body.push(toEntryLine(line));
        placement = "body";
      } else if (mode === "education" && active.header.length <= 2 && headerHasDate(active) && next !== null && !hasAnyDate(text) && looksLikeInstitution(text) &&
          active.header.some(header => looksLikeInstitution(header.text)) && (hasAnyDate(next.text) || isDegree(next.text))) {
        // "Oak College / Certificate, 2015 / Pine High School / Diploma, 2010": the next school.
        start(line);
        placement = "header";
      } else if (gap && headerHasDate(active)) {
        // Word paragraph spacing can insert a blank between a title with
        // its right-aligned dates and the employer line. Require the
        // undated organization to be followed by the entry's bullet body,
        // and no independent employer evidence on the dated title.
        const first = active.header.length === 1 ? active.header[0] : undefined;
        const range = first ? findDateRange(first.text) : null;
        const title = first && range ? removeDateText(first.text, range) : "";
        const splitTitleEmployer = mode === "experience" && first && range &&
          range.index + range.text.length === first.text.length && roleScore(title) > 0 &&
          !organization.test(title) && !/[,|]|\s(?:at|@)\s|\s[-–—]\s/.test(title) &&
          (organization.test(text) || /\b(?:office|cent(?:er|re)|studio|labs?)$/i.test(text)) &&
          !roleScore(text) && !isLocationLike(text) && next?.kind === "bullet";
        if (splitTitleEmployer) active.header.push(toEntryLine(line));
        else start(line);
        placement = "header";
      } else if (active.header.filter(header => !(mode === "experience" && isStreetAddress(header.text))).length < 4) {
        active.header.push(toEntryLine(line));
        placement = "header";
      } else {
        active.body.push(toEntryLine(line));
        placement = "body";
      }
    }
    if (line.unsure && current) (current as RawEntry).titleEmployerUnsure = true;
    gap = false;
  }

  for (const [entry, remark] of remarks) entry.body.unshift(remark);
  return entries.filter((entry) => entry.header.length || entry.body.length || entry.bullets.length);
}

const NAME_DESCRIPTION_RE = /^(.{2,60}?)\s*(?::|—|–|\s-\s|\|)\s*(.{8,})$/;

function entryFromBullet(bullet: EntryLine, splitName: boolean): RawEntry {
  if (splitName) {
    const match = NAME_DESCRIPTION_RE.exec(bullet.text);
    if (match && wordCount(match[1] ?? "") <= 7) {
      return {
        header: [{ ...bullet, text: (match[1] ?? "").trim() }],
        body: [{ ...bullet, text: (match[2] ?? "").trim() }],
        bullets: [],
        line: bullet.line,
      };
    }
  }
  return { header: [bullet], body: [], bullets: [], line: bullet.line };
}

/**
 * Sections written as flat bullet lists ("- Engineer, Acme (2019–2021)" or "- **Nebula**: a CRDT editor")
 * are exploded so that every bullet becomes its own entry.
 */
export function explodeBulletEntries(entries: RawEntry[], mode: "experience" | "projects" | "education"): RawEntry[] {
  const result: RawEntry[] = [];
  for (const entry of entries) {
    if (entry.header.length > 0 || entry.bullets.length === 0) {
      result.push(entry);
      continue;
    }
    const bullets = entry.bullets;
    if (mode === "experience") {
      const dated = bullets.filter((bullet) => hasDateRange(bullet.text)).length;
      if (dated / bullets.length < 0.5) {
        result.push(entry);
        continue;
      }
      let owner: RawEntry | null = null;
      for (const bullet of bullets) {
        if (hasDateRange(bullet.text) || !owner) {
          owner = entryFromBullet(bullet, false);
          result.push(owner);
        } else {
          owner.bullets.push(bullet);
        }
      }
      continue;
    }
    if (mode === "projects") {
      const named = bullets.filter((bullet) => bullet.strong || NAME_DESCRIPTION_RE.test(bullet.text)).length;
      if (named / bullets.length < 0.5) {
        result.push(entry);
        continue;
      }
      for (const bullet of bullets) result.push(entryFromBullet(bullet, true));
      continue;
    }
    for (const bullet of bullets) result.push(entryFromBullet(bullet, false));
  }
  return result;
}

/**
 * Flattens a section into single-line items (for certifications, awards, languages, custom sections),
 * merging hard-wrapped continuation lines back into the item they belong to.
 */
export function sectionItems(lines: readonly SourceLine[], startsNewItem?: (line: SourceLine) => boolean): EntryLine[] {
  const items: EntryLine[] = [];
  let previous: SourceLine | null = null;
  let gap = false;
  for (const line of lines) {
    if (!isContentLine(line)) {
      gap = true;
      continue;
    }
    const last = items.at(-1);
    if (last && !gap && previous && line.kind === "text" && isContinuation(line) && !startsNewItem?.(line)) {
      appendText(last, line);
    } else {
      items.push(toEntryLine(line));
    }
    gap = false;
    previous = line;
  }
  return items;
}
