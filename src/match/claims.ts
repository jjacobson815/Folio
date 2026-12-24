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
  /** Left out when only the month is known; a date later or earlier in that month is then neither past nor to come. */
  day?: number;
}

const CLAUSE_END = /(?<!\bexp|\bno)[.;!?](?=\s|$)|\s+[|]\s+|,?\s+(?:but|however|although|though|yet)\s+/gi;

/** Everything after these words, to the end of the clause, is ruled out. "License No. 123" and "not only" are not. */
const DENIES_REST =
  /\b(?:no(?!\.?\s*[:#]?\s*\d|-)|not(?!\s+only\b)|never|without|lack(?:s|ed|ing)?|cannot|unable|neither|nor|zero|expired|lapsed|revoked|suspended|inactive)\b|\b\w+n['’]t\b/i;
/** These rule out the list item they stand in, wherever they stand in it. */
const DENIES_ITEM = /\b(?:expired|lapsed|revoked|suspended|surrendered|inactive|no longer|not (?:current|valid|active|renewed)|(?:formerly|previously)\s+(?:licensed|certified|registered))\b|\bnone\b|\b(?:0|zero)\s+(?:years?|yrs?|months?)\b|\blaps(?:es|ing)\b|\boverdue\b/i;
/** "Java: no experience", "Java (no experience)", "Java, which I have never used": the reason comes after the thing. */
const DENIED_AFTERWARDS =
  /(?:[:(–—,]|\s-)\s*(?:(?:which|that|though|but)\s+)?(?:(?:I|have|has|had|was|am|do|did|is)\s+)*(?:no|none|not|never|without|zero|lack(?:s|ing)?|\w+n['’]t)\b[^,;]*\b(?:experience|knowledge|training|background|exposure|skills?|used?|using|worked|learned|learnt|tried|touched|practi[cs]ed|held|hold|have|completed|passed|earned|certified|licensed|proficient|professionally|yet)\b/i;
const EXPIRY = /\b(?:exp(?:ir(?:es|y|ation)(?:\s+date)?)?\.?|valid\s+(?:through|thru|until|till|to)|good\s+through|held\b[^,;)]*\b(?:until|till|through))\s*:?\s*([^,;)]*)/i;

/** Everything after these words is planned, being learned, basic, or done for somebody else's skill. */
const WEAKENS_REST = new RegExp(
  "\\b(?:(?:currently|now|still|am|started|before|to|and)\\s+(?:learning|studying|taking)|stud(?:y|ying)\\s+for|pursuing|working\\s+towards?|seeking|interested\\s+in|eager\\s+to|" +
    "hop(?:e|es|ing)\\s+to|plan(?:s|ning)?\\s+to|aspiring|willing\\s+to\\s+(?:obtain|get|learn|earn)|eligible\\s+for|enrolled\\s+in|" +
    "exposure\\s+to|familiar(?:ity)?\\s+with|some\\s+(?:experience|exposure|knowledge)|beginner|novice|basic(?!\\s+(?:life|cardiac|metabolic))|" +
    "recruit(?:s|ed|ing)?|hired|hiring|interviewed|sold|selling)\\b|^\\s*(?:learning|studying)\\b",
  "i",
);
const WEAKENS_ITEM = /\((?:[^)]*\b)?(?:in progress|pending|expected|anticipated|learning|beginner|basic|novice|coursework)\b|\b(?:in progress|pending|coursework)\b|\bexpected\s+(?:\w+\s+)?\d{4}\b|[-–—:]\s*(?:beginner|basic|novice|learning|elementary)\b|\b(?:beginner|basic|novice|elementary)(?:\s+level)?\s*,?\s*$|\b(?:planned|scheduled|booked|due|starting|begins?|beginning)\s+(?:for|in|on|next)\b|\bnext\s+(?:week|month|year|spring|summer|fall|autumn|winter|semester|quarter)\b|\bto\s+be\s+(?:taken|completed|obtained|earned|renewed)\b|\b(?:upcoming|in training|introductory|crash course|in process|starting|waiting|awaiting|applied for|applying|permit|class(?!\s+[a-d]\b)|course|booked|(?:want|wants|wanting|hope|like|plan|ready|open)\s+to)\b/i;
/** Work that only touched a skill for a short while, which says nothing about the years of the job around it. */
const SHORT_LIVED =
  /\b(?:learn(?:s|ed|t|ing)?|course|class|workshop|seminar|bootcamp|webinar|tutorial|introduct\w+|brief(?:ly)?|occasional(?:ly)?|once|short[- ]term|temporar(?:y|ily)|(?:one|two|three|four|\d+)[- ](?:day|week|month)s?)\b/i;
/** "Managed a team of Java developers" is about the developers. */
const OTHER_PEOPLE =
  /(?:[^\s,;.]+\s+){1,3}(?:developers|programmers|engineers|nurses|drivers|welders|technicians|mechanics|electricians|accountants|teachers|analysts|consultants|candidates?|applicants?|trainees?|holders)\b|\b(?:nursing|RN|LPN|CNA|CDL|EMT)\s+students?\b/gi;

/** "Alongside a Python developer" is about that developer, unlike "as a Python developer". */
const OTHER_PERSON =
  /\b(?:alongside|beside|next\s+to|with|for|under|to|assist(?:s|ed|ing)?|support(?:s|ed|ing)?|help(?:s|ed|ing)?|shadow(?:s|ed|ing)?|supervis(?:e|es|ed|ing)|manag(?:e|es|ed|ing)|mentor(?:s|ed|ing)?|train(?:s|ed|ing)?|replac(?:e|es|ed|ing)|my|the|our|another)\s+(?:(?:a|an|the|our|my|one|another|senior|lead|junior)\s+)*(?:[^\s,;.]+\s+){1,4}?(?:developer|programmer|engineer|nurse|driver|welder|technician|mechanic|electrician|accountant|teacher|analyst|consultant|specialist|expert|colleague|coworker|co-worker|teammate|manager|supervisor|boss|team|department|crew|group)\b/gi;
/** "A colleague holds a CDL". */
const COLLEAGUE_REST = /\b(?:colleague|coworker|co-worker|teammate|supervisor|boss|friend|husband|wife|brother|sister|father|mother)(?:['’]s)?\s+(?:is|was|has|had|holds?|held|knows?|knew|uses?|used|\w+s)\b|\b(?:colleague|coworker|co-worker|teammate|supervisor|boss|friend|husband|wife|brother|sister|father|mother)['’]s\b/i;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

type When = "past" | "unclear" | "to come";

/** Whether a written date is over. Within the current month a day only helps when today's day is known. */
function whenIs(text: string, now: ReferenceDate): When {
  const iso = /\b((?:19|20)\d{2})-(\d{1,2})(?:-(\d{1,2}))?\b/.exec(text);
  const numbers = /\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/.exec(text) ?? null;
  const short = /\b(\d{1,2})\/(\d{4}|\d{2})\b(?!\/)/.exec(text);
  const yearText = iso?.[1] ?? numbers?.[3] ?? short?.[2] ?? /\b((?:19|20)\d{2})\b/.exec(text)?.[1];
  if (!yearText) return "to come";
  const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);
  if (year !== now.year) return year < now.year ? "past" : "to come";
  const named = MONTHS.findIndex((month) => new RegExp(`\\b${month}`, "i").test(text)) + 1;
  let month = named || Number(iso?.[2] ?? numbers?.[1] ?? short?.[1] ?? 0);
  let day = Number(iso?.[3] ?? numbers?.[2] ?? (named ? /\b(\d{1,2})(?:st|nd|rd|th)?\b/.exec(text)?.[1] : 0) ?? 0);
  if (month > 12) [month, day] = [day, month];
  if (month === 0) return "unclear";
  if (month !== now.month) return month < now.month ? "past" : "to come";
  if (day === 0) return "to come";
  if (now.day === undefined) return "unclear";
  return day < now.day ? "past" : "to come";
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
      const nextOpensWithIt = next !== undefined && picks(next) && (picks(next.replace(/\(.*$/, "").trim().split(/\s+/).slice(0, 3).join(" ")) || /^\s*(?:which|that)\b/i.test(next));
      return picks(item) || nextOpensWithIt ? blank(item) : item;
    })
    .join("");
}

function blankFrom(clause: string, cue: RegExp): string {
  const found = cue.exec(clause);
  return found ? clause.slice(0, found.index) + blank(clause.slice(found.index)) : clause;
}

export function readClaims(line: string, now: ReferenceDate): LineClaims {
  const expires = (item: string): When => {
    const expiry = EXPIRY.exec(item);
    if (expiry) return whenIs(expiry[1] ?? "", now);
    // "CDL Class A 2015-2020" may be a license that ran out.
    const until = /\b(?:19|20)\d{2}\s*[-–—]\s*((?:19|20)\d{2})\b/.exec(item)?.[1];
    return until && whenIs(until, now) === "past" ? "unclear" : "to come";
  };
  const denied = (item: string) => DENIES_ITEM.test(item) || DENIED_AFTERWARDS.test(item) || expires(item) === "past";
  const weakened = (item: string) => WEAKENS_ITEM.test(item) || expires(item) === "unclear";
  const clauses = splitKeeping(line, CLAUSE_END).map((clause) => blankFrom(blankItems(clause, denied), DENIES_REST));
  const mentioned = clauses.join("");
  const claimed = clauses
    .map((clause) =>
      blankFrom(blankFrom(blankItems(clause, weakened), WEAKENS_REST), COLLEAGUE_REST).replace(OTHER_PEOPLE, blank).replace(OTHER_PERSON, blank),
    )
    .join("");
  return { claimed, mentioned };
}

/** Words a summary uses for what somebody can do. A sentence without any of them only mentions a skill. */
const CLAIMS_SKILL =
  /\b(?:years?|experienced?|experience|expert(?:ise)?|proficien\w*|skill(?:s|ed|ful)?|fluent|strong|solid|deep|advanced|seasoned|speciali[sz]\w*|specialist|background|hands-on|knowledge(?:able)?|command|certified|qualified|trained|versed|comfortable|focus(?:ed|es|ing)?|known|excel(?:s|led)?\s+(?:at|in)|us(?:e|es|ed|ing)|work(?:s|ed|ing)?|buil(?:d|ds|t|ding)|develop\w*|creat\w*|design\w*|writ(?:e|es|ing|ten)|wrote|deliver\w*|ship\w*|run(?:s|ning)?|ran|lead(?:s|ing)?|led|manag\w*|operat\w*|maintain\w*|provid\w*|handl\w*|automat\w*|programm\w*|cod(?:e|es|ed|ing)|engineer\w*|analy[sz]\w*|prepar\w*|perform\w*|specialty|developer|professional|consultant|technician|nurse|welder|driver|teacher|accountant|administrator|manager|architect|analyst|assistant|clerk)\b/i;
/** Wishes, small amounts and other people's work, which none of the words above can turn into a claim. */
const NOT_A_CLAIM =
  /\b(?:want|wants|would|wish|hope|like\s+to|love\s+to|open\s+to|ready\s+to|limited|little|minimal|slight|rusty|some\s+day|soon|I(?:\s+have|\s+had|['’]ve)?\s+(?:not|never)|before\s+I|by\s+(?:another|other|a\s+different|someone|somebody|others))\b/i;
/** Bullets about something named after a skill, rather than work done with it. */
const FROM_A_DISTANCE =
  /^\W*(?:request|receiv|attend|proofread|translat|distribut|forward|order|hir|screen|recruit|watch|observ|shadow|purchas|bought|sold|sell|evaluat|consider)\w*\b|\bdecided\s+against\b/i;
const SOMEONE_ELSE = /^\W*(?:(?:a|an|the|my|our|another|other|his|her|their)\s+(?:\S+\s+){0,3}?(?:company|colleague|coworker|co-worker|teammate|team|manager|supervisor|boss|client|customer|brother|sister|friend|department|vendor|contractor)s?|company|management|clients?|customers?|others?)\s+\w+/i;

/** Whether a sentence that names a skill says the person has it or did it. In a work bullet the work itself says so. */
export function claimsSkill(sentence: string, isWorkBullet: boolean): boolean {
  if (NOT_A_CLAIM.test(sentence) || SOMEONE_ELSE.test(sentence)) return false;
  return isWorkBullet ? !FROM_A_DISTANCE.test(sentence) : CLAIMS_SKILL.test(sentence);
}

/** Whether a line says its work lasted, as far as it says anything about that. */
export function mayHaveLasted(line: string): boolean {
  return !SHORT_LIVED.test(line);
}

/** Words that say a credential named in a sentence belongs to the person, and words that say it does not. */
const HOLDS = /\bwith\s+(?:\S+\s+){1,6}?(?:certifications?|licen[sc]es?|credentials?)\b|\b(?:hold(?:s|ing)?|held|holder|earned|obtained|maintain(?:s|ed|ing)?|licensed|certified\s+(?:in|as|by)|my|current|valid|active)\b/i;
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

export interface Count {
  value: number;
  /** The words right after the number, which say what was counted. */
  of: string[];
}

/** Plain counts, such as the 10 in "a team of 10 people", without the numbers that belong to a unit. */
export function findCounts(text: string): Count[] {
  const counts: Count[] = [];
  for (const item of withoutQuantities(text).toLowerCase().split(/[,;.](?=\s|$)|\band\b/)) {
    const words = item.match(/(?<![\w.])(?:\d[\d,]*|[a-z]+)(?![\w])/g) ?? [];
    words.forEach((word, i) => {
      const value = /^\d/.test(word) ? Number(word.replace(/,/g, "")) : NUMBER_WORDS.indexOf(word);
      if (value > 1) counts.push({ value, of: words.slice(i + 1, i + 4) });
    });
  }
  return counts;
}

/** Enough of the same thing: "10 workstations" is no answer to "10 employees", while "a team of 12" may be. */
export function meetsCount(shown: readonly Count[], asked: Count): boolean {
  const stem = (word: string) => word.replace(/(?:ies|es|s)$/, "").slice(0, 6);
  const wanted = asked.of.map(stem);
  return shown.some(
    (count) => count.value >= asked.value && (count.of.length === 0 || wanted.length === 0 || count.of.some((word) => word.length > 2 && wanted.includes(stem(word)))),
  );
}

export function withoutQuantities(text: string): string {
  return text.replace(QUANTITY, blank);
}

export function meetsQuantity(shown: readonly Quantity[], asked: Quantity): boolean {
  return shown.some(
    (q) => q.unit === asked.unit && (MORE_IS_ENOUGH.has(q.unit) ? q.value >= asked.value * 0.99 : q.value === asked.value),
  );
}
