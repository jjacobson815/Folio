import { isEmployerLocationLike, isLocationLike, isPlaceBelowStreet, isRegionName, isStreetAddress, peelStreetAddress } from "./contact";
import { COMPANY_HINTS, companyScore, employmentTypeOf, looksLikeOrganization, peelQualifier } from "./organizations";
import { hasRoleEnding, isWholeKnownRole, roleScore } from "./roles";
import { wordCount } from "./text";

/**
 * People write every job in one résumé the same way, so which part of a header is the title
 * and which is the employer is decided once for all the jobs written alike, not per job.
 *
 * 1. `readHeaderSlots` reduces a header (dates already removed) to its ordered text parts,
 *    with places set aside. Headers whose slots sit in the same positions form a group.
 * 2. `decideJobPatterns` scores each {title, employer} assignment over the whole group.
 *    Layout and organisation shape lead; known title words only support.
 * 3. A clear winner applies to every job in the group. Otherwise the per-job reading stands,
 *    and the job is reported as unsure.
 */

type SlotSeparator = "start" | "divider" | "list" | "at";
/**
 * How closely a place belongs to the slot before it: "Kroger, Dayton, OH"; "Kroger | Dayton, OH | Cashier";
 * "Kroger | Dayton, OH" (as common beside a title); "Cashier | Kroger | Dayton, OH" (either could own it).
 */
type PlaceLink = "listed" | "between" | "column" | "trailing";

export interface HeaderSlot {
  value: string;
  /** Header line, and position among that line's slots. */
  line: number;
  index: number;
  separator: SlotSeparator;
  place: { text: string; link: PlaceLink } | null;
}

export interface HeaderSlots {
  slots: HeaderSlot[];
  /** Every place in the header, in order, including ones no slot owns. */
  places: string[];
  /** "Cook for Ridgeline": one phrase that could be a title and employer, if the section's other jobs are. */
  maybe?: HeaderSlots;
}

export interface JobArrangement {
  role: string;
  company: string;
  location: string | null;
  /** Header text that is neither, kept so nothing the person wrote is dropped. */
  unused: string[];
}

export interface JobHeader {
  header: HeaderSlots | null;
  /** What reading this job on its own produced. */
  current: Readonly<{ role: string; company: string }>;
}

export interface JobPatternDecision {
  /** Whether the title stands before the employer, when this header holds both apart. */
  titleFirst?: boolean;
  /** Set only when the section's pattern replaces the per-job reading. */
  arrangement: JobArrangement | null;
  unsure: boolean;
}

const LEGAL_SUFFIX = /^(?:inc|incorporated|llc|l\.l\.c|llp|lp|ltd|limited|corp|corporation|co|company|gmbh|plc|pty|partners|jr|sr)\.?$/i;
const STREET = /^\d+[A-Za-z]?\s+\p{L}[\p{L}\d.' -]*$/u;
const UNIT = /^(?:suite|ste|unit|apt|floor|#)\.?\s*[\w-]+$/i;
const CITY = /^\p{Lu}[\p{L}.' -]{1,40}$/u;

function isCity(text: string): boolean {
  return CITY.test(text) && wordCount(text) <= 4 && !roleScore(text) && !looksLikeOrganization(text) && !LEGAL_SUFFIX.test(text);
}

/** "Dayton OH": a city and region with no comma between them. */
function isCityRegion(text: string): boolean {
  const match = /^(.+?)\s+([A-Z]{2}(?:\s+\d{5})?)$/.exec(text);
  return Boolean(match && isRegionName(match[2]!) && isCity(match[1]!) && wordCount(match[1]!) <= 3);
}

/** Number of comma pieces from `start` that together write one place; 0 when none does. */
function placeLength(pieces: readonly string[], start: number, named: boolean): number {
  let at = start;
  if (STREET.test(pieces[at]!)) at++;
  if (at > start && UNIT.test(pieces[at] ?? "")) at++;
  const first = pieces[at];
  const street = at > start && isStreetAddress(pieces[start]!) ? at - start : 0;
  if (first === undefined) return street;
  const second = pieces[at + 1];
  if (second !== undefined && isRegionName(second) && (isCity(first) ||
      // "9 Mill Rd, Baker City, OR": after a street, or an employer beside a title of its own, the words are a town's.
      (at > start || start > 0 && named) && CITY.test(first) && wordCount(first) <= 3 && !looksLikeOrganization(first) && !LEGAL_SUFFIX.test(first))) return at + 2 - start;
  if (isCityRegion(first)) return at + 1 - start;
  // "44 West Third Street, Dayton"
  if (street) return second === undefined && isCity(first) && wordCount(first) <= 2 ? street + 1 : street;
  // A lone city or "Remote" is only a place where a list could not be a legal name.
  if (at === start && isLocationLike(first) && (second === undefined || !LEGAL_SUFFIX.test(second))) return 1;
  return 0;
}

type Piece = { text: string; place: boolean };

/** Splits one divider-free part into runs of text and the places between them. */
function readPart(part: string, named = false): Piece[] {
  if (isStreetAddress(part)) return [{ text: part, place: true }];
  // "Alder Foods 44 W 3rd St, Dayton, OH": the address starts at its number, whatever stands before it.
  const address = peelStreetAddress(part);
  const spaced = address && !/[,(]\s*$/.test(part.slice(0, part.length - address.location.length)) ? `${address.value}, ${address.location}` : part;
  const pieces = spaced.split(/\s*,\s+/).map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length <= 2 && isEmployerLocationLike(part)) return [{ text: part, place: true }];
  const result: Piece[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length) result.push({ text: run.join(", "), place: false });
    run = [];
  };
  for (let index = 0; index < pieces.length;) {
    // The first piece names something, unless a whole street or city and region starts the part.
    const length = placeLength(pieces, index, named);
    if (length > 0 && (index > 0 || length > 1 || pieces.length === 1)) {
      flush();
      result.push({ text: pieces.slice(index, index + length).join(", "), place: true });
      index += length;
    } else run.push(pieces[index++]!);
  }
  flush();
  return result;
}

/** Organisations by their last word, beyond the business endings; words that also name a duty or a territory are left out. */
export const ORGANIZATION_NOUN = /\b(?:(?:school|water|fire|transit|parks?|hospital|library|utility)\s+district|authority|council|county|church|temple|parish|ministr(?:y|ies)|association|society|league|commission|bureau|trust|academy|family|hotel|inn|restaurant|farms?|contractors|builders|industries|enterprises|brothers|staffing|personnel|temps|couriers|movers|market|lodge|resort|motel|depot|warehouse|mills?|ranch|bakery|salon|room|bar|spa|shop|studio|cafe|press|store)$/i;
const PUBLIC_BODY = /^(?:city|county|town|village|state|port|university|bank)\s+of\s+\p{Lu}/iu;
/** "Middle School" says what kind, not which one. */
const KIND_OF_SCHOOL = /^(?:(?:high|middle|elementary|primary|secondary|grade|public|private|local|law|medical|nursing)\s+)+(?:schools?|college|academy)$/i;
/** "Center for Family Services" is one name. */
const FOR_NAME = /\b(?:cent(?:er|re)|institute|foundation|hospital|school|college|academy|partnership|coalition|alliance|association|society|council|fund|league|campaign|committee|network|trust|company|group|citizens|friends)$/i;

function namesOrganization(value: string): boolean {
  const name = value.replace(/^the\s+/i, "");
  return !KIND_OF_SCHOOL.test(name) &&
    (wordEvidence(name).employer.shape >= 1.5 || PUBLIC_BODY.test(name) || wordCount(name) > 1 && ORGANIZATION_NOUN.test(name));
}

type Pair = [title: string, employer: string];

/** "Dog Walker at Paws Inn": the words say which side is which, whatever the occupation. */
function splitAt(value: string): Pair | null {
  const at = /^([^(]+?|.+\).*?)\s+(?:at|@)\s+(.+)$/i.exec(value);
  return at && wordCount(at[1]!) <= 7 && /^[\p{Lu}\d]|^the\s/u.test(at[2]!) && !/^(?:home|large|risk|sea)\b/i.test(at[2]!) ? [at[1]!, at[2]!] : null;
}

/**
 * "Bus Driver for Trail School District". "For" also joins a title to its duties ("Director for Operations")
 * and stands inside names ("Habitat for Humanity"), so one header is only `sure` when the right side has the
 * shape of an organisation and the left side could be a title. The other jobs may settle the rest.
 */
function splitFor(value: string): { pair: Pair; sure: boolean } | null {
  const match = /^([^(]+?|.+\).*?)\s+for\s+(.+)$/i.exec(value);
  if (!match) return null;
  const [, title, rest] = match as unknown as [string, string, string];
  if (wordCount(title) > 7 || title.includes(",") || FOR_NAME.test(title)) return null;
  const [employer = "", ...more] = rest.split(/\s*,\s+/).filter(piece => !LEGAL_SUFFIX.test(piece));
  const organization = namesOrganization(employer) || !more.length && namesOrganization(rest);
  // "Advocate for Children, County Court": the comma divides title from employer.
  if (more.length && (!organization || more.some(namesOrganization))) return null;
  if (!organization && !/^(?:the\s+)?[\p{Lu}\d]|^(?:various|several|different|many|private|local)\s/u.test(employer)) return null;
  const evidence = wordEvidence(title).title;
  return { pair: [title, rest], sure: organization && (wordCount(title) > 1 || evidence.shape + evidence.form > 0) };
}

/** The title and employer that one phrase names, when its words alone settle it. */
function splitPhrase(value: string): Pair | null {
  const forWhom = splitFor(value);
  return splitAt(value) ?? (forWhom?.sure ? forWhom.pair : null);
}

/** A single comma may divide title from employer; a legal suffix belongs to the name before it. */
function splitList(value: string): Pair | null {
  const pieces: string[] = [];
  for (const piece of value.split(/\s*,\s+/)) {
    if (pieces.length && LEGAL_SUFFIX.test(piece)) pieces[pieces.length - 1] += ", " + piece;
    else pieces.push(piece);
  }
  return pieces.length === 2 && pieces[0] && pieces[1] ? [pieces[0], pieces[1]] : null;
}

/** Whether a header line without its dates is one "title for employer" or "title at employer" phrase. */
export function isJobPhrase(value: string): boolean {
  return Boolean(splitAt(value) ?? splitFor(value));
}

/** `lines` holds each header line's divider-separated parts, with dates and links already removed. */
export function readHeaderSlots(lines: readonly (readonly string[])[]): HeaderSlots {
  const slots: HeaderSlot[] = [];
  const places: string[] = [];
  lines.forEach((parts, line) => {
    const inLine: HeaderSlot[] = [];
    parts.forEach((part, partIndex) => {
      if (employmentTypeOf(part)) return;
      const pieces = readPart(part, lines.flat().length > 1 && !roleScore(part.split(/\s*,\s+/)[0]!));
      pieces.forEach((piece, pieceIndex) => {
        const previous = inLine.at(-1);
        if (piece.place) {
          const street = places.at(-1);
          if (street && isPlaceBelowStreet(street, piece.text)) {
            // An address over two lines is one place.
            const whole = `${street}, ${piece.text}`;
            places[places.length - 1] = whole;
            const owner = [...slots, ...inLine].find((slot) => slot.place?.text === street);
            if (owner) owner.place!.text = whole;
            return;
          }
          places.push(piece.text);
          if (!previous || previous.place) return;
          const last = partIndex === parts.length - 1 && pieceIndex === pieces.length - 1;
          const link = last && inLine.length > 1 ? "trailing" : pieceIndex > 0 ? "listed" : last ? "column" : "between";
          previous.place = { text: piece.text, link };
          return;
        }
        const peeled = peelQualifier(piece.text);
        if (peeled.location) places.push(peeled.location);
        inLine.push({
          value: peeled.value, line, index: inLine.length,
          separator: !inLine.length ? "start" : pieceIndex > 0 ? "list" : "divider",
          place: peeled.location ? { text: peeled.location, link: "listed" } : null,
        });
      });
    });
    slots.push(...inLine);
  });
  // "Baker at Hill Bakery" names both, even with an employer or detail line beside it.
  const named = slots.length > 1 ? slots.findIndex((slot, index) => {
    const pair = splitPhrase(slot.value);
    if (!pair || index > 0 && !slots.some((other) => other.value === pair[1])) return false;
    // "Coordinator for Health Services | Alder Group": the other part is the employer.
    return Boolean(splitAt(slot.value)) || !slots.some((other) => other !== slot && other.value !== pair[1] && namesOrganization(other.value));
  }) : -1;
  if (named >= 0) {
    const slot = slots[named]!;
    const [title, employer] = splitPhrase(slot.value)!;
    return { places, slots: [
      { ...slot, value: title, place: null },
      { ...slot, value: employer, separator: "at" },
      ...slots.filter((other) => other !== slot && other.value !== employer),
    ] };
  }
  // Commas and "at" are only dividers when nothing else in the header separates the two.
  const only = slots.length === 1 ? slots[0]! : null;
  const at = only && splitPhrase(only.value);
  const listed = only && splitList(only.value);
  const divide = (only: HeaderSlot, pair: Pair, separator: SlotSeparator): HeaderSlots => {
    // In a list the place follows the employer; after a divider it could describe the whole job.
    const place = only.place && { ...only.place, link: only.place.link === "listed" ? "between" as const : "trailing" as const };
    return { places, slots: [
      { ...only, value: pair[0].trim(), place: null },
      { ...only, value: pair[1].trim(), index: only.index + 1, separator, place },
    ] };
  };
  if (only && at) return divide(only, at, "at");
  if (only && listed) return divide(only, listed, "list");
  const maybe = only && splitFor(only.value);
  return maybe ? { slots, places, maybe: divide(only, maybe.pair, "at") } : { slots, places };
}

interface Evidence {
  /** Reliable evidence, and hints from the word's form that must not decide on their own. */
  shape: number;
  form: number;
}

/** Evidence from form alone never reaches the margin a decision needs. */
const FORM_LIMIT = 1.75;
const CLEAR_MARGIN = 2;
/** Enough to fill a blank, though not to overturn an answer. */
const LEAN_MARGIN = 1;
/** A job's own words this far against the group's pattern mean it was written the other way round. */
const OWN_WORDS_MARGIN = 2;
const OWN_WORDS_CLEAR = 3;

const lastWord = (text: string) => /\p{L}+$/u.exec(text)?.[0] ?? "";

function titleEvidence(value: string, organization: boolean): Evidence & { known: boolean } {
  let best = { shape: 0, form: 0, known: false };
  // "Cashier / Stocker", "Shift Lead, Bakery" and "Director of Nursing" are titles by any joined piece.
  for (const piece of value.split(/\s+\/\s+|\s*,\s+/)) {
    const phrase = piece.split(/\s+(?:of|-|–)\s+/i)[0]!;
    const level = /^(.+?)\s+(?:I{1,3}|IV|V|level\s+\d|\d)$/i.exec(phrase);
    const head = level?.[1] ?? phrase;
    const words = roleScore(head);
    const whole = !organization && words > 0 && isWholeKnownRole(head);
    const known = whole || (!organization && words > 0 && hasRoleEnding(head));
    const shape = (whole ? 3 : known ? 2.5 : words ? (organization ? 0.5 : 1) : 0) + (level && known ? 0.5 : 0);
    const last = lastWord(head);
    // English names people who do a job with these endings, whatever the job is.
    const agent = !known && !organization && /^(?:techs?|clerk|aide|trainee|hand)$/i.test(last) ? 1.5 : known || organization || last.length < 5 || !/^\p{L}\p{Ll}+$/u.test(last) ? 0
      : /(?:ist|ician|man|woman|person)$/.test(last) ? 1.5
      // "Agent", "attendant" and "representative", but not "management" or "department".
      : /(?:er|or|eer|yst|ative|[dg]ent|[dnt]ant)$/.test(last) ? 1 : 0;
    const form = wordCount(head) > 1 ? agent : agent / 2;
    if (shape + form > best.shape + best.form) best = { shape, form, known };
  }
  return best;
}

function employerEvidence(value: string, organization: boolean, title: boolean): Evidence {
  const ofPlace = /\bof\s+(.+)$/i.exec(value)?.[1];
  let shape = 0;
  if (organization) shape = 3;
  else if (title) return { shape, form: 0 };
  // Inside a phrase these words also describe duties ("Health Screener").
  else if (COMPANY_HINTS.test(value)) shape = 1;
  else if (ofPlace && (isLocationLike(ofPlace) || isRegionName(ofPlace))) shape = 2;
  else if (wordCount(value) > 1 && ORGANIZATION_NOUN.test(value)) shape = 1.5;
  if (/\p{L}['’]s\b/u.test(value)) shape += 1.5;
  if (/^the\s/i.test(value)) shape += 1.5;
  if (/#\s*\d+/.test(value)) shape += 1;
  const last = lastWord(value);
  // Titles name one person; plural and "-ing" endings name a business ("Outfitters", "Brewing").
  const form = shape || ofPlace || wordCount(value) < 2 ? 0
    : /^\p{Lu}\p{L}+ & \p{Lu}\p{L}+$/u.test(value) && !/(?:ing|ment|[ts]ion)\b/.test(value) ? 0.75 : /[^sui]s$/.test(last) ? 1 : /[a-z]{3,}ing$/.test(last) ? 0.75 : 0;
  return { shape, form };
}

/** Evidence for both readings of one slot, from the words alone. */
function wordEvidence(written: string): { title: Evidence & { known: boolean }; employer: Evidence } {
  // "Alder Staffing (client: Oak Mills)": the brackets say whose client it was, not what the job is.
  const [, outside, inside = ""] = /^(.+?)\s*\(([^()]+)\)$/.exec(written) ?? [];
  const client = /\b(?:client|contract(?:or|ed)?|placed|assigned|assignment|via|through|at|for)\b/i.test(inside) || looksLikeOrganization(inside) || wordCount(inside) > 1 && ORGANIZATION_NOUN.test(inside);
  const value = outside && client ? outside : written;
  // The words before a specialty decide: "Software Engineer, Payments" is not a payments company.
  const [head = value, ...rest] = value.split(/\s*,\s+|\s+[-–]\s+/);
  const titled = rest.length > 0 && !looksLikeOrganization(head) && (isWholeKnownRole(head) || hasRoleEnding(head));
  const organization = !titled && (looksLikeOrganization(value) ||
    /(?:&\s*(?:sons?|daughters?|bros|brothers|co|company|associates)|,\s*(?:inc|llc|ltd|llp|corp|co))\.?$/i.test(value));
  const title = titleEvidence(value, organization);
  // "The Painted Nurse" and "Captain Bixby's Resort" are named after a job; "Physician's Assistant" is one.
  if (/^the\s/i.test(value) || /\p{L}['’]s\s/u.test(value) && !title.known) Object.assign(title, { shape: 0, form: 0, known: false });
  // Written in lowercase: names keep their capitals.
  if (/^\p{Ll}/u.test(value) && !/^the\s/.test(value)) title.shape += 1.5;
  const employer = employerEvidence(value, organization, title.known);
  if (value !== written && !title.known) employer.shape += 1.5;
  // "BrightPath Telecom": a capital inside a word is a made-up name, though "QuickBooks Trainer" only uses one.
  if (!title.shape && !title.form && /\p{Ll}{2}\p{Lu}\p{Ll}/u.test(value) && !/\s\p{Ll}/u.test(value)) employer.shape += 1.5;
  return { title, employer };
}

/** Two short lines of which one reads as a title and the other could be who it was for. */
export function namesJob(first: string, second: string): boolean {
  // "Alder Foods - Dayton, OH" is a name and a place.
  const lines = [first, second].map(line => {
    const dash = /^(.+?)\s+[-–—]\s+(.+)$/.exec(line);
    return dash && isEmployerLocationLike(dash[2]!) ? `${dash[1]}, ${dash[2]}` : line;
  });
  if (lines.some(line => wordCount(line) > 8 || /\s[-–—]\s|\|/.test(line))) return false;
  // "Alder Foods, Dayton, OH" is judged by its name.
  const places = lines.map(line => readPart(line));
  const placed = places.some(pieces => pieces.length === 2 && pieces[1]!.place);
  lines.forEach((_, index) => { if (places[index]!.length === 2 && places[index]![1]!.place) lines[index] = places[index]![0]!.text; });
  if (lines.some(line => wordCount(line) > 6 || !/^\p{Lu}/u.test(line) || /[:.!?]$/.test(line))) return false;
  const [a, b] = lines.map(wordEvidence) as [ReturnType<typeof wordEvidence>, ReturnType<typeof wordEvidence>];
  const net = ({ title, employer }: typeof a) => title.shape + title.form - employer.shape - employer.form;
  const high = Math.max(net(a), net(b)), low = Math.min(net(a), net(b));
  return high >= 1 && low <= 0 || high >= 0 && (low <= -1.5 || placed && low <= 0);
}

/** Scores are positive when the slot reads as a title, negative when it reads as an employer. */
interface SlotScore {
  group: number;
  /** The same, without the place attached to the slot. */
  besidesPlace: number;
  perJob: number[];
}

const PLACE_WEIGHT: Record<PlaceLink, number> = { listed: 3, between: 2, column: 1.5, trailing: 1 };
const AFTER_PLACE_WEIGHT = 2;

/** Scores one slot position over every job written the same way. */
function scorePosition(headers: readonly HeaderSlots[], position: number): SlotScore {
  const slots = headers.map(({ slots }) => slots[position]!);
  const evidence = slots.map((slot) => wordEvidence(slot.value));
  const titles = evidence.map(({ title }) => title);
  const employers = evidence.map(({ employer }) => employer);
  const perJob = slots.map((_, job) => titles[job]!.shape + titles[job]!.form - employers[job]!.shape - employers[job]!.form);
  const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);
  const shape = total(titles.map((title) => title.shape)) - total(employers.map((employer) => employer.shape));
  const form = Math.min(FORM_LIMIT, total(titles.map((title) => title.form))) -
    Math.min(FORM_LIMIT, total(employers.map((employer) => employer.form)));

  // Where the place goes is one habit, however many jobs repeat it, so it counts once.
  // Some people do write "Cashier, Dayton, OH" above the employer: a known title outweighs it.
  let place = Math.max(0, ...slots.map((slot) => slot.place ? PLACE_WEIGHT[slot.place.link] : 0));
  if (titles.some((title) => title.known) && shape > 0) place = Math.min(place, 1);

  // Two jobs at one employer. Titles repeat too, so this is only a lean, and never against a known title.
  const names = slots.map((slot) => slot.value.toLowerCase());
  const repeats = new Set(names).size < names.length && !titles.some((title) => title.known);

  // "Kroger, Dayton, OH, Night Stocker": what a list goes on to say after the place is the title.
  const afterPlace = position > 0 && headers.some(({ slots }) => slots[position]!.separator === "list" && slots[position - 1]!.place) ? AFTER_PLACE_WEIGHT : 0;

  const besidesPlace = shape + form + afterPlace - (repeats ? 1.5 : 0);
  return { group: besidesPlace - place, besidesPlace, perJob };
}

function shapeKey({ slots }: HeaderSlots): string {
  return slots.map((slot) => `${slot.line}.${slot.index}${slot.separator}`).join("|");
}

/** Which title and employer slots win over the group, and by how much over the next choice. */
function bestPair(scores: readonly SlotScore[]): { title: number; employer: number; margin: number } {
  const order = scores.map((_, slot) => slot).sort((a, b) => scores[b]!.group - scores[a]!.group || a - b);
  const net = order.map((slot) => scores[slot]!.group);
  // The nearest other choice swaps in the neighbour of either end of this ranking.
  return { title: order[0]!, employer: order.at(-1)!, margin: Math.min(net[0]! - net[1]!, net.at(-2)! - net.at(-1)!) };
}

const KEEP: JobPatternDecision = { arrangement: null, unsure: false };

function arrange({ slots, places }: HeaderSlots, title: number, employer: number): JobArrangement {
  const location = slots[employer]!.place?.text ?? places[0] ?? null;
  const spare = places.filter((place) => place !== location);
  return {
    role: slots[title]!.value,
    company: slots[employer]!.value,
    location,
    unused: [...slots.filter((_, index) => index !== title && index !== employer).map((slot) => slot.value), ...spare],
  };
}

/** What a section's other jobs say about its order: title first, employer first, or nothing they agree on. */
type SectionOrder = { titleFirst: boolean; jobs: number } | null;

function decideGroup(jobs: readonly { header: HeaderSlots; current: JobHeader["current"] }[], habit: SectionOrder): JobPatternDecision[] {
  const headers = jobs.map((job) => job.header);
  if (headers[0]!.slots[1]!.separator === "at") {
    return jobs.map(({ header, current }) => {
      const arrangement = arrange(header, 0, 1);
      return arrangement.role === current.role && arrangement.company === current.company ? KEEP : { arrangement, unsure: false };
    });
  }
  const scores = headers[0]!.slots.map((_, position) => scorePosition(headers, position));
  const best = bestPair(scores);
  // A place alone may overturn the per-job reading, but "Territory Rep, Columbus, OH" exists too, so it is worth a look.
  const onPlaceAlone = scores[best.title]!.besidesPlace - scores[best.employer]!.besidesPlace < 1;
  const leans = headers.map((_, job) => scores[best.title]!.perJob[job]! - scores[best.employer]!.perJob[job]!);
  // Several jobs that each point the same way, and none the other, settle what one job's hint cannot.
  const agreed = scores.length === 2 && best.margin >= LEAN_MARGIN && leans.every((value) => value >= 0) && leans.filter((value) => value > 0).length >= 2;
  const clear = best.margin >= CLEAR_MARGIN || agreed;
  return jobs.map(({ header, current }, job): JobPatternDecision => {
    const at = (value: string) => header.slots.findIndex((slot) => slot.value === value || slot.place && `${slot.value}, ${slot.place.text}` === value);
    const title = at(current.role);
    const employer = at(current.company);
    // "Alder Foods, Wells ME" still has its place attached.
    const whole = employer < 0 || header.slots[employer]!.value === current.company;
    const lean = (a: number, b: number) => scores[a]!.perJob[job]! - scores[b]!.perJob[job]!;
    const decide = (a: number, b: number, unsure: boolean): JobPatternDecision =>
      ({ arrangement: a === title && b === employer && whole ? null : arrange(header, a, b), unsure, titleFirst: a < b });
    if (clear) {
      if (title === best.title && employer === best.employer) return decide(title, employer, false);
      // A job whose own words firmly say the opposite was written the other way round.
      const against = lean(best.employer, best.title);
      if (against < OWN_WORDS_MARGIN) return decide(best.title, best.employer, onPlaceAlone);
      return { arrangement: null, unsure: against < OWN_WORDS_CLEAR };
    }
    // The words settle nothing here, but the jobs written in another layout all put the same part first.
    if (habit !== null && header.slots.length === 2) {
      const [a, b] = habit.titleFirst ? [0, 1] : [1, 0];
      // One other job can confirm a reading; it takes two to turn one round.
      if ((habit.jobs > 1 || a === title && b === employer) && scores[a]!.group >= scores[b]!.group && lean(a, b) >= 0) return decide(a, b, false);
    }
    if (title < 0 || employer < 0) {
      if (header.slots.length > 2) return KEEP;
      // Read alone, this header was never divided and a field is blank, so a lean is worth more than nothing.
      const blank = !current.role || !current.company;
      return blank && best.margin >= LEAN_MARGIN ? decide(best.title, best.employer, false) : { arrangement: null, unsure: true };
    }
    // When its title does not read as one, this job's own reading was only a guess.
    if (best.margin >= LEAN_MARGIN && header.slots.length === 2 && scores[title]!.perJob[job]! <= 0 && !companyScore(current.company)) {
      return decide(best.title, best.employer, title !== best.title);
    }
    // A lean towards the reading is enough to stay quiet, unless this job's own words pull the other way.
    const support = Math.max(scores[title]!.group - scores[employer]!.group, lean(title, employer));
    return decide(title, employer, support < LEAN_MARGIN || lean(title, employer) < 0);
  });
}

/** Decides every job of one experience section, in order. */
export function decideJobPatterns(jobs: readonly JobHeader[]): JobPatternDecision[] {
  const decisions: JobPatternDecision[] = jobs.map(() => KEEP);
  // When the other jobs all say "title at employer" or "title for employer", an unsettled one most likely does too.
  const phrases = jobs.filter(({ header }) => header?.slots[1]?.separator === "at").length;
  const open = jobs.filter(({ header }) => header?.maybe).length;
  // Several jobs that all read "X for Y", with nothing else that could be the employer, settle one another too.
  const alike = open > 0 && phrases + open === jobs.length && (phrases >= open || jobs.length > 1);
  const groups = new Map<string, number[]>();
  jobs.forEach(({ header }, index) => {
    if (header?.maybe) {
      const { title } = wordEvidence(header.maybe.slots[0]!.value);
      const { employer } = wordEvidence(header.maybe.slots[1]!.value);
      // Alone, "Door greeter for Moonbeam" still names who did the work, which "Habitat for Humanity" does not.
      const worker = !jobs[index]!.current.role && title.shape + title.form > 0;
      // Two or more jobs that all say "somebody for somewhere" leave no doubt. One does, unless its right side reads as an employer.
      const settled = alike && title.shape + title.form > 0 && (open > 1 || employer.shape + employer.form > 0);
      decisions[index] = { arrangement: alike || worker ? arrange(header.maybe, 0, 1) : null, unsure: !settled };
      return;
    }
    // One part has nothing to choose between; five or more is not a header this can read.
    if (!header || header.slots.length < 2 || header.slots.length > 4) return;
    const key = shapeKey(header);
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  const decide = (members: readonly number[], habit: SectionOrder) => {
    const decided = decideGroup(members.map((index) => ({ header: jobs[index]!.header!, current: jobs[index]!.current })), habit);
    members.forEach((index, position) => { decisions[index] = decided[position]!; });
  };
  for (const members of groups.values()) decide(members, null);
  // Layouts that settled nothing on their own follow the ones that did, when those all agree.
  const orders = decisions.flatMap(({ unsure, titleFirst }) => unsure || titleFirst === undefined ? [] : [titleFirst]);
  if (new Set(orders).size === 1) {
    const habit = { titleFirst: orders[0]!, jobs: orders.length };
    for (const members of groups.values()) if (members.every((index) => decisions[index]!.unsure)) decide(members, habit);
  }
  return decisions;
}
