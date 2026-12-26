import { EMAIL_RE, findPhone, isLocationLike, isRegionName } from "./contact";
import { findDateRange, hasDateRange } from "./dates";
import { looksLikeInstitution } from "./interpret";
import { looksLikeOrganization } from "./organizations";
import { roleScore } from "./roles";
import { classifySectionTitle, sectionTitleFromLetters } from "./sections";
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

const isBlank = (raw: string) => !raw.trim();
const content = (raw: string) => raw.trim();
const isBullet = (raw: string) => PLAIN_BULLET.test(raw);

const MONTH = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|JAN|FEB|MAR|APR|MAY|JUNE?|JULY?|AUG|SEPT?|OCT|NOV|DEC)\\.?";
const YEAR = "(?:19|20)\\d{2}";
const DATE = `(?:${MONTH}\\s*${YEAR}|(?:0?[1-9]|1[0-2])\\/${YEAR}|${YEAR})`;
const NOW = "(?:Present|PRESENT|Current|CURRENT|Now|Today|Ongoing)";
const RANGE = `${DATE}\\s*(?:-{1,2}|–|—|to|until)\\s*(?:${DATE}|${NOW}(?![a-z]))`;
const GLUED_BEFORE = new RegExp(`(?<=[\\p{Ll}),]|\\p{L}\\.|(?<!\\b(?:FY|CY|SY))(?<!\\bQ)\\p{Lu}{2})(?<!\\b(?:${MONTH}))(?=${RANGE})`, "u");
const GLUED_TO = new RegExp(`(${YEAR})(to|until)(?=\\s*(?:${DATE}|${NOW}))|(${YEAR}\\s+)(to|until)(?=(?:${DATE}|${NOW}))`, "gu");
const GLUED_AFTER = new RegExp(`^(.*?${RANGE})(?=[\\p{Lu}][\\p{Ll}])(\\S.*)$`, "u");

/** Known titles that also begin the names of companies, or are too general to split off a longer word. */
const TITLE_IN_NAMES = /^(?:career|social|socials|links|online|elsewhere|bio|portfolio|overview|about|contact|expertise|recognition|projects)$/i;

export function repairPaste(source: string): RepairedLine[] {
  const lines: RepairedLine[] = source.split("\n").flatMap((line, index) =>
    // Page breaks and soft returns divide a line that the rest of the app counts as one.
    line.split(/[\v\f\u0085\u2028\u2029]/).map(raw => ({ number: index + 1, last: index + 1, raw })));
  const formFeeds = new Set<number>();
  if (source.includes("\f")) source.split("\n").forEach((line, index) => { if (line.includes("\f")) formFeeds.add(index + 1); });
  return placeDates(joinWrapped(repairHeadings(splitGlued(repairBullets(dropFurniture(lines, formFeeds))))));
}

// --- Page numbers and repeated page headers ---------------------------------------------------------------

const NUMBER_WORD = "(?:\\d{1,2}|one(?=\\s+of)|two|three|four|five|six)";
const PAGE_MARK = new RegExp(`\\b(?:page|pg\\.?|p\\.)\\s*${NUMBER_WORD}(?:\\s*(?:of|/)\\s*${NUMBER_WORD})?(?![\\w])`, "i");
const CONTINUED = /\(?\b(?:continued|cont['’]?d\.?|cont\.)(?:\s+(?:on|from)\s+(?:the\s+)?(?:next|previous)\s+page)?(?!\w)\)?/i;
const DOCUMENT_WORD = /(?<!\p{L})(?:r[ée]sum[ée]|curriculum vitae|cv)(?!\p{L})(?:\s+(?:of|for)\b)?/iu;
const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\d@]+/gu, " ").trim();
const digits = (text: string) => text.replace(/\D/g, "");

interface Identity { name: string; lines: Set<string>; email: string | null; phone: string | null; end: number }

/** The name and contact lines at the top, when the first line is a person's name over an email or phone. */
function identityOf(lines: readonly RepairedLine[]): Identity | null {
  const top: { text: string; index: number }[] = [];
  for (let i = 0; i < lines.length && top.length < 7; i++) {
    const text = content(lines[i]!.raw).replace(/^#+\s*|\*\*/g, "");
    if (!text) continue;
    if (top.length && (classifySectionTitle(text)?.strength === "strong" || hasDateRange(text))) break;
    top.push({ text, index: i });
  }
  const first = top[0]?.text.slice(0, 160).split(/\s*[|•,]\s*|\s+[-–—]\s+/)[0]?.trim() ?? "";
  if (!/^\p{Lu}[\p{L}'’.-]*(?:\s+[\p{L}'’.-]+){1,4}$/u.test(first) || classifySectionTitle(first) || roleScore(first) || looksLikeOrganization(first)) return null;
  const joined = top.map(line => line.text).join("\n");
  const email = EMAIL_RE.exec(joined)?.[0] ?? null;
  const phone = top.map(line => findPhone(line.text)).find(Boolean) ?? null;
  if (!email && !phone) return null;
  return { name: first, lines: new Set(top.map(line => key(line.text))), email, phone, end: top.at(-1)!.index };
}

/** The nearest line above or below that is not blank. */
function neighbour(lines: readonly RepairedLine[], index: number, step: 1 | -1): number {
  let i = index + step;
  while (lines[i] && isBlank(lines[i]!.raw)) i += step;
  return i;
}

function dropFurniture(lines: RepairedLine[], formFeeds: ReadonlySet<number>): RepairedLine[] {
  const identity = identityOf(lines);
  const nameWords = identity ? new RegExp(`(?<!\\p{L})${identity.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+")}(?!\\p{L})`, "iu") : null;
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
    if (named) rest = rest.replace(nameWords!, " ");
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

function repairBullets(lines: RepairedLine[]): RepairedLine[] {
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
    return splitDates(line, lines[index + 1]).flatMap(splitBullets);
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
  if (!isBullet(raw)) raw = raw.replace(GLUED_BEFORE, "  ");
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

// --- Headings ----------------------------------------------------------------------------------------------

const LEADER = /\s*(?:[_=~─━═▬—–-]|\.(?=\.)|(?<=\.)\.|[·•*…](?=\s*[·•*…])|(?<=[·•*…])\s*[·•*…]){3,}\s*$/u;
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
  lines.forEach((line, index) => {
    const text = content(line.raw);
    const previous = result.at(-1);
    if (!text) { result.push(line); above = null; return; }
    const bullet = isBullet(line.raw);
    const title = bullet || text.length > 48 || /^\p{Ll}/u.test(text) && capitalTitles() ? null : classifySectionTitle(text);
    if (title && (title.strength === "strong" || isAllCaps(text))) inSkills = title.kind === "skills";
    const running = (value: string) => /^[^\p{L}]*\p{Lu}/u.test(value) && wordCount(value) >= 5 && !isShortList(value) && value.split(/\s+/).slice(1).filter(word => /^\p{Ll}/u.test(word)).length >= 2;
    // "Copper Pot Diner, Cleveland," / "OH", and a list whose last item was cut in two.
    if (!bullet && previous && !isBlank(previous.raw) && (/\p{L},$/u.test(previous.raw.trimEnd()) && isRegionName(text) && /^\p{Lu}/u.test(text) ||
        !isBullet(previous.raw) && (RANGE_START.test(previous.raw.trimEnd()) && RANGE_REST.test(text) && !hasClosedRange(previous.raw) || /\([^()]*$/.test(previous.raw) && /^[^()]*\)/.test(text)) ||
        inSkills && !above && !isBullet(previous.raw) && !/[:@]/.test(text) && /^\p{Ll}/u.test(text) && isCapitalList(content(previous.raw)))) {
      result[result.length - 1] = { number: previous.number, last: line.last, raw: previous.raw.trimEnd() + " " + text };
      return;
    }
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
    above = { bullet: above.bullet, printed: line.raw };
  });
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
      return written(`${half}-${rest}`) || FIRST_HALF.test(half) && !WORD_ENDING.test(rest) || SECOND_HALF.test(rest) ? "-" : "";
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
