import { EMAIL_RE, findPhone, isLocationLike } from "./contact";
import { findDateRange, hasAnyDate, hasDateRange } from "./dates";
import { datedColumn, describesWork, isProse } from "./entries";
import { kindOfLabel, namesCourse, namesDegree, saysItsKind } from "./headings";
import { looksLikeInstitution } from "./interpret";
import { listsSpokenLanguages } from "./languages";
import { content, isBlank, isBullet, LINKED, namesOn, NICKNAME, opensJobs, TITLE_IN_NAMES, type RepairedLine } from "./repair";
import { isReferenceHeading } from "./references";
import { classifySectionTitle, isPortfolioExtraSectionTitle, isShortCustomSectionTitle, type KnownSectionKind } from "./sections";
import { endsLikeTitle, roleScore } from "./roles";
import { splitList, wordCount } from "./text";

/**
 * Sections of a page's side column that copying dropped into the main text, whole ("Languages / Dutch" between two
 * bullets of a job) or row by row ("Experience | Skills" over "Cook, Copper Pot | Sauces"). Their lines are marked,
 * and `segment` makes sections of them; the main text is then read as if they had never been there.
 */

const SIDE_KINDS: ReadonlySet<string> = new Set<KnownSectionKind>(["skills", "languages", "certifications", "education", "awards", "contact"]);

/** Which section of a side column this line heads, when it is nothing but a heading. */
export function sideKind(written: string, small = false): KnownSectionKind | null {
  // "[SKILLS]", "4. SKILLS" and "--- SKILLS ---"
  const text = written.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  // "Diploma, 2018" is an item: a heading carries no year.
  if (text.length > 40 || hasAnyDate(written) || !small && !/^\p{Lu}/u.test(text) || /[,;|.]/.test(text) || roleScore(text)) return null;
  const match = classifySectionTitle(text);
  const kind = match?.kind ?? (saysItsKind(text) ? kindOfLabel(text) : null);
  // "Software" and "Recognition" are as often a trade or a name.
  if (!kind || !SIDE_KINDS.has(kind) || TITLE_IN_NAMES.test(text) && kind !== "contact" || match?.strength === "weak" && kind === "skills") return null;
  return kind;
}

/** "Community", "Volunteer" or "My hobbies": a section that is no list of the known kinds. Referees are left to references.ts. */
export function headsExtra(written: string): boolean {
  const text = written.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");
  return text.length <= 40 && /^\p{Lu}/u.test(text) && !/[,;|.]/.test(text) && !hasAnyDate(written) && !/^refer/i.test(text) &&
    (isPortfolioExtraSectionTitle(text) || isShortCustomSectionTitle(text) || !classifySectionTitle(text) && saysItsKind(text) && kindOfLabel(text) === null);
}

type SideKind = KnownSectionKind | "other" | "references";
export interface Columns {
  main: RepairedLine[];
  side: RepairedLine[];
  /** Referees listed in the side column. They stay together, so that leaving them out takes nothing else along. */
  referees: RepairedLine[];
}
const isContactData = (text: string) => EMAIL_RE.test(text) || findPhone(text) !== null || /^(?:https?:|www\.)|^\S+\.(?:com|org|net|io|dev)(?:\/\S*)?$/i.test(text);
const namesSchool = (text: string) => looksLikeInstitution(text) || namesDegree(text) || namesCourse(text) || /\bhigh school\b/i.test(text);

/** Whether a line could be an item of such a section. */
function fits(kind: SideKind, text: string): boolean {
  if (kind === "contact") return isContactData(text) || isLocationLike(text);
  if (kind === "references") return text !== "" && !isProse(text);
  if (!text || isContactData(text)) return false;
  if (kind === "skills") {
    const items = splitList(text.replace(/^[^:,]{2,40}:\s+/, ""));
    return !hasDateRange(text) && !isLocationLike(text) && !(items.length < 3 && /[.!?]$/.test(text) && describesWork(text)) && items.every(item => wordCount(item) <= 6);
  }
  if (isProse(text) || wordCount(text) > 16) return false;
  if (kind === "other") return true;
  if (kind === "education") return !hasDateRange(text) || namesSchool(text) || /^\W*$/.test(text.replace(findDateRange(text)!.text, ""));
  if (hasDateRange(text) || /[.!?]$/.test(text) && describesWork(text)) return false;
  return kind !== "languages" || listsSpokenLanguages([text]);
}

// --- Two columns on the same lines -------------------------------------------------------------------------

type Divider = "bar" | "gap";
const DIVIDERS: Record<Divider, RegExp> = { bar: /\s*\|\s*/g, gap: / {3,}/g };

/** A line divided at its last divider, and in how many cells its left part is. */
function lastCell(raw: string, divider: Divider): { left: string; cell: string; cells: number } | null {
  const line = raw.trimEnd();
  const found = [...line.matchAll(DIVIDERS[divider])];
  const last = found.at(-1);
  if (!last) return null;
  return { left: line.slice(0, last.index), cell: line.slice(last.index + last[0].length), cells: found.filter(match => match.index > 0).length + 1 };
}

const PERSON = /^\p{Lu}[\p{L}'’.-]*(?:\s+[\p{L}'’.-]+){1,4}$/u;

/**
 * Two columns copied row by row. The layout shows where a heading of a side column stands beside the owner's name or
 * another heading; "Program Manager | Education" is somebody's department. From there the last cell of each row
 * belongs to that column, until a row has none. Contact lines and job headers divide themselves in the same way,
 * so a cell has to suit the heading, and a job header has to have one cell more than the others. Where the side
 * column has nothing beside a line, its bar is still there.
 */
export function takeColumns(lines: RepairedLine[]): Columns {
  if (!lines.some(line => /\|| {3}/.test(line.raw))) return { main: lines, side: [], referees: [] };
  const main = [...lines];
  const side: RepairedLine[] = [], referees: RepairedLine[] = [];
  const first = lines.findIndex(line => !isBlank(line.raw));
  let seen: Divider | null = null;
  const isHeading = (text: string) => opensJobs(text) !== null || opensJobs(text.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")) !== null;
  const headsJobs = (text: string) => opensJobs(text.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "")) === true;
  const headingAt = (index: number, divider: Divider) => {
    const row = lastCell(lines[index]!.raw, divider);
    const left = content(row?.left ?? ""), kind = row && sideKind(row.cell, isHeading(left) && /^\p{Ll}/u.test(left));
    if (!kind || !row) return null;
    const alone = row.cells <= 2;
    // Beside the owner's email or phone, when the name has the line above to itself.
    const contact = divider === "bar" && index > first && index < first + 6 && kind !== "contact" && classifySectionTitle(row.cell)?.strength === "strong" && (EMAIL_RE.test(left) || findPhone(left) !== null);
    const beside = seen === divider || contact || alone && (index === first && PERSON.test(left.replace(NICKNAME, "").split(",")[0]!) || isHeading(left) ||
      divider === "gap" && (isBullet(left) || isProse(left)));
    return beside ? { ...row, kind: kind as SideKind } : null;
  };
  /** How many cells such a line of a job header has below the columns, where a line first has only one. */
  const usual = (from: number, divider: Divider) => {
    const dated = hasDateRange(lines[from]!.raw), end = lines.findIndex((line, i) => i > from && !isBlank(line.raw) && !lastCell(line.raw, divider));
    return end < 0 ? 1 : Math.max(1, ...lines.slice(end).filter((line, i, rest) => !isBullet(line.raw) && hasDateRange(line.raw) === dated &&
      (dated || [rest[i - 1], rest[i + 1]].some(other => other && !isBullet(other.raw) && hasDateRange(other.raw)))).map(line => lastCell(line.raw, divider)?.cells ?? 1));
  };

  for (let i = first; i >= 0 && i < lines.length; i++) {
    const divider = headingAt(i, "bar") ? "bar" : headingAt(i, "gap") ? "gap" : null;
    if (!divider) continue;
    let heading = headingAt(i, divider)!;
    const cells: { index: number; left: string; cell: string; aside: "heading" | "item" }[] = [{ index: i, left: heading.left, cell: heading.cell, aside: "heading" }];
    let skipped = 0, at = i + 1;
    let jobs = headsJobs(heading.left);
    const barred = (row: { left: string; cell: string }) => divider === "bar" && !row.left.trim() && !isBullet(row.cell) && !isProse(row.cell) && !opensJobs(row.cell);
    for (; at < lines.length && skipped < 3; at++) {
      const { raw } = lines[at]!;
      if (isBlank(raw)) {
        // Bars also divide contact lines and headers of their own, so there a gap ends a column that is not beside the jobs,
        // unless a section title with an item beside it follows: "Experience | Git".
        if (divider === "bar" && !jobs && cells.at(-1)!.aside === "item") {
          const next = lines.slice(at).find(line => !isBlank(line.raw)), row = next && lastCell(next.raw, divider);
          if (!row || row.cells > 2 || !isHeading(content(row.left)) || !fits(heading.kind, row.cell)) break;
        }
        skipped++;
        continue;
      }
      const row = lastCell(raw, divider);
      if (!row) break;
      if (divider === "bar" && !row.cell.trim()) { jobs ||= headsJobs(row.left); continue; }
      const kind = sideKind(row.cell) ?? (headsExtra(row.cell) ? "other" as const : isReferenceHeading(row.cell) ? "references" as const : null);
      if (kind) {
        heading = { ...row, kind };
        cells.push({ index: at, left: row.left, cell: row.cell, aside: "heading" });
      } else {
        const own = jobs && row.left.trim() && !isBullet(raw) && row.cells > 1 && row.cells <= usual(at, divider);
        if (own || !row.left.trim() && isBullet(row.cell) || !fits(heading.kind, row.cell) && !barred(row)) { skipped++; continue; }
        cells.push({ index: at, left: row.left, cell: row.cell, aside: "item" });
      }
      skipped = 0;
      jobs ||= headsJobs(row.left);
    }
    // A heading that nothing stands below proves nothing: "Education | Certifications" can head one list.
    while (cells.at(-1)?.aside === "heading" && !isReferenceHeading(cells.at(-1)!.cell)) cells.pop();
    if (!cells.length) continue;
    seen = divider;
    let hidden = false;
    for (const { index, left, cell, aside } of cells) {
      main[index] = { ...lines[index]!, raw: left };
      if (aside === "heading") hidden = isReferenceHeading(cell);
      if (hidden) referees.push({ ...lines[index]!, raw: cell });
      else side.push({ ...lines[index]!, raw: cell, aside });
    }
    i = cells.at(-1)!.index;
  }
  // The bars of a column with nothing in it, down to the end of the page.
  if (seen === "bar") for (let i = Math.min(...side.map(line => lines.findIndex(other => other.number === line.number))); i < main.length; i++) {
    const { raw } = main[i]!;
    if (/\|\s*$/.test(raw)) main[i] = { ...main[i]!, raw: raw.trimEnd().slice(0, -1).trimEnd() };
  }
  return { main, side, referees };
}

const FIRST_BAR = /^([^|]*)\|(.*)$/;
const headsSide = (text: string) => sideKind(text) !== null || headsExtra(text) || classifySectionTitle(text)?.strength === "strong" && classifySectionTitle(text)!.kind === "summary";

/**
 * The same with the side column on the left: "Abilities | Wren Quillfoyle" over "gold leaf | wren@example.com", and a
 * bare bar before each line that has nothing beside it. "Skills | Excel" is a label and "Cook | Copper Pot" a job, so
 * the page has to show both the owner's name, contact line or main heading beside a side heading, and the bare bars.
 */
export function takeLeftColumn(lines: RepairedLine[]): Columns {
  const none = { main: lines, side: [], referees: [] };
  const rows = lines.map(({ raw }) => { const match = FIRST_BAR.exec(raw); return match && { left: match[1]!.trim(), right: match[2]!.replace(/^ /, "").trimEnd() }; });
  const first = lines.findIndex(line => !isBlank(line.raw)), top = rows[first];
  const last = rows.findLastIndex(row => row?.left === "" && row.right.trim() !== "");
  if (!top || last < 0) return none;
  const name = top.right.split("|")[0]!.replace(NICKNAME, "").split(",")[0]!.trim();
  const isContact = (row: typeof top | null | undefined) => !!row && (EMAIL_RE.test(row.right) || findPhone(row.right) !== null);
  const named = headsSide(top.left) && PERSON.test(name) && opensJobs(name) === null && !roleScore(name) && rows.slice(first + 1, first + 8).some(isContact);
  const led = rows.filter(row => row?.left === "" && row.right.trim() && !row.right.trimEnd().endsWith("|")).length;
  const beside = led >= 3 && (top.left === "" || headsSide(top.left)) && rows.some(row => row && headsSide(row.left) && (isContact(row) || opensJobs(row.right.trim()) !== null));
  if (!named && !beside) return none;

  return dealLeft(lines, rows, first, (i, { left, right }, kind) =>
    // Below the last bare bar the rows can be the headers of jobs with bars of their own.
    i > last && (!fits(kind, left) || right.trim() !== "" && !isBullet(right) && (hasDateRange(lines[i]!.raw) || endsLikeTitle(left))),
  i => i > last);
}

interface Row { left: string; right: string }

/** Puts the left cells into the side column and the right ones into the main text, down to the line that ends the table. */
function dealLeft(lines: RepairedLine[], rows: readonly (Row | null)[], from: number, isOwn: (index: number, row: Row, kind: SideKind) => boolean, endsAt: (index: number) => boolean): Columns {
  const main = [...lines];
  const side: RepairedLine[] = [], referees: RepairedLine[] = [];
  let kind: SideKind | null = null;
  for (let i = from; i < lines.length; i++) {
    const row = rows[i];
    if (!row) { if (endsAt(i) && !isBlank(lines[i]!.raw)) break; continue; }
    const { left, right } = row;
    if (isReferenceHeading(left)) {
      kind = "references";
      referees.push({ ...lines[i]!, raw: left });
    } else if (headsSide(left)) {
      kind = sideKind(left) ?? "other";
      side.push({ ...lines[i]!, raw: left, aside: "heading" });
    } else if (left) {
      if (kind === null) continue;
      if (isOwn(i, row, kind)) break;
      if (kind === "references") referees.push({ ...lines[i]!, raw: left });
      else side.push({ ...lines[i]!, raw: left, aside: "item" });
    }
    main[i] = { ...lines[i]!, raw: right };
  }
  return side.length ? { main, side, referees } : { main: lines, side: [], referees: [] };
}

/** A line divided at its first divider. Tabs are four spaces here; the gap behind a bullet's sign divides nothing. */
function firstCell(raw: string, divider: Divider): Row | null {
  if (divider === "bar") {
    const at = raw.indexOf("|");
    return at < 0 ? null : { left: raw.slice(0, at).trim(), right: raw.slice(at + 1).replace(/^ /, "").trimEnd() };
  }
  if (isBlank(raw)) return null;
  const sign = /^ {0,2}[^\p{L}\p{N}\s] +(?=\S)/u.exec(raw)?.[0].length ?? 0;
  const at = raw.indexOf("   ", sign);
  return at < 0 ? null : { left: raw.slice(0, at).trim(), right: raw.slice(at).trim() };
}

/** Fewer rows than this can be a few aligned lines. */
const TABLE_ROWS = 5;

/**
 * A table of two cells below the name and contact lines, with the side column in the left one: "Skills | Employment"
 * over "Laminated doughs | August 2020 - Present". Tabs and bars also align dates, labels and job headers, so the whole
 * table has to show which cell is which: the left one begins with a side heading, holds what suits its headings and no
 * heading of the jobs; the right one has that heading, and dates and sentences or bullets below it. Either column can
 * be the longer one.
 */
export function takeLeftTable(lines: RepairedLine[]): Columns {
  for (const divider of ["bar", "gap"] as const) {
    if (!lines.some(({ raw }) => raw.includes(divider === "bar" ? "|" : "   "))) continue;
    const rows = lines.map(({ raw }) => firstCell(raw, divider)), bottom = lines.findLastIndex(({ raw }) => !isBlank(raw));
    for (let from = 0; from < lines.length; from++) {
      if (!rows[from]) continue;
      let end = from;
      while (end < lines.length && (rows[end] || isBlank(lines[end]!.raw))) end++;
      let start = from;
      while (start < end && !(rows[start] && (!rows[start]!.left || headsSide(rows[start]!.left)))) start++;
      // The end of the text is often trimmed, and the last divider with it.
      const above = rows[end - 1], rest = lines[end]?.raw ?? "";
      if (above?.left && !above.right && !isBullet(rest) && opensJobs(rest) === null && end === bottom) rows[end++] = { left: rest.trim(), right: "" };
      if (start < end) {
        const to = tableEnd(lines, rows, start, end);
        if (isLeftTable(rows.slice(start, to))) return dealLeft(lines, rows.map((row, i) => i < to ? row : null), start, () => false, i => i >= to);
      }
      from = end;
    }
  }
  return { main: lines, side: [], referees: [] };
}

/** Where the side column has run out, a filled left cell further down is the title in a job header with columns of its own. */
function tableEnd(lines: readonly RepairedLine[], rows: readonly (Row | null)[], start: number, end: number): number {
  const last = rows.findLastIndex((row, i) => i >= start && i < end && row?.left === "" && row.right !== "");
  if (last < 0) return end;
  const next = rows.findIndex((row, i) => i > last && i < end && row && row.left !== "");
  if (next < 0) return end;
  const { left, right } = rows[next]!;
  return !headsSide(left) && right !== "" && !isBullet(right) && (hasDateRange(lines[next]!.raw) || endsLikeTitle(left)) ? next : end;
}

function isLeftTable(cells: readonly (Row | null)[]): boolean {
  const rows = cells.filter(row => row !== null);
  if (rows.filter(row => row.left || row.right).length < TABLE_ROWS) return false;
  const jobs = rows.findIndex(row => opensJobs(row.right) === true);
  if (jobs < 0 || rows.some(row => opensJobs(row.left) === true)) return false;
  const below = rows.slice(jobs + 1).map(row => row.right);
  if (!below.some(hasDateRange) || !below.some(text => isBullet(text) || isProse(text))) return false;
  let kind: SideKind | "summary" | null = null, items = 0, suited = 0;
  for (const { left } of rows) {
    if (!left) continue;
    if (isReferenceHeading(left)) kind = "references";
    else if (headsSide(left)) kind = sideKind(left) ?? (classifySectionTitle(left)?.kind === "summary" ? "summary" : "other");
    else if (kind === null) return false;
    else {
      items++;
      if (kind === "summary" || fits(kind, left.replace(/^[^\p{L}\p{N}(]+/u, ""))) suited++;
    }
  }
  return items > 0 && suited >= items * 0.75;
}

// --- Whole sections between the lines of the jobs -----------------------------------------------------------

const signOf = (raw: string) => /^\s*(\S+)/.exec(raw)?.[1] ?? "";
const namedIn = (lines: readonly RepairedLine[]) => lines.reduce((sum, { raw }) => sum + namesOn(raw), 0);
const MOST_ITEMS = 8;
const RULE = /^\s*([-*_=~])(?:\s*\1){2,}\s*$/;

/**
 * A heading and its items straight below the text of a job, with the jobs going on below them: more bullets like the
 * ones above, or the header of the next job. A list that really ends the jobs has neither, and a label for part of a
 * job ("Achievements") has the job's own bullets below it.
 */
export function takeSections(lines: RepairedLine[]): { main: RepairedLine[]; side: RepairedLine[] } {
  const taken = new Map<number, "heading" | "item">();
  const blocks: { title: string; from: number; marks: [number, "heading" | "item"][] }[] = [];
  let jobs = true, sign: string | null = null, above = "", apart = false, start = 0;
  /** How many lines of a job's header stand above its dates. */
  let depth: number | null = null;
  for (let i = 0; i < lines.length; i++) {
    const { raw } = lines[i]!, text = content(raw);
    const block: ReturnType<typeof blockAt> = jobs && depth !== null && (above || apart) && !isBullet(raw) ? blockAt(i) : null;
    if (block) {
      blocks.push(block);
      i = block.marks.at(-1)![0];
      start = i + 1;
      continue;
    }
    if (!text || RULE.test(raw)) { if (!text) { apart ||= above !== ""; above = ""; } start = i + 1; continue; }
    apart = false;
    const opens = opensJobs(raw);
    if (opens !== null) {
      jobs = opens;
      sign = null; above = ""; depth = null; start = i + 1;
    } else if (isBullet(raw)) {
      sign = signOf(raw); above = text; start = i + 1;
    } else if (hasDateRange(raw)) {
      depth = Math.min(3, i - start); above = text; start = i + 1;
    } else if (above && /^\p{Ll}/u.test(text)) { above = text; start = i + 1; }
  }
  // The same heading in several jobs is a label that each of them has.
  for (const { title, marks } of blocks) if (blocks.filter(other => other.title === title).length === 1) for (const [index, aside] of marks) taken.set(index, aside);
  if (!taken.size) return { main: lines, side: [] };
  return { main: lines.filter((_, i) => !taken.has(i)), side: lines.flatMap((line, i) => taken.has(i) ? [{ ...line, aside: taken.get(i)! }] : []) };

  function blockAt(from: number) {
    let kind = sideKind(content(lines[from]!.raw));
    if (!kind || kind === "contact") return null;
    // "Equipment Used" behind a gap can label a list of the job itself.
    if (!above && !classifySectionTitle(content(lines[from]!.raw))) return null;
    const dealt = dealtAt(from, kind);
    if (dealt) return dealt;
    const marks: [number, "heading" | "item"][] = [[from, "heading"]];
    /** Whether the items since the last heading suit it. */
    const settled = () => {
      const items = marks.slice(marks.findLastIndex(([, aside]) => aside === "heading") + 1).map(([index]) => content(lines[index]!.raw));
      return items.length > 0 && (kind !== "education" || items.some(namesSchool) || items.some(item => findDateRange(item)));
    };
    const done = () => settled() ? { title: content(lines[from]!.raw).toLowerCase(), from, marks } : null;
    for (let i = from + 1; i < lines.length && marks.length <= MOST_ITEMS * 2; i++) {
      const { raw } = lines[i]!, text = content(raw);
      if (RULE.test(raw)) { marks.push([i, "item"]); continue; }
      if (isBullet(raw) && above && signOf(raw) === sign) return wordCount(text) >= 4 && describesWork(text.replace(/^\S+\s+/, "")) ? done() : null;
      if (!text) {
        const next = lines.findIndex((line, at) => at > i && !isBlank(line.raw));
        const end = next < 0 ? -1 : headerEnd(next);
        // Behind a gap the list may also have ended the jobs, so there the header has to name a trade and have duties.
        return end >= 0 && (above || showsJob(next, end)) ? done() : null;
      }
      const other = isBullet(raw) ? null : sideKind(text);
      if (other && other !== "contact") {
        if (!settled()) return null;
        kind = other;
        marks.push([i, "heading"]);
        continue;
      }
      if (opensJobs(raw) !== null) return null;
      if (!isBullet(raw) && marks.length > 1) {
        const end = headerEnd(i);
        if (end >= 0 && (above || showsJob(i, end))) return done();
      }
      const item = isBullet(raw) ? text.replace(/^\S+\s+/, "") : text;
      if (fits(kind, item) && !(LINKED.test(item.split(/\s/)[0]!) && /^\p{Ll}/u.test(item))) { marks.push([i, "item"]); continue; }
      // The rest of the sentence that the block was dropped into.
      return /^\p{Ll}/u.test(text) && !/[.!?]$/.test(above) ? done() : null;
    }
    return null;
  }

  /** A heading over more of the job's own bullets, and then the one line that it stands for: the two columns alternate. */
  function dealtAt(from: number, kind: KnownSectionKind) {
    if (!above || kind !== "education" && kind !== "languages") return null;
    let at = from + 1;
    while (lines[at] && (isBullet(lines[at]!.raw) ? signOf(lines[at]!.raw) === sign : at > from + 1 && /^\s*\p{Ll}/u.test(lines[at]!.raw))) {
      const duty = content(lines[at]!.raw).replace(/^\S+\s+/, "");
      if (isBullet(lines[at]!.raw) && (wordCount(duty) < 4 || !describesWork(duty) || namesSchool(duty))) return null;
      at++;
    }
    const item = content(lines[at]?.raw ?? "");
    if (at === from + 1 || !item || isBullet(lines[at]!.raw) || !(kind === "languages" ? listsSpokenLanguages([item]) : namesSchool(item) && hasAnyDate(item) && !hasDateRange(item) && !roleScore(item))) return null;
    return { title: content(lines[from]!.raw).toLowerCase(), from, marks: [[from, "heading"], [at, "item"]] as [number, "heading" | "item"][] };
  }

  function showsJob(from: number, end: number): boolean {
    const duty = lines[end + 1];
    return duty !== undefined && isBullet(duty.raw) && lines.slice(from, end + 1).some(({ raw }) => content(raw).split(/\s*[|,]\s+|\s+[–—-]\s+/).some(part => endsLikeTitle(part)));
  }

  /** The dated line of a job header that begins here and is as deep as the one above, or -1. */
  function headerEnd(index: number): number {
    const line = lines[index]!, text = content(line.raw);
    // A later title under the employer above.
    if (datedColumn({ raw: line.raw, text }) && endsLikeTitle(text.split(/ {3,}/)[0]!)) return index;
    const end = index + depth!;
    const header = lines.slice(index, end + 1);
    if (header.length <= depth! || header.some(({ raw }, at) => isBlank(raw) || isBullet(raw) || hasDateRange(raw) !== (at === depth))) return -1;
    if (header.some(({ raw }) => namesDegree(content(raw)) && !roleScore(content(raw)))) return -1;
    const next = lines[end + 1];
    return namedIn(header) + (depth === 0 && next && !isBlank(next.raw) && !isBullet(next.raw) ? 1 : 0) >= 2 ? end : -1;
  }
}

/** Puts lines that were taken out back in their places, by their numbers in the original text. */
export function putBack(main: RepairedLine[], side: readonly RepairedLine[]): RepairedLine[] {
  if (!side.length) return main;
  const result: RepairedLine[] = [];
  let next = 0;
  for (const line of main) {
    while (next < side.length && side[next]!.number < line.number) result.push(side[next++]!);
    result.push(line);
  }
  return [...result, ...side.slice(next)];
}
