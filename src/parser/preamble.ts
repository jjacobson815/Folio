import { EMAIL_RE, findPhone, isLocationLike } from "./contact";
import { columnText, findDateRange, hasAnyDate, hasDateRange, removeDateText } from "./dates";
import { isProse } from "./entries";
import { isDegree, looksLikeInstitution } from "./interpret";
import { isContentLine, type SourceLine } from "./lines";
import { roleScore } from "./roles";
import type { RawSection } from "./segment";
import { wordCount } from "./text";

const isContact = (line: SourceLine) => EMAIL_RE.test(line.text) || isLocationLike(line.text) ||
  !hasAnyDate(line.text) && findPhone(line.text) !== null;

const parts = (text: string) => text.split(/[,|]|\s[-–—]\s/).filter(part => part.trim());

const isJobRow = (line: SourceLine): boolean => {
  const text = line.kind === "text" ? columnText(line) : "";
  return text !== line.text && text.split("|").length >= 3 && hasDateRange(text) && !isDegree(text) && !looksLikeInstitution(text);
};

/** A dated line that heads an entry: "Team lead for the food drive, 2019 - 2021", not "Nurse since 2010". */
export function headsEntry(lines: readonly SourceLine[], index: number): boolean {
  const line = lines[index]!;
  if ((line.kind !== "text" && line.kind !== "heading") || EMAIL_RE.test(line.text)) return false;
  const next = lines.slice(index + 1).find(isContentLine);
  const range = findDateRange(line.text);
  if (!range || !(hasDateRange(line.text) || next?.kind === "bullet" || isDegree(line.text))) return false;
  if (next?.kind === "bullet") return true;
  // A row of date, employer and title columns heads a job when another such row follows.
  if (isJobRow(line) && lines.slice(index + 1, index + 12).some(isJobRow) || isJobRow(line) && lines.slice(Math.max(0, index - 12), index).some(isJobRow)) return true;
  // "Diploma, East High School, 2014"
  if (isDegree(line.text) && looksLikeInstitution(line.text) && !isProse(line.text)) return true;
  return !isProse(line.text) && !!range.range.start && !!range.range.end && !/^(?:since|from)\b/i.test(range.text) &&
    roleScore(line.text) > 0 && removeDateText(line.text, range).split(/[,|]|\s(?:at|for)\s|\s[-–—]\s/).filter(part => part.trim()).length >= 2;
}

/**
 * Entries written above the first heading. The header zone only yields a name, contact data, a headline and
 * prose, so anything dated there would lose its bullets. Moves those lines out of `header` into sections:
 * jobs, schools, or an extra section titled with the entry's own first line.
 */
export function recoverPreamble(header: SourceLine[]): RawSection[] {
  const identity = header.findIndex(isContentLine);
  const sections: RawSection[] = [];
  let current: RawSection | null = null;
  let start = header.length;
  for (let index = identity + 1; identity >= 0 && index < header.length; index++) {
    const line = header[index]!;
    if (!headsEntry(header, index)) {
      current?.lines.push(line);
      continue;
    }
    // The title and employer can be on up to two lines above the date.
    const written = columnText(line);
    const own = parts(removeDateText(written, findDateRange(written)!));
    const title: SourceLine[] = [];
    let i = index - 1;
    for (; i > identity && title.length < 2; i--) {
      const above = header[i]!;
      if ((above.kind !== "text" && above.kind !== "heading") || isContact(above) || hasAnyDate(above.text) ||
          wordCount(above.text) > 10 || /[.!?]$/.test(above.text)) break;
      title.unshift(above);
    }
    // A line that already has both owns the one above only when they form a paragraph of their own.
    if (own.length >= 2 && isContentLine(header[i]!)) title.length = 0;
    if (current) current.lines.splice(current.lines.length - title.length, title.length);
    start = Math.min(start, index - title.length);

    const text = [...title, line].map(l => l.text).join(", ");
    const unpaid = /\bvolunteer/i.test(text);
    const work = !unpaid && roleScore(text) > 0;
    const kind: RawSection["kind"] = !work && (isDegree(text) || looksLikeInstitution(text)) ? "education"
      : work || !unpaid && own.length + title.flatMap(l => parts(l.text)).length >= 2 ? "experience" : "other";
    if (current && current.kind === kind && kind !== "other") current.lines.push(...title, line);
    else {
      current = { kind, title: kind === "other" ? text : kind === "education" ? "Education" : "Experience",
        lines: kind === "other" ? title.slice(1) : [...title, line], level: null, line: (title[0] ?? line).number };
      sections.push(current);
    }
  }
  if (!sections.length) return sections;
  header.splice(start);
  for (const section of sections) {
    const contact = section.lines.filter(line => line.kind !== "bullet" && isContentLine(line) && EMAIL_RE.test(line.text));
    header.push(...contact);
    section.lines = section.lines.filter(line => !contact.includes(line));
  }
  return sections;
}
