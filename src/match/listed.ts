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
    "certified of in and with language languages speaker written spoken microsoft adobe google suite c1 c2",
);
/** The only numbers that may stand next to a skill: "3 years" and a version right after its name. */
const YEARS_OF_USE = /\b[1-9]\d?\+?\s*(?:years?|yrs?)\b(?:\s+(?:of\s+)?experience\b)?/gi;
const VERSION = /^\s*v?[1-9]\d*(?:\.\d+)*\+?(?=\s*(?:$|[(–—-]))/i;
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
    "licensing restaurant structural education teaching teacher k-12 k intervention specialist food handler basic life support advanced cardiac pediatric cardiovascular critical care emergency neonatal trauma ccrn cen pccn pals nrp tncc aacn ancc ena " +
    "al ak az ar ca co ct de fl ga hi il ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy",
);

/** Every word of the headings above an entry, and of a label in front of it, has to be one of these. */
const PLAIN_HEADING = words(
  "skill skills skillset general technical core key clinical professional computer digital software hardware hard soft it tool tools toolkit technology technologies tech programming " +
    "scripting coding language languages framework frameworks library libraries database databases cloud platform platforms system systems application applications app apps " +
    "certification certifications certificate certificates certs license licenses licence licences licensure credential credentials education academic qualification qualifications " +
    "competency competencies proficiency proficiencies proficient advanced expert expertise strengths abilities area areas of and in with the my & + data web mobile testing design " +
    "office administrative kitchen culinary welding trade trades safety other additional relevant highlights summary analytics analysis backend back-end frontend front-end end front back " +
    "devops infrastructure spoken methods equipment processes process specialties medical nursing patient care teaching instructional classroom driving sales marketing finance financial " +
    "accounting customer service management communication leadership productivity current active degrees degree background business operations engineering development interpersonal " +
    "health healthcare food level fluent native stack warehouse hvac firmware",
);
/** Capital letters alone make a section heading only when they say what a section is called. */
const SECTION_NAME = words(
  "experience employment history work projects project awards award honors honours references volunteer volunteering publications interests hobbies profile objective activities " +
    "affiliations memberships military career about contact professional summary additional relevant selected & and",
);
/** Said in a list of skills, these may be about any of them: "Python, Excel - all beginner level". */
const DOUBTFUL_LIST =
  /\b(?:(?<!machine |deep |e-)learning(?!\s+(?:management|support|disabilit\w*))|to learn|beginner|novice|theor(?:y|ies|etical\w*)|limited|only|rusty|rarely|never|not|none|without|dabbl\w*)\b/i;
/** Said on the line below a certificate, or anywhere in a degree's entry, these take it back or put it off. */
const TAKES_BACK =
  /\b(?:not|no|never|fail\w*|cancel\w*|expir\w*|laps\w*|revok\w*|suspend\w*|void\w*|withdr[ae]w\w*|dismiss\w*|stopped|short|pre|non|dropp\w*|left|leave|before|without|incomplete|unfinished|pending|progress|hold|paused?|defer\w*|schedul\w*|plan\w*|expected|anticipated|remaining|credits?|renew\w*|required|exam|audited|transfer\w*|attended|toward|towards|unaccredited|honorary|equivalent|almost|nearly|only|partial\w*)\b|n['’]t\b/i;
/** On a line that names nothing known, these make it a remark about the list and not one more entry. */
const REMARK =
  /\b(?:missing|exclud\w*|omit\w*|inactive|invalid|unable|cannot|zero|nil|n\/a|den(?:y|ied)|withheld|status|ignor\w*|disregard\w*|false|untrue|fake|sample|example|placeholder|previous|tbd|below|above|these|those|this|them|both|all|need\w*|desired|wanted|seeking|i|my|am|is|are|was|were|have|has|had|been|be|to|self|heard)\b/i;
/** A sentence that keeps experience to one thing takes it from everything else in the list: "experience entirely in Excel". */
const CLAIMS_ONE_THING =
  /\b(?:exclusively|entirely|solely|purely|merely|just|only|mainly|mostly|primarily|chiefly|wholly|strictly|instead|rather|except|besides|apart|i|i['’]\w+|my|am|is|are|was|were|have|has|had|been|be|these|those|them|both)\b/i;
const PLAIN_DEGREE_DETAIL =
  /^\W*(?:completed\s+)?(?:gpa|grade|(?:(?:first|(?:upper |lower )?second)[ -]class\s+)?honou?rs?|(?:summa|magna)?\s*cum\s+laude|dean['’]?s|minor|major|concentration|speciali[sz]ation|(?:relevant\s+)?coursework|courses|thesis|dissertation|capstone|scholarship|awards?|activities|member|graduated)\b/i;

function leftover(text: string, entry: TermEntry): string[] {
  let rest = ` ${text.toLowerCase()} `;
  for (const name of [...entry.aliases, entry.label].map((alias) => alias.toLowerCase()).sort((a, b) => b.length - a.length)) {
    rest = rest.split(name).join(" ");
  }
  const named = new Set(entry.label.toLowerCase().split(/[^a-z0-9+#]+/));
  return rest.split(/[^a-z0-9.'’+#]+/).map((word) => word.replace(/^[.'’]+|[.'’]+$/g, "")).filter((word) => word !== "" && !named.has(word) && !/^#?[a-z]?\d*[1-9][\d.]*(?:st|nd|rd|th)?\+?$/.test(word));
}

/** A score out of something, stars or struck-through text: a level this file can't weigh. */
const RATED = /\d\s*%|\d\s*\/\s*\d|[★☆●○◐]|~~/;
const BULLET = /^\s*(?:[-*•▪◦·–—+]|\d+[.)])\s+/;
const LIST_SECTION = /\b(?:skills?|certif\w*|licen[cs]\w*|credentials?|education|languages?|technolog\w*|tools?|qualifications?|training)\b/i;

const headingWords = (line: string) => line.toLowerCase().split(/[^a-z&+-]+/).filter((word) => word !== "" && word !== "-");
const isPlainHeading = (line: string) => headingWords(line).every((word) => PLAIN_HEADING.has(word));
const isMarkedHeading = (line: string) => /^\s*#/.test(line) || /:\s*$/.test(line);
const isSectionName = (line: string) => /^[^a-z]{4,}$/.test(line.trim()) && headingWords(line).every((word) => PLAIN_HEADING.has(word) || SECTION_NAME.has(word));
/** A heading in ordinary letters, such as "Licenses and Certifications" on a line of its own. */
const isListTitle = (line: string) => !BULLET.test(line) && LIST_SECTION.test(line) && headingWords(line).length <= 5 && !/\d|[,;|]/.test(line) && isPlainHeading(line);
const OWN_LABEL = /^\s*[*_]*([^:,;|]{1,40}):/;
/** "Skills: Python, SQL" carries its own heading. */
const opensItsSection = (line: string) => { const label = OWN_LABEL.exec(line)?.[1]; return label !== undefined && LIST_SECTION.test(label) && isPlainHeading(label.replace(/[*_]/g, "")); };
/** Tick boxes, question marks, arrows and the like can turn an entry into something else. */
const ODD_MARK = /[^\p{L}\p{N}\s,;|·•:()/&+#.'’"“”–—-]|(?:^|\s)-\d/u;
/** A remark in brackets about the whole list, not about the word in front of it. */
const REMARK_ON_ALL = /\([^)]*\b(?:these|those|all|both|above|below|none|list|every\w*)\b[^)]*\)/i;
const isKnown = (line: string) => [...TERM_BY_KEY.values()].some((term) => textMatchesTerm(line, term, line));

const isPlainSection = (line: string) => headingWords(line).every((word) => PLAIN_HEADING.has(word) || SECTION_NAME.has(word));
const isHeadingLine = (line: string) => isMarkedHeading(line) || isSectionName(line) || isListTitle(line);
/** A short line of its own about skills, certificates or aims, whatever else it says: "Skills to acquire". */
const announcesList = (line: string) => !BULLET.test(line) && (LIST_SECTION.test(line) || /\b(?:requirements?|goals?|wish\w*|targets?|plans?)\b/i.test(line)) && headingWords(line).length <= 6 && !/\d|[,;|:.]/.test(line);
const level = (line: string) => /^\s*(#+)/.exec(line)?.[1]!.length ?? 0;

/** Headings a section stands under itself, when they say more than what a section is called: "Skills to learn", then "Skills". */
function doubtfulParents(lines: readonly string[], index: number): string[] {
  const parents: string[] = [];
  let depth = level(lines[index]!) || Infinity;
  for (let i = index - 1, adjacent = true; i >= 0; i -= 1) {
    const line = lines[i]!;
    const isParent = level(line) > 0 && level(line) < depth && i > 0;
    if (isParent) depth = level(line);
    if (isParent || (adjacent && (isHeadingLine(line) || announcesList(line)) && i > 0)) parents.push(line);
    else adjacent = false;
  }
  return parents.filter((line) => !isPlainSection(line));
}

/** The headings a line stands under, up to the one that opens its section: "Certifications", then "Expired:". */
function headingsAbove(lines: readonly string[], index: number): string[] {
  if (opensItsSection(lines[index]!)) {
    // "Languages: Python" may follow other labelled lines; what stands above them all is the heading of each.
    let first = index;
    while (first > 0 && !isMarkedHeading(lines[first - 1]!) && OWN_LABEL.test(lines[first - 1]!)) first -= 1;
    return doubtfulParents(lines, first);
  }
  const headings: string[] = [];
  let nextIsBullet = BULLET.test(lines[index]!);
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    const isBullet = BULLET.test(line);
    const isHeading = isMarkedHeading(line) || (!isBullet && nextIsBullet) || isSectionName(line) || isListTitle(line);
    if (isHeading) headings.push(line);
    if (isHeading && LIST_SECTION.test(line)) return [...headings, ...doubtfulParents(lines, i)];
    nextIsBullet = isBullet;
  }
  return headings;
}

/** The rest of the list a line stands in. */
function listAfter(lines: readonly string[], index: number): string[] {
  const after = lines.slice(index + 1);
  const end = after.findIndex((line) => isMarkedHeading(line) || isSectionName(line));
  return end < 0 ? after : after.slice(0, end);
}

/** Whether a line that names something known says something about experience instead of just naming it. */
function isStatement(line: string): boolean {
  if (CLAIMS_ONE_THING.test(line) || /^(?:\S+\s+){4,}\S*[a-z)]\.\s*$/.test(withoutBullet(line))) return true;
  return line.split(/[,;|•·]/).some((item) => {
    const before = /^(.*?)\b(?:in|with|on|using|from|to)\s+(.+)$/i.exec(withoutBullet(item));
    if (!before || !isKnown(before[2]!) || isKnown(before[1]!)) return false;
    return headingWords(before[1]!).some((word) => !PLAIN_WITH_SKILL.has(word) && !PLAIN_HEADING.has(word) && word !== "experience");
  });
}

/** Whether a line can be read as one more entry of the list, and not as a remark about the entry beside it. */
function isEntryLike(line: string, sameList: boolean): boolean {
  if (isKnown(line)) return !isStatement(line);
  if (REMARK.test(line) || TAKES_BACK.test(line) || DOUBTFUL_LIST.test(line) || RATED.test(line) || /\b0\b|[a-z)]\.\s*$/i.test(line)) return false;
  const items = line.split(/[,;|•·]/).map((item) => item.trim()).filter(Boolean);
  return (sameList || items.length > 1) && items.every((item) => item.split(/\s+/).length <= 5);
}

/** Whether nothing around a line, in the list it stands in, could be a remark that takes it back. */
function standsAmongEntries(lines: readonly string[], index: number): boolean {
  const bulleted = BULLET.test(lines[index]!);
  if (ODD_MARK.test(withoutBullet(lines[index]!)) || REMARK_ON_ALL.test(lines[index]!)) return false;
  const indent = /^\s*/.exec(lines[index]!)![0].length;
  const sibling = (line: string) => bulleted && BULLET.test(line) && /^\s*/.exec(line)![0].length === indent;
  const above = lines[index - 1];
  if (above !== undefined && !bulleted && !opensItsSection(lines[index]!) && !isMarkedHeading(above) && !isSectionName(above) && !isListTitle(above) && !isEntryLike(above, false)) return false;
  return listAfter(lines, index).every((line, i) => isEntryLike(line, i > 0 || sibling(line)));
}

const withoutBullet = (line: string) => line.replace(/^\s*(?:[-*•▪◦·–—]|\d+[.)])\s+/, "").replace(/[*_`]/g, "").trim();

function isPlainItem(item: string, entry: TermEntry): boolean {
  const name = [...entry.aliases, entry.label].sort((a, b) => b.length - a.length).find((alias) => item.toLowerCase().includes(alias.toLowerCase()));
  let rest = item.replace(YEARS_OF_USE, " ");
  if (name) {
    const end = rest.toLowerCase().indexOf(name.toLowerCase()) + name.length;
    rest = rest.slice(0, end) + rest.slice(end).replace(/^(?:\.\d+)+/, "").replace(VERSION, " ");
  }
  const unnamed = name ? rest.toLowerCase().split(name.toLowerCase()).join(" ") : rest;
  return !/\d/.test(unnamed.replace(/\bc[12]\b/g, "")) && leftover(rest, entry).every((word) => PLAIN_WITH_SKILL.has(word));
}

function isPlainSkill(text: string, entry: TermEntry, context: string): boolean {
  const heading = /^([^:,;|]{1,40}):\s*(?=\S)/.exec(text);
  if (heading && !isPlainHeading(heading[1]!)) return false;
  const items = (heading ? text.slice(heading[0].length) : text).split(/[,;|•·]/).filter((item) => item.trim() !== "");
  const naming = items.filter((item) => textMatchesTerm(item, entry, context) || item.trim().toLowerCase() === entry.label.toLowerCase());
  if (items.some((item) => !naming.includes(item) && !isEntryLike(item, true))) return false;
  return naming.length > 0 && !naming.some((item) => RATED.test(item)) && naming.every((item) => isPlainItem(item, entry));
}

function isPlainCertificate(text: string, entry: TermEntry): boolean {
  if (/\bno\b(?!\.?\s*[#\d])/i.test(text)) return false;
  const known = [...TERM_BY_KEY.values()].filter((term) => term.category === "certificate" && textMatchesTerm(text, term, text));
  const rest = known.reduce((left, term) => leftover(left, term).join(" "), text);
  return leftover(rest, entry).every((word) => PLAIN_WITH_CERTIFICATE.has(word));
}

function isListed(match: RequirementMatch, resume: Resume, source: string, year: number): boolean {
  const entry = TERM_BY_KEY.get(match.requirement.canonicalKey);
  if (!entry) return false;
  // Short names such as AWS and C are told apart by the words around them.
  const context = source || [resume.basics.headline, ...resume.skills.flatMap((group) => [group.category, ...group.items]), ...resume.certifications.map((cert) => `${cert.name} ${cert.issuer ?? ""}`)].join("\n");
  const inFuture = (line: string) => (line.match(/\b20\d\d\b/g) ?? []).some((found) => Number(found) > year);
  const written = source.split(/\r?\n/).filter((line) => line.trim() !== "");
  const naming = written
    .map((line, i) => ({ line: withoutBullet(line), below: withoutBullet(written[i + 1] ?? ""), plain: headingsAbove(written, i).every(isPlainHeading) && standsAmongEntries(written, i), after: listAfter(written, i).join("\n") }))
    .filter(({ line }) => textMatchesTerm(line, entry, context));

  const certificates = resume.certifications.filter((cert) => textMatchesTerm(`${cert.name} ${cert.issuer ?? ""}`, entry, context));
  if (certificates.length > 0 && match.requirement.category === "certificate") {
    // The reader drops remarks, so the line as it was written decides whenever there is one.
    const lines = naming.filter(({ line }) => certificates.some((cert) => line.includes(cert.name.trim())));
    if (lines.length === 0) return source === "" && certificates.every((cert) => isPlainCertificate(`${cert.name} ${cert.issuer ?? ""}`, entry));
    return lines.every(({ line, below, plain }) => plain && isPlainCertificate(line, entry) && !(inFuture(line) && /\b(?:issued|from|since|earned|completed|date)\b/i.test(line) && !/\b(?:exp|until|thru|through|valid)/i.test(line)) && !RATED.test(line.replace(/\d+\/\d+(?:\/\d+)?/g, "")) && !TAKES_BACK.test(below));
  }

  const lists = [
    ...resume.skills.filter((group) => !group.inferred).map((group) => `${group.category.trim() ? `${group.category.trim()}: ` : ""}${group.items.join(", ")}`),
    ...resume.languages.map((language) => `${language.language} ${language.fluency ?? ""}`),
  ].filter((line) => textMatchesTerm(line, entry, context));
  if (lists.length === 0) return false;
  // The reader makes up a group's name when the text gives none, so names count only where there is no text to look at.
  if (!lists.every((line) => isPlainSkill(source === "" ? line : line.replace(/^[^:,;|]{1,40}:\s*(?=\S)/, ""), entry, context))) return false;
  if (source === "") return true;
  const inLists = naming.filter(
    ({ line, plain, after }) =>
      !/[a-z)]\.(?:\s|$)/i.test(line) && !DOUBTFUL_LIST.test(`${line}\n${after}`.replace(/(?<=\w )\([^)]*\)/g, "")) && plain && !inFuture(line) && isPlainSkill(line, entry, context),
  );
  // The same words with a remark, such as "Python (theory only)", appear in the text but not as a plain entry.
  return inLists.length > 0;
}

/** Part of an entry in a list of schools: a school, a degree, dates or a place. */
const isDegreeLine = (line: string, edu: Education) =>
  line.includes(edu.institution) ||
  (edu.degree !== null && line.includes(edu.degree)) ||
  /^\W*(?:[a-z]{3,9}\.?\s+)?(?:19|20)\d\d\s*(?:(?:[-–—]|to)\s*(?:[a-z]{3,9}\.?\s+)?(?:(?:19|20)\d\d|present)\s*)?$/i.test(line) ||
  /^\W*[A-Z][\w.' -]{1,30},\s*[A-Z]{2}\s*$/.test(line) ||
  /\b(?:university|college|school|institute|academy|bachelor|master|associate|diploma|ged|b\.?[as]\.?|bsn|m\.?[as]\.?|ph\.?d)\b/i.test(line);

function isPlainDegree(edu: Education, source: string): boolean {
  const lines = source.split(/\r?\n/).filter((line) => line.trim() !== "");
  const at = lines.findIndex((line) => line.includes(edu.institution) || (edu.degree !== null && line.includes(edu.degree)));
  if (at >= 0 && !headingsAbove(lines, at).every((line) => isPlainHeading(line) || lines.some((other) => other === line && isDegreeLine(line, edu)))) return false;
  const next = at < 0 ? undefined : lines[at + 1];
  if (next !== undefined && !isDegreeLine(next, edu) && !isMarkedHeading(next) && !isSectionName(next) && !PLAIN_DEGREE_DETAIL.test(withoutBullet(next))) return false;
  const around = at < 0 ? "" : `${lines[at]}\n${next ?? ""}`;
  if (TAKES_BACK.test(around) || /\([^)]*\d/.test(`${edu.degree} ${edu.field}`)) return false;
  return !TAKES_BACK.test([edu.degree ?? "", edu.field ?? "", edu.period?.end?.raw ?? ""].join(" ")) && edu.details.every((line) => PLAIN_DEGREE_DETAIL.test(line) && !TAKES_BACK.test(line));
}

const READ_IT = "Your résumé has a line about this. Read it and decide whether it covers what the ad asks for.";

/** Lets "shown" stand only for plain entries and for years added up from job dates. */
export function onlyPlainEntries(match: RequirementMatch, resume: Resume, source: string, year: number): RequirementMatch {
  if (match.status !== "shown") return match;
  const { category, yearsSubject } = match.requirement;
  const plain =
    category === "duty" ? false
    : category === "years" ? !yearsSubject
    : category === "education" ? resume.education.filter((edu) => match.evidence.some(({ line }) => line.includes(edu.institution) && line.startsWith(edu.degree ?? ""))).every((edu) => isPlainDegree(edu, source))
    : isListed(match, resume, source, year);
  return plain ? match : { ...match, status: "partly shown", note: match.note ?? READ_IT };
}
