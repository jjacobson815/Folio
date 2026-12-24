/**
 * Splits a résumé line into what it claims, what it only touches on, and what it rules out, so that
 * "No Java experience", "CDL Class A (expired 2024)" and "Learning Rust" are never read as plain claims.
 * When a line is unclear, this errs towards claiming less.
 */

export interface LineClaims {
  /** What the line says the person has or did. */
  claimed: string;
  /** The same, plus what is planned, being learned, basic, or about other people. */
  mentioned: string;
}

export interface ReferenceDate {
  year: number;
  month: number;
}

const CLAUSE_END = /[.;!?](?=\s|$)|\s+[|]\s+|,?\s+(?:but|however|although|though|yet)\s+/gi;

/** Everything after these words, to the end of the clause, is ruled out. "License No. 123" and "not only" are not. */
const DENIES_REST =
  /\b(?:no(?!\.?\s*[:#]?\s*\d|-)|not(?!\s+only\b)|never|without|lack(?:s|ed|ing)?|cannot|unable|neither|nor|zero|expired|lapsed|revoked|suspended|inactive)\b|\b\w+n['’]t\b/i;
/** These rule out the list item they stand in, wherever they stand in it. */
const DENIES_ITEM = /\b(?:expired|lapsed|revoked|suspended|surrendered|inactive|no longer|not (?:current|valid|active|renewed)|(?:formerly|previously)\s+(?:licensed|certified|registered))\b|:\s*none\b/i;
const EXPIRY = /\b(?:exp(?:ir(?:es|y|ation)(?:\s+date)?)?\.?|valid\s+(?:through|thru|until|till|to)|good\s+through|held\b[^,;)]*\b(?:until|till|through))\s*:?\s*([^,;)]*)/i;

/** Everything after these words is planned, being learned, basic, or done for somebody else's skill. */
const WEAKENS_REST = new RegExp(
  "\\b(?:(?:currently|now|still|am|started)\\s+(?:learning|studying|taking)|pursuing|working\\s+towards?|seeking|interested\\s+in|eager\\s+to|" +
    "hop(?:e|es|ing)\\s+to|plan(?:s|ning)?\\s+to|aspiring|willing\\s+to\\s+(?:obtain|get|learn|earn)|eligible\\s+for|enrolled\\s+in|" +
    "exposure\\s+to|familiar(?:ity)?\\s+with|some\\s+(?:experience|exposure|knowledge)|beginner|novice|basic(?!\\s+(?:life|cardiac|metabolic))|" +
    "recruit(?:s|ed|ing)?|hired|hiring|interviewed|sold|selling)\\b|^\\s*(?:learning|studying)\\b",
  "i",
);
const WEAKENS_ITEM = /\((?:[^)]*\b)?(?:in progress|pending|expected|anticipated|learning|beginner|basic|novice|coursework)\b|\b(?:in progress|pending|coursework)\b|\bexpected\s+(?:\w+\s+)?\d{4}\b|[-–—:]\s*(?:beginner|basic|novice|learning|elementary)\b|\b(?:beginner|basic|novice|elementary)(?:\s+level)?\s*,?\s*$/i;
/** "Managed a team of Java developers" is about the developers. */
const OTHER_PEOPLE =
  /(?:[^\s,;.]+\s+){1,3}(?:developers|programmers|engineers|nurses|drivers|welders|technicians|mechanics|electricians|accountants|teachers|analysts|consultants|candidates?|applicants?|trainees?|holders)\b|\b(?:nursing|RN|LPN|CNA|CDL|EMT)\s+students?\b/gi;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isPast(text: string, now: ReferenceDate): boolean {
  const year = /\b(20\d{2}|19\d{2})\b/.exec(text)?.[1] ?? /\b\d{1,2}\/(\d{2})\b(?!\/)/.exec(text)?.[1];
  if (!year) return false;
  const fullYear = Number(year.length === 2 ? `20${year}` : year);
  if (fullYear !== now.year) return fullYear < now.year;
  const named = MONTHS.findIndex((month) => new RegExp(`\\b${month}`, "i").test(text)) + 1;
  const month = named || Number(/\b(\d{1,2})[/-]/.exec(text)?.[1] ?? 0);
  return month > 0 && month < now.month;
}

const blank = (text: string) => " ".repeat(text.length);

function splitKeeping(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let from = 0;
  for (const match of text.matchAll(separator)) {
    const end = match.index + match[0].length;
    parts.push(text.slice(from, end));
    from = end;
  }
  parts.push(text.slice(from));
  return parts;
}

/** Blanks each list item the test picks, and the item before it when it opens with the reason ("CDL A, expired 2024"). */
function blankItems(clause: string, picks: (item: string) => boolean): string {
  const items = splitKeeping(clause, /,/g);
  return items
    .map((item, i) => {
      const next = items[i + 1];
      const nextOpensWithIt = next !== undefined && picks(next) && picks(next.trim().split(/\s+/).slice(0, 3).join(" "));
      return picks(item) || nextOpensWithIt ? blank(item) : item;
    })
    .join("");
}

function blankFrom(clause: string, cue: RegExp): string {
  const found = cue.exec(clause);
  return found ? clause.slice(0, found.index) + blank(clause.slice(found.index)) : clause;
}

export function readClaims(line: string, now: ReferenceDate): LineClaims {
  const denied = (item: string) => {
    const expiry = EXPIRY.exec(item);
    return DENIES_ITEM.test(item) || (expiry !== null && isPast(expiry[1] ?? "", now));
  };
  const clauses = splitKeeping(line, CLAUSE_END).map((clause) => blankFrom(blankItems(clause, denied), DENIES_REST));
  const mentioned = clauses.join("");
  const claimed = clauses
    .map((clause) =>
      blankFrom(blankItems(clause, (item) => WEAKENS_ITEM.test(item)), WEAKENS_REST).replace(OTHER_PEOPLE, blank),
    )
    .join("");
  return { claimed, mentioned };
}

/** Words that say a credential named in a sentence belongs to the person, and words that say it does not. */
const HOLDS = /\b(?:hold(?:s|ing)?|held|holder|earned|obtained|maintain(?:s|ed|ing)?|licensed|certified\s+(?:in|as|by)|my|current|valid|active)\b/i;
const HANDLES = /\b(?:train|teach|taught|process|schedul|verif|help|assist|coach|audit|review|check|renew|track|recruit|manag|supervis|support|work|coordinat|issu)\w*/i;

export function saysPersonHoldsIt(sentence: string): boolean {
  return HOLDS.test(sentence) && !HANDLES.test(sentence);
}

/** "BLS" or "RN License Ohio" on a line of its own, rather than a short sentence about work. */
export function isBareEntry(line: string): boolean {
  const words = line.trim().split(/\s+/);
  return words.length <= 6 && !HANDLES.test(line) && !/^\w+ed\b/i.test(line.trim());
}

export interface Quantity {
  value: number;
  unit: string;
}

const QUANTITY = /(\d[\d,]*(?:\.\d+)?)\s*\+?[\s-]*(pounds?|lbs?|kilograms?|kgs?|wpm|words per minute|hours?|hrs?|miles?|tons?|feet|foot|ft|percent|%)(?![a-z])/gi;
/** Units where showing more than the ad asks for is still a yes. */
const MORE_IS_ENOUGH = new Set(["lb", "wpm"]);

export function findQuantities(text: string): Quantity[] {
  return [...text.matchAll(QUANTITY)].map((match) => {
    const value = Number(match[1]!.replace(/,/g, ""));
    const unit = match[2]!.toLowerCase();
    if (/^(?:kg|kilo)/.test(unit)) return { value: value * 2.205, unit: "lb" };
    if (/^(?:lb|pound)/.test(unit)) return { value, unit: "lb" };
    if (/^(?:wpm|words)/.test(unit)) return { value, unit: "wpm" };
    if (/^(?:hour|hr)/.test(unit)) return { value, unit: "hour" };
    if (/^(?:feet|foot|ft)/.test(unit)) return { value, unit: "ft" };
    if (/^(?:percent|%)/.test(unit)) return { value, unit: "%" };
    return { value, unit: unit.replace(/s$/, "") };
  });
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** Plain counts, such as the 10 in "a team of 10", without the numbers that belong to a unit. */
export function findCounts(text: string): number[] {
  const words = withoutQuantities(text).toLowerCase().match(/(?<![\w.])(?:\d[\d,]*|[a-z]+)(?![\w])/g) ?? [];
  return words.map((word) => (/^\d/.test(word) ? Number(word.replace(/,/g, "")) : NUMBER_WORDS.indexOf(word))).filter((n) => n > 1);
}

export function withoutQuantities(text: string): string {
  return text.replace(QUANTITY, blank);
}

export function meetsQuantity(shown: readonly Quantity[], asked: Quantity): boolean {
  return shown.some(
    (q) => q.unit === asked.unit && (MORE_IS_ENOUGH.has(q.unit) ? q.value >= asked.value * 0.99 : q.value === asked.value),
  );
}
