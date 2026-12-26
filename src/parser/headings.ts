import { EMAIL_RE, findPhone, isEmployerLocationLike, isLocationLike } from "./contact";
import { columnText, findDateRange, hasAnyDate, hasDateRange, removeDateText } from "./dates";
import { isProse } from "./entries";
import { isDegree, looksLikeInstitution } from "./interpret";
import { looksLikeOrganization } from "./organizations";
import { listsSpokenLanguages, namesSpokenLanguage, statesLanguages } from "./languages";
import { isContentLine, isDecoratedCredentialCode, isKnownShortCredentialCode, isShortCredentialCode, type SourceLine } from "./lines";
import { roleScore } from "./roles";
import {
  classifySectionTitle, fuzzySectionTitle, isPortfolioExtraSectionTitle, isPublicationSectionTitle, normalizeHeading,
  type KnownSectionKind, type SectionKind,
} from "./sections";
import { techRatio } from "./taxonomy";
import { splitList, stripInlineMarkdown, wordCount } from "./text";

/**
 * Recognises section headings whose title is not one of the known ones, in two steps: a line must have the
 * shape of a heading, and what follows it must be a section's worth of content (a complete entry, a school,
 * a list). The rest of a single job is not enough, because that is what follows a job title or an employer.
 * How much content is needed depends on what the title itself says; see `titleEvidence`.
 */

type Cue = "experience" | "education" | "training" | "skills" | "certifications" | "languages" | "personal";

/** Everyday words that say what a section holds. Matched against whole words, so keep them general. */
const CUES: ReadonlyArray<[RegExp, Exclude<Cue, "personal">]> = [
  [/^(?:skills?|abilities|strengths|good|can|know|knowledge|talents)$/, "skills"],
  [/^(?:school|schooling|schools|education|educational|studies|studied|learned|diplomas?|degrees?|academics?)$/, "education"],
  // Schooling or credentials: the content decides.
  [/^(?:trainings?|courses?|coursework|classes|workshops|apprenticeships?)$/, "training"],
  [/^(?:licen[cs]es?|licen[cs]ed|certificates?|certs?|certifications?|certified|endorsements?|credentials?|permits?|tickets?|cards|clearances?|registrations?)$/, "certifications"],
  [/^languages?$/, "languages"],
  [/^(?:tools|equipment|machines|machinery|gear)$/, "skills"],
  [/^(?:work|works|worked|working|jobs?|employment|employed|employers?|experiences?|career|positions|roles)$/, "experience"],
];
/** Free-time and unpaid sections: kept as written, never counted as paid work. */
const PERSONAL = /^(?:volunteer|volunteering|volunteered|charity|unpaid|community|church|hobby|hobbies|interests?|fun|free|spare|outside|pastimes?|sports?|family|leisure)$/;
const FIRST_PERSON = /^(?:i|i'm|i've|i'd|ive|my|me|we|our)$/;
/** Words that carry no name: a title made only of these and cue words cannot be a job title or an employer. */
const FILLER = new Set((
  "a an the and & of in on at to for with from by or so far now is are was am been be do did does done have has had held could " +
  "what where when which who how all other others some more most years over up as well after before since until time " +
  "past previous prior recent current earlier latest last former paid related relevant additional selected key main special general " +
  "professional personal practical places place things thing stuff history background record list summary went got get gone done like love enjoy attended " +
  "safety spoken speak use used run operate operated handle handled trade"
).split(" "));

/** Plurals that only ever name papers a person holds. */
const WRITTEN_CREDENTIALS = /^(?:licen[cs]es|certificates|certifications|certs|permits|endorsements|credentials)$/;

interface TitleEvidence {
  fuzzy: KnownSectionKind | null;
  cue: Cue | null;
  firstPerson: boolean;
  /** Only filler and cue words. */
  pure: boolean;
  /** "Licenses and insurance", "Food safety permits": names written credentials beside anything short. */
  half: boolean;
}

function titleEvidence(text: string): TitleEvidence {
  const words = normalizeHeading(text).replace(/’/g, "'").split(/[\s/]+/).filter(Boolean);
  const cueOf = (word: string): Cue | null => PERSONAL.test(word) ? "personal" : CUES.find(([pattern]) => pattern.test(word))?.[1] ?? null;
  const cues = words.map(cueOf);
  const firstPerson = words.some(word => FIRST_PERSON.test(word));
  const halves = normalizeHeading(text).split(/\s+&\s+|\s*\/\s*/);
  const own = cues.filter((cue): cue is Cue => cue !== null);
  // "Training and certificates" lists credentials, and so does "Work permits": the last word is what is listed.
  const credentials = own.includes("certifications") &&
    (own.every(cue => cue === "certifications" || cue === "training") || halves.length === 1 && cues.at(-1) === "certifications");
  return {
    fuzzy: fuzzySectionTitle(text),
    cue: own.includes("personal") ? "personal" : credentials ? "certifications" : own[0] ?? null,
    half: halves.length === 2 && halves.every(half => half && wordCount(half) <= 2) && halves.some(half => WRITTEN_CREDENTIALS.test(half)) ||
      halves.length === 1 && words.length <= 4 && WRITTEN_CREDENTIALS.test(words.at(-1) ?? ""),
    firstPerson,
    pure: words.length > 0 && words.every((word, i) => cues[i] !== null || FILLER.has(word) || FIRST_PERSON.test(word)),
  };
}

/** "What I did there" inside a job introduces that job's own list. */
export const describesJob = (text: string): boolean => isConversational(text) && /\b(?:did|there|duties|responsibilities|responsible)\b/i.test(text);

const QUESTION_LEAD = /^(?:what|where|how|who|why|when)$/;

/** "I work any shift" and "My goal is steady work" are sentences; "Jobs I have had" is a title. */
function isRemark(text: string): boolean {
  const words = normalizeHeading(text).replace(/’/g, "'").split(/[\s/]+/).filter(Boolean);
  return /^(?:i|i'm|i've|i'd|ive|we)$/.test(words[0] ?? "") || words[0] === "my" && words.some(word => /^(?:is|are|was|were|has|will)$/.test(word));
}

/** "What I'm good at", "Where I went to school": a remark about the writer, which no title or employer is. */
export function isConversational(text: string): boolean {
  // "Bath, ME" is a place.
  if (/,\s*ME\b/.test(text)) return false;
  if (isRemark(text)) return false;
  const words = normalizeHeading(text).replace(/’/g, "'").split(/[\s/]+/).filter(Boolean);
  // "Have my own truck" and "Ask me about nights" are remarks too: in a title "my" comes first, or "I" does something.
  return words.length > 1 && (words[0] === "my" || words.some(word => /^(?:i|i'm|i've|i'd|ive|we|we've)$/.test(word)) || words.length > 2 && QUESTION_LEAD.test(words[0]!));
}

/** The section that the label of a "Label: value" line names: "Good at", "Shop skills", "Languages spoken". */
export function kindOfLabel(label: string): KnownSectionKind | null {
  const { fuzzy, cue, pure } = titleEvidence(label);
  if (cue && cue !== "personal" && pure) return cue === "training" ? "education" : cue;
  if (fuzzy) return fuzzy;
  if (wordCount(label) > 4 || cue === "personal") return null;
  // "Computer skills" and "Shop certifications": the last word says what is listed.
  const last = normalizeHeading(label).split(/\s+/).at(-1) ?? "";
  return /^(?:skills|abilities|strengths)$/.test(last) ? "skills" : WRITTEN_CREDENTIALS.test(last) ? "certifications" : last === "languages" ? "languages" : null;
}

/** The words alone name a section kind, allowing for a slip. */
export function saysItsKind(text: string): boolean {
  const { fuzzy, cue, pure } = titleEvidence(text);
  return fuzzy !== null || cue !== null && pure;
}

/** "License", "My licenses" or "Training", but not "Licensed Electrician". */
export function isLicenseTitle(text: string): boolean {
  const { cue, pure } = titleEvidence(text);
  return (cue === "certifications" || cue === "training") && pure;
}

/** Short, undated, unpunctuated and not contact data. Whether it stands alone is the caller's question. */
export function hasHeadingShape(line: SourceLine): boolean {
  if (line.kind !== "text" && line.kind !== "heading") return false;
  const text = line.text.replace(/\s*:$/, "");
  const conversational = isConversational(text);
  return text.length <= (conversational ? 64 : 48) && wordCount(text) <= (conversational ? 10 : 6) && !line.links.length &&
    /\p{L}{3}/u.test(text) && !/[\d,;|•·@:]|[.!?]$|\s[-–—]\s/.test(text) &&
    // "SCHOOL" and "SKLILS" have the letters of a credential code, but say what they are.
    (!isShortCredentialCode(text) || saysItsKind(text)) && !isKnownShortCredentialCode(text) && !isDecoratedCredentialCode(text) &&
    !isLocationLike(text) && !isEmployerLocationLike(text);
}

function isKnownBoundary(line: SourceLine): boolean {
  if (line.kind === "bullet" || line.text.length > 60) return false;
  const match = classifySectionTitle(line.text);
  if (match && (match.strength === "strong" || line.style !== null)) return true;
  return isPortfolioExtraSectionTitle(line.text) || isPublicationSectionTitle(line.text) ||
    classifySectionTitle(/^([^:]{2,40}):\s+\S/.exec(line.text)?.[1] ?? "")?.strength === "strong";
}

/** Whether a line is evidently a heading, and dated. Every candidate above a line asks again, so remember it. */
const lineFacts = new WeakMap<SourceLine, { known: boolean; saysKind: boolean; dated: boolean }>();
function factsOf(line: SourceLine) {
  let facts = lineFacts.get(line);
  if (!facts) {
    facts = { known: isKnownBoundary(line), saysKind: hasHeadingShape(line) && (saysItsKind(line.text) || isConversational(line.text)), dated: hasDateRange(line.text) };
    lineFacts.set(line, facts);
  }
  return facts;
}

const REGION_TAIL = /,?\s*[\p{L}.' -]+,\s*[A-Z]{2}(?:\s+\d{5})?\s*$/u;

/** The named parts of a job header line, without its dates and place. */
function headerParts(text: string): string[] {
  const dates = findDateRange(text);
  return (dates ? removeDateText(text, dates) : text)
    .split(/\s*[|•·]\s*|\s+[-–—]+\s+|\s+(?:at|for|@|with)\s+/i)
    .flatMap(part => isLocationLike(part) ? [] : part.replace(REGION_TAIL, tail => tail.startsWith(",") ? "" : tail).split(/,\s+/))
    .map(part => part.replace(/^[\s,()]+|[\s,()]+$/g, ""))
    .filter(part => part && !isLocationLike(part) && !/^[A-Z]{2}$/.test(part));
}

/** How many things a dated line names besides its dates and place. */
export const namedParts = (line: SourceLine): number => headerParts(columnText(line)).length;

interface Block {
  /** Content lines up to the next line that is evidently a heading. */
  lines: SourceLine[];
  dated: boolean;
  /** The first dated job header, read without the candidate above it. */
  first: { parts: string[]; role: boolean } | null;
}

/** Enough to judge a section by; also keeps a long paste of heading-like lines linear. */
const BLOCK_LIMIT = 40;

function readBlock(lines: readonly SourceLine[], index: number): Block {
  const content: SourceLine[] = [];
  for (let i = index + 1; i < lines.length && content.length < BLOCK_LIMIT; i++) {
    const line = lines[i]!;
    if (!isContentLine(line)) continue;
    if (factsOf(line).known || content.length && factsOf(line).saysKind) break;
    content.push(line);
  }

  const first = firstJob(content, hasDateRange);
  return { lines: content, dated: content.some(line => factsOf(line).dated), first };
}

/** The first dated job header of a block. `isDated` says whether one year is enough, or it takes a range. */
function firstJob(content: readonly SourceLine[], isDated: (text: string) => boolean): Block["first"] {
  const header: SourceLine[] = [];
  for (const line of content.slice(0, 5)) {
    if (line.kind === "bullet" && header.length) break;
    header.push(line);
    if (!isDated(line.text)) {
      if (line.kind === "bullet") break;
      continue;
    }
    // "Cashier, 2019 - 2021" can name the employer on the next line.
    const after = content[header.length];
    if (header.length === 1 && line.kind !== "bullet" && after && after.kind !== "bullet" && !hasAnyDate(after.text) && !isProse(after.text)) header.push(after);
    const parts = header.flatMap(part => headerParts(columnText(part)));
    return { parts, role: parts.some(part => roleScore(part) > 0) };
  }
  return null;
}

const isRow = (line: SourceLine) => columnText(line) !== line.text && namedParts(line) >= 2;

/**
 * Two or more rows that each hold a date range, an employer and a title in the same order: a list of jobs,
 * whatever the line above calls it. A title that mentions work needs no aligned columns.
 */
function listsJobRows(block: Block, namesWork: boolean): boolean {
  const rows = block.lines.filter(line => line.kind === "text" && factsOf(line).dated);
  // A line of column labels or a remark can stand between the heading and the first row.
  if (rows.length < 2 || rows[0] !== block.lines[0] && !(rows[0] === block.lines[1] && isRow(rows[0]!) && block.lines[0]!.kind === "text")) return false;
  const shapes = rows.map(row => {
    const text = columnText(row);
    if (looksLikeInstitution(text) || isDegree(text.replace(/\b[A-Z]{2}(?=\s*(?:$|[,|\d(]))/g, ""))) return null;
    const parts = headerParts(text).length;
    return parts >= 2 && (namesWork || text !== row.text) ? hasDateRange(text.split("|")[0]!) : null;
  });
  return shapes[0] !== null && shapes.every(shape => shape === shapes[0]);
}

/** School evidence near the top of a block. A region code such as "MA" or "ME" is not a degree. */
function schoolEvidence(block: Block): { institution: boolean; degree: boolean } {
  const top = block.lines.slice(0, 4).map(line => line.text.replace(/,\s*[A-Z]{2}(?=\s*(?:$|[,|\d(]))/g, ""));
  return {
    // "East High, 2010", but not "stocked the high shelves".
    institution: top.some(text => looksLikeInstitution(text) || /\p{Lu}\p{L}+\s+(?:high|elementary|middle|trade|vocational)(?:\s+school)?\s*(?:$|[,|(\d–-])/iu.test(text) && !/^\P{Lu}/u.test(text)),
    degree: top.some(isDegree),
  };
}

/** "Wells ME, trimmer" holds a place, not a master's degree. */
const withoutRegion = (text: string) => text.replace(/(?<=\p{L},?\s)[A-Z]{2}(?=\s*(?:$|[,|\d(–-]))/gu, "");
export const namesDegree = (text: string): boolean => isDegree(withoutRegion(text));

/** "Deck hand, Oak High School, 2015" names a job at a school; "Oak High School, 2015" and "Diploma, Oak High School" do not. */
export function isJobAtSchool(line: SourceLine): boolean {
  const parts = headerParts(columnText(line));
  return hasAnyDate(line.text) && parts.length >= 2 && !namesDegree(line.text) && !looksLikeInstitution(parts[0]!) && parts.some(looksLikeInstitution);
}

/** Papers that a course or a school can lead to, and words that only a card or licence needs. */
const PAPER = /\b(?:cards?|licen[cs]e[ds]?|permits?|certified|endorsements?|handler|cpr|first aid|osha|renew(?:ed|al|s)?|expir(?:es|ed|y|ing)|valid|exp\.)(?!\w)|#|\bno\.\s*\d/i;

const STUDIED = /\b(?:course|program(?:me)?|class|training|workshop|apprenticeship|diploma|certificate)$|^(?:certificate|diploma)\s+(?:in|of)\s/i;
/** "Level 2" or "Year Three": how far somebody came in a programme that is named beside it. */
const STAGE = /^(?:level|year|stage|phase|part)\s+(?:\d|[IVX]+$|one$|two$|three$|four$|five$)/i;

/** "Orleans BOCES", "Locksmithing Certificate", or "Cascade Farriers Guild Apprenticeship", "Level 2". */
export function isProviderAndCourse([provider = "", course = "", ...more]: readonly string[]): boolean {
  if (more.length || wordCount(provider) < 2 || !/^\p{Lu}/u.test(provider) || roleScore(provider) || /\bcertific/i.test(provider)) return false;
  // "Owyhee Craft Center, Certificate"
  if (/^(?:certificate|diploma)$/i.test(course)) return looksLikeOrganization(provider);
  if (STAGE.test(course)) return /\b(?:apprenticeship|program(?:me)?)$/i.test(provider);
  return !STUDIED.test(provider.replace(/\s(?:training|workshop)$/i, "")) && wordCount(course) >= 2 && STUDIED.test(course) && !isKnownShortCredentialCode(course.split(/\s/)[0]!);
}

/**
 * "Orleans BOCES - Locksmithing Certificate, 2015": a provider, then what was studied there, and one year. The
 * order matters: "CPR Certificate - Red Cross" is a paper and who issued it.
 */
export function namesCourse(text: string): boolean {
  if (!hasAnyDate(text) || hasDateRange(text) || PAPER.test(text) || isProse(text)) return false;
  const parts = (divider: RegExp) => removeDateText(text, findDateRange(text)!).split(divider).map(part => part.replace(/[\s,(]+$/, "")).filter(Boolean);
  return isProviderAndCourse(parts(/\s*\|\s*|\s+[-–—]\s+/)) || isProviderAndCourse(parts(/\s*\|\s*|\s+[-–—]\s+|,\s+/));
}

const CREDENTIAL_LINE = /\b(?:licen[cs]e[ds]?|certificates?|certifications?|certified|permits?|endorsements?|(?:handler|operator|id|medical|training)['’]?s? card)\b/i;

/** Labels that describe the job or school above them, whatever stands between. */
export const ENTRY_LABEL = /\b(?:dut(?:y|ies)|responsibilit(?:y|ies)|responsible|tasks?|achievements?|accomplishments?|highlights?|projects?|coursework|courses?|classes|major|minor|gpa|honou?rs|activities|clubs|thesis|focus|manager|supervisor|reason|address|location|city|dates?|company|employer|title|position|role|phone|email|website|environment|stack|promoted|client|clients)\b/i;

/** "CDL Class B with air brakes", but not "CPR trained every new hire". */
const startsWithCode = (text: string) => wordCount(text) <= 7 && isKnownShortCredentialCode(text.split(/[\s,]/)[0]!) && !/^\S+\s+\p{Ll}+(?:ed|ing)\b/u.test(text);

/** What an unlabelled line below the last job is about, when its own words settle it. */
export function kindOfLooseLine(line: SourceLine, listed = 3): "education" | "skills" | "certifications" | "languages" | null {
  if (line.kind !== "text" || isProse(line.text) || EMAIL_RE.test(line.text) || /\p{L}{3}[.!?]\s+\p{Lu}/u.test(line.text)) return null;
  const { text } = line;
  const label = /^([^:,]{2,40}):\s/.exec(text)?.[1];
  if (label && ENTRY_LABEL.test(label) && !/^(?:skills|certifications|languages)$/.test(kindOfLabel(label) ?? "")) return null;
  const spoken = splitList(text);
  if (statesLanguages(text) || spoken.length > 1 && listsSpokenLanguages(spoken) && spoken.every(item => namesSpokenLanguage(item) && wordCount(item) <= 6)) return "languages";
  if (wordCount(text) <= 14 && namesDegree(text) && looksLikeInstitution(text)) return "education";
  if (wordCount(text) <= 14 && roleScore(text.split(/,/)[0]!) === 0 && (looksLikeInstitution(text) || /\bhigh school\b/i.test(text) ||
      /^(?:ged|diploma)\b/i.test(text) || namesDegree(text) && hasAnyDate(text) && !CREDENTIAL_LINE.test(text))) return "education";
  if (wordCount(text) <= 14 && (CREDENTIAL_LINE.test(text) || isKnownShortCredentialCode(text) || isDecoratedCredentialCode(text) || startsWithCode(text))) return "certifications";
  const items = itemsOn(line);
  // "Alder Foods, Dayton, OH" is a name and a place.
  return items && items.length >= listed && !isEmployerLocationLike(items.slice(-2).join(", ")) && !/^[A-Z]{2}$/.test(items.at(-1)!) ? "skills" : null;
}

/** Whether a "Label: value" line gives two or more short items. */
export const listsItems = (line: SourceLine): boolean => (itemsOn(line)?.length ?? 0) >= 2;

const lineItems = new WeakMap<SourceLine, string[] | null>();
/** The short items on one line; empty for a page footer, null when the line is not a list. */
function itemsOn(line: SourceLine): string[] | null {
  const seen = lineItems.get(line);
  if (seen !== undefined) return seen;
  const read = (): string[] | null => {
    if (EMAIL_RE.test(line.text) || /\bpage \d+\b/i.test(line.text)) return [];
    if (line.kind === "heading" || hasAnyDate(line.text)) return null;
    // An aligned grid separates its cells with wide spaces, which `text` has collapsed.
    const cells = line.kind === "text" ? line.raw.trim().split(/[ \t]{3,}/) : [];
    const texts = cells.length > 1 ? cells.map(cell => stripInlineMarkdown(cell).text) : [line.text];
    const pieces = texts.flatMap(text => splitList(text.replace(/^[^:,]{2,40}:(?:\s+|$)/, "").replace(/\.$/, ""))).filter(Boolean);
    return pieces.length && pieces.every(piece => wordCount(piece) <= 5 && piece.length <= 40) ? pieces : null;
  };
  const items = read();
  lineItems.set(line, items);
  return items;
}

/** The items of a block in which every line is a short item or a separated run of them. */
function listItems(block: Block): string[] | null {
  if (block.dated) return null;
  const items: string[] = [];
  for (const line of block.lines) {
    const own = itemsOn(line);
    if (!own) return null;
    items.push(...own);
  }
  return items.length ? items : null;
}

/** A line that states a credential rather than an achievement: no sentence, not a job. */
const isCredentialLine = (line: SourceLine) => !isProse(line.text) && !/^\p{L}+ed\s/u.test(line.text);

/**
 * Whether what follows a well-known section title is that section's content. Used where the title has no blank
 * line above it, so its words alone could be a label inside the entry above.
 */
export function contentAgrees(lines: readonly SourceLine[], index: number, kind: SectionKind): boolean {
  const block = readBlock(lines, index);
  const top = block.lines[0];
  if (!top) return false;
  const school = schoolEvidence(block);
  const job = !!block.first && block.first.parts.length >= 2 && block.first.role;
  switch (kind) {
    case "skills": return !block.dated && (top.kind === "bullet" || listItems(block) !== null || itemsOn(top) !== null && !roleScore(top.text));
    case "education": return (school.institution || school.degree) && !(roleScore(top.text) > 0 && !school.degree);
    case "certifications": return !job && isCredentialLine(top) && !(block.dated && roleScore(top.text) > 0);
    case "languages": return listsSpokenLanguages(block.lines.slice(0, 1).map(line => line.text));
    case "experience": return !!block.first && block.first.parts.length > 0 && !school.degree;
    default: return false;
  }
}

/** Licences, training and languages: short lists whose title is only believed when the content agrees. */
function ownListKind(
  lines: readonly SourceLine[], index: number, context: { active: SectionKind | null; separated: boolean; previous: SourceLine | null },
  cue: Cue | null, half: boolean,
): SectionKind | null {
  const { active, separated } = context;
  const line = lines[index]!;
  const inEntries = active === "experience" || active === "education" || active === "projects";
  const block = readBlock(lines, index);
  if (!block.lines.length) return null;
  if (cue === "languages") {
    if (active === "languages") return null;
    const texts = block.lines.map(item => item.text);
    if (listsSpokenLanguages(texts)) return "languages";
    // Programming languages are sorted out later; inside Skills this is a category label.
    const items = listItems(block);
    return items && active !== "skills" && separated && techRatio(items) >= 0.5 ? "languages" : null;
  }
  if (active === "certifications" || active === null && !separated && line.style === null) return null;
  // A job below it means the line was a job's own first line ("Permits" at a town hall).
  if (block.first?.role && block.first.parts.length >= 2) return null;
  if (block.dated && (roleScore(block.lines[0]!.text) > 0 || block.lines.some(item => item.kind === "bullet") && block.lines[0]!.kind !== "bullet")) return null;
  if (half && cue !== "certifications") return separated && !block.dated ? "certifications" : null;
  const credentials = block.lines.every(isCredentialLine);
  if (!separated && inEntries && !(credentials && (!block.dated || active === "education"))) return null;
  if (cue === "certifications") return "certifications";
  const school = schoolEvidence(block);
  if (separated && block.lines.every(item => namesCourse(item.text)) && active !== "education") return "education";
  return credentials && !school.institution && !school.degree ? "certifications" : null;
}

/** A remark for a title says nothing of work, so the entry has to: not "Boats since 2015" or "Food handler card, 2021". */
const listsJob = (block: Block, first: Block["first"]): boolean => !!first && !isProse(block.lines[0]!.text) && !CREDENTIAL_LINE.test(block.lines[0]!.text) &&
  (first.parts.length >= 2 || first.role || first.parts.some(looksLikeOrganization));

/** "What you get with me": a remark can say nothing about its section, so the content below it has to. */
function kindBelowRemark(
  block: Block, context: { active: SectionKind | null; separated: boolean; skillsKnown: () => boolean },
  school: { institution: boolean; degree: boolean }, items: string[] | null,
): SectionKind | null {
  const { active } = context;
  const top = block.lines[0]!;
  const startsWithRole = roleScore(top.text) > 0;
  const dated = block.lines.findIndex(line => hasAnyDate(line.text));
  const named = block.lines.slice(0, dated < 0 || dated > 2 ? 2 : dated + 1).some(line =>
    !isJobAtSchool(line) && (looksLikeInstitution(line.text) || namesDegree(line.text) || /\bhigh school\b/i.test(line.text)));
  if (listsJob(block, block.first) && !(named && !block.first!.role) && top.kind !== "bullet") return "experience";
  if (active !== "education" && (school.degree || school.institution) && named && !startsWithRole && !block.first?.role && top.kind !== "bullet") return "education";
  if (active !== "languages" && block.lines.every(line => statesLanguages(line.text))) return "languages";
  if (active !== "certifications" && !block.dated && !school.institution && !school.degree && block.lines.some(line => kindOfLooseLine(line) === "certifications") &&
      block.lines.every(line => isCredentialLine(line) && wordCount(line.text) <= 8)) return "certifications";
  if (active !== "skills" && items && items.length >= 2 && !context.skillsKnown() &&
      (context.separated || active !== "experience" && active !== "projects")) return "skills";
  if (active === null && isProse(top.text) && (!block.dated || !block.lines.slice(1).some(line => factsOf(line).dated))) return "summary";
  return null;
}

const EQUIPMENT = /\b(?:tools|equipment|machines|machinery|gear)\b/i;

/** Whether an unlisted title is a section heading, and of which kind. Null when unsure. */
export function inferHeading(
  lines: readonly SourceLine[],
  index: number,
  context: { active: SectionKind | null; separated: boolean; previous: SourceLine | null; skillsKnown: () => boolean; headlineSeen: boolean },
): SectionKind | null {
  const line = lines[index]!;
  if (!hasHeadingShape(line) || line.style === null && line.kind !== "heading" && isRemark(line.text) && (/^my\b/i.test(line.text) || !titleEvidence(line.text).pure)) return null;
  const { active } = context;
  const { fuzzy, cue, pure, half, firstPerson } = titleEvidence(line.text);
  const styled = line.kind === "heading" || line.style !== null;
  const afterContact = active === null && !!context.previous && (EMAIL_RE.test(context.previous.text) || findPhone(context.previous.text) !== null);
  const own = (cue === "certifications" || cue === "training" || cue === "languages") && pure || half ? ownListKind(lines, index, context, cue, half) : null;
  if (own) return own;
  const standsAlone = context.separated || styled || afterContact;
  // A misspelled title directly below the previous list still counts, given matching content.
  const conversational = isConversational(line.text);
  const previous = context.previous;
  // Nor does a remark about the writer need a gap above it, below a bullet, a sentence or a list.
  const afterText = !!previous && (previous.kind === "bullet" || active !== "experience" && active !== "projects" || /[.!?]$/.test(previous.text));
  // "School" straight below the last job's dates or text.
  const schooling = cue === "education" && pure && !!previous && (hasAnyDate(previous.text) || afterText);
  if (!standsAlone && !(fuzzy && previous?.kind === "bullet") && !schooling && !(conversational && afterText)) return null;
  if (!standsAlone && active === null && !conversational) return null;
  if (!fuzzy && !cue && !conversational && !styled) {
    const below = context.separated && active !== "education" && active !== "projects" ? readBlock(lines, index) : null;
    // "Book learning" over a school and its diploma.
    const study = below && active !== null && schoolEvidence(below);
    if (study && study.institution && study.degree && !below.dated && !hasAnyDate(line.text) && !roleScore(line.text) &&
        !looksLikeOrganization(line.text) && !looksLikeInstitution(line.text) && !roleScore(below.lines[0]!.text)) return "education";
  }
  // "BOOK LEARNING" over a school and its year. In capitals or bold the line is not somebody's title there.
  if (!fuzzy && !cue && styled && context.separated && active !== null && active !== "education" && !hasAnyDate(line.text) && !roleScore(line.text) &&
      !looksLikeOrganization(line.text) && !looksLikeInstitution(line.text)) {
    const top = lines.slice(index + 1).find(isContentLine);
    if (top && top.kind !== "bullet" && looksLikeInstitution(top.text) && hasAnyDate(top.text) && !hasDateRange(top.text) && !roleScore(top.text)) return "education";
  }
  if (!fuzzy && !cue && !conversational && !styled) {
    const below = context.separated && active !== "experience" && active !== "projects" ? lines.slice(index + 1, index + 4).find(isContentLine) : undefined;
    return below && (factsOf(below).dated || lines.slice(index + 1, index + 6).some(isRow)) && roleScore(line.text) === 0 && !looksLikeInstitution(line.text) &&
      listsJobRows(readBlock(lines, index), false) ? "experience" : null;
  }

  const block = readBlock(lines, index);
  if (!block.lines.length) return null;
  const { first } = block;
  const course = (cue === "education" || cue === "training" || conversational) && block.lines.every(item => namesCourse(item.text));
  if (course && (context.separated || styled) && active !== "education") return "education";
  const school = schoolEvidence(block);
  const titleRole = roleScore(line.text) > 0;
  const startsWithRole = roleScore(block.lines[0]!.text) > 0 && !school.degree;
  const items = listItems(block);
  const inEntries = active === "experience" || active === "education" || active === "projects";

  if (cue === "personal" && pure) return context.separated || !inEntries ? "other" : null;

  // "PERSONAL PROFILE" over a paragraph, before any other section.
  if (active === null && styled && isProse(block.lines[0]!.text) &&
      classifySectionTitle(line.text, { allowKeywords: true })?.kind === "summary") return "summary";

  // One or two letters away from a known title: accepted unless the content says otherwise.
  if (fuzzy === "experience" && first && first.parts.length > 0 && !(school.degree && !first.role)) return "experience";
  if (fuzzy === "education" && !startsWithRole && !(first?.role && !school.degree) &&
      (school.institution || school.degree || !block.dated && hasAnyDate(block.lines[0]!.text))) return "education";
  if (fuzzy === "skills" && active !== "skills" && !block.dated) {
    // The skills list drops long items, so a heading over sentences stays as written.
    if (items) return "skills";
    if (context.separated) return "other";
  }
  if (fuzzy && fuzzy !== "experience" && fuzzy !== "education" && fuzzy !== "skills" && fuzzy !== active &&
      context.separated && !first) return fuzzy;

  // The title says what it is. One made only of general words cannot itself be a job, so one named part and
  // a date are enough; otherwise the entry below has to be complete on its own.
  const complete = !!first && first.parts.length >= 2 && first.role;
  if (active !== "experience" && active !== "projects" && !titleRole && !looksLikeInstitution(line.text) &&
      cue !== "education" && cue !== "training" && cue !== "skills" && listsJobRows(block, cue === "experience")) return "experience";
  if (cue === "experience" && first && !(school.degree && !first.role && !(pure && !school.institution)) &&
      (pure || conversational ? first.parts.length > 0 : complete && !titleRole && !looksLikeInstitution(line.text))) return "experience";
  if ((cue === "education" || cue === "training") && !startsWithRole && (school.institution || school.degree) &&
      (pure || active !== "education" && !titleRole && /\b(?:schooling|education|studies)\b/i.test(line.text))) return "education";
  // "Gear I run" may come beside a skills section, and still holds more of the same.
  if (EQUIPMENT.test(line.text) && !titleRole && pure && context.separated && items && items.length >= 2 && !block.dated) return "skills";
  if (cue === "skills" && !titleRole && items && active !== "skills" && (context.separated || !inEntries) &&
      (pure || !line.text.includes("/") && /\b(?:skills|abilities|strengths)\b/i.test(line.text))) return "skills";

  // Only typography or a first-person phrase: the content alone has to show the kind. An employer can head
  // several jobs and a style of writing can be an entry's own label, so stay out of matching entry sections.
  if (cue === null || firstPerson || styled) {
    const nameLike = titleRole || looksLikeInstitution(line.text) || (active === null && !context.headlineSeen && !firstPerson && line.style !== "colon");
    if (!nameLike) {
      const jobsFollow = complete && block.lines.slice(0, 1).some(top => hasDateRange(top.text));
      if (jobsFollow && !inEntries) return "experience";
      if (firstPerson && cue !== "experience" && active !== "education" && !startsWithRole && !(first && first.parts.length >= 2 && !namesDegree(block.lines[0]!.text) && (!looksLikeInstitution(block.lines[0]!.text) || isJobAtSchool(block.lines[0]!))) && (school.institution || school.degree) && !first?.role) return "education";
      if (school.institution && school.degree && !startsWithRole && !block.dated && active !== "education" && active !== "projects" && active !== "certifications") return "education";
      // A second list beside a known skills section is something else (countries, sports); keep it as written.
      if (items && items.length >= 3 && active !== "skills" && active !== null && context.separated &&
          !startsWithRole && (firstPerson || block.lines.every(item => item.kind === "bullet" || /[,;]/.test(item.text))) && !context.skillsKnown()) return "skills";
    }
  }

  // "Work I've done" over jobs with one year or season each.
  const seasonal = !block.dated && (cue === "experience" || cue === null && conversational) ? firstJob(block.lines, hasAnyDate) : null;
  if (seasonal && (cue ? seasonal.parts.length > 0 : listsJob(block, seasonal)) && block.lines[0]!.kind !== "bullet" && !school.degree &&
      (seasonal.role || !looksLikeInstitution(block.lines[0]!.text) || isJobAtSchool(block.lines[0]!)) && (pure || conversational)) return "experience";

  if (conversational) {
    const kind = kindBelowRemark(block, context, school, items);
    if (kind && !(active === "experience" && kind === "skills" && describesJob(line.text))) return kind;
  }

  // A heading in general words whose content fits no kind keeps its title and its text. Inside a job the same
  // words ("What I did") are a label for that job.
  if (pure && (cue || firstPerson) && context.separated && active !== "experience" && active !== "skills" &&
      (!inEntries && !(active === null && block.lines.some(item => item.kind !== "bullet" && hasAnyDate(item.text))) || (firstPerson || cue === "skills") && !block.dated) &&
      !(active === null && !context.headlineSeen && !styled && !conversational)) return "other";
  return null;
}
