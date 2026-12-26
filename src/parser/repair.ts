import { EMAIL_RE, findPhone, isLocationLike, isRegionName } from "./contact";
import { columnText, findDateRange, hasAnyDate, hasDateRange, removeDateText } from "./dates";
import { looksLikeInstitution } from "./interpret";
import { ORGANIZATION_NOUN } from "./job-pattern";
import { employmentTypeOf, looksLikeOrganization, ORGANIZATION_ENDING, splitParts } from "./organizations";
import { isReferenceHeading } from "./references";
import { endsLikeTitle, hasRoleEnding, isWholeKnownRole, roleScore } from "./roles";
import { classifySectionTitle, isPortfolioExtraSectionTitle, sectionTitleFromLetters } from "./sections";
import { putBack, sideKind, takeColumns, takeLeftColumn, takeLeftTable, takeSections } from "./side-sections";
import { isAllCaps, wordCount } from "./text";

/**
 * Undoes what copying a résumé out of a PDF viewer, Word, Canva or LinkedIn does to its lines, before anything
 * reads them: odd bullet signs, page numbers and repeated page headers, glued words, spaced-out or underlined
 * headings, and sentences broken over several lines. (Odd characters are handled by `normalizeSource`.)
 *
 * The user's own text is never changed. Every line that comes out remembers which lines of the original it
 * stands for, so that an edit to a job can still be written into the original.
 *
 * Each step needs evidence and otherwise leaves the line alone: a wrong repair would do more harm than none.
 */
export interface RepairedLine {
  /** 1-based line of the original text where this begins, and the last one it takes in. */
  number: number;
  last: number;
  raw: string;
  /**
   * Stands inside a job without being part of its text. "skill": an item from another column of the page.
   * "name": perhaps that, perhaps something about the job; it stays there and the job is unsure.
   * "heading" and "item": a section from another column, see side-sections.ts.
   */
  aside?: "skill" | "name" | "heading" | "item";
  /** Read as well as it can be, but the job it stands in deserves a look. */
  unsure?: boolean;
}

/** Signs that never begin a word, so no space is needed after them. "o" and "§" need one. */
const SIGN = "•●○◦▪▫■□▸▹►▻‣⁃∙·➢➤➔✓✔❖◆◇★☐✅\\uFFFD\\uE000-\\uF8FF";
const DASH = "\\-*+–—";
/** What the tokenizer already reads as a bullet. */
const PLAIN_BULLET = /^\s*(?:->|--|[-*+•●○◦▪▫■□▸▹►▻‣⁃∙·➢➤➔→✓✔✗☐✅–—◆◇★»>]|o|\d{1,2}[.)])\s+\S/;
const ODD_BULLET = new RegExp(`^(\\s*)(?:[${SIGN}]\\s*|§\\s+)(?=[^\\s${SIGN}])(.*)$`, "u");
const TIGHT_DASH = /^(\s*)[-–—*](?=\p{Lu}[\p{L}'’-]*\s)(?!.*[*–—-]\s*$)(.*)$/u;
const LONE_BULLET = new RegExp(`^\\s*(?:[${SIGN}§]|([${DASH}]|o))\\s*$`, "u");
const PRIVATE_USE = /[\uE000-\uF8FF\uFFFD]/;

export const isBlank = (raw: string) => !raw.trim();
export const content = (raw: string) => raw.trim();
export const isBullet = (raw: string) => PLAIN_BULLET.test(raw);

const MONTH = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|JAN|FEB|MAR|APR|MAY|JUNE?|JULY?|AUG|SEPT?|OCT|NOV|DEC)\\.?";
const YEAR = "(?:19|20)\\d{2}";
const DATE = `(?:${MONTH}\\s*${YEAR}|(?:0?[1-9]|1[0-2])\\/${YEAR}|${YEAR})`;
const NOW = "(?:Present|PRESENT|Current|CURRENT|Now|Today|Ongoing)";
const RANGE = `${DATE}\\s*(?:-{1,2}|–|—|to|until)\\s*(?:${DATE}|${NOW}(?![a-z]))`;
const GLUED_BEFORE = new RegExp(`(?<=[\\p{Ll}),]|\\p{L}\\.|(?<!\\b(?:FY|CY|SY))(?<!\\bQ)\\p{Lu}{2})(?<!\\b(?:${MONTH}))(?=${RANGE})`, "u");
const GLUED_TO = new RegExp(`(${YEAR})(to|until)(?=\\s*(?:${DATE}|${NOW}))|(${YEAR}\\s+)(to|until)(?=(?:${DATE}|${NOW}))`, "gu");
const GLUED_AFTER = new RegExp(`^(.*?${RANGE})(?=[\\p{Lu}][\\p{Ll}])(\\S.*)$`, "u");

/** "Hood River, ORSummer 2021": a region with a season or month and its year stuck to it. */
const SEASON = "(?:Spring|Summer|Fall|Autumn|Winter)";
const GLUED_PLACE = new RegExp(`(?<=\\p{L},\\s?)(\\p{Lu}{2})(?=(?:${SEASON}|${MONTH})\\s+${YEAR}(?!\\d))`, "u");
/** "Hood River, OR  Summer 2021": the second line of a job header, though it names no range. */
const PLACE_AND_DATE = new RegExp(`\\p{L},\\s?\\p{Lu}{2}\\s+(?:${SEASON}|${MONTH})\\s+${YEAR}\\s*$`, "u");

/** Known titles that also begin the names of companies, or are too general to split off a longer word. */
export const TITLE_IN_NAMES = /^(?:career|social|socials|links|online|elsewhere|bio|portfolio|overview|about|contact|expertise|recognition|projects)$/i;

export function repairPaste(source: string): RepairedLine[] {
  const lines: RepairedLine[] = source.split("\n").flatMap((line, index) =>
    // Page breaks and soft returns divide a line that the rest of the app counts as one.
    line.split(/[\v\f\u0085\u2028\u2029]/).map(raw => ({ number: index + 1, last: index + 1, raw })));
  const formFeeds = new Set<number>();
  if (source.includes("\f")) source.split("\n").forEach((line, index) => { if (line.includes("\f")) formFeeds.add(index + 1); });
  const beside = takeLeftColumn(lines), left = beside.side.length ? beside : takeLeftTable(lines);
  const columns = takeColumns(repairBullets(dropFurniture(left.main, formFeeds)));
  const sections = takeSections(joinHeaders(repairHeadings(splitWords(splitGlued(columns.main)))));
  const side = [...left.side, ...columns.side, ...sections.side].toSorted((a, b) => a.number - b.number);
  const referees = [...left.referees, ...columns.referees];
  const read = putBack(placeDates(joinWrapped(markAsides(sections.main, side))), side);
  return headerFirst(referees.length ? [...read, { ...referees[0]!, raw: "" }, ...referees] : read);
}

// --- Page numbers and repeated page headers ---------------------------------------------------------------

const NUMBER_WORD = "(?:\\d{1,2}|one(?=\\s+of)|two|three|four|five|six)";
const PAGE_MARK = new RegExp(`\\b(?:page|pg\\.?|p\\.)\\s*${NUMBER_WORD}(?:\\s*(?:of|/)\\s*${NUMBER_WORD})?(?![\\w])`, "i");
const CONTINUED = /\(?\b(?:continued|cont['’]?d\.?|cont\.)(?:\s+(?:on|from)\s+(?:the\s+)?(?:next|previous)\s+page)?(?!\w)\)?/i;
const DOCUMENT_WORD = /(?<!\p{L})(?:r[ée]sum[ée]|curriculum vitae|cv)(?!\p{L})(?:\s+(?:of|for)\b)?/iu;
const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\d@]+/gu, " ").trim();
const digits = (text: string) => text.replace(/\D/g, "");

export const NICKNAME = /\s+["“”„'‘(][\p{L}. -]{2,20}["“”'’)](?=\s\p{Lu})/u;

interface Identity { name: string; /** The whole first line, with "CPA" or a place behind the name. */ first: string; lines: Set<string>; email: string | null; phone: string | null; end: number }

/** The name and contact lines at the top, when the first line is a person's name over an email or phone. */
function identityOf(lines: readonly RepairedLine[]): Identity | null {
  const top: { text: string; index: number }[] = [];
  for (let i = 0; i < lines.length && top.length < 7; i++) {
    const text = content(lines[i]!.raw).replace(/^#+\s*|\*\*/g, "");
    if (!text) continue;
    if (top.length && (classifySectionTitle(text)?.strength === "strong" || hasDateRange(text))) break;
    top.push({ text, index: i });
  }
  // Patricia "Patty" Nowak: the pages after the first may leave the nickname out.
  const first = (top[0]?.text.slice(0, 160).split(/\s*[|•,]\s*|\s+[-–—]\s+/)[0]?.trim() ?? "").replace(NICKNAME, "");
  if (!/^\p{Lu}[\p{L}'’.-]*(?:\s+[\p{L}'’.-]+){1,4}$/u.test(first) || classifySectionTitle(first) || roleScore(first) || looksLikeOrganization(first)) return null;
  const joined = top.map(line => line.text).join("\n");
  const email = EMAIL_RE.exec(joined)?.[0] ?? null;
  const phone = top.map(line => findPhone(line.text)).find(Boolean) ?? null;
  if (!email && !phone) return null;
  return { name: first, first: top[0]!.text, lines: new Set(top.map(line => key(line.text))), email, phone, end: top.at(-1)!.index };
}

const PLACE = /^\p{Lu}[\p{L}.' -]+,?\s\p{Lu}{2}(?:\s+\d{5})?$/u;
const isContactLine = (text: string) => text.split(/\s*[|•·]\s*|\s{3,}/).every(part => EMAIL_RE.exec(part)?.[0] === part || findPhone(part) === part || isLocationLike(part) || PLACE.test(part) || /^(?:https?:\/\/|www\.)\S+$|^[\w-]+(?:\.[\w-]+)+(?:\/\S*)?$/i.test(part));

/**
 * A page copied with its side column first: the name and contact lines stand in a paragraph of their own below those
 * sections. They go to the top. A referee's name and address look the same, so the address has to be made of the
 * name, and below a References heading the referees have to be written in another way.
 */
function headerFirst(lines: RepairedLine[]): RepairedLine[] {
  const top = lines.find(line => !isBlank(line.raw));
  if (!top || !startsSection(top.raw) && !sideKind(content(top.raw)) && !isReferenceHeading(content(top.raw))) return lines;
  const found: { from: number; to: number; own: boolean; jobs: boolean; hidden: boolean; others: boolean }[] = [];
  let hidden = false, others = false;
  for (let i = 0; i < lines.length; i++) {
    const text = content(lines[i]!.raw);
    if (!text) continue;
    if (isReferenceHeading(text)) { hidden = true; others = false; continue; }
    if (startsSection(lines[i]!.raw)) { hidden = false; continue; }
    const name = text.replace(NICKNAME, "");
    let to = i + 1;
    while (to < i + 6 && lines[to] && !isBlank(lines[to]!.raw) && isContactLine(content(lines[to]!.raw))) to++;
    const person = i > 0 && isBlank(lines[i - 1]!.raw) && to > i + 1 && /^\p{Lu}[\p{L}'’.-]*(?:\s+[\p{L}'’.-]+){1,4}$/u.test(name) && !roleScore(name) && !looksLikeOrganization(name) && !classifySectionTitle(name);
    if (!person) { others ||= hidden; continue; }
    const below = lines.slice(i + 1, to).map(line => content(line.raw)).join(" | ");
    const local = plainLetters(EMAIL_RE.exec(below)?.[0].split("@")[0] ?? ""), words = name.split(/\s+/).map(plainLetters), last = words.at(-1)!;
    const next = lines.slice(to).find(line => !isBlank(line.raw));
    if (!local && findPhone(below) === null) continue;
    found.push({ from: i, to, own: last.length >= 3 && local.includes(last) || words[0]!.length >= 4 && local.includes(words[0]!), hidden, others,
      jobs: !!next && opensJobs(next.raw) === true });
    if (next && !startsSection(next.raw) && opensJobs(next.raw) !== true) found.at(-1)!.own = found.at(-1)!.jobs = false;
    i = to - 1;
  }
  const [block] = found;
  if (found.length !== 1 || !block || !(block.hidden ? block.own && block.others : block.own || block.jobs)) return lines;
  return [...lines.slice(block.from, block.to), { ...lines[block.from]!, raw: "" }, ...lines.slice(0, block.from), ...lines.slice(block.to)];
}
const plainLetters = (value: string) => value.normalize("NFD").replace(/[^\p{L}]/gu, "").toLowerCase();

/** The nearest line above or below that is not blank. */
function neighbour(lines: readonly RepairedLine[], index: number, step: 1 | -1): number {
  let i = index + step;
  while (lines[i] && isBlank(lines[i]!.raw)) i += step;
  return i;
}

function dropFurniture(lines: RepairedLine[], formFeeds: ReadonlySet<number>): RepairedLine[] {
  const identity = identityOf(lines);
  const nameWords = identity ? new RegExp(`(?<!\\p{L})${identity.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, `(?:${NICKNAME.source.replace(/\(\?=.*$/, "")})?\\s+`)}(?!\\p{L})`, "iu") : null;
  /** "mark": says that it is a page's; "name": the name again; "contact": contact details again. */
  const kindOf = (raw: string, index: number): "mark" | "name" | "contact" | null => {
    let rest = content(raw);
    if (!rest || rest.length > 160) return null;
    if (/^[-–—]\s*\d{1,2}\s*[-–—]$/.test(rest)) return "mark";
    const body = identity !== null && index > identity.end;
    const paged = PAGE_MARK.test(rest), continued = CONTINUED.test(rest);
    if (!paged && !continued && !body) return null;
    if (paged) rest = rest.replace(PAGE_MARK, " ");
    if (continued) rest = rest.replace(CONTINUED, " ");
    const named = body && nameWords!.test(rest);
    if (named) {
      rest = rest.replace(rest.includes(identity.first) ? identity.first : nameWords!, " ");
      if (/^[\s|•·,–—-]*\d{1,2}[\s|•·,–—-]*$/.test(rest)) return "mark";
    }
    let contact = false;
    if (body && !isBullet(raw)) {
      const phone = identity.phone && findPhone(rest);
      if (identity.email && rest.toLowerCase().includes(identity.email.toLowerCase())) { rest = rest.toLowerCase().replace(identity.email.toLowerCase(), " "); contact = true; }
      if (phone && digits(phone) === digits(identity.phone!)) { rest = rest.replace(phone, " "); contact = true; }
      if ((contact || named) && identity.lines.has(key(raw))) rest = "";
    }
    if (paged || continued || named) rest = rest.replace(DOCUMENT_WORD, " ");
    if (/[\p{L}\d]/u.test(rest)) return null;
    return paged || continued ? "mark" : named ? "name" : contact ? "contact" : null;
  };
  const kinds = lines.map((line, index) => kindOf(line.raw, index));
  countPages(lines, kinds, formFeeds);
  repeatedHeadings(lines, kinds);
  if (kinds.every(kind => kind === null)) return lines;

  // A name on its own can also be the employer of someone who works for themselves; contact details can be a
  // Contact section. Beside a page mark or each other they are a page header.
  const drop = kinds.map((kind, index) => {
    if (kind === null || kind === "mark") return kind !== null;
    if (kinds[neighbour(lines, index, 1)] || kinds[neighbour(lines, index, -1)]) return true;
    if (kind === "contact") return false;
    return !lines.slice(index + 1, index + 3).some(line => hasDateRange(line.raw)) && !hasDateRange(lines[index - 1]?.raw ?? "");
  });
  // The headline under a repeated name goes with it.
  drop.forEach((dropped, index) => {
    const next = lines[index + 1];
    if (dropped && kinds[index] === "name" && next && !drop[index + 1] && identity!.lines.has(key(next.raw)) && (!lines[index + 2] || isBlank(lines[index + 2]!.raw) || isBullet(lines[index + 2]!.raw) || ODD_BULLET.test(lines[index + 2]!.raw) || drop[index + 2])) drop[index + 1] = true;
  });

  const kept: RepairedLine[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!drop[i]) { kept.push(lines[i]!); continue; }
    let after = i + 1;
    while (lines[after] && (drop[after] || isBlank(lines[after]!.raw))) after++;
    // The page break fell inside a sentence: close the gap, so that the two halves meet again.
    const above = kept.findLast(line => !isBlank(line.raw)), below = lines[after];
    if (above && below && !/[.!?:]$/.test(content(above.raw)) && !isBullet(below.raw) && /^\p{Ll}/u.test(content(below.raw)) && wordCount(above.raw) >= 3) {
      while (kept.length && isBlank(kept.at(-1)!.raw)) kept.pop();
      i = after - 1;
    }
  }
  return kept;
}

/** Bare page numbers: "2 / 3" in a run that counts up, or a number alone at a page break. */
function countPages(lines: readonly RepairedLine[], kinds: (string | null)[], formFeeds: ReadonlySet<number>) {
  const fractions: { index: number; page: number; total: number }[] = [];
  let seen = 0, expected = 0;
  lines.forEach((line, index) => {
    const text = content(line.raw);
    if (!text) return;
    seen++;
    const fraction = /^(\d{1,2})\s*(?:\/|of)\s*(\d{1,2})$/i.exec(text);
    if (fraction) fractions.push({ index, page: Number(fraction[1]), total: Number(fraction[2]) });
    if (!/^\d{1,2}$/.test(text)) return;
    const page = Number(text);
    const beside = [neighbour(lines, index, 1), neighbour(lines, index, -1)].some(at => kinds[at]);
    if (beside || formFeeds.has(line.number) || formFeeds.has(line.number + 1) || (page === expected ? seen > 5 : page <= 2 && seen > 12) && (isBlank(lines[index - 1]?.raw ?? "") || isBlank(lines[index + 1]?.raw ?? ""))) {
      kinds[index] = "mark";
      expected = page + 1;
      seen = 0;
    }
  });
  const [first] = fractions;
  // "4/5" under a language is a rating.
  if (first && first.page <= 2 && first.total >= 2 && first.total <= 12 && first.index > 5 && fractions.every((it, i) => it.page === first.page + i && it.page <= it.total && it.total === first.total))
    for (const { index } of fractions) kinds[index] = "mark";
}

/** "Experience (continued)" while Experience is still the open section. */
function repeatedHeadings(lines: readonly RepairedLine[], kinds: (string | null)[]) {
  let open: string | null = null;
  lines.forEach((line, index) => {
    const text = content(line.raw);
    if (!text || text.length > 60 || isBullet(line.raw)) return;
    const continued = CONTINUED.test(text);
    const title = key(continued ? text.replace(CONTINUED, " ") : text);
    if (continued && title && title === open) kinds[index] = "mark";
    else if (classifySectionTitle(text)?.strength === "strong") open = title;
  });
}

// --- Bullet signs ------------------------------------------------------------------------------------------

/** A line that begins with an icon rather than a bullet: contact details, or a heading. */
const isIconLine = (text: string) => EMAIL_RE.test(text) || findPhone(text) !== null && wordCount(text) <= 5 || /^(?:https?:|www\.|linkedin\b|github\b)/i.test(text) ||
  isLocationLike(text) || classifySectionTitle(text)?.strength === "strong";

/** What symbol fonts leave behind when their bullets lose the font. Only these are trusted without a space after them. */
const FONT_SIGN = /^\s*([lnquvwØüà])(?=\p{Lu}[\p{Ll}'’-]*\s)/u;
const LETTER_SIGN = /^\s*([\p{Ll}Ø])\s+(?=[\p{Lu}\d])/u;

/** The letters that stand where the bullets were: one that begins three lines or more, in a résumé with few other bullets. */
function letterSigns(lines: readonly RepairedLine[]): ReadonlySet<string> {
  const counts = new Map<string, number>();
  let signed = 0;
  for (const { raw } of lines) {
    if (PLAIN_BULLET.test(raw) || ODD_BULLET.test(raw)) { signed++; continue; }
    const letter = (LETTER_SIGN.exec(raw) ?? FONT_SIGN.exec(raw))?.[1];
    // "a" and "i" are words, "x" counts, and "o" is a bullet already.
    if (letter && !/[aeiox]/.test(letter)) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count >= 3 && count > signed).map(([letter]) => letter));
}

function repairBullets(written: RepairedLine[]): RepairedLine[] {
  const letters = letterSigns(written);
  const lines = !letters.size ? written : written.map(line => {
    const match = LETTER_SIGN.exec(line.raw) ?? FONT_SIGN.exec(line.raw);
    return match && letters.has(match[1]!) ? { ...line, raw: "• " + line.raw.slice(match[0].length) } : line;
  });
  const tight = lines.filter(line => TIGHT_DASH.test(line.raw)).length >= 2;
  const repaired = lines.map(line => {
    const { raw } = line;
    if (PLAIN_BULLET.test(raw)) return line;
    const odd = ODD_BULLET.exec(raw);
    if (odd) return { ...line, raw: PRIVATE_USE.test(raw.trim()[0]!) && isIconLine(odd[2]!.trim()) ? odd[1]! + odd[2]! : `${odd[1]}• ${odd[2]}` };
    const dash = tight ? TIGHT_DASH.exec(raw) : null;
    return dash ? { ...line, raw: `${dash[1]}- ${dash[2]!.trim()}` } : line;
  });

  // A sign that lost its text: the text is on the next line.
  const lone = repaired.map(line => LONE_BULLET.exec(line.raw));
  const plainLone = lone.filter(match => match?.[1]).length;
  if (!lone.some(Boolean)) return stripIcons(repaired);
  const result: RepairedLine[] = [];
  for (let i = 0; i < repaired.length; i++) {
    const match = lone[i];
    if (!match || match[1] && plainLone < 2) { result.push(repaired[i]!); continue; }
    let run = i + 1;
    while (lone[run]) run++;
    const signs = run - i;
    let at = run;
    while (repaired[at] && at < run + 2 && isBlank(repaired[at]!.raw)) at++;
    const texts: RepairedLine[] = [];
    while (repaired[at + texts.length] && !isBlank(repaired[at + texts.length]!.raw) && !lone[at + texts.length]) texts.push(repaired[at + texts.length]!);
    // A sign can also be a separator above the next job.
    const usable = (line: RepairedLine | undefined) => !!line && !isBullet(line.raw) && !isHeadingText(content(line.raw)) &&
      !(isNameLike(content(line.raw)) && texts.slice(texts.indexOf(line), texts.indexOf(line) + 3).some(below => hasDateRange(below.raw)));
    if (signs === 1 && usable(texts[0])) {
      result.push({ number: repaired[i]!.number, last: texts[0]!.last, raw: "• " + content(texts[0]!.raw) });
      i = at;
    } else {
      // All the signs, then all the texts: only when they pair off.
      if (signs > 1 && texts.length === signs && texts.every(usable)) {
        result.push(...texts.map(line => ({ ...line, raw: "• " + content(line.raw) })));
        i = at + signs - 1;
      } else i = run - 1;
    }
  }
  return stripIcons(result);
}

/** Icons left inside a line, such as the envelope before an email address. */
const stripIcons = (lines: RepairedLine[]) => lines.map(line => PRIVATE_USE.test(line.raw) ? { ...line, raw: line.raw.replace(/\s*[\uE000-\uF8FF]\s*/g, " | ").replace(/^ \| | \| $/g, "").replace(/\uFFFD/g, " ") } : line);

// --- Glued words -------------------------------------------------------------------------------------------

function splitGlued(lines: RepairedLine[]): RepairedLine[] {
  const titles = new Set<string>();
  const headed = lines.some(line => gluedTitle(line.raw));
  if (headed) for (const line of lines) {
    const match = line.raw.length <= 60 && !isBullet(line.raw) ? classifySectionTitle(content(line.raw)) : null;
    if (match) titles.add(match.kind);
  }
  /** Whether a bullet's text goes on in the line below this one. */
  const wrapsBelow = (index: number) => { const next = lines[index + 1]?.raw ?? ""; return owned[index] === true && owned[index + 1] === true && !isBullet(next) && !isBlank(next); };
  const owned = lines.some(line => TIGHT_SIGN.test(line.raw) || line.raw.search(STOPPED_SIGN) >= 0) ? bulletLines(lines) : [];
  return lines.flatMap((line, index) => {
    if (isBlank(line.raw)) return [line];
    const glued = headed ? gluedTitle(line.raw) : null;
    // "SkillsFuture" over a title and its dates is an employer.
    const dated = [glued?.rest ?? "", ...lines.slice(index + 1, index + 3).map(below => below.raw)].some(text => hasDateRange(text));
    const kind = glued && classifySectionTitle(glued.title)!.kind;
    if (glued && kind && !titles.has(kind) && (!dated || kind === "experience" || kind === "education" && looksLikeInstitution(glued.rest))) {
      const own = [{ ...line, raw: "" }, { ...line, raw: glued.title }];
      return [...own, ...splitDates({ ...line, raw: glued.rest }, lines[index + 1])];
    }
    return splitDates(line, lines[index + 1]).flatMap(splitBullets).flatMap(piece => splitStopped(piece, wrapsBelow(index), wrapsBelow(index - 1)))
      .flatMap(piece => splitHyphens(piece, wrapsBelow(index), wrapsBelow(index - 1)));
  });
}

/** "SkillsForklift, pallet jack" and "WORK EXPERIENCELine Cook". */
function gluedTitle(raw: string): { title: string; rest: string } | null {
  const text = content(raw);
  if (isBullet(raw)) return null;
  const match = /^((?:\p{Lu}[\p{Lu}&]*\s+)*\p{Lu}{3,})(\p{Lu}\p{Ll}.*)$/u.exec(text) ??
    /^((?:\p{Lu}\p{Ll}+\s+(?:(?:and|&|of)\s+)?){0,2}\p{Lu}?\p{Ll}{3,})(\p{Lu}[\p{L}\d].*)$/u.exec(text);
  if (!match || TITLE_IN_NAMES.test(match[1]!) || /^\p{Lu}?\p{Ll}+\p{Lu}/u.test(match[2]!) || /^\p{Lu}+$/u.test(match[2]!)) return null;
  return classifySectionTitle(match[1]!)?.strength === "strong" ? { title: match[1]!, rest: match[2]! } : null;
}

/** "Line Cook2019 – 2022", "2021to Present" and "PresentManaged the front desk". */
function splitDates(line: RepairedLine, below: RepairedLine | undefined): RepairedLine[] {
  if (!/(?:19|20)\d{2}/.test(line.raw)) return [line];
  let raw = line.raw.replace(GLUED_TO, (_match, year = "", to = "", spaced = "", other = "") => `${year}${spaced.trim()} ${to}${other} `);
  if (!isBullet(raw)) raw = raw.replace(GLUED_BEFORE, "  ").replace(GLUED_PLACE, region => isRegionName(region) ? region + "  " : region);
  const after = isBullet(raw) ? null : GLUED_AFTER.exec(raw);
  if (!after) return raw === line.raw ? [line] : [{ ...line, raw }];
  const rest = after[2]!;
  const duty = wordCount(rest) >= 4 && !!below && isBullet(below.raw) && !hasDateRange(rest);
  return [{ ...line, raw: after[1]! }, { ...line, raw: (duty ? "• " : "") + rest }];
}

const INLINE_SIGN = /\s*[•●▪◦■➢✓❖]\s*(?=\p{Lu})/u;
/** Bullets that lost their line breaks: "• Fed calves • Cleaned the barn every morning". */
function splitBullets(line: RepairedLine): RepairedLine[] {
  const text = content(line.raw);
  if (!/.[•●▪◦■➢✓❖]/u.test(text) || EMAIL_RE.test(text)) return [line];
  const sign = /^[•●▪◦■➢✓❖]/u.test(text);
  const pieces = text.replace(/^[•●▪◦■➢✓❖]\s*/u, "").split(INLINE_SIGN).map(piece => piece.trim()).filter(Boolean);
  const dated = !sign && hasDateRange(pieces[0]!);
  const duties = dated ? pieces.slice(1) : pieces;
  if (pieces.length < 2 || !sign && !dated || !duties.every(piece => wordCount(piece) >= 4 && !hasDateRange(piece) && /\s\p{Ll}/u.test(piece))) return [line];
  return [...(dated ? [{ ...line, raw: pieces[0]! }] : []), ...duties.map(piece => ({ ...line, raw: "• " + piece }))];
}

/** The end of one duty with the next one's hyphen stuck to it: "older homes- Photograph cracked liners". */
const TIGHT_SIGN = /(?<=[\p{Ll}\d)\]%.!?])([-–*])\s+(?=\p{Lu})/u;
/** Hyphen bullets that lost their line breaks. Each needs four words, but for a half that goes on in another line. */
function splitHyphens(line: RepairedLine, below: boolean, above: boolean): RepairedLine[] {
  const text = content(line.raw), sign = /^([-–*])\s/.exec(text)?.[1] ?? null;
  if (!sign && !(above && !isBullet(line.raw)) || !TIGHT_SIGN.test(text)) return [line];
  // The signs that divide the text stand between the pieces.
  const [first, ...rest] = text.replace(/^[-–*]\s+/, "").split(new RegExp(TIGHT_SIGN.source, "gu"));
  const duties = rest.filter((_, i) => i % 2);
  const signs = rest.filter((_, i) => i % 2 === 0);
  const whole = (piece: string, half: boolean) => (half || wordCount(piece) >= 4) && !hasDateRange(piece);
  if (!whole(first!, !sign) || signs.some(other => other !== (sign ?? signs[0])) || !duties.every((piece, i) => whole(piece, below && i === duties.length - 1))) return [line];
  return [{ ...line, raw: sign ? `${sign} ${first}` : first! }, ...duties.map(piece => ({ ...line, raw: `${sign ?? signs[0]} ${piece}` }))];
}

/** The next duty's sign behind the full stop of the one before: "older homes. - Photograph". Not "Mon. - Fri." or "Dock A. - Dock B". */
const STOPPED_SIGN = /(?<=[.!?][)"”]?)(?<!(?<!\p{L})\p{Lu}\p{L}{0,3}\.|(?<!\p{L})(?:dept|approx|no|vs)\.)\s+([-–])\s+(?=\p{Lu})/gu;
/** Hyphen bullets whose line break became a space. The full stops are the evidence, so all but the last have to have one. */
function splitStopped(line: RepairedLine, below: boolean, above: boolean): RepairedLine[] {
  const text = content(line.raw), sign = /^([-–])\s/.exec(text)?.[1] ?? null;
  if (!sign && !(above && !isBullet(line.raw))) return [line];
  const [first, ...rest] = text.replace(/^[-–]\s+/, "").split(STOPPED_SIGN);
  const duties = rest.filter((_, i) => i % 2), signs = rest.filter((_, i) => i % 2 === 0);
  if (!duties.length || sign && wordCount(first!) < 4 || signs.some(other => other !== (sign ?? signs[0]))) return [line];
  if (!duties.every((piece, i) => below && i === duties.length - 1 || wordCount(piece) >= 4 && !hasDateRange(piece))) return [line];
  return [{ ...line, raw: sign ? `${sign} ${first}` : first! }, ...duties.map(piece => ({ ...line, raw: `${sign ?? signs[0]} ${piece}` }))];
}

/** Words for somebody's place in a business, whatever the business is, beyond the ones that name a job by themselves. */
const TITLE_NOUN = /^(?:helper|clerk|attendant|representative|agent|worker|supervisor|trainee|aide|assistant|tech|associate)$/i;
/** These also end the names of products and companies. */
const LOOSE_TITLE = /^(?:product|staff|dev|server|partner|senior|junior|principal|fellow|architect)$/i;
/** "BinderyLead": two or more whole words. "McKenzie", "LaRoche" and "DevOps" have a shorter part. */
const HUMPS = /(?<![\p{L}\d./@&'’-])(?!(?:Mac|Van|Von|Fitz|Des)\p{Lu})(?:\p{Lu}\p{Ll}{2,}){2,}(?![\p{L}\d/@]|\.\p{L})/gu;
const TIGHT_COMMA = /(?<=\p{L}{3}),(?=\p{L}{3})/gu;
const TIGHT_STOP = /(?<=\p{Ll}{3})\.(?=(?!Com|Net|Org)\p{Lu}\p{Ll}*\s\p{Ll})/gu;
const apart = (word: string) => word.replace(/(?<=\p{Ll})(?=\p{Lu})/gu, " ");
const isBusinessNoun = (word: string) => ORGANIZATION_ENDING.test("Any " + word) || ORGANIZATION_NOUN.test("Any " + word);

/**
 * "BinderyLead, Oak Mill" and "Cook,Oak Mill": spaces that a job heading lost. A capital inside a word is also how
 * products and companies are written, so a title is divided only before a word for somebody's position, and any
 * other name only when the text spells it apart elsewhere, or when words are glued elsewhere too and it ends in a
 * word for a business. What is left in such a résumé is reported as unsure.
 */
function splitWords(lines: RepairedLine[]): RepairedLine[] {
  const spaced = lines.map(line => {
    if (!isBullet(line.raw) || !/\p{L}[,.]\p{L}/u.test(line.raw)) return line;
    const raw = line.raw.split(/(\s+)/).map(word => /[@/\d]|\.\p{Ll}/u.test(word) ? word : word.replace(TIGHT_COMMA, ", ")).join("").replace(TIGHT_STOP, ". ");
    return raw === line.raw ? line : { ...line, raw };
  });
  if (!lines.some(line => /\p{Ll}(?:[,-]|\p{L}*)\p{Lu}/u.test(line.raw))) return spaced;
  const all = lines.map(line => line.raw).join("\n");
  const heads = spaced.map((line, i) => {
    const text = content(line.raw);
    if (!text || isBullet(text) || wordCount(text) > 14 || /[.!?]$/.test(text) || startsSection(text) || EMAIL_RE.test(text)) return false;
    if (hasDateRange(text)) return true;
    const above = spaced[i - 1]?.raw ?? "", next = spaced[i + 1]?.raw ?? "", after = spaced[i + 2]?.raw ?? "";
    if (hasDateRange(above) && !isBullet(above) && wordCount(above) <= 10) return true;
    return !isBlank(next) && !isBullet(next) && (hasDateRange(next) || PLACE_AND_DATE.test(next) || !isBullet(after) && hasDateRange(after));
  });
  let glue = false;
  const first = spaced.map((line, i) => {
    if (!heads[i]) return line;
    const raw = splitTitleHyphen(spaced, i).replace(/(?<=\p{Ll}{2}),(?=\p{Lu}\p{Ll})/gu, ", ").replace(HUMPS, (word, at: number, whole: string) => {
      const split = apart(word), last = split.split(" ").at(-1)!;
      if (all.includes(split)) { glue = true; return split; }
      const rest = whole.slice(at + word.length);
      const title = (TITLE_NOUN.test(last) || isWholeKnownRole(last)) && !LOOSE_TITLE.test(last) &&
        (!rest.trim() || /^\s*(?:[,|(]|[-–—]\s)|^\s+(?:at|for|@)\s|^\s{2,}/.test(rest) || findDateRange(rest.trim())?.index === 0);
      // "Cook, MasterBaker": the title is there already.
      const others = whole.slice(0, at).split(/[,|]|\s[-–—]\s/).slice(0, -1);
      // "Payments Tester    Harborline MediTech": so it is in the column before.
      const cells = whole.slice(0, at).split(/\s*\|\s*|\s{3,}/).slice(0, -1).filter(cell => !isLocationLike(cell) && !looksLikeOrganization(cell));
      if (!title || others.some(part => hasRoleEnding(part)) || cells.some(endsLikeTitle)) return word;
      glue = true;
      return split;
    });
    return raw === line.raw ? line : { ...line, raw };
  });
  if (!glue) return first;
  return first.map((line, i) => {
    if (!heads[i]) return line;
    const raw = line.raw.replace(HUMPS, word => isBusinessNoun(apart(word).split(" ").at(-1)!) ? apart(word) : word);
    const left = raw.match(HUMPS) !== null;
    return raw === line.raw && !left ? line : { ...line, raw, ...(left ? { unsure: true } : {}) };
  });
}

/**
 * "Puppet Builder-Moonlantern Theatre": the hyphen between a title and its employer without its spaces. The line has
 * to be the whole header but for the dates, or "Harris Teeter-Kroger Foods" under "Cashier" would be divided too.
 */
function splitTitleHyphen(lines: readonly RepairedLine[], index: number): string {
  const { raw } = lines[index]!;
  if (!/\p{Ll}-\p{Lu}/u.test(raw)) return raw;
  const isText = (at: number) => { const other = lines[at]?.raw ?? ""; return !isBlank(other) && !isBullet(other) && !startsSection(other); };
  const own = findDateRange(raw), dated = own !== null && hasDateRange(raw);
  if (isText(index - 1) && !/[.!?]$/.test(content(lines[index - 1]!.raw)) && !/^\p{Ll}/u.test(content(lines[index - 1]!.raw)) || !dated && !hasDateRange(lines[index + 1]?.raw ?? "") || dated && isText(index + 1)) return raw;
  const head = content(dated ? removeDateText(raw, own) : raw).replace(/[\s,|(–-]+$/, "");
  if (splitParts(head).length > 1 || /,\s|\s(?:at|for)\s/.test(head)) return raw;
  for (const { index: at } of head.matchAll(/(?<=\p{Ll})-(?=\p{Lu})/gu)) {
    const title = head.slice(0, at), employer = head.slice(at + 1);
    if (!endsLikeTitle(title) || endsLikeTitle(employer) || wordCount(title) > 6) continue;
    // "Baker-Polito Company" is one name, and nothing here says otherwise.
    if (wordCount(title) < 2 || wordCount(employer) < 2 && !isBusinessNoun(employer)) continue;
    return raw.replace(`${title}-${employer}`, `${title} - ${employer}`);
  }
  return raw;
}

// --- Headers broken over two lines -------------------------------------------------------------------------

const RANGE_END = new RegExp(`(?:^|[^\\p{L}\\d])${DATE}$`, "u");
const DASH_REST = new RegExp(`^(?:[-–—]{1,2}|to|until)\\s*(?:${DATE}|${NOW}|now|present|current|today)(\\)?)$`, "u");

/** Joins a date range that was broken before its dash, and a title that was broken between two words. */
function joinHeaders(lines: RepairedLine[]): RepairedLine[] {
  const result: RepairedLine[] = [];
  for (const line of lines) {
    const above = result.at(-1), text = content(line.raw), end = above?.raw.trimEnd() ?? "";
    const rest = above && !isBullet(above.raw) && RANGE_END.test(end) && !hasClosedRange(above.raw) ? DASH_REST.exec(text) : null;
    if (rest && /\([^()]*$/.test(end) === (rest[1] !== "")) result[result.length - 1] = { ...above!, last: line.last, raw: `${end} ${text}` };
    else result.push(line);
  }
  return joinTitles(joinBroken(result));
}

const HEADER_DIVIDER = /(\s{3,}|\s*\|\s*|\s+[-–—]\s+|\s(?:at|for|@)\s|:\s+|,\s+)/;
const TOWN = /^[^,|]{2,30},\s*\p{Lu}{2}$/u;

/**
 * What a job header is made of, line by line: "x - x / d | place". Names and titles look alike here, so two jobs
 * written the same way have the same shape, and one that was broken over a line more has another.
 */
function headerShape(lines: readonly string[]): { shape: string; names: string[] } {
  const names: string[] = [];
  const shape = lines.map(raw => {
    const dates = findDateRange(raw);
    const text = (dates ? `${raw.slice(0, dates.index)}\0${raw.slice(dates.index + dates.text.length)}` : raw).trim();
    return text.split(/(\s{3,}|\s*\|\s*|\s+[-–—]\s+)/).map((part, i) => {
      if (i % 2) return /\S/.test(part) ? part.includes("|") ? "|" : "-" : "   ";
      const place = /^(.*?)(?:,\s+|\s*\()([^,()]+,\s*\p{Lu}{2})(\)?)$/u.exec(part);
      const rest = TOWN.test(part) && isLocationLike(part) ? "" : place && isLocationLike(place[2]!) ? place[1]! : part;
      const pieces = rest.split(/(\s(?:at|for|@)\s|:\s+|,\s+)/).map((piece, at) => {
        if (at % 2) return piece.trim();
        if (!/\p{L}/u.test(piece)) return piece.includes("\0") ? "d" : "";
        names.push(piece.replace(/\0/g, "").replace(/^[\s(:]+|[\s(:,]+$/g, ""));
        return piece.includes("\0") ? "xd" : "x";
      });
      return pieces.join("") + (rest !== part ? "p" : "");
    }).join("");
  }).join("/");
  return { shape, names };
}

/**
 * A title or an employer broken over two lines, shown by the other jobs: one of them has a line less, and this one has
 * the same shape as soon as two of its lines are one. Where no job is whole, two that were broken in different places
 * and agree once they are joined show the same. An employer over "Title - Department" looks alike too, so a line that
 * could stand alone is joined only when the words agree as well.
 */
function joinBroken(lines: RepairedLine[]): RepairedLine[] {
  type Join = { at: number; shape: string; slot: number; left: string; right: string; alone: "above" | "below" | "both" | null };
  const blocks: { shape: string; size: number; names: string[]; joins: Join[] }[] = [];
  let jobs = false;
  for (let i = 0; i < lines.length; i++) {
    const { raw } = lines[i]!, opens = opensJobs(raw), above = lines[i - 1]?.raw ?? "";
    if (opens !== null) { jobs = opens; continue; }
    if (!jobs || isBlank(raw) || isBullet(raw) || !isBlank(above) && !isBullet(above) && opensJobs(above) === null && !/[.!?]$/.test(content(above)) && !/^\p{Ll}/u.test(content(above))) continue;
    const block: string[] = [];
    let dated = -1;
    for (let at = i; at < i + 6 && lines[at]; at++) {
      const line = lines[at]!.raw, text = content(line);
      if (!text || isBullet(line) || text.length > 160 || opensJobs(line) !== null || !/^[(\p{Lu}\d]/u.test(text) || /[.!?]$/.test(text) && LINKED.test(text) || dated > 0 || dated === 0 && at > i + 1) break;
      if (hasDateRange(line)) { if (dated >= 0) break; dated = at - i; }
      block.push(text);
    }
    if (dated < 0) continue;
    // Below dates that come first the next line can be the employer's or the first of the text.
    if (dated === 0 && block.length > 1 && !(isNameLike(block[1]! + " ") && wordCount(block[1]!) <= 10)) block.length = 1;
    const { shape, names } = headerShape(block);
    const joins = block.slice(1).flatMap((below, at): Join[] => {
      const first = block[at]!, left = first.split(HEADER_DIVIDER).at(-1)!.trim(), right = below.split(HEADER_DIVIDER)[0]!.trim();
      if (!canBeHalves(left, right)) return [];
      const rest = (skip: number) => headerShape(block.filter((_, other) => other !== skip)).shape;
      const joined = headerShape([...block.slice(0, at), `${first} ${below}`, ...block.slice(at + 2)]);
      const alone = [rest(at) === joined.shape, rest(at + 1) === joined.shape];
      return [{ at: i + at, shape: joined.shape, slot: joined.names.findIndex(name => name === `${left} ${right}`), left, right,
        alone: alone[0] && alone[1] ? "both" : alone[0] ? "below" : alone[1] ? "above" : null }];
    });
    blocks.push({ shape, size: block.length, names, joins });
  }
  if (blocks.length < 2 || !blocks.some(block => block.joins.length)) return lines;

  let all: string | null = null;
  const written = (join: Join) => new RegExp(`(?<!\\p{L})${`${join.left} ${join.right}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[ \\t]+")}(?!\\p{L})`, "iu").test(all ??= lines.map(line => line.raw).join("\n"));
  /** Broken in more than one place, so it is not simply how this person writes. */
  const shared = new Map<string, Set<number>>();
  for (const block of blocks) for (const join of block.joins) shared.set(join.shape, (shared.get(join.shape) ?? new Set()).add(join.slot));
  const everywhere = (shape: string) => (shared.get(shape)?.size ?? 0) > 1 && blocks.every(block => block.joins.some(join => join.shape === shape));
  const found = new Map<number, boolean>();
  for (const block of blocks) {
    const whole = (shape: string) => blocks.filter(other => other !== block && other.shape === shape && other.size < block.size);
    const fitting = block.joins.flatMap(join => {
      if (join.slot < 0) return [];
      const models = whole(join.shape);
      if (!models.length && !everywhere(join.shape)) return [];
      if (written(join)) return [{ join, sure: true, proven: true }];
      const isTitle = endsLikeTitle(join.right) && !looksLikeOrganization(join.right);
      const only = block.names.filter(name => name !== join.left && name !== join.right);
      const backwards = models.some(model => model.names.some((name, i) => i !== join.slot && endsLikeTitle(name)) || looksLikeOrganization(model.names[join.slot] ?? ""));
      /** The company is in its place, and nothing in the other jobs says that this is not where the title is. */
      const beside = !backwards && only.length === 1 && (looksLikeOrganization(only[0]!) || only[0]!.includes("&"));
      /** Whether the other jobs have their title in the place of the joined words. */
      const titles = models.length ? models.filter(model => isTitleAt(model.names, join.slot)).length * 2 > models.length : isTitle;
      if (PART_OF_EMPLOYER.test(join.right) || PART_OF_EMPLOYER.test(join.left) || OWN_REMARK.test(join.right)) return [];
      // Neither line is a header without the other.
      if (join.alone === null) return isTitle && titles || wordCount(join.right) < 2 || isBusinessNoun(join.right) ? [{ join, sure: true, proven: false }] : [];
      // Three names, one to a line: only a title shows where it was broken.
      if (join.alone === "both") return isTitle && titles && wordCount(join.left) <= 2 && !endsLikeTitle(join.left) ? [{ join, sure: false, proven: false }] : [];
      if (join.alone === "above") return isTitle && (titles || beside) && !endsLikeTitle(join.left) ? [{ join, sure: titles, proven: false }] : [];
      if (wordCount(join.right) > 1 || block.names.length < 3) return [];
      // An employer's last word, then: only one that names a business, or it could be a title that is not known.
      if (!isTitle) return titles || !isBusinessNoun(join.right) && !/\p{L}(?:ery|works|house|yard)$/iu.test(join.right) ? [] : [{ join, sure: false, proven: false }];
      // A company or a heading stands over "Cook | Copper Pot" too, and there the row has all it needs.
      const at = /\s(?:at|@)\s/.test(lines[join.at + 1]!.raw);
      return titles && !endsLikeTitle(join.left) && !/^the\s/i.test(join.left) && (at || wordCount(join.left) === 1) ? [{ join, sure: false, proven: false }] : [];
    });
    const best = fitting.length > 1 ? fitting.filter(item => item.proven) : fitting;
    if (best.length === 1) found.set(best[0]!.join.at, best[0]!.sure);
  }
  if (!found.size) return lines;
  return lines.flatMap((line, i) => found.has(i - 1) ? [] : !found.has(i) ? [line] :
    [{ ...line, last: lines[i + 1]!.last, raw: `${line.raw.trimEnd()} ${content(lines[i + 1]!.raw)}`, ...(found.get(i) ? {} : { unsure: true }) }]);
}

function isTitleAt(names: readonly string[], slot: number): boolean {
  const name = names[slot] ?? "";
  return endsLikeTitle(name) || Boolean(name) && !looksLikeOrganization(name) && names.some((other, i) => i !== slot && looksLikeOrganization(other));
}

/** Two parts of one name: neither is a place, a kind of work or a whole title or company by itself. */
function canBeHalves(left: string, right: string): boolean {
  const isPart = (text: string) => /^\p{Lu}/u.test(text) && /^[\p{L}\s'’&.-]+$/u.test(text) && !/[.]$/.test(text) && !isLocationLike(text) && !isRegionName(text) && !employmentTypeOf(text) && isNameLike(text + " ") && !classifySectionTitle(text);
  return isPart(left) && isPart(right) && wordCount(left) <= 5 && wordCount(right) <= 4 && !hasRoleEnding(left) && !looksLikeOrganization(left);
}

/** "Pendulum House - Marfa, TX (01/2020" and "Larkin Bread Co, 2019 - 2022": an employer that shows as one. */
function showsEmployer(text: string): boolean {
  const dates = findDateRange(text);
  const bare = (dates ? removeDateText(text, dates) : text).replace(/[\s,|(–—-]+$/, "");
  const [name = "", ...rest] = splitParts(bare).flatMap(part => part.split(/,\s+/));
  if (!/^\p{Lu}/u.test(name) || splitParts(bare).length < 2 && isLocationLike(bare) || isLocationLike(name) || isRegionName(name) || hasRoleEnding(name)) return false;
  return looksLikeOrganization(name) || wordCount(name) > 1 && ORGANIZATION_NOUN.test(name) || isLocationLike(rest.slice(-2).join(", "));
}

/** Words that begin a title and hardly ever an employer's name. */
const RANK = /^(?:senior|junior|lead|assistant|deputy|trainee|apprentice)\s/i;
const PART_OF_EMPLOYER = /\b(?:division|department|dept|team|unit|region|branch)\b/i;

/**
 * "Antique Clock" over "Restorer, Pendulum House - Marfa, TX": the first words of a title on a line of their own. An
 * employer over a title looks the same, so the employer has to show in what follows, and not in the first line. When
 * every job is written that way it is that person's layout.
 */
function joinTitles(lines: RepairedLine[]): RepairedLine[] {
  const all = lines.map(line => line.raw).join("\n");
  let jobs = false;
  const found = new Map<number, "join" | "unsure">();
  let headers = 0;
  lines.forEach((line, i) => {
    const text = content(line.raw), next = lines[i + 1], after = lines[i + 2];
    const opens = opensJobs(line.raw);
    if (opens !== null) { jobs = opens; return; }
    if (jobs && hasDateRange(line.raw) && !isBullet(line.raw)) headers++;
    const above = lines[i - 1]?.raw ?? "";
    if (!jobs || !next || !text || isBullet(line.raw) || isBullet(next.raw) || !isBlank(above) && !isBullet(above) && !startsSection(above) && !/[.!?]$/.test(above)) return;
    if (wordCount(text) > 4 || /[^\p{L}\s'’&/]/u.test(text) || !/^\p{Lu}/u.test(text) || !isNameLike(`${text} `) || classifySectionTitle(text) || isPortfolioExtraSectionTitle(text) || hasRoleEnding(text) ||
        looksLikeOrganization(text) || ORGANIZATION_NOUN.test(text) || isLocationLike(text) || isRegionName(text) || employmentTypeOf(text)) return;
    const [, title = "", rest = ""] = /^([^,|]+?)(?:(?:,\s+|\s*\|\s*|\s+[–—-]\s+)(.+))?$/.exec(content(next.raw)) ?? [];
    if (!title || wordCount(title) > 2 || !endsLikeTitle(title) || hasAnyDate(title) || /[^\p{L}\s'’-]/u.test(title)) return;
    const employer = rest || (after && !isBullet(after.raw) ? content(after.raw) : "");
    const dated = [rest, after?.raw ?? "", rest ? "" : lines[i + 3]?.raw ?? ""].some(part => hasAnyDate(part));
    if (!employer || !dated || hasAnyDate(employer) && /^\W*$/.test(removeDateText(employer, findDateRange(employer)!))) return;
    const whole = new RegExp(`(?<!\\p{L})${`${text} ${title}`.replace(/\s+/g, "[ \\t]+")}(?!\\p{L})`, "iu").test(all);
    if (whole || showsEmployer(employer)) found.set(i, "join");
    else if ((rest || !hasAnyDate(employer)) && namesOn(employer) && !PART_OF_EMPLOYER.test(employer)) found.set(i, RANK.test(text) || splitParts(employer).slice(1).some(employmentTypeOf) ? "join" : "unsure");
  });
  if (!found.size || found.size > 1 && found.size === headers) return lines;
  // Still perhaps an employer over a title: the job is read as it stands, and says that it may be wrong.
  const joins = (i: number) => found.get(i) === "join";
  return lines.flatMap((line, i) => joins(i - 1) ? [] : found.has(i - 1) ? [{ ...line, unsure: true }] : joins(i) ? [{ ...line, last: lines[i + 1]!.last, raw: `${line.raw.trimEnd()} ${content(lines[i + 1]!.raw)}` }] : [line]);
}

// --- Headings ----------------------------------------------------------------------------------------------

/** One kind of sign at a time: with the kinds as alternatives in one loop, fifty asterisks and a word would never finish. */
const LEADER = /\s*(?:[_=~─━═▬—–-]{3,}|\.{3,}|[·•*…](?:\s*[·•*…]){2,})\s*$/u;
const DRAWN_RULE = /^\s*(?:[─━═▬—–_‾¯=~.·•*…■-]\s*){3,}$/u;
const ASCII_RULE = /^\s*([-*_=~])(?:\s*\1){2,}\s*$/;

/** A line that is a section title on its own. */
const isHeadingText = (text: string) => text.length <= 48 && (classifySectionTitle(text)?.strength === "strong" || classifySectionTitle(text) !== null && isAllCaps(text));

function repairHeadings(lines: RepairedLine[]): RepairedLine[] {
  let changed = false;
  const repaired = lines.map(line => {
    const { raw } = line;
    if (raw.length > 200 || isBlank(raw)) return line;
    let next = unspaced(raw) ?? raw;
    if (LEADER.test(next)) {
      const title = next.replace(LEADER, "").replace(/^\s*[_=~─━═▬—–]{3,}\s*/u, "");
      if (/\p{L}/u.test(title) && isHeadingText(title.trim())) next = title;
    }
    if (DRAWN_RULE.test(next) && !ASCII_RULE.test(next)) next = "";
    if (next === raw) return line;
    changed = true;
    return { ...line, raw: next };
  });
  // Underlines of different kinds under section titles would otherwise put one section inside another.
  const underlined = repaired.flatMap((line, i) => i > 0 && /^\s*([=-]){3,}\s*$/.test(line.raw) && isHeadingText(content(repaired[i - 1]!.raw)) ? [i] : []);
  if (new Set(underlined.map(i => content(repaired[i]!.raw)[0])).size > 1 || underlined.some(i => content(repaired[i - 1]!.raw).endsWith(":"))) {
    for (const i of underlined) repaired[i] = { ...repaired[i]!, raw: "" };
    changed = true;
  }
  return changed ? repaired : lines;
}

/** "E X P E R I E N C E", "W O R K   H I S T O R Y" and "S KILLS" as words again. */
function unspaced(raw: string): string | null {
  const text = content(raw).replace(/\s*:$/, "");
  const letters = /^(?:[\p{L}&/]\s+){3,}[\p{L}&/]$/u.test(text);
  // Small capitals: only the first letter of each word stands apart.
  const small = !letters && text.length <= 40 && /^(?:\p{Lu}\s\p{Lu}{2,}|&)(?:\s+(?:\p{Lu}\s\p{Lu}{2,}|&|AND|OF))*$/u.test(text);
  if (!letters && !small) return null;
  const known = sectionTitleFromLetters(text);
  if (known) return isAllCaps(text) ? known.toUpperCase() : known.replace(/^\p{Ll}/u, letter => letter.toUpperCase());
  if (!letters || !/\s{2,}/.test(text)) return null;
  return text.split(/\s{2,}/).map(word => word.replace(/\s/g, "")).join(" ");
}

// --- Wrapped lines -----------------------------------------------------------------------------------------

/** A line that ends in one of these is not finished. */
const OPEN_END = /(?:[\p{L}\d)],|(?:^|\s)(?:a|an|the|and|or|of|for|to|with|in|on|at|by|from|as|that|which|who|whose|their|our|his|her|its|my|this|these|into|onto|over|under|between|through|during|per|via|including|using|while|when|where|than|&))$/iu;
/** First and second halves that people join with a hyphen themselves: "full-/time", "walk-/in". */
const FIRST_HALF = /^(?:self|well|full|long|short|high|low|multi|cross|non|hands|follow|check|walk|drive|sit|stand|two|three|four|five|six|eight|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|heavy|large|small|family|customer|client|patient|\d+)$/i;
const SECOND_HALF = /^(?:to|of|the|by|down|up|in|on|off|out|level|time|term|day|days|hour|hours|week|month|year|years|foot|inch|ton|based|site|free|side|class|grade|wide|end|quality|friendly|related|specific|driven|facing|trained|known|bed|unit|person|old|house|store|home|workers?)\b/;
/** Endings that are mostly written on to the word ("weekend", "birthday", "outside"), and what goes before their own hyphen. */
const NUMBER_HALF = "two|three|four|five|six|seven|eight|nine|ten|twelve|multi|\\d+";
const OWN_HYPHEN: readonly [RegExp, RegExp][] = [
  [/^ends?$/, /^(?:front|back|high|low|rear|dead|open|year|month)$/i],
  [/^days?$/, new RegExp(`^(?:same|next|all|half|full|${NUMBER_HALF})$`, "i")],
  [/^side$/, /^(?:client|server|two|one|multi)$/i],
  [/^time$/, /^(?:full|part|long|short|first|one|real|on|all|half)$/i],
  [/^site$/, /^(?:on|off|multi|cross)$/i],
  [/^house$/, /^(?:in|open|full)$/i],
  [/^bed$/, new RegExp(`^(?:${NUMBER_HALF}|\\p{L}+(?:ty|een|one|two|three|four|five|six|seven|eight|nine))$`, "iu")],
];
/** What is left of a word when it is split near its end: "follow-/ing", "low-/ered". */
const WORD_ENDING = /^(?:ered|ering|ers?|est|ings?|ed|e?s|ly|ness|ments?|able|ible|ity|ies|ations?|[ts]ions?|al|[ae]nce|[ae]nt|ful|ive|ous|ure|age|[ao]ry|i[sz]ed?|ist|ism)\b/;

/** "Jan 2021 -" over "Present", and "Jan" over "2021 - Present": the two parts of one date range. */
const RANGE_START = new RegExp(`(?:${DATE}\\s*(?:[-–—]|to|until)|(?<!\\p{L})${MONTH})$`, "u");
const RANGE_REST = new RegExp(`^(?:${DATE}|${NOW})(?![\\p{L}\\d])`, "u");

/** A list of short things, one line of which may end anywhere. */
const isShortList = (text: string) => { const items = text.split(/[,;|•·]/); return items.length >= 3 && items.every(item => wordCount(item) <= 4); };
/** "Wound care, IV therapy, Patient": every item has a capital, so a line below in small letters finishes the last one. */
const isCapitalList = (text: string) => isShortList(text) && !/\d{3}|@|\|/.test(text) && text.split(/[,;•·]/).every(item => /^\s*\p{Lu}/u.test(item));
/** Only names and the small words inside names. */
const isNameLike = (text: string) => !/\s(?!(?:a|an|and|at|by|de|del|for|in|la|of|on|the|to|with)\s)\p{Ll}/u.test(text);

/** "2. Education": numbered, but not an item of a list. */
const startsSection = (raw: string) => raw.length <= 60 && classifySectionTitle(content(raw))?.strength === "strong";

/** Which lines are a bullet or stand straight below one. */
function bulletLines(lines: readonly RepairedLine[]): boolean[] {
  let inside = false;
  return lines.map(line => inside = !isBlank(line.raw) && !startsSection(line.raw) && (isBullet(line.raw) || inside && !hasDateRange(line.raw)));
}

/** Whether a dated line already says when the job ended: "2019 - Present". An unfinished range reads as open. */
const CLOSED_RANGE = new RegExp(`${RANGE}\\s*$`, "u");
const hasClosedRange = (raw: string) => CLOSED_RANGE.test(raw);

const isLower = (text: string) => /^\p{Ll}/u.test(text);
const SMALL_WORD = /^(?:a|an|and|at|by|de|del|for|in|la|of|on|the|to|with|&)$/;
/** "Key projects" and "Main duties" head a part of the job itself. */
const OWN_LABEL = /^(?:key|main|major|selected|notable)\b|\b(?:projects?|duties|responsibilit(?:y|ies)|achievements?|accomplishments?|highlights?|tasks?)$/i;

/** Words that hold a sentence together. In small letters they show that a line goes on from the one above. */
const LINK_WORD = "a|an|the|and|or|but|nor|so|of|for|to|with|within|without|in|on|at|by|from|as|that|which|who|whose|their|our|his|her|its|my|this|these|those|into|onto|over|under|between|among|through|throughout|during|per|via|including|using|while|when|where|than|then|across|after|before|until|upon|toward|towards|against|along|around|about|above|below|behind|beside|beyond|near|plus|if|because|is|are|was|were|be|been|not";
export const LINKED = new RegExp(`(?:^|\\s)(?:${LINK_WORD}|&)(?=\\s|$)`, "u");
/** After these a noun must follow: "across", "for several", "six", "180,000". A bare year ends a sentence as well as anything. */
const WANTS_NOUN = new RegExp(`(?:^|\\s)(?:${LINK_WORD}|&|every|both|several|many|other|new|two|three|four|five|six|seven|eight|nine|ten|twelve|\\d{1,3}(?:,\\d{3})*)$`, "u");

/** "Night shift", "Produce department" and "Employee of the month" tell something about the job. */
const OWN_REMARK = /\b(?:shifts?|department|division|section|season|seasonal|months?|years?|awards?|employees?|location|position|role|team|crew)\b|^\p{L}+[^e\s]ed\s/iu;

/** A few words that name something, with nothing of a sentence, a place, a title or a business about them. */
function isFragment(text: string): boolean {
  return text.length <= 40 && wordCount(text) <= 4 && /^\p{L}/u.test(text) && !/[.!?:;,–—-]$|[|@:/%$]|\d{3}|,\s*\p{Lu}/u.test(text) && !(isAllCaps(text) && text.length > 6) &&
    !hasAnyDate(text) && !classifySectionTitle(text) && !isPortfolioExtraSectionTitle(text) && !OWN_LABEL.test(text) && !employmentTypeOf(text) &&
    !isLocationLike(text) && !isRegionName(text) && !looksLikeOrganization(text) && !hasRoleEnding(text) && !TITLE_NOUN.test(text.split(/\s+/).at(-1)!);
}

/** How many things a line of a job header names besides its dates and place. */
export function namesOn(raw: string): number {
  const text = columnText({ text: content(raw), raw, links: [] }), dates = findDateRange(text);
  return splitParts(dates ? removeDateText(text, dates) : text).flatMap(part => part.split(/,\s+|\s(?:at|@|\/)\s/)).filter(part => /\p{L}/u.test(part) && !isLocationLike(part) && !isRegionName(part)).length;
}

/** Whether a line heads the jobs, also in words of its own: "CLINICAL EXPERIENCE". Null when it heads no section. */
export function opensJobs(raw: string): boolean | null {
  const text = content(raw);
  if (isBullet(raw) || text.length > 60) return null;
  const match = classifySectionTitle(text);
  if (match?.strength === "strong") return match.kind === "experience";
  return isAllCaps(text) && /\b(?:experience|history|employment)$/i.test(text) && !hasAnyDate(text) ? true : null;
}

/**
 * Copying a page with two columns drops the items of the side column between the lines of a job, one here and one
 * there. Such an item is a few words with no bullet sign between a finished bullet and the next bullet, or in the
 * middle of a sentence that goes on below it. It leaves the job. A single name in capitals ("Night Desk") could be
 * anything, so it stays in the job, which is then reported as unsure.
 */
function markAsides(lines: RepairedLine[], side: readonly RepairedLine[]): RepairedLine[] {
  const owned = bulletLines(lines);
  /** A whole sentence does for a bullet in a job written without them. */
  const isDuty = (raw: string) => isBullet(raw) || wordCount(raw) >= 6 && /^\s*\p{Lu}.*[.!?]$/u.test(raw.trimEnd()) && !hasDateRange(raw);
  const signed = lines.some(line => isBullet(line.raw));
  // A paragraph above the jobs says nothing about how wide the bullets run.
  const texts = lines.filter((line, i) => signed ? owned[i] : isDuty(line.raw)).map(line => line.raw.trimEnd().length);
  const width = Math.max(0, ...texts);
  const bullets = lines.filter(line => isBullet(line.raw)).map(line => line.raw.trimEnd());
  const stopped = bullets.length >= 3 && bullets.filter(raw => /[.!?]$/.test(raw)).length >= bullets.length * 0.8;
  // Someone who writes everything in small letters leaves no way to tell.
  const lowers = bullets.filter(raw => /^\W*\s+\p{Ll}/u.test(raw)).length <= bullets.length * 0.2;
  const edged = texts.filter(length => length >= width * 0.85).length >= 4;
  const unfinished = (end: string) => OPEN_END.test(end) || WANTS_NOUN.test(end) || /[\p{L}\d]-$/u.test(end) || /\([^()]*$/.test(end) || stopped && !/[.!?]$/.test(end);
  /** A line is full when the next word would not have fitted on it. */
  const reach = (end: string, next: string) => (end.length + 1 + next.split(/\s/)[0]!.length) / width;
  const wraps = lines.some((line, i) => owned[i] && !isBullet(line.raw) && isLower(content(line.raw)) && (wordCount(line.raw) > 4 || unfinished(lines[i - 1]!.raw.trimEnd())));
  /** Words that stand alone or lean on the next line are the rest of a sentence. */
  const isRemnant = (text: string) => wordCount(text) < 2 || text.split(/\s+/).some(word => /^(?:an?|the|for|of|to|in|on|with|and|or|at|by|from|that|which|is|are|was|were|as|its?|their)$/i.test(word));
  // Text broken twice, at two widths, has short lines in the middle of all its sentences.
  const rewrapped = lines.some((line, i) => owned[i] && !isBullet(line.raw) && !!lines[i + 1] && isLower(content(lines[i + 1]!.raw)) && !isBullet(lines[i + 1]!.raw) &&
    isRemnant(content(line.raw)) && reach(line.raw.trimEnd(), content(lines[i + 1]!.raw)) < 0.6);
  /** Small letters that lean on the line above, or complete it: the rest of a sentence, wherever it was broken. */
  const goesOn = (end: string, text: string) => isLower(text) && !/[.!?]$/.test(end) && (LINKED.test(text) || /[\d%$]/.test(text) || wordCount(text) < 2 || unfinished(end));
  // Where one sentence was broken long before the edge, any other can be, and a short line in small letters proves nothing.
  const loose = lines.some((line, i) => i > 0 && owned[i] && owned[i - 1] && !isBullet(line.raw) && !(!isBullet(lines[i - 1]!.raw) && isFragment(content(lines[i - 1]!.raw))) &&
    goesOn(lines[i - 1]!.raw.trimEnd(), content(line.raw)) && reach(lines[i - 1]!.raw.trimEnd(), content(line.raw)) <= 0.75);
  const complete = (index: number) => {
    let named = 0;
    for (let i = index; i >= 0 && i > index - 3 && !isBlank(lines[i]!.raw) && !isBullet(lines[i]!.raw) && !startsSection(lines[i]!.raw); i--) {
      named += namesOn(lines[i]!.raw);
    }
    return named >= 2;
  };

  // Where the rest of the list stands under its own heading, there is a column to fall out of.
  const listed = [...lines, ...side].some(line => line.raw.length <= 200 && !isBullet(line.raw) && classifySectionTitle(content(line.raw).split(":")[0]!)?.kind === "skills");
  type Found = { index: number; sure: boolean; lower: boolean; support?: boolean; inside?: boolean };
  const found: Found[] = [];
  let kind: string | null = null, dated = false;
  /** The end of the text above, or where the job's heading ended. */
  let above: string | null = null, heading = -1;
  for (let i = 0; i < lines.length; i++) {
    const { raw } = lines[i]!, text = content(raw);
    if (!text) { above = null; heading = -1; continue; }
    if (startsSection(raw)) { kind = classifySectionTitle(text)!.kind; dated = false; above = null; heading = -1; continue; }
    if (isDuty(raw)) { above = raw.trimEnd(); heading = -1; continue; }
    if (hasDateRange(raw)) { dated = true; above = null; heading = i; continue; }
    if (!dated || kind !== null && kind !== "experience" || above === null && heading < 0) { above = null; continue; }
    const fits = (at: number, start = at) => {
      const value = content(lines[at]?.raw ?? "");
      return !!value && !isDuty(value) && isFragment(value) && (!isLower(value) || lowers && !loose && !(above !== null && goesOn(above, value)) && (above === null || /[.!?]$/.test(above) || width >= 40 && reach(above, value) <= 0.75 || at > start && !wraps));
    };
    const next = lines[i + 1];
    if (above !== null && !unfinished(above) || above === null && complete(heading)) {
      let end = i;
      while (end < i + 3 && fits(end, i)) end++;
      if (end > i && lines[end] && !isBlank(lines[end]!.raw) && isDuty(lines[end]!.raw)) {
        for (let at = i; at < end; at++) {
          const value = content(lines[at]!.raw);
          const words = value.split(/\s+/).slice(1);
          found.push({ index: at, lower: isLower(value), sure: !OWN_REMARK.test(value) && (isLower(value) || words.some(word => isLower(word) && !SMALL_WORD.test(word))),
            support: above === null || edged && wraps && !isLower(value) && reach(above, value) > 1 });
        }
        i = end - 1;
        continue;
      }
      // The last item, below the last bullet.
      if (above !== null && isLower(text) && fits(i) && (!next || isBlank(next.raw) || startsSection(next.raw))) { found.push({ index: i, sure: true, lower: true, support: true }); continue; }
    }
    // A sentence does not stop short in its middle: the short line there is not part of it.
    if (above !== null && next && !rewrapped && !loose && isFragment(text) && !isRemnant(text) && width >= 40 && isLower(content(next.raw)) && !isBullet(next.raw) && !hasDateRange(next.raw) &&
        (unfinished(above) || reach(above, text) > 0.75) && reach(raw.trimEnd(), content(next.raw)) < 0.6) { found.push({ index: i, sure: !isLower(text), lower: isLower(text), inside: true }); continue; }
    if (above !== null) above = isLower(text) || unfinished(above) ? raw.trimEnd() : null;
    else heading = i;
  }
  // Small letters in the middle of a sentence count only beside an item that is certain.
  const certain = found.some(item => !item.support && !item.inside && item.sure);
  const between = found.filter(item => !item.support && (!item.inside || item.sure || certain));
  const marks = new Map<number, Partial<RepairedLine>>();
  const column = listed || between.some(item => item.lower);
  const remarks = (item: Found) => OWN_REMARK.test(content(lines[item.index]!.raw));
  const several = between.filter(item => item.sure || !remarks(item)).length > 1;
  for (const item of found) {
    if (item.inside && !item.sure && !certain) continue;
    const { index, sure, lower, support } = item;
    // Small letters alone, in a résumé with no list they could come from, are the end of the sentence above.
    if (lower && !item.inside && !listed && between.length < 2) continue;
    // One that proves nothing by itself follows what the others show.
    const skill = item.inside || lower && !support || column && !remarks(item) && (support ? between.some(other => other.sure) : sure || several);
    if (skill) marks.set(index, { aside: "skill" });
    else if (!support) marks.set(index, { aside: "name" });
  }
  return marks.size ? lines.map((line, i) => marks.has(i) ? { ...line, ...marks.get(i) } : line) : lines;
}

function joinWrapped(lines: RepairedLine[]): RepairedLine[] {
  const owned = bulletLines(lines);
  const lengths = lines.filter((_, i) => owned[i]).map(line => line.raw.trimEnd().length);
  const width = Math.max(0, ...lengths);
  // A page's right edge shows when several lines end near it, and one of them goes on below in small letters.
  const nearEdge = (line: RepairedLine | undefined) => !!line && line.raw.trimEnd().length >= width * 0.8;
  const edged = width >= 40 && width <= 130 && lengths.filter(length => length >= width * 0.85).length >= 4 &&
    lines.some((line, i) => owned[i] && !isBullet(line.raw) && /^\p{Ll}/u.test(content(line.raw)) && nearEdge(lines[i - 1]));
  const signed = lines.filter(line => isBullet(line.raw)).length >= 3;
  // Somebody who ends every bullet with a full stop has not finished one that lacks it.
  const ends = lines.filter((line, i) => owned[i] && (!isBullet(line.raw) || wordCount(line.raw) >= 6) && !(lines[i + 1] && owned[i + 1] && !isBullet(lines[i + 1]!.raw)));
  const punctuated = ends.length >= 3 && ends.filter(line => /[.!?][)"”]?$/.test(line.raw.trimEnd())).length >= ends.length * 0.8;
  let words: string | null = null;
  const written = (word: string) => new RegExp(`(?<![\\p{L}-])${word}(?![\\p{L}-])`, "iu").test(words ??= lines.map(line => line.raw).join("\n"));

  /** Whether this person's headings start with a capital, so that "experience" alone on a line is not one. */
  let capitals: boolean | null = null;
  const capitalTitles = () => capitals ??= lines.some(line => line.raw.length <= 48 && /^\s*\p{Lu}/u.test(line.raw) && classifySectionTitle(content(line.raw))?.strength === "strong");

  const result: RepairedLine[] = [];
  /** The line above as it was printed, when it is running text that could go on. */
  let above: { bullet: boolean; printed: string } | null = null;
  let inSkills = false;
  const asides: { after: number; line: RepairedLine }[] = [];
  lines.forEach((line, index) => {
    // A sentence can go on below what stands in between.
    if (line.aside) { asides.push({ after: result.length, line }); return; }
    const text = content(line.raw);
    const previous = result.at(-1);
    if (!text) { result.push(line); above = null; return; }
    const bullet = isBullet(line.raw);
    const title = bullet || text.length > 48 || /^\p{Ll}/u.test(text) && capitalTitles() ? null : classifySectionTitle(text);
    if (title && (title.strength === "strong" || isAllCaps(text))) inSkills = title.kind === "skills";
    const running = (value: string) => /^[^\p{L}]*\p{Lu}/u.test(value) && wordCount(value) >= 5 && (!isShortList(value) || !inSkills && /\p{Ll}-$/u.test(value)) && value.split(/\s+/).slice(1).filter(word => /^\p{Ll}/u.test(word)).length >= 2;
    // "Copper Pot Diner, Cleveland," / "OH", and a list whose last item was cut in two.
    if (!bullet && previous && !isBlank(previous.raw) && (/\p{L},$/u.test(previous.raw.trimEnd()) && isRegionName(text) && /^\p{Lu}/u.test(text) ||
        !isBullet(previous.raw) && (RANGE_START.test(previous.raw.trimEnd()) && RANGE_REST.test(text) && !hasClosedRange(previous.raw) || /\([^()]*$/.test(previous.raw) && /^[^()]*\)/.test(text)) ||
        inSkills && !above && !isBullet(previous.raw) && !/[:@]/.test(text) && /^\p{Ll}/u.test(text) && isCapitalList(content(previous.raw)))) {
      result[result.length - 1] = { number: previous.number, last: line.last, raw: previous.raw.trimEnd() + " " + text };
      return;
    }
    // "work order man-" / "agement": a list says nothing of what goes on below it, but a hyphen does.
    const halved = !bullet && !above && inSkills && previous !== undefined && !isBullet(previous.raw) && /\p{Ll}-$/u.test(previous.raw.trimEnd()) && /^\p{Ll}/u.test(text);
    if (halved) above = { bullet: false, printed: previous.raw };
    if (bullet || !above || !previous) {
      result.push(line);
      above = startsSection(line.raw) ? null : bullet ? { bullet: true, printed: line.raw } : running(text) && !hasDateRange(text) && !/^#/.test(text) ? { bullet: false, printed: line.raw } : null;
      return;
    }
    const joined = continues(line, index, above);
    if (joined === null) {
      result.push(line);
      above = running(text) && !hasDateRange(text) ? { bullet: false, printed: line.raw } : null;
      return;
    }
    result[result.length - 1] = { number: previous.number, last: line.last, raw: joined === "" ? previous.raw.trimEnd().slice(0, -1) + text : previous.raw.trimEnd() + (joined === "-" ? "" : " ") + text };
    above = halved ? null : { bullet: above.bullet, printed: line.raw };
  });
  for (const { after, line } of asides.toReversed()) result.splice(after, 0, line);
  return result;

  /** Whether the lines from here to the next bullet or gap end one sentence, with nothing like a job header among them. */
  function completesSentence(index: number): boolean {
    for (let i = index; i < Math.min(lines.length, index + 6); i++) {
      const raw = lines[i]!.raw, text = content(raw);
      if (!text || isBullet(raw) || /^[^:]{2,30}:(?:\s|$)/.test(text) || /\s\|\s/.test(text)) return false;
      if (/[.!?][)"”]?$/.test(text)) return !looksLikeOrganization(text) && !/\b(?:inc|co|corp|ltd)\.$/i.test(text);
      if (hasDateRange(text) || classifySectionTitle(text)?.strength === "strong") return false;
    }
    return false;
  }

  /** What stands between the two halves: nothing for a split word, its own hyphen, or a space. Null when they are not halves. */
  function continues(line: RepairedLine, index: number, before: { bullet: boolean; printed: string }): "" | "-" | " " | null {
    const text = content(line.raw), end = before.printed.trimEnd();
    if (/^(?:#|\||>|```)/.test(text) || EMAIL_RE.test(text) || ASCII_RULE.test(line.raw)) return null;
    const split = /(\p{L}[\p{L}\d]*|\d+)-$/u.exec(end);
    if (split && /^\p{Ll}/u.test(text)) {
      const half = split[1]!, rest = /^\p{L}+/u.exec(text)![0];
      if (/^(?:and|or|to)$/.test(rest)) return " ";
      if (written(half + rest)) return "";
      const own = OWN_HYPHEN.find(([ending]) => ending.test(rest));
      return written(`${half}-${rest}`) || FIRST_HALF.test(half) && !WORD_ENDING.test(rest) || (own ? own[1].test(half) : SECOND_HALF.test(rest)) ? "-" : "";
    }
    // "Share-" / "Point for three clinics"
    if (split && /^\p{Lu}\p{Ll}/u.test(text) && !classifySectionTitle(text) && !lines.slice(index, index + 3).some(other => hasDateRange(other.raw))) {
      return written(split[1]! + /^\p{L}+/u.exec(text)![0]) ? "" : "-";
    }
    const open = OPEN_END.test(end) && !/^[^,]+,\s*(?:or|in|me)$/i.test(end), lower = /^\p{Ll}/u.test(text);
    const finished = /[.!?:;]["”’)]?$/.test(end);
    if (finished && !(before.bullet && lower)) return null;
    // "(MOS" / "91B)"
    if (/\([^()]*$/.test(end) && /^[^()]*\)/.test(text)) return " ";
    if (before.bullet && !finished && punctuated && completesSentence(index)) return " ";
    // "- 2 days a week to" / "2019 - 2021 ...": a dated line is somebody's job header.
    if (hasDateRange(text) && !(lower && open)) return null;
    const edge = edged && end.length + 1 + text.split(/\s/)[0]!.length > width;
    if (classifySectionTitle(text) && !open && !(edge && lower && capitalTitles())) return null;
    if (lower) return /^\p{Ll}[\p{L} ]{1,30}:\s/u.test(text) && !open ? null : " ";
    // A capital or a number: a job header can look the same, so a job must not begin here.
    if (/^[^:]{2,30}:(?:\s|$)/.test(text) || isAllCaps(text) && text.length > 6 || /\s\|\s/.test(text)) return null;
    const below = lines.slice(index + 1, index + 3);
    const gap = below.findIndex(other => isBlank(other.raw) || isBullet(other.raw));
    const dated = below.slice(0, gap < 0 ? below.length : gap).some(other => hasDateRange(other.raw));
    // "links across 9" / "European installations"
    if (!open && before.bullet && WANTS_NOUN.test(end) && !dated && !(isNameLike(text) && text.includes(",")) && roleScore(text.split(/[,|]/)[0]!) === 0 && !looksLikeOrganization(text) && !isLocationLike(text)) return " ";
    if (open) return isNameLike(text) && roleScore(text.split(/[,|]/)[0]!) > 0 ? null : dated && (roleScore(text) > 0 || isNameLike(text)) ? null : " ";
    if (!edge || !before.bullet || !signed || dated || roleScore(text) > 0 && wordCount(text) <= 6 || looksLikeOrganization(text)) return null;
    return findDateRange(text)?.index === 0 && wordCount(text) <= 3 ? null : " ";
  }
}

// --- Dates copied as a column of their own ------------------------------------------------------------------

const isDateOnly = (raw: string) => {
  const text = content(raw), found = hasDateRange(text) ? findDateRange(text) : null;
  return found !== null && !/[\p{L}\d]/u.test(text.slice(0, found.index) + text.slice(found.index + found.text.length));
};

/**
 * A column of dates pasted above or below all the jobs goes back to them, first to first. Only when every job has
 * bullets to tell it apart, none has dates of its own, and there are exactly as many dates as jobs.
 */
function placeDates(lines: RepairedLine[]): RepairedLine[] {
  const from = lines.findIndex((line, i) => isDateOnly(line.raw) && lines.slice(i + 1, i + 3).some(next => isDateOnly(next.raw)));
  if (from < 0) return lines;
  const kindAt = (i: number) => { const text = content(lines[i]!.raw); return !text || isBullet(text) || text.length > 48 ? null : classifySectionTitle(text)?.strength === "strong" ? classifySectionTitle(text)!.kind : null; };
  let start = from - 1;
  while (start >= 0 && kindAt(start) === null) start--;
  if (start < 0 || kindAt(start) !== "experience") return lines;
  let end = start + 1;
  while (end < lines.length && kindAt(end) === null) end++;
  const inside = lines.slice(start + 1, end);
  const filled = inside.filter(line => !isBlank(line.raw));
  const dates = filled.filter(line => isDateOnly(line.raw));
  const rest = filled.filter(line => !dates.includes(line));
  const together = [filled.slice(0, dates.length), filled.slice(-dates.length)].some(run => run.every(line => dates.includes(line)));
  if (!together || rest.some(line => hasDateRange(line.raw))) return lines;
  // The last heading line of each job: plain lines straight above a bullet.
  const heads: RepairedLine[] = [];
  let run = 0;
  for (const [i, line] of rest.entries()) {
    if (isBullet(line.raw)) { run = 0; continue; }
    if (++run > 3 || wordCount(line.raw) > 10 || /[.!?]$/.test(content(line.raw))) return lines;
    if (!rest[i + 1]) return lines;
    if (isBullet(rest[i + 1]!.raw)) heads.push(line);
  }
  if (heads.length !== dates.length) return lines;
  const moved = inside.filter(line => !dates.includes(line)).flatMap(line => heads.includes(line) ? [line, dates[heads.indexOf(line)]!] : [line]);
  return [...lines.slice(0, start + 1), ...moved, ...lines.slice(end)];
}
