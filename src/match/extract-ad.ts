import { plainDegreeNames } from "./degree-names";
import { findTermsInText, hasAmbiguousAws, type TermEntry } from "./synonyms";
import type {
  EducationLevel,
  IgnoredAdLine,
  IgnoredLineReason,
  JobRequirement,
} from "./types";

type AdSection =
  | "general"
  | "requirements"
  | "preferred"
  | "duties"
  | "benefits"
  | "boilerplate";

export interface ExtractedAd {
  requirements: JobRequirement[];
  ignoredLines: IgnoredAdLine[];
  /** Number of non-heading clauses that produced neither a requirement nor an ignored entry (invariant: 0). */
  droppedCount: number;
}

const BENEFITS_HEADING =
  /^(?:benefits|perks|what we offer|compensation(?:\s*(?:&|and)\s*benefits)?|total rewards|why join us|why work (?:here|with us)|employee benefits|pay\s*(?:&|and)\s*benefits)\s*:?$/i;

const BOILERPLATE_HEADING =
  /^(?:about us|about the company|about\s+[A-Z][\w\s&.-]{1,40}|who we are|our company|our mission|equal opportunity(?:\s+employer)?|eeo(?:\s+statement)?|diversity(?:\s*(?:&|and)\s*inclusion)?|how to apply|application process)\s*:?$/i;

const DUTIES_HEADING =
  /^(?:responsibilities|key responsibilities|essential duties|duties|duties\s*(?:&|and)\s*responsibilities|what you(?:'ll| will) do|day[- ]to[- ]day|your role|job duties|primary duties|in this role)\s*:?$/i;

const PREFERRED_HEADING =
  /^(?:preferred(?:\s+qualifications|\s+skills|\s+experience)?|nice to have|bonus(?:\s+points)?|desired(?:\s+qualifications|\s+skills)?|a plus|not required but helpful)\s*:?$/i;

const COMBINED_HEADING =
  /^(?:(?:requirements|qualifications)\s*(?:&|and)\s*(?:responsibilities|duties)|(?:responsibilities|duties)\s*(?:&|and)\s*(?:requirements|qualifications))\s*:?$/i;

const REQUIREMENTS_HEADING =
  /^(?:requirements|qualifications|minimum qualifications|basic qualifications|required(?:\s+qualifications|\s+skills|\s+experience)?|what you(?:'ll)? bring|what we(?:'re| are) looking for|must[- ]have(?:s)?|skills(?:\s*(?:&|and)\s*(?:qualifications|experience|requirements))?|licenses?\s*(?:&|and)\s*certifications?|certifications?|education(?:\s*(?:&|and)\s*experience)?)\s*:?$/i;

const INLINE_BENEFITS_PATTERN =
  /\b(?:401\s*\(?k\)?|health insurance|medical,\s*dental|medical\s+and\s+dental|dental\s*(?:&|and)\s*vision|paid time off|\bpto\b|tuition reimbursement|employee discount|sign[- ]on bonus|wellness stipend|commuter benefits|parental leave|free lunch|gym membership|linkedin learning|coursera|udemy|company[- ]provided|we offer competitive|competitive pay|competitive salary|benefits include|benefits package|perks include|stipend for|self[- ]service portal|employee portal|referral bonus|paid holidays|tool allowance|tool stipend|paid boots|shift meals|pension|summers off|paid snow days|company van|gas card|quarterly bonus)\b/i;

const INLINE_BOILERPLATE_PATTERN =
  /\b(?:equal opportunity employer|without regard to race|drug[- ]free workplace|e[- ]verify|reasonable accommodation|background check|all qualified applicants|protected veteran|gender identity|sexual orientation|we are proud to be an equal|dot\s+drug\s+screen)\b/i;

// Only explicit applicant screenings, not clinical duties such as
// "perform drug screening". A single must-pass can govern a list of checks.
const SCREENING_ITEM = /(?:(?:a|an)\s+)?(?:(?:criminal\s+)?background (?:check|screening)|(?:(?:pre[- ]employment|DOT)\s+)?drug\s+(?:screen(?:ing)?|test))\b/.source;
const SCREENING_START = /^(?:(?:applicants?|candidates?|you)\s+)?must\s+(?:successfully\s+)?pass\s+/.source;
const MANDATORY_SCREEN_PREFIX = new RegExp(SCREENING_START + SCREENING_ITEM, "i");
const STANDALONE_SCREENING = new RegExp("^" + SCREENING_ITEM + "(?:\\s+(?:is\\s+)?required)?$", "i");
const MANDATORY_SCREEN_LIST = new RegExp(SCREENING_START + SCREENING_ITEM +
  "(?:(?:,\\s*(?:and\\s+)?|\\s+and\\s+|\\s+&\\s+)" + SCREENING_ITEM + ")*$", "i");

// Access to employer training, an opportunity to learn, or support with a tool
// is not evidence that the applicant must already know that tool. Do not
// confuse these with completed training, prior experience or qualifications.
const LEARNING_OFFER_PATTERN = /^(?:(?:applicants?|candidates?|you)\s+)?(?:(?:must|will|can|may)\s+)?(?:also\s+)?have\s+(?:access\s+to\s+(?:(?!\s+(?:and|plus)\s+(?:also\s+)?(?:have|possess|hold|demonstrate)\b)[^,;.?!]){0,120}\b(?:training|courses?|tutorials?|learning resources)\b|(?:(?:an?|the)\s+)?opportunity\s+to\s+(?:learn\b|train\s+(?:in|on)\b|develop\s+(?:(?:your|new|their)\s+)?skills\s+(?:in|with)\b))/i;
const EMPLOYER_TRAINING_OFFER = /^(?:(?:we\s+(?:also\s+)?(?:offer|provide)|(?:the\s+)?(?:company|employer)\s+(?:offers|provides))\s+(?:(?:paid|full|on[- ]the[- ]job)\s+)?training\b|paid\s+training(?:\s+(?:is\s+)?(?:provided|available))?$)/i;
const SUPPORT_OFFER_PATTERN = /^(?:(?:applicants?|candidates?|you)\s+)?(?:(?:must|will|can|may)\s+)?(?:also\s+)?have\s+support\s+(?:with|for|in)\b/i;

// Support experience describes the applicant's abilities, not assistance
// provided by the employer. Do not inspect a separate following qualification.
function isLearningOffer(text: string): boolean {
  if (LEARNING_OFFER_PATTERN.test(text) || EMPLOYER_TRAINING_OFFER.test(text)) return true;
  if (!SUPPORT_OFFER_PATTERN.test(text)) return false;
  const supportClause = text.split(/(?:,\s*(?:and\s+)?|\s+(?:and|plus)\s+)(?=(?:also\s+)?(?:have|possess|hold|demonstrate)\b|[^,;]*\b(?:is\s+)?(?:required|preferred)\b)/i)[0] ?? text;
  return !/\b(?:experience|proficiency|knowledge|expertise|background)\b/i.test(supportClause);
}

const CANDIDATE_QUALIFICATION_VERB = /^(?:also\s+)?(?:have|possess|hold|demonstrate)\s+(?!no\b|not\b)\S/i;

// A request to send an application is not a résumé qualification, even after a requirements heading.
const APPLICATION_INSTRUCTION_PATTERN =
  /^(?:apply\s+with|submit|send|upload)\s+(?:(?:a|an|your|the)\s+)?(?:résumé|resume|cv|cover\s+letter)(?=\s|[.,;:]|$)/i;

const INLINE_COMPENSATION_PATTERN =
  /(?:\$\s*\d[\d,]*(?:\.\d{2})?\s*(?:[-–—to]+\s*\$?\s*\d[\d,]*(?:\.\d{2})?)?\s*(?:\/\s*(?:hr|hour|wk|week|mo|month|yr|year)|per\s+(?:hour|week|month|year))?|\b(?:pay|salary|base salary|wage|compensation)\s*(?:is|starts\s+at|:)\s*\$?\d)/i;

const STANDALONE_SCHEDULE = /^(?:flexible\s+(?:schedule|shifts|hours)|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s+(?:through|to)\s+(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)$/i;
const INLINE_LOGISTICS_PATTERN =
  /^(?:(?:pt|ft|part[- ]time|full[- ]time)\b.*(?:shift|hours|ot\b|overtime|position|open\s+immediately|available)|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*[-–]\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\b|no\s+touch\s+freight|1st\s+shift|2nd\s+shift|3rd\s+shift|night\s+shift|day\s+shift|location\s*:|schedule\s*:|hours\s*:|shift\s*:)/i;

const INTRO_SENTENCE_PATTERN =
  /^(?:now\s+hiring\b|we\s+(?:are|re)\s+(?:hiring|looking\s+for|seeking)|(?:currently\s+)?(?:hiring|seeking|looking\s+for)\s+(?:a|an)\b|[A-Z][\w\s&'-]{1,40}\s+(?:is\s+hiring|seeks|needs|is\s+looking\s+for)\s+(?:a|an)\b|busy\s+[\w\s]{2,30}\s+hiring\b|lead\s+our\s+\d+[- ]person\b|[\w\s/-]{2,40}\s+(?:needed|wanted|opening)\b|full[- ]time\s+position\s+open\b|work\s+as\s+a\s+key\s+partner\b)/i;

const NEGATION_PATTERN =
  /\b(?:no\s+(?:prior\s+)?(?:experience|background|knowledge)\s+(?:with|in|of)\b|no\s+[\w.+#/-]+(?:\s+[\w.+#/-]+){0,4}\s+(?:experience\s+)?(?:needed|required|necessary)\b|not\s+(?:needed|required|necessary)\b|none\s+required\b|don['’]t\s+need\b|do\s+not\s+need\b|no\s+need\s+(?:for|to\s+have)\b|without\s+(?:needing|requiring)\b|we\s+(?:will|provide)\s+(?:full\s+)?train(?:ing)?\b|training\s+(?:is\s+)?provided\b|no\s+(?:degree|diploma|cdl|license|teaching\s+license|certification|coding|programming)\s+(?:is\s+)?(?:needed|required|necessary)\b)\b/i;

const OPTIONAL_CUE_PATTERN =
  /\b(?:preferred|nice to have|a plus|is a plus|bonus|optional|helpful|ideal(?:ly)?|desired)\b/i;

const DUTY_ACTION_VERB =
  /^(?:manage|lead|coordinate|prepare|prep|maintain|perform|install|repair|troubleshoot|diagnose|inspect|deliver|develop|design|build|implement|write|review|teach|instruct|assess|monitor|administer|document|chart|assist|support|schedule|reconcile|process|greet|answer|operate|drive|transport|supervise|collaborate|communicate|plan|create|update|verify|audit|resolve|handle|oversee|educate|triage|evaluate|configure|test|deploy|lift|carry|stand|walk|climb|bend|stoop|push|pull|pass|weld|fabricate|cut|grind|read|use|clean|sanitize|cook|serve|stock|submit|track|connect|bring|must\s+(?:be\s+able\s+to|read|hold|pass|lift|stand|climb|use)|able\s+to|ability\s+to)\b/i;

const PHYSICAL_PRACTICAL_PATTERNS: readonly { regex: RegExp; normalize: (m: RegExpExecArray) => string }[] = [
  {
    regex: /\blift\s+(?:up\s+to\s+)?(\d{2,3})\s*(?:lbs?\.?|pounds?)\b/i,
    normalize: (m) => `Lift ${m[1]} lbs`,
  },
  {
    regex: /\bpass\s+a\s+weld(?:ing)?\s+test\b/i,
    normalize: () => "Pass a weld test",
  },
  {
    regex: /\bstand(?:\s+and\s+walk)?\s+for\s+(\d{1,2})[- ]?hour\s+shifts?\b/i,
    normalize: (m) => `Stand for ${m[1]}-hour shifts`,
  },
  {
    regex: /\bclimb\s+ladders?\b/i,
    normalize: () => "Climb ladders",
  },
];

const TABLE_COMPENSATION_KEYS = /^(?:pay|salary|compensation|wage|rate|hourly\s+rate)$/i;
const TABLE_BENEFITS_KEYS = /^(?:benefits|perks|total\s+rewards)$/i;
const TABLE_LOGISTICS_KEYS = /^(?:role|title|position|job\s+title|location|shift|schedule|hours|job\s+type|department)$/i;
const TABLE_HEADER_KEYS = /^(?:field|category|item|attribute|section)$/i;

function cleanLine(raw: string): string {
  return raw
    .replace(/^\s*(?:>>|[-*+•▪◦‣–—➢➤→✓✔★☆❖>]|\(?\d+[.)]|[a-z]\))\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function detectHeading(line: string): AdSection | null {
  const stripped = line.replace(/^#+\s*/, "").trim();
  if (stripped.length === 0 || stripped.length > 72) return null;
  if (BENEFITS_HEADING.test(stripped)) return "benefits";
  if (BOILERPLATE_HEADING.test(stripped)) return "boilerplate";
  if (DUTIES_HEADING.test(stripped)) return "duties";
  if (PREFERRED_HEADING.test(stripped)) return "preferred";
  if (REQUIREMENTS_HEADING.test(stripped) || COMBINED_HEADING.test(stripped)) return "requirements";
  return null;
}

/**
 * Protect abbreviations and dotted tech names before splitting sentences on `. ` / `! ` / `? `.
 */
function splitSentences(line: string): string[] {
  const placeholders: string[] = [];
  const protect = (match: string): string => {
    const idx = placeholders.length;
    placeholders.push(match);
    return `__PROT_${idx}__`;
  };

  const protectedText = plainDegreeNames(line)
    // Dotted tech / standard names
    .replace(/\b(?:Node|Next|Vue|Nuxt|Express|React|Angular|Ember|Three|D3|Chart)\.js\b/gi, protect)
    .replace(/\bASP\.NET\b|\.NET\b/gi, protect)
    .replace(/\bD\d+\.\d+\b/gi, protect)
    // Common abbreviations
    .replace(/\b(?:B\.S\.N\.|B\.S\.|B\.A\.|M\.S\.|M\.A\.|M\.Ed\.|Ph\.D\.|M\.D\.|J\.D\.|A\.A\.S\.|A\.S\.|A\.A\.|U\.S\.|e\.g\.|i\.e\.|etc\.|vs\.|Min\.|min\.|Max\.|max\.|Req\.|req\.|hrs\.|yr\.|yrs\.|mo\.|wk\.|St\.|Dr\.|Mr\.|Ms\.|Mrs\.|Jr\.|Sr\.|Inc\.|Co\.|Ltd\.)/g, protect)
    // Decimal numbers like 20.50 or 3.5
    .replace(/\b\d+\.\d+\b/g, protect);

  const rawSentences = protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z0-9_$+\u2022\u2713\u2714\u2605\u2756\u27a2\u27a4\u2192])/)
    .map((s) =>
      s.replace(/__PROT_(\d+)__/g, (_, i) => placeholders[Number(i)] ?? "").trim(),
    )
    .filter((s) => s.length > 0);

  return rawSentences.length > 0 ? rawSentences : [line];
}

/**
 * Split a sentence into clauses on semicolons or negated-comma boundaries so that
 * "Strong TypeScript required; no Kubernetes experience needed." keeps TypeScript
 * and ignores the negated Kubernetes clause.
 */
function splitClauses(sentence: string, adText: string): string[] {
  const parts = sentence
    .split(
      /(?:;\s+|,\s+(?=no\s+(?:prior\s+)?(?:experience|[\w.+#/-]+\s+(?:needed|required))|not\s+(?:needed|required)|we\s+will\s+train|training\s+provided)|,?\s+(?:and|plus)\s+(?=(?:we\s+(?:also\s+)?offer|benefits\s+include)\b))/i,
    )
    .map((p) => p.replace(/\.$/, "").trim())
    .filter((p) => p.length > 0);
  if (parts.length > 0) return parts.flatMap(part => {
    // A leading exclusion may be followed by an independent positive clause.
    // Do not split ordinary "preferred but not required" qualification text.
    const contrast = /^no\s+/i.test(part)
      ? part.replace(/^(no\s+(?:(?:[^,]+?\s+)?(?:required|needed|necessary)|(?:visa\s+)?sponsorship)),\s+(?=[^,]*(?:\b(?:required|needed|preferred|must|need to|you will)\b))/i, "$1; ")
          .split(/;\s+|,?\s+(?:but|however|yet)\s+(?=\S)/i)
      : [part];
    return contrast.flatMap(separatePay).flatMap(part => splitAdministrative(part, adText));
  });
  return [sentence.replace(/\.$/, "").trim()];
}

/** Keep a real requirement next to a separately written benefit, check, or offer of training. */
function splitAdministrative(clause: string, adText: string): string[] {
  const boundaries = (s: string) => s.matchAll(/,\s*(?:and\s+|plus\s+)?|\s+[—–]\s+|\s+(?:and|plus)\s+/gi);
  const learningOffer = (s: string) => {
    if (isLearningOffer(s)) return true;
    for (const boundary of boundaries(s)) {
      if (isLearningOffer(s.slice(boundary.index! + boundary[0].length))) return true;
    }
    return false;
  };
  const administrative = (s: string) => INLINE_BOILERPLATE_PATTERN.test(s) || MANDATORY_SCREEN_PREFIX.test(s) ||
    INLINE_BENEFITS_PATTERN.test(s) || learningOffer(s) ||
    /\b(?:training\s+(?:is\s+)?provided|we\s+(?:will|provide)\s+(?:full\s+)?train(?:ing)?)\b/i.test(s);
  if (!administrative(clause)) return [clause];
  const concreteRequirement = (s: string) => !!extractYears(s) || extractEducationList(s).length > 0 || findTermsInText(s, adText).length > 0 ||
    PHYSICAL_PRACTICAL_PATTERNS.some(p => p.regex.test(s));
  const requirement = (s: string) => /\b(?:must|required|preferred|licen[cs]e|certif\w*)\b/i.test(s) || concreteRequirement(s);
  const splits: {left:string;right:string;adminLength:number}[] = [];
  let screenSplit: {left:string;right:string} | undefined;
  for (const boundary of boundaries(clause)) {
    const left = clause.slice(0, boundary.index).trim();
    const right = clause.slice(boundary.index! + boundary[0].length).trim();
    const leftAdmin=administrative(left), rightAdmin=administrative(right);
    // After a benefits/training introduction, a bare tool name may still
    // describe what the employer provides. Require an independent cue.
    const affirmativeAfter = /\b(?:required|must|preferred|need(?:ed)?|valid|current|active|minimum|at least)\b/i.test(right);
    const candidateVerb = CANDIDATE_QUALIFICATION_VERB.test(right);
    // Keep the entire must-pass list together, even if the next clause is
    // itself an offer. Recurse on the suffix to distinguish offered tools
    // from separate positive candidate qualifications.
    // An unlisted check (e.g. a physical) must not hide the next
    // explicit qualification. Only use this fallback when the prefix
    // has no recognizable substantive requirement; take the first split.
    const screenedPrefix = MANDATORY_SCREEN_LIST.test(left) ||
      (MANDATORY_SCREEN_PREFIX.test(left) && candidateVerb && !concreteRequirement(left));
    if (screenedPrefix && (candidateVerb || affirmativeAfter) && requirement(right)) {
      screenSplit ??= {left, right};
      continue;
    }
    const separateAfterOffer = isLearningOffer(left) && candidateVerb;
    if (left && right && leftAdmin !== rightAdmin && (!leftAdmin || affirmativeAfter || separateAfterOffer) && requirement(leftAdmin ? right : left)) {
      splits.push({left,right,adminLength: (leftAdmin ? left : right).length});
    }
  }
  const split = screenSplit ?? splits.sort((a,b)=>a.adminLength-b.adminLength)[0];
  return split ? [...splitAdministrative(split.left,adText),...splitAdministrative(split.right,adText)] : [clause];
}

/** "No Java please", "Sorry, no agencies": a short clause that opens with "no" rules something out. */
const RULED_OUT_PATTERN = /^(?:(?:please|sorry),?\s+)?no\s+(?!less\b|fewer\b|more\b|later\b)[\w.+#/&-]+(?:\s+[\w.+#/&-]+){0,4}[.!]?$|\bno\s+[\w.+#/&-]+(?:\s+[\w.+#/&-]+){0,3},?\s+please\b/i;

function isNegatedClause(clause: string): boolean {
  if (/\b(?:preferred|desired|helpful|ideal|nice to have|a plus),?\s+(?:but\s+)?not\s+(?:required|necessary|needed)\b/i.test(clause)) return false;
  // Longer exclusions such as "No collections calls or payroll duties" are
  // still exclusions. Keep numeric bounds and mixed/conditional requirements
  // outside the fallback; those must be handled by the ordinary extractor.
  const wholeExclusion = /^no\s+(?!less\b|fewer\b|more\b|later\b)[^.!?]{1,180}$/i.test(clause)
    && !/\b(?:unless|except|without|must|minimum|at least|but|however|yet|considered|eligible|not only)\b/i.test(clause)
    && !/\b(?:required|needed|necessary)\b[\s,]+(?:and|plus)\b/i.test(clause);
  return NEGATION_PATTERN.test(clause) || RULED_OUT_PATTERN.test(clause) || wholeExclusion;
}

const NUMBER_WORDS: Readonly<Record<string, string>> = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };

/** "two yrs" and "2 yrs." read the same as "2 years". */
function normalizeYearWords(clause: string): string {
  return clause
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)(?=\s*(?:\(\d+\)\s*)?\+?\s*(?:years?|yrs?)\b)/gi, (word) => NUMBER_WORDS[word.toLowerCase()] ?? word)
    .replace(/(\d)\s*\(\d+\)/g, "$1")
    .replace(/\byrs?\b\.?/gi, "years");
}

/** Takes the pay out of a clause that also asks for something, so the rest is still read. */
function separatePay(clause: string): string[] {
  if (!/\$\s*\d/.test(clause) || !clause.includes(",")) return [clause];
  const parts = clause.split(/,\s+/);
  const pay = parts.filter((part) => /\$\s*\d/.test(part));
  const rest = parts.filter((part) => !/\$\s*\d/.test(part));
  return rest.length > 0 && pay.length > 0 ? [rest.join(", "), ...pay] : [clause];
}

interface YearsMatch {
  years: number;
  subject?: string;
  label: string;
}

/** "a similar role", "a related field": the ad doesn't say which jobs count. */
export const UNNAMED_FIELD =
  /^(?:(?:an?|the|same|or|similar|related|relevant|comparable|equivalent|applicable)\s+)+(?:\w+\s+)?(?:roles?|fields?|positions?|jobs?|capacity|environments?|settings?|industry|industries|sectors?|areas?|disciplines?|work)$/i;

/** Says how the years were worked, not what they were spent on. */
const PLAIN_EXPERIENCE =
  /^(?:(?:of|in|with|experience|or\s+more|and\s+above|relevant|related|professional|recent|direct|work|working|required|preferred|minimum|prior|previous|proven|demonstrated|progressive|verifiable|solid|strong|paid|full[- ]time|part[- ]time|hands[- ]on)(?:\s+|$))+$/i;

/** What comes after "experience": "working in nursing", "managing warehouse staff", "at a law firm". */
const FIELD_AFTER_EXPERIENCE =
  /\b(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*(?:\+|(?:to|-|–)\s*\d{1,2}(?:\.\d{1,2})?)?\s*years?\b[^,;.()]{0,40}?\bexperience(?:\s+(?:required|preferred|minimum))?\s+(?:(?:working|operating|serving|employed)(?:\s+(?:in|within|with|as|at|on|for|under|around|across))?|in|within|with|as|at|on|for|under|around|across|(?=(?!(?:including|preferring|being|pertaining|relating|according)\b)[a-z]{2,}ing\b))(?:\s+|(?<=\s))(?:(?:an?|the)\s+)?([A-Za-z][A-Za-z0-9.+#/&\s-]{1,60}?)(?=\s*(?:,|;|\.(?:\s|$)|\(|$|(?:is\s+)?(?:required|preferred|minimum)\b))/i;

/** When a field is already named, retain a second qualifier only for the people served. */
const PEOPLE_SERVED = /\b(?:patients?|children|students?|residents?|adults?|clients?\s+with)\b/i;

/** "the nursing field" asks for nursing; "a similar field" keeps its words, since they name no field. */
function plainField(text: string): string {
  const field = text.trim().replace(/^(?:an?|the)\s+/i, "");
  return UNNAMED_FIELD.test(field) ? field : field.replace(/\s+(?:field|industry|sector)$/i, "");
}

function extractYears(original: string): YearsMatch | null {
  const clause = normalizeYearWords(original);
  // Exclude pay-per-year or school/fiscal year phrasing
  if (/(?:\/|\bper\s+)year\b|\b(?:fiscal|school|calendar|academic)\s+year\b|\byear[- ]round\b|\$\d/i.test(clause)) {
    return null;
  }

  const patterns: RegExp[] = [
    // e.g. "At least 1 year of acute care experience", "Min. 1 year of chairside dental experience",
    // "3+ years of TypeScript and React experience", "2 years tractor-trailer experience",
    // "4 years Linux and AWS experience", "3 years retail management experience required"
    /\b(?:at\s+least|minimum\s+(?:of\s+)?|min\.?\s+)?(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*(?:\+|(?:to|-|–)\s*\d{1,2}(?:\.\d{1,2})?)?\s*years?(?:\s+of)?(?:\s+(?:recent|relevant|direct|hands[- ]on|professional|prior|related))?\s+([A-Za-z][A-Za-z0-9.+#/\s-]{1,42}?)\s+experience\b/i,
    // e.g. "2 years experience required in steel fabrication", "3 years experience required with AWS",
    // "2+ years of experience", "2 years experience required"
    /\b(?:at\s+least|minimum\s+(?:of\s+)?|min\.?\s+)?(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*(?:\+|(?:to|-|–)\s*\d{1,2}(?:\.\d{1,2})?)?\s*years?(?:\s+of)?\s+experience(?:\s+(?:required|preferred|minimum))?(?:\s+(?:in|with|operating|as(?:\s+an?)?)\s+([A-Za-z][A-Za-z0-9.+#/\s-]{1,42}?))?(?=\s*(?:,|;|\.|\(|$|(?:is\s+)?(?:required|preferred|minimum)\b))/i,
    // e.g. "2 years on a line", "3 years as a dispatcher"
    /\b(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*\+?\s*years?\s+(?:on|in|as|with)\s+(?:an?\s+|the\s+)?([A-Za-z][A-Za-z0-9.+#/\s-]{1,42}?)(?=\s*(?:,|;|\.|\(|$|\band\b|\bor\b|(?:is\s+)?(?:required|preferred)\b))/i,
    // e.g. "2+ years B2B sales"
    /\b(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*\+?\s*years?\s+(?:of\s+)?(?!old\b|or\b|and\b|in\b|on\b|as\b|with\b|of\b|contract\b|warranty\b|required\b|preferred\b|minimum\b|experience\b)([A-Za-z][A-Za-z0-9&/\s-]{2,40})$/i,
    // A bare "5+ years"
    /^(?:at\s+least\s+|minimum\s+(?:of\s+)?)?(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)\s*\+?\s*years?(?:\s+(?:required|minimum))?$/i,
  ];

  // A field that the ad names must never turn into "any job counts".
  const after = FIELD_AFTER_EXPERIENCE.exec(clause);
  const afterYears = Number.parseFloat(after?.[1] ?? "");
  const field = plainField(after?.[2] ?? "");
  const named: YearsMatch | null =
    field && !PLAIN_EXPERIENCE.test(field) && afterYears > 0 && afterYears <= 30
      ? { years: afterYears, subject: field, label: `${afterYears}+ years of experience: ${field}` }
      : null;

  let general: YearsMatch | null = null;
  for (const [patternIndex, pat] of patterns.entries()) {
    const m = pat.exec(clause);
    if (!m) continue;
    const rawNum = m[1];
    if (!rawNum) continue;
    const years = Number.parseFloat(rawNum);
    if (!Number.isFinite(years) || years <= 0 || years > 30) continue;

    let subject = (m[2] ?? "")
      .trim()
      .replace(/\s+(?:experience|required|preferred|minimum|or\s+more)$/i, "")
      .replace(/^(?:[a-z-]+\s+){0,3}experience\s+(?:in|with|as(?:\s+an?)?)\s+/i, "")
      .trim();
    subject = PLAIN_EXPERIENCE.test(subject) ? "" : plainField(subject);
    if (named && /\bexperience\b/i.test(subject)) return named;
    // Named work before "experience" is the years requirement. Location, circumstances, records,
    // and tools after it are not separate years subjects. Keep only a specific population served
    // (for example clinical experience with pediatric patients), never expand a generic role.
    if (named?.subject && subject && patternIndex === 0 &&
        named.subject.split(/\s+or\s+|\//i).every((part) => PEOPLE_SERVED.test(part))) {
      const combined = subject.toLowerCase() === named.subject.toLowerCase()
        ? named.subject
        : subject.split(/\s+or\s+|\//i).flatMap((prefix) =>
          named.subject!.split(/\s+or\s+|\//i).map((suffix) => `${prefix.trim()} and ${suffix.trim()}`),
        ).join(" or ");
      return { years, subject: combined, label: `${years}+ years of experience: ${combined}` };
    }
    if (subject) return { years, subject, label: `${years}+ years of ${subject} experience` };
    // "3 years of experience in nursing": a later pattern may still find what the experience has to be in.
    general ??= { years, label: `${years}+ years of experience` };
  }
  return named ?? general;
}

interface EducationMatch {
  level: EducationLevel;
  field?: string;
  label: string;
}

function extractEducationList(clause: string): EducationMatch[] {
  // Guard against "Master Electrician", "MS Office/Excel/Word", "Boston, MA"
  const scrubbed = plainDegreeNames(clause)
    .replace(/\bmaster\s+(?:electrician|plumber|technician|mechanic|schedule|calendar|class|key|plan)\b/gi, " ")
    .replace(/\bMS\s+(?:Office|Excel|Word|PowerPoint|Project|Teams|Outlook|SQL|Windows|Access|Visio|365)\b/gi, " ")
    .replace(/,\s*MA\b/g, " ");

  const results: EducationMatch[] = [];
  const seen = new Set<string>();

  const jsSpecs: readonly {
    level: EducationLevel;
    display: string;
    regex: RegExp;
    caseSensitiveRegex?: RegExp;
  }[] = [
    {
      level: "doctorate",
      display: "Doctorate",
      regex: /\b(?:ph\.?d\.?|doctorate|doctoral\s+degree|dnp|pharmd|m\.d\.|j\.d\.|ed\.?d\.?)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?/gi,
    },
    {
      level: "master",
      display: "Master's degree",
      regex: /\b(?:master(?:'s|s)?\s+degree|m\.s\.|m\.a\.|mba|msn|m\.ed\.?|master\s+of\s+[A-Za-z\s]{2,28})(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?/gi,
      caseSensitiveRegex: /\b(?:MS|MA|MSc|MEd|MPH|MSW|MPA|MEng|MTech)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80})|\s+degree\b|\/(?:BS|BA|PhD)\b)/g,
    },
    {
      level: "bachelor",
      display: "Bachelor's degree",
      regex: /\b(?:bachelor(?:'s|s)?\s+degree|bsn|b\.s\.n\.?|b\.s\.|b\.a\.|bachelor\s+of\s+(?:science|arts|nursing|education|business)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?/gi,
      caseSensitiveRegex: /\b(?:BS|BA|BSc|BBA|BFA|BEng|BTech|BEd|BCom)(?:(?=\s*(?:,|\/|or\b)\s*(?:an?\s+)?(?:MS|MA|MSc|MBA|MEng|MEd)\b)|\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80})|\s+degree\b|\/(?:BA|BS|MS)\b|\s+(?:required|preferred)\b)/g,
    },
    {
      level: "associate",
      display: "Associate degree",
      regex: /\b(?:associate(?:'s|s)?\s+degree|adn|a\.s\.|a\.a\.s\.|a\.a\.)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?/gi,
      caseSensitiveRegex: /\b(?:AAS(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80}))?|(?:AS|AA)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,80})|\s+degree\b))/g,
    },
    {
      level: "high_school",
      display: "High school diploma or GED",
      regex: /\b(?:high\s+school\s+diploma(?:\s+or\s+ged)?|\bged\b)\b/gi,
    },
  ];

  for (const spec of jsSpecs) {
    const regexes = spec.caseSensitiveRegex ? [spec.regex, spec.caseSensitiveRegex] : [spec.regex];
    for (const re of regexes) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(scrubbed)) !== null) {
        let field = (m[1] ?? m[2] ?? "").trim();
        // Extend a positively marked list of alternative majors, without
        // absorbing an unrelated requirement after a comma.
        if (field) {
          const tail = scrubbed.slice(re.lastIndex);
          const majors = /^\s*(,\s*or\s+[A-Za-z][A-Za-z &/-]{1,60}|,\s*[A-Za-z][A-Za-z &/-]{1,50}?(?:,\s*[A-Za-z][A-Za-z &/-]{1,50}?){0,3},?\s+or\s+[A-Za-z][A-Za-z &/-]{1,60})/i.exec(tail);
          if (majors && !/\b(?:licen[cs]es?|certif\w*|experience|training|years?|degree|background|must|salary|benefits?)\b/i.test(majors[1]!)) {
            // The catalogue can identify an independent tool or credential in
            // a comma list. Keep the preceding majors, not the separate requirements.
            const suffix = majors[1]!;
            let end = suffix.length;
            for (const boundary of suffix.matchAll(/,\s*(?:or\s+|and\s+)?|\s+(?:or|and)\s+/gi)) {
              const start = boundary.index! + boundary[0].length;
              const item = suffix.slice(start).split(/,|\s+(?:or|and)\s+/i)[0]!.trim();
              if (findTermsInText(item, clause).length > 0) { end = boundary.index!; break; }
            }
            field += suffix.slice(0, end);
          }
        }
        // The subject can follow the level as an accredited program rather
        // than "degree in ...". Do not discard it and accept any degree.
        if (!field) {
          const program = /^(?:\s+or\s+higher)?\s+from\s+(?:an?\s+)?(?:[A-Z][A-Z0-9-]{1,12}\s*-\s*)?accredited\s+([A-Za-z][A-Za-z\s&/-]{2,70}?)\s+program\b/i.exec(scrubbed.slice(re.lastIndex));
          if (program) field = program[1]!.trim();
        }
        if (!field && /\b(?:bsn|b\.s\.n\.?|adn|msn)\b/i.test(m[0])) {
          field = "Nursing";
        }
        if (!field && /\bm\.?ed\.?\b/i.test(m[0])) {
          field = "Education";
        }
        field = field
          .replace(/\s+(?:or\s+(?:related|equivalent|engineering|bs|ba|ms|ma|higher|field).*|required.*|preferred.*|degree.*|from\s+an?\s+accredited.*)$/i, "")
          .replace(/[.,;:\s]+$/, "")
          .trim();
        const key = `${spec.level}:${field.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const label = field ? `${spec.display} in ${field}` : spec.display;
        results.push({ level: spec.level, field: field || undefined, label });
      }
    }
  }

  return results;
}

function isDutyCandidate(
  clause: string,
  section: AdSection,
  foundTerms: TermEntry[],
  hasYearsOrEdu: boolean,
): boolean {
  // Never double-count a years or education clause as a duty
  if (hasYearsOrEdu) return false;
  if (clause.length < 10 || clause.length > 260) return false;
  if (section === "duties") return true;

  if (DUTY_ACTION_VERB.test(clause) && clause.split(/\s+/).length >= 3) {
    // Avoid duplicating a pure "Maintain active RN license" or "Hold valid EPA 608" line as a duty
    if (
      /^(?:hold|possess|maintain|have|must\s+hold)\s+(?:an?\s+)?(?:active|valid|current)\b/i.test(clause) &&
      foundTerms.length > 0 &&
      clause.split(/\s+/).length <= 10
    ) {
      return false;
    }
    // Avoid duplicating a short pure-skill list like "Read blueprints" when blueprints is already a skill
    if (foundTerms.length > 0 && clause.split(/\s+/).length <= 4) {
      return false;
    }
    return true;
  }
  return false;
}

function classifyUnmatchedClause(clause: string, section: AdSection): IgnoredLineReason | "duty" {
  if (INLINE_BOILERPLATE_PATTERN.test(clause) || MANDATORY_SCREEN_PREFIX.test(clause) || (section !== "duties" && STANDALONE_SCREENING.test(clause))) return "boilerplate";
  if (INLINE_BENEFITS_PATTERN.test(clause) || isLearningOffer(clause)) return "benefits";
  if (INLINE_COMPENSATION_PATTERN.test(clause)) return "compensation";
  if (INLINE_LOGISTICS_PATTERN.test(clause) || STANDALONE_SCHEDULE.test(clause)) return "logistics";
  if (INTRO_SENTENCE_PATTERN.test(clause)) return "intro";
  if (
    section === "duties" ||
    section === "requirements" ||
    section === "preferred" ||
    /\b(?:must|required|preferred|ability\s+to|able\s+to|experience|knowledge|skills?|proficiency|license|certif|lift|stand|climb|pass|operate|manage|assist|verify|submit|communicate|track|build|design|perform|maintain|clean|prep|cook|read|bring)\b/i.test(
      clause,
    )
  ) {
    return "duty";
  }
  return "intro";
}

interface ParsedRow {
  text: string;
  ignoredReason?: IgnoredLineReason;
}

function parseTableRowIfApplicable(rawTrimmed: string): ParsedRow | null {
  // Ignore pure Markdown separator lines like |---|---|
  if (/^\|?[\s:-]+\|[\s|:-]*$/.test(rawTrimmed)) {
    return { text: rawTrimmed, ignoredReason: "boilerplate" };
  }

  let cols: string[] | null = null;
  if (rawTrimmed.includes("\t")) {
    cols = rawTrimmed.split("\t").map((c) => c.trim()).filter(Boolean);
  } else if (rawTrimmed.includes("|")) {
    cols = rawTrimmed
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((c) => c.trim())
      .filter(Boolean);
  }

  if (!cols || cols.length < 2) return null;

  const key = cols[0] ?? "";
  const val = cols.slice(1).join(" — ");

  if (TABLE_HEADER_KEYS.test(key)) {
    return { text: rawTrimmed, ignoredReason: "boilerplate" };
  }
  if (TABLE_COMPENSATION_KEYS.test(key)) {
    return { text: `${key}: ${val}`, ignoredReason: "compensation" };
  }
  if (TABLE_BENEFITS_KEYS.test(key)) {
    return { text: `${key}: ${val}`, ignoredReason: "benefits" };
  }
  if (TABLE_LOGISTICS_KEYS.test(key)) {
    return { text: `${key}: ${val}`, ignoredReason: "logistics" };
  }
  // Three or more unlabelled cells are separate statements, not one row of a table.
  if (cols.length >= 3 && !/^\|/.test(rawTrimmed)) return { text: cols.join("; ") };
  return { text: val };
}

export function extractJobRequirements(adText: string): ExtractedAd {
  const requirements: JobRequirement[] = [];
  const ignoredLines: IgnoredAdLine[] = [];
  const seenKeys = new Set<string>();
  const droppedCount = 0;

  let section: AdSection = "general";
  let reqSeq = 0;

  const addRequirement = (req: Omit<JobRequirement, "id">): boolean => {
    const dedupeKey = `${req.category}:${req.canonicalKey}`;
    if (seenKeys.has(dedupeKey)) return true; // already accounted for
    seenKeys.add(dedupeKey);
    reqSeq += 1;
    requirements.push({ id: `req-${reqSeq}`, ...req });
    return true;
  };

  const rawLines = adText.replace(/\r\n?/g, "\n").split("\n");

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const detected = detectHeading(trimmed);
    if (detected !== null) {
      section = detected;
      continue;
    }

    const tableRow = parseTableRowIfApplicable(trimmed);
    if (tableRow) {
      if (tableRow.ignoredReason) {
        // Skip pure markdown separator noise from ignoredLines clutter? No, keep non-separator rows!
        if (!/^\|?[\s:-]+\|[\s|:-]*$/.test(tableRow.text)) {
          ignoredLines.push({ line: tableRow.text, reason: tableRow.ignoredReason });
        }
        continue;
      }
    }

    const line = cleanLine(tableRow ? tableRow.text : trimmed);
    if (!line) continue;

    if (section === "benefits") {
      ignoredLines.push({ line, reason: "benefits" });
      continue;
    }
    if (section === "boilerplate") {
      ignoredLines.push({ line, reason: "boilerplate" });
      continue;
    }

    const sentences = splitSentences(line);
    for (const sentence of sentences) {
      const clauses = splitClauses(sentence, adText);
      for (const clause of clauses) {
        if (!clause) continue;

        if (INLINE_BOILERPLATE_PATTERN.test(clause) || MANDATORY_SCREEN_PREFIX.test(clause) || (section !== "duties" && STANDALONE_SCREENING.test(clause)) || APPLICATION_INSTRUCTION_PATTERN.test(clause)) {
          ignoredLines.push({ line: clause, reason: "boilerplate" });
          continue;
        }
        if (INLINE_BENEFITS_PATTERN.test(clause) || isLearningOffer(clause)) {
          ignoredLines.push({ line: clause, reason: "benefits" });
          continue;
        }
        if (isNegatedClause(clause)) {
          ignoredLines.push({ line: clause, reason: "negated" });
          continue;
        }
        if (INLINE_LOGISTICS_PATTERN.test(clause) || STANDALONE_SCHEDULE.test(clause)) {
          ignoredLines.push({ line: clause, reason: "logistics" });
          continue;
        }

        // Pure compensation sentence (no years/education/skills/physical requirement attached)
        const preYears = extractYears(clause);
        const preEdu = extractEducationList(clause);
        const preTerms = findTermsInText(clause, adText);
        const hasPhysical = PHYSICAL_PRACTICAL_PATTERNS.some((p) => p.regex.test(clause));

        if (
          INLINE_COMPENSATION_PATTERN.test(clause) &&
          !preYears &&
          preEdu.length === 0 &&
          preTerms.length === 0 &&
          !hasPhysical
        ) {
          ignoredLines.push({ line: clause, reason: "compensation" });
          continue;
        }

        if (
          INTRO_SENTENCE_PATTERN.test(clause) &&
          !preYears &&
          preEdu.length === 0 &&
          preTerms.length === 0 &&
          !hasPhysical
        ) {
          ignoredLines.push({ line: clause, reason: "intro" });
          continue;
        }

        const optional = section === "preferred" || OPTIONAL_CUE_PATTERN.test(clause);
        let accounted = false;

        // 1. Years of experience
        if (preYears) {
          const subjectKey = (preYears.subject ?? "general")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_");
          accounted =
            addRequirement({
              category: "years",
              label: preYears.label,
              canonicalKey: `years:${preYears.years}:${subjectKey}`,
              sourceLine: clause,
              requiredYears: preYears.years,
              yearsSubject: preYears.subject,
              optional,
            }) || accounted;
        }

        // 2. Education
        for (const eduMatch of preEdu) {
          const fieldKey = (eduMatch.field ?? "any")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_");
          accounted =
            addRequirement({
              category: "education",
              label: eduMatch.label,
              canonicalKey: `edu:${eduMatch.level}:${fieldKey}`,
              sourceLine: clause,
              educationLevel: eduMatch.level,
              educationField: eduMatch.field,
              optional,
            }) || accounted;
        }

        // 3. Skills & Certificates (context-disambiguated against full adText)
        for (const term of preTerms) {
          accounted =
            addRequirement({
              category: term.category,
              label: term.label,
              canonicalKey: term.key,
              sourceLine: clause,
              optional,
            }) || accounted;
        }

        // 3b. Ambiguous bare AWS (neither cloud nor welding cues in ad)
        if (hasAmbiguousAws(clause, adText)) {
          accounted =
            addRequirement({
              category: "certificate",
              label: "AWS (unclear: cloud or welding)",
              canonicalKey: "aws_ambiguous",
              sourceLine: clause,
              optional,
              ambiguous: true,
            }) || accounted;
        }

        // 4. Physical / practical requirements (e.g. "lift 50 lbs", "pass a weld test")
        // Extract these even from compound sentences so they are never silently dropped.
        let extractedPhysical = false;
        for (const phys of PHYSICAL_PRACTICAL_PATTERNS) {
          const pm = phys.regex.exec(clause);
          if (pm) {
            const label = phys.normalize(pm);
            const normKey = label.toLowerCase().replace(/[^a-z0-9]+/g, "_");
            accounted =
              addRequirement({
                category: "duty",
                label,
                canonicalKey: `duty:${normKey}`,
                sourceLine: clause,
                optional,
              }) || accounted;
            extractedPhysical = true;
          }
        }

        // 5. General duties (never double-count a years/education clause as a duty)
        const hasYearsOrEdu = preYears !== null || preEdu.length > 0;
        if (
          !extractedPhysical &&
          isDutyCandidate(clause, section, preTerms, hasYearsOrEdu)
        ) {
          const normDutyKey = clause
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .slice(0, 64);
          accounted =
            addRequirement({
              category: "duty",
              label: clause,
              canonicalKey: `duty:${normDutyKey}`,
              sourceLine: clause,
              optional,
            }) || accounted;
        }

        // 6. Accountability guarantee: every sentence/clause ends up as a requirement or in ignoredLines
        if (!accounted) {
          const fallback = classifyUnmatchedClause(clause, section);
          if (fallback === "duty") {
            const normDutyKey = clause
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "_")
              .slice(0, 64);
            addRequirement({
              category: "duty",
              label: clause,
              canonicalKey: `duty:${normDutyKey}`,
              sourceLine: clause,
              optional,
            });
          } else {
            ignoredLines.push({ line: clause, reason: fallback });
          }
        }
      }
    }
  }

  return { requirements, ignoredLines, droppedCount };
}
