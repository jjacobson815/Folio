import type { Education, Resume } from "@/parser/types";
import type { RequirementMatch } from "./types";
import { TERM_BY_KEY, textMatchesTerm, type TermEntry } from "./synonyms";

/**
 * The last gate before "shown". Sentences can qualify what they say in endless ways, so a sentence is never enough:
 * only a plain entry in a list of skills, certificates, languages or degrees is. Any word this file does not know
 * next to an entry sends it back to "partly shown", where the person reads the line and judges for themselves.
 */

const words = (text: string) => new Set(text.trim().split(/\s+/));

/** Words that may stand next to a skill or language without changing what it says. */
const PLAIN_WITH_SKILL = words(
  "advanced expert proficient proficiency fluent native bilingual professional full working strong skilled experienced extensive " +
    "certified years year yrs yr of in and with language languages speaker written spoken microsoft adobe google suite c1 c2",
);
/** Words that may stand next to a certificate: what it is, who issued it, where and when. */
const PLAIN_WITH_CERTIFICATE = words(
  "certified certification certifications certificate certificates cert license licence licenses licensed licensure card provider number no id lic " +
    "current active valid present hazmat tanker doubles triples endorsements provider through until thru exp exp. expires expiration date issued renewed since earned completed in of the and for by from to with a " +
    "american national heart red cross association society institute board council safety health academy international state department dept county city " +
    "nursing registered nurse class type level hour hours general industry construction aha asa welding aws amazon comptia cisco osha nccer epa " +
    "jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december " +
    "alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine " +
    "maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new hampshire jersey mexico york north south carolina dakota ohio " +
    "oklahoma oregon pennsylvania rhode island tennessee texas utah vermont virginia washington west wisconsin wyoming multistate compact endorsement " +
    "licensing restaurant structural education teaching teacher k-12 k intervention specialist food handler basic life support advanced cardiac pediatric " +
    "al ak az ar ca co ct de fl ga hi il ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy",
);

/** A list heading such as "Want to learn:" says the opposite of what a list of skills says. */
const DOUBTFUL_HEADING =
  /\b(?:(?<!machine |deep |e-)learn(?!ing management)\w*|want\w*|wish\w*|basics?(?! life)|beginner|novice|familiar\w*|exposure|limited|theor\w*|some|little|future|goals?|stud(?:y|ies|ying)|former\w*|past|previous\w*|old|outdated|rusty|planned|next|interest\w*|coursework|classes|training|in progress|aware\w*|no|not|never|without|lack\w*|gaps?|weak\w*|curious|about|explor\w*|aspir\w*|hobb\w*|dabbl\w*|school|teams?|colleagues?|used|only|expired|lapsed|upcoming|pending|incomplete|unfinished|rarely|once|read)\b/i;
/** Said in a list of skills, these may be about any of them: "Python, Excel - all beginner level". */
const DOUBTFUL_LIST =
  /\b(?:(?<!machine |deep |e-)learning(?!\s+(?:management|support|disabilit\w*))|to learn|beginner|novice|theor(?:y|ies|etical\w*)|limited|only|rusty|rarely|never|not|none|without|dabbl\w*)\b/i;
/** Said on the line below a certificate, or anywhere in a degree's entry, these take it back or put it off. */
const TAKES_BACK =
  /\b(?:not|no|never|fail\w*|cancel\w*|expir\w*|laps\w*|revok\w*|suspend\w*|void\w*|withdr[ae]w\w*|dismiss\w*|stopped|short|pre|non|dropp\w*|left|leave|before|without|incomplete|unfinished|pending|progress|hold|paused?|defer\w*|schedul\w*|plan\w*|expected|anticipated|remaining|credits?|renew\w*|required|exam|audited|transfer\w*|attended|toward|towards|unaccredited|honorary|equivalent|almost|nearly|only|partial\w*)\b|n['’]t\b/i;
const PLAIN_DEGREE_DETAIL =
  /^\W*(?:completed\s+)?(?:gpa|grade|honou?rs?|(?:summa|magna)?\s*cum\s+laude|dean['’]?s|minor|major|concentration|speciali[sz]ation|(?:relevant\s+)?coursework|courses|thesis|dissertation|capstone|scholarship|awards?|activities|member|graduated)\b/i;

function leftover(text: string, entry: TermEntry): string[] {
  let rest = ` ${text.toLowerCase()} `;
  for (const name of [...entry.aliases, entry.label].map((alias) => alias.toLowerCase()).sort((a, b) => b.length - a.length)) {
    rest = rest.split(name).join(" ");
  }
  const named = new Set(entry.label.toLowerCase().split(/[^a-z0-9+#]+/));
  return rest.split(/[^a-z0-9.'’+#]+/).map((word) => word.replace(/^[.'’]+|[.'’]+$/g, "")).filter((word) => word !== "" && !named.has(word) && !/^#?[a-z]?\d[\d.]*(?:st|nd|rd|th)?\+?$/.test(word));
}

/** A score out of something, stars or struck-through text: a level this file can't weigh. */
const RATED = /\d\s*%|\d\s*\/\s*\d|[★☆●○◐]|~~/;
const BULLET = /^\s*(?:[-*•▪◦·–—+]|\d+[.)])\s+/;
const LIST_SECTION = /\b(?:skills?|certif\w*|licen[cs]\w*|credentials?|education|languages?|technolog\w*|tools?|qualifications?|training)\b/i;

/** The headings a line stands under, up to the one that opens its section: "Certifications", then "Expired:". */
function headingsAbove(lines: readonly string[], index: number): string {
  const headings: string[] = [];
  let nextIsBullet = BULLET.test(lines[index]!);
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    const isBullet = BULLET.test(line);
    const isHeading = /^\s*#/.test(line) || /:\s*$/.test(line) || (!isBullet && nextIsBullet) || /^[^a-z]{4,}$/.test(line.trim());
    if (isHeading) headings.push(line);
    if (isHeading && LIST_SECTION.test(line)) break;
    nextIsBullet = isBullet;
  }
  return headings.join("\n");
}

/** The rest of the list a line stands in. */
function listAfter(lines: readonly string[], index: number): string {
  const after = lines.slice(index + 1);
  const end = after.findIndex((line) => /^\s*#/.test(line) || /:\s*$/.test(line) || /^[^a-z]{4,}$/.test(line.trim()));
  return (end < 0 ? after : after.slice(0, end)).join("\n");
}

const withoutBullet = (line: string) => line.replace(/^\s*(?:[-*•▪◦·–—]|\d+[.)])\s+/, "").replace(/[*_`]/g, "").trim();

function isPlainSkill(text: string, entry: TermEntry, context: string): boolean {
  const heading = /^([^:,;|]{1,40}):\s*(?=\S)/.exec(text);
  if (heading && DOUBTFUL_HEADING.test(heading[1]!)) return false;
  const naming = (heading ? text.slice(heading[0].length) : text).split(/[,;|•·]/).filter((item) => textMatchesTerm(item, entry, context) || item.trim().toLowerCase() === entry.label.toLowerCase());
  return naming.length > 0 && !naming.some((item) => RATED.test(item)) && naming.every((item) => leftover(item, entry).every((word) => PLAIN_WITH_SKILL.has(word)));
}

function isPlainCertificate(text: string, entry: TermEntry): boolean {
  const known = [...TERM_BY_KEY.values()].filter((term) => term.category === "certificate" && textMatchesTerm(text, term, text));
  const rest = known.reduce((left, term) => leftover(left, term).join(" "), text);
  return leftover(rest, entry).every((word) => PLAIN_WITH_CERTIFICATE.has(word));
}

function isListed(match: RequirementMatch, resume: Resume, source: string): boolean {
  const entry = TERM_BY_KEY.get(match.requirement.canonicalKey);
  if (!entry) return false;
  // Short names such as AWS and C are told apart by the words around them.
  const context = source || [resume.basics.headline, ...resume.skills.flatMap((group) => [group.category, ...group.items]), ...resume.certifications.map((cert) => `${cert.name} ${cert.issuer ?? ""}`)].join("\n");
  const written = source.split(/\r?\n/).filter((line) => line.trim() !== "");
  const naming = written
    .map((line, i) => ({ line: withoutBullet(line), below: withoutBullet(written[i + 1] ?? ""), above: headingsAbove(written, i), after: listAfter(written, i) }))
    .filter(({ line }) => textMatchesTerm(line, entry, context));

  const certificates = resume.certifications.filter((cert) => textMatchesTerm(`${cert.name} ${cert.issuer ?? ""}`, entry, context));
  if (certificates.length > 0 && match.requirement.category === "certificate") {
    // The reader drops remarks, so the line as it was written decides whenever there is one.
    const lines = naming.filter(({ line }) => certificates.some((cert) => line.includes(cert.name.trim())));
    if (lines.length === 0) return source === "" && certificates.every((cert) => isPlainCertificate(`${cert.name} ${cert.issuer ?? ""}`, entry));
    return lines.every(({ line, below, above }) => isPlainCertificate(line, entry) && !RATED.test(line.replace(/\d+\/\d+(?:\/\d+)?/g, "")) && !DOUBTFUL_HEADING.test(above) && !TAKES_BACK.test(below));
  }

  const lists = [
    ...resume.skills.filter((group) => !group.inferred).map((group) => `${group.category.trim() ? `${group.category.trim()}: ` : ""}${group.items.join(", ")}`),
    ...resume.languages.map((language) => `${language.language} ${language.fluency ?? ""}`),
  ].filter((line) => textMatchesTerm(line, entry, context));
  if (lists.length === 0) return false;
  if (!lists.every((line) => isPlainSkill(line, entry, context))) return false;
  if (source === "") return true;
  const inLists = naming.filter(
    ({ line, above, after }) =>
      !/[a-z)]\.(?:\s|$)/i.test(line) && !DOUBTFUL_LIST.test(`${line}\n${after}`.replace(/(?<=\w )\([^)]*\)/g, "")) && !DOUBTFUL_HEADING.test(above) && isPlainSkill(line, entry, context),
  );
  // The same words with a remark, such as "Python (theory only)", appear in the text but not as a plain entry.
  return inLists.length > 0;
}

function isPlainDegree(edu: Education, source: string): boolean {
  const lines = source.split(/\r?\n/).filter((line) => line.trim() !== "");
  const at = lines.findIndex((line) => line.includes(edu.institution) || (edu.degree !== null && line.includes(edu.degree)));
  const around = at < 0 ? "" : `${headingsAbove(lines, at)}\n${lines[at]}\n${lines[at + 1] ?? ""}`;
  if (TAKES_BACK.test(around) || /\([^)]*\d/.test(`${edu.degree} ${edu.field}`)) return false;
  return !TAKES_BACK.test([edu.degree ?? "", edu.field ?? "", edu.period?.end?.raw ?? ""].join(" ")) && edu.details.every((line) => PLAIN_DEGREE_DETAIL.test(line) && !TAKES_BACK.test(line));
}

const READ_IT = "Your résumé has a line about this. Read it and decide whether it covers what the ad asks for.";

/** Lets "shown" stand only for plain entries and for years added up from job dates. */
export function onlyPlainEntries(match: RequirementMatch, resume: Resume, source: string): RequirementMatch {
  if (match.status !== "shown") return match;
  const { category, yearsSubject } = match.requirement;
  const plain =
    category === "duty" ? false
    : category === "years" ? !yearsSubject
    : category === "education" ? resume.education.filter((edu) => match.evidence.some(({ line }) => line.includes(edu.institution) && line.startsWith(edu.degree ?? ""))).every((edu) => isPlainDegree(edu, source))
    : isListed(match, resume, source);
  return plain ? match : { ...match, status: "partly shown", note: match.note ?? READ_IT };
}
