import { EMAIL_RE, findPhone } from "./contact";
import { hasAnyDate, hasDateRange } from "./dates";
import { hasHeadingShape, inferHeading, saysItsKind } from "./headings";
import { looksLikeInstitution } from "./interpret";
import { namesSpokenLanguage } from "./languages";
import { isContentLine, readLines, type SourceLine } from "./lines";
import { looksLikeOrganization } from "./organizations";
import { roleScore } from "./roles";
import { humanizeKey, normalizeSource } from "./text";
import { classifySectionTitle, isMisspelling, isPublicationSectionTitle, isShortCustomSectionTitle, normalizeHeading } from "./sections";

export const REFERENCES_OMITTED_MESSAGE = "References were left out of the portfolio and comparison. Your original text is unchanged.";

/**
 * Referees' names and phone numbers must never reach the public site, so this is the one section where
 * leaving out too much is the safer mistake. A title counts when it
 * 1. is a reference title, or a slip of one ("Refrences", "Profesional Referances"); or
 * 2. mentions references among other words ("People for references") above contact details; or
 * 3. says nothing known, but stands over two or more people with their own phone number or email.
 */

const QUALIFIERS = ["professional", "personal", "employment", "work", "character", "business", "job", "career", "additional", "academic"];
/** "Available on request." under a heading that already says what is. */
const OFFER = /^(?:(?:gladly|are|will be)\s+)?(?:available|furnished|provided|supplied|given)\s+(?:up)?on\s+request[.!]?$/i;
const LEAD_IN = /^(?:my|the|other|list|of|&)$/;
const OFFERED = ["available", "furnished", "provided", "supplied", "given", "gladly", "upon"];
/** Words a letter or two away that mean something else; a job can be titled "Referee". */
const OTHER_WORD = /^(?:pr?e|per|def|rev)|^refer(?:ee|eed|eeing|red|rer|rers|ral|rals)$/;

type WordMatch = "exact" | "slip" | null;

function referenceWord(word: string): WordMatch {
  if (/^(?:references?|referees|refs)$/.test(word)) return "exact";
  if (OTHER_WORD.test(word)) return null;
  return ["references", "reference", "referees"].some(known => isMisspelling(word, known)) ? "slip" : null;
}

const wordsOf = (title: string) => normalizeHeading(title).replace(/\s*\([^)]*\)$/, "").split(/[\s/]+/).filter(Boolean);
const isQualifier = (word: string) => LEAD_IN.test(word) || QUALIFIERS.some(known => isMisspelling(word, known));

/** A title made only of a reference word and its usual qualifiers. */
function referenceLabel(title: string): WordMatch {
  const words = wordsOf(title);
  if (words.length > 5 || !words.slice(0, -1).every(isQualifier)) return null;
  return referenceWord(words.at(-1) ?? "");
}

/** "References available upon request", "Refrences availible on requst". */
function offersReferences(title: string): boolean {
  const words = wordsOf(title.replace(/\s[-–—]+\s|[,:|]/g, " ")).map(word => word.replace(/[.,!]+$/, ""));
  const at = words.findIndex(word => referenceWord(word) !== null);
  const rest = words.slice(at + 1);
  return at >= 0 && words.length <= 12 && words.slice(0, at).every(isQualifier) && rest.length >= 2 &&
    (/^(?:on|by|are|is|will|can)$/.test(rest[0]!) || OFFERED.some(known => isMisspelling(rest[0]!, known))) &&
    rest.some(word => isMisspelling(word.replace(/s$/, ""), "request"));
}

/** The label of "Refrences: Sample Referee, 202-555-0199", or of the same with a dash. */
function inlineLabel(title: string): WordMatch {
  const colon = title.indexOf(":");
  if (colon >= 0) return referenceLabel(title.slice(0, colon));
  const dash = /^(.+?)\s+[-–—|]+\s+(.+)$/.exec(title);
  return dash && hasContactDetails(dash[2]!) ? referenceLabel(dash[1]!) : null;
}

export function isReferenceHeading(title: string): boolean {
  return referenceLabel(title) !== null || offersReferences(title) || inlineLabel(title) !== null;
}

const hasContactDetails = (text: string) => EMAIL_RE.test(text) || findPhone(text) !== null;

function isSectionTitle(line: SourceLine): boolean {
  const match = line.kind === "bullet" ? null : classifySectionTitle(line.text);
  return !!match && match.kind !== "contact" && (match.strength === "strong" || line.style !== null);
}

/** Content below a line, up to the next section title. */
function contentBelow(lines: readonly SourceLine[], index: number, limit: number): SourceLine[] {
  const content: SourceLine[] = [];
  for (let i = index + 1; i < lines.length && content.length < limit; i++) {
    if (!isContentLine(lines[i]!)) continue;
    if (isSectionTitle(lines[i]!)) break;
    content.push(lines[i]!);
  }
  return content;
}

/** "Sample Referee" in "Sample Referee, Manager, 202-555-0199"; not "Cell Phone: 202-555-0199". */
function namesPerson(text: string): boolean {
  const name = /^(?:(?:Mr|Mrs|Ms|Dr|Rev)\.?\s+)?((?:\p{Lu}[\p{L}'’.-]*\s+){1,3}\p{Lu}[\p{L}'’.-]*)\s*(?=$|[,|(:\d+–—-])/u.exec(text)?.[1];
  return !!name && !/\b(?:phone|cell|mobile|home|work|office|e-?mail|fax|tel|main|hotline|line)\b/i.test(name) &&
    !looksLikeOrganization(name) && !looksLikeInstitution(name) && !roleScore(name);
}

/** Starts with a person and has two or more, each with their own phone number or email, and nothing dated among them. */
function listsReferees(content: readonly SourceLine[]): boolean {
  if (!content[0] || !namesPerson(content[0].text) || content.some(line => hasAnyDate(line.text))) return false;
  let people = 0;
  let sinceName = Infinity;
  for (const line of content) {
    sinceName = namesPerson(line.text) ? 0 : sinceName + 1;
    if (sinceName <= 3 && hasContactDetails(line.text)) {
      people++;
      sinceName = Infinity;
    }
  }
  return people >= 2;
}

/** Whether a line opens a reference section, judged by its words and by what is below it. */
function opensReferences(lines: readonly SourceLine[], index: number, separated: boolean, sectionSeen: boolean): boolean {
  const line = lines[index]!;
  if (line.kind !== "heading" && line.kind !== "text") return false;
  if (referenceLabel(line.text) === "exact" || offersReferences(line.text) || inlineLabel(line.text)) return true;
  if (referenceLabel(line.text) === "slip") {
    // A slip is enough, unless a dated job with its duties is what follows.
    const content = contentBelow(lines, index, 4);
    return content.some(l => hasContactDetails(l.text)) ||
      !(content.some(l => hasDateRange(l.text)) && content.some(l => l.kind === "bullet"));
  }
  if (!sectionSeen || !(separated || line.style !== null || line.kind === "heading") || !hasHeadingShape(line)) return false;
  if (isSectionTitle(line) || roleScore(line.text)) return false;
  // Singular "reference" also describes things: "Reference library index".
  if (wordsOf(line.text).some(word => word !== "reference" && referenceWord(word))) {
    return contentBelow(lines, index, 4).some(l => hasContactDetails(l.text));
  }
  return !saysItsKind(line.text) && listsReferees(contentBelow(lines, index, 40));
}

function resumesSections(lines: readonly SourceLine[], index: number, referenceLevel: number | null, separated: boolean, onlyOffered: boolean): boolean {
  const line = lines[index]!;
  if (line.kind !== "text" && line.kind !== "heading") return false;
  if (line.kind === "heading" && referenceLevel !== null) {
    // Nested headings belong to the reference; a sibling or parent heading
    // always ends it, even if the owner uses an unfamiliar section name.
    return line.level <= referenceLevel;
  }
  const title = line.text;
  const match = classifySectionTitle(title);
  // Reference entries often carry a contact label, which is not a new
  // owner contact section unless explicitly marked as a Markdown heading.
  if (match && (match.strength === "strong" || line.style !== null)) {
    return match.kind !== "contact" || line.kind === "heading";
  }
  if (isPublicationSectionTitle(title) || isShortCustomSectionTitle(title)) return true;
  // Nobody is named yet: "Available on request." and then "Licenses", with nobody below that either.
  if (onlyOffered && match && match.kind !== "contact" && !contentBelow(lines, index, 6).some(l => hasContactDetails(l.text) || namesPerson(l.text) && !namesSpokenLanguage(l.text))) return true;
  // "Wrok Histroy" or "Jobs I have had" over a complete entry, but not a label among referees' details.
  if (separated && saysItsKind(title) && !contentBelow(lines, index, 6).some(l => hasContactDetails(l.text))) {
    const kind = inferHeading(lines, index, { active: "other", separated, previous: null, skillsKnown: () => false, headlineSeen: true });
    if (kind && kind !== "other" && kind !== "contact") return true;
  }
  const inline = /^([^:]{2,40}):\s+\S/.exec(title);
  const inlineMatch = inline ? classifySectionTitle(inline[1]!) : null;
  // Inline entry labels ("Experience: knows me ...") are reference details.
  // Keep the established separated, explicit inline skills section idiom.
  return separated && inlineMatch?.strength === "strong" && inlineMatch.kind === "skills";
}

/** Remove reference sections before segmenting or reading any contact data.
 * Keep the original line numbers and a separator so following headings work. */
export function omitReferenceLines(lines: readonly SourceLine[]): { lines: SourceLine[]; first: number | null } {
  const kept: SourceLine[] = [];
  let inReferences = false;
  let referenceLevel: number | null = null;
  let first: number | null = null;
  let previous: SourceLine | null = null;
  let sectionSeen = false;
  /** Whether the open reference section only says that there are some. */
  let onlyOffered = false;
  for (const [index, line] of lines.entries()) {
    const separated = previous === null || previous.kind === "blank" || previous.kind === "rule";
    previous = line;
    if (inReferences ? line.kind !== "bullet" && isReferenceHeading(line.text) : opensReferences(lines, index, separated, sectionSeen)) {
      if (!inReferences) {
        kept.push({...line,raw:"",text:"",kind:"blank",style:null,level:0,links:[]});
        referenceLevel = line.kind === "heading" ? line.level : null;
      } else if (line.kind === "heading" && referenceLevel !== null) {
        referenceLevel = Math.min(referenceLevel, line.level);
      }
      onlyOffered = !inReferences || onlyOffered;
      if (inlineLabel(line.text)) onlyOffered = false;
      inReferences = true;
      first ??= line.number;
      continue;
    }
    if (inReferences && resumesSections(lines, index, referenceLevel, separated, onlyOffered)) {
      inReferences = false;
      referenceLevel = null;
    }
    if (inReferences && isContentLine(line) && !OFFER.test(line.text)) onlyOffered = false;
    if (!inReferences) {
      kept.push(line);
      sectionSeen ||= isContentLine(line) && isSectionTitle(line);
    }
  }
  return {lines:kept,first};
}

/** Strict reference-section keys, not ordinary singular "reference" fields. */
export function isReferenceJsonKey(key: string): boolean {
  return /^(?:(?:professional|personal|employment|work|character))?(?:references|referees)(?:availableuponrequest)?$/i.test(key.replace(/[^a-z0-9]/gi,"")) ||
    referenceLabel(humanizeKey(key)) === "slip";
}

export function omitJsonReferenceFields(value: unknown): {value: unknown; omitted: boolean} {
  let omitted = false;
  const visit = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(visit);
    if (item && typeof item === "object") {
      return Object.fromEntries(Object.entries(item).filter(([key]) => {
        if (!isReferenceJsonKey(key)) return true;
        omitted = true;
        return false;
      }).map(([key,entry])=>[key,visit(entry)]));
    }
    return item;
  };
  return {value:visit(value),omitted};
}

export function omitReferenceText(source: string): string {
  const text = normalizeSource(source);
  const lines = readLines(text);
  const filtered = omitReferenceLines(lines);
  if (filtered.first === null) return source;
  // Take the lines out of the text as it was written, not out of its repaired form.
  const kept = new Set(filtered.lines);
  const blanked = new Set(filtered.lines.filter(line => line.kind === "blank").map(line => line.number));
  const omitted = new Map(lines.filter(line => !kept.has(line)).flatMap(line =>
    Array.from({ length: (line.last ?? line.number) - line.number + 1 }, (_, i) => [line.number + i, line.number] as const)));
  return text.split("\n").flatMap((raw, i) => !omitted.has(i + 1) ? [raw] : blanked.has(i + 1) ? [""] : []).join("\n");
}
