import { isEmployerLocationLike, isLocationLike, isRegionName } from "./contact";
import { COMPANY_HINTS, employmentTypeOf, looksLikeOrganization, peelQualifier } from "./organizations";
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
function placeLength(pieces: readonly string[], start: number): number {
  let at = start;
  if (STREET.test(pieces[at]!)) at++;
  if (at > start && UNIT.test(pieces[at] ?? "")) at++;
  const first = pieces[at];
  if (first === undefined) return 0;
  const second = pieces[at + 1];
  if (second !== undefined && isRegionName(second) && isCity(first)) return at + 2 - start;
  if (isCityRegion(first)) return at + 1 - start;
  // A lone city or "Remote" is only a place where a list could not be a legal name.
  if (at === start && isLocationLike(first) && (second === undefined || !LEGAL_SUFFIX.test(second))) return 1;
  return 0;
}

type Piece = { text: string; place: boolean };

/** Splits one divider-free part into runs of text and the places between them. */
function readPart(part: string): Piece[] {
  const pieces = part.split(/\s*,\s+/).map((piece) => piece.trim()).filter(Boolean);
  if (pieces.length <= 2 && isEmployerLocationLike(part)) return [{ text: part, place: true }];
  const result: Piece[] = [];
  let run: string[] = [];
  const flush = () => {
    if (run.length) result.push({ text: run.join(", "), place: false });
    run = [];
  };
  for (let index = 0; index < pieces.length;) {
    // The first piece names something, unless a whole street or city and region starts the part.
    const length = placeLength(pieces, index);
    if (length > 0 && (index > 0 || length > 1 || pieces.length === 1)) {
      flush();
      result.push({ text: pieces.slice(index, index + length).join(", "), place: true });
      index += length;
    } else run.push(pieces[index++]!);
  }
  flush();
  return result;
}

/** "Dog Walker at Paws Inn": the words say which side is which, whatever the occupation. */
function splitAt(value: string): [string, string] | null {
  const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(value);
  if (at && wordCount(at[1]!) <= 7 && /^[\p{Lu}\d]|^the\s/u.test(at[2]!) && !/^(?:home|large|risk|sea)\b/i.test(at[2]!)) return [at[1]!, at[2]!];
  // "for" also joins a title to its duties, so its right side must look like an organisation.
  const forWhom = /^(.+?)\s+for\s+(.+)$/i.exec(value);
  return forWhom && wordCount(forWhom[1]!) <= 7 && wordEvidence(forWhom[2]!).employer.shape >= 1.5 ? [forWhom[1]!, forWhom[2]!] : null;
}

/** A single comma may divide title from employer; a legal suffix belongs to the name before it. */
function splitList(value: string): [string, string] | null {
  const pieces: string[] = [];
  for (const piece of value.split(/\s*,\s+/)) {
    if (pieces.length && LEGAL_SUFFIX.test(piece)) pieces[pieces.length - 1] += ", " + piece;
    else pieces.push(piece);
  }
  return pieces.length === 2 && pieces[0] && pieces[1] ? [pieces[0], pieces[1]] : null;
}

/** `lines` holds each header line's divider-separated parts, with dates and links already removed. */
export function readHeaderSlots(lines: readonly (readonly string[])[]): HeaderSlots {
  const slots: HeaderSlot[] = [];
  const places: string[] = [];
  lines.forEach((parts, line) => {
    const inLine: HeaderSlot[] = [];
    parts.forEach((part, partIndex) => {
      if (employmentTypeOf(part)) return;
      const pieces = readPart(part);
      pieces.forEach((piece, pieceIndex) => {
        const previous = inLine.at(-1);
        if (piece.place) {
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
    const pair = splitAt(slot.value);
    return pair && (index === 0 || slots.some((other) => other.value === pair[1]));
  }) : -1;
  if (named >= 0) {
    const slot = slots[named]!;
    const [title, employer] = splitAt(slot.value)!;
    return { places, slots: [
      { ...slot, value: title, place: null },
      { ...slot, value: employer, separator: "at" },
      ...slots.filter((other) => other !== slot && other.value !== employer),
    ] };
  }
  // Commas and "at" are only dividers when nothing else in the header separates the two.
  const only = slots.length === 1 ? slots[0]! : null;
  const at = only && splitAt(only.value);
  const pair = only && (at || splitList(only.value));
  if (only && pair) {
    // In a list the place follows the employer; after a divider it could describe the whole job.
    const place = only.place && { ...only.place, link: only.place.link === "listed" ? "between" as const : "trailing" as const };
    return { places, slots: [
      { ...only, value: pair[0].trim(), place: null },
      { ...only, value: pair[1].trim(), index: only.index + 1, separator: at ? "at" : "list", place },
    ] };
  }
  return { slots, places };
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
    const agent = known || organization || last.length < 5 || !/^\p{L}\p{Ll}+$/u.test(last) ? 0
      : /(?:ist|ician|man|woman|person)$/.test(last) ? 1.5 : /(?:er|or)$/.test(last) ? 1 : 0;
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
  if (/\p{L}['’]s\b/u.test(value)) shape += 1.5;
  if (/^the\s/i.test(value)) shape += 1.5;
  if (/#\s*\d+/.test(value)) shape += 1;
  const last = lastWord(value);
  // Titles name one person; plural and "-ing" endings name a business ("Outfitters", "Brewing").
  const form = shape || ofPlace || wordCount(value) < 2 ? 0
    : /[^sui]s$/.test(last) ? 1 : /[a-z]{3,}ing$/.test(last) ? 0.75 : 0;
  return { shape, form };
}

/** Evidence for both readings of one slot, from the words alone. */
function wordEvidence(value: string): { title: Evidence & { known: boolean }; employer: Evidence } {
  // The words before a specialty decide: "Software Engineer, Payments" is not a payments company.
  const [head = value, ...rest] = value.split(/\s*,\s+|\s+[-–]\s+/);
  const titled = rest.length > 0 && !looksLikeOrganization(head) && (isWholeKnownRole(head) || hasRoleEnding(head));
  const organization = !titled && (looksLikeOrganization(value) ||
    /(?:&\s*(?:sons?|daughters?|bros|brothers|co|company|associates)|,\s*(?:inc|llc|ltd|llp|corp|co))\.?$/i.test(value));
  const title = titleEvidence(value, organization);
  return { title, employer: employerEvidence(value, organization, title.known) };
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

function decideGroup(jobs: readonly { header: HeaderSlots; current: JobHeader["current"] }[]): JobPatternDecision[] {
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
  return jobs.map(({ header, current }, job) => {
    const at = (value: string) => header.slots.findIndex((slot) => slot.value === value);
    const title = at(current.role);
    const employer = at(current.company);
    const lean = (a: number, b: number) => scores[a]!.perJob[job]! - scores[b]!.perJob[job]!;
    if (best.margin >= CLEAR_MARGIN) {
      if (title === best.title && employer === best.employer) return KEEP;
      // A job whose own words firmly say the opposite was written the other way round.
      const against = lean(best.employer, best.title);
      if (against < OWN_WORDS_MARGIN) return { arrangement: arrange(header, best.title, best.employer), unsure: onPlaceAlone };
      return { arrangement: null, unsure: against < OWN_WORDS_CLEAR };
    }
    if (title < 0 || employer < 0) {
      if (header.slots.length > 2) return KEEP;
      // Read alone, this header was never divided and a field is blank, so a lean is worth more than nothing.
      const blank = !current.role || !current.company;
      return { arrangement: blank && best.margin >= LEAN_MARGIN ? arrange(header, best.title, best.employer) : null, unsure: true };
    }
    const swapMargin = Math.max(scores[title]!.group - scores[employer]!.group, lean(title, employer));
    return { arrangement: null, unsure: swapMargin < CLEAR_MARGIN };
  });
}

/** Decides every job of one experience section, in order. */
export function decideJobPatterns(jobs: readonly JobHeader[]): JobPatternDecision[] {
  const decisions: JobPatternDecision[] = jobs.map(() => KEEP);
  const groups = new Map<string, number[]>();
  jobs.forEach(({ header }, index) => {
    // One part has nothing to choose between; five or more is not a header this can read.
    if (!header || header.slots.length < 2 || header.slots.length > 4) return;
    const key = shapeKey(header);
    groups.set(key, [...(groups.get(key) ?? []), index]);
  });
  for (const members of groups.values()) {
    const decided = decideGroup(members.map((index) => ({ header: jobs[index]!.header!, current: jobs[index]!.current })));
    members.forEach((index, position) => { decisions[index] = decided[position]!; });
  }
  return decisions;
}
