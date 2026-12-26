import type { Resume } from "../../parser/types";
import type { ThemeId } from "../../lib/themes";

export interface SitePrivacy {
  phone: boolean;
  email: boolean;
  location: boolean;
}

export const DEFAULT_SITE_PRIVACY: Readonly<SitePrivacy> = { phone: false, email: true, location: true };

export const SITE_ACCENTS = [
  { id: "ink", label: "Ink", color: "#111111" },
  { id: "ocean", label: "Ocean blue", color: "#075985" },
  { id: "teal", label: "Forest teal", color: "#0F766E" },
  { id: "plum", label: "Plum violet", color: "#6B21A8" },
  { id: "rust", label: "Terracotta", color: "#9A3412" },
] as const;
export const GLASS_ACCENTS = [
  { id: "glass-violet", label: "Glass violet", color: "#a78bfa" },
  { id: "glass-cyan", label: "Glass cyan", color: "#22d3ee" },
  { id: "glass-pink", label: "Glass pink", color: "#f472b6" },
] as const;
/** Each design's own accent, listed first so an untouched download matches the preview. */
const CLASSIC_ACCENT = { id: "classic-navy", label: "Classic navy", color: "#1d4e89" } as const;
const DOSSIER_ACCENT = { id: "dossier-oxblood", label: "Oxblood", color: "#7f1d1d" } as const;
const ACCENTS_BY_THEME = {
  minimal: SITE_ACCENTS,
  brutalist: SITE_ACCENTS,
  glass: GLASS_ACCENTS,
  classic: [CLASSIC_ACCENT, ...SITE_ACCENTS],
  craft: [SITE_ACCENTS[4], ...SITE_ACCENTS.slice(0, 4)],
  dossier: [DOSSIER_ACCENT, ...SITE_ACCENTS],
} as const;
export type SiteAccent = (typeof SITE_ACCENTS | typeof GLASS_ACCENTS)[number]["id"]
  | typeof CLASSIC_ACCENT.id | typeof DOSSIER_ACCENT.id;

export function siteAccentsForTheme(theme: ThemeId) {
  return ACCENTS_BY_THEME[theme];
}

export function accentColor(accent: SiteAccent | undefined, theme: ThemeId = "minimal"): string {
  const choices = siteAccentsForTheme(theme);
  return choices.find(option => option.id === accent)?.color ?? choices[0].color;
}

export function defaultSiteAccent(theme: ThemeId): SiteAccent {
  return siteAccentsForTheme(theme)[0].id;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");

const PHONE_GAP = "[ \\t\\u00a0().\\-\\u2010-\\u2015]";
/** Between the groups of one number a slash or a line break can stand as well. */
const PHONE_GROUP_GAP = "[ \\t\\r\\n\\u00a0().\\-/\\u2010-\\u2015]";
/** Phone-shaped numbers, for résumés whose phone was not recognized as the contact phone. */
const PHONE_SHAPES = [
  // North American 3-3-4 groups, with an optional country code.
  new RegExp("(?<![\\p{L}\\p{N}])(?:\\+?1" + PHONE_GAP + "*)?\\(?\\d{3}" + PHONE_GROUP_GAP + "{1,3}\\d{3}" + PHONE_GROUP_GAP + "{1,3}\\d{4}(?![\\p{L}\\p{N}])", "gu"),
  // An area code in brackets with the rest in one piece: "(555) 0148291".
  new RegExp("(?<![\\p{L}\\p{N}])\\(\\d{3}\\)" + PHONE_GROUP_GAP + "{0,3}\\d{7}(?![\\p{L}\\p{N}])", "gu"),
  // International numbers written with a plus sign.
  new RegExp("(?<![\\p{L}\\p{N}])\\+\\d(?:" + PHONE_GAP + "{0,3}\\d){7,14}(?![\\p{L}\\p{N}])", "gu"),
];
/** Any grouping counts as a phone right after a word that says so. */
const LABELED_PHONE = new RegExp("(?<!\\p{L})((?:tele)?phone|tel|mobile|ph|(?:cell|call|text)(?=:))(\\.?:?[ \\t]*)\\+?\\(?\\d(?:" + PHONE_GAP + "{0,3}\\d){6,14}(?![\\p{L}\\p{N}])", "giu");
/** Ten digits can be a license number, so in other groupings they count as a phone only after words that say so. */
const CUED_PHONE = new RegExp(
  "(?<!\\p{L})((?:tele)?phone|tel|mobile|cell|call|text|whatsapp|reach|contact|(?:direct|home|work|office|phone)[ \\t]+line|landline)" +
  "((?:[ \\t\\r\\n:.,-]+(?:me|us|or|and|text|call|at|on|via|by|is|no|number|phone|cell|mobile|directly)(?!\\p{L})){0,4}[ \\t\\r\\n:.#-]+)" +
  "\\+?\\(?(?:1" + PHONE_GROUP_GAP + "{0,3})?\\d(?:" + PHONE_GROUP_GAP + "{0,3}\\d){9}(?![\\p{L}\\p{N}]|[-/\u2013]\\d)", "giu");
const YEAR_RANGE = /(?<!\d)(?:19|20)\d\d\D{1,3}(?:19|20)\d\d(?!\d)/;
const BARE_PHONE = /(?<![\p{L}\p{N}])\d{10,11}(?![\p{L}\p{N}])/gu;

function removePhoneShapes(value: string): string {
  return PHONE_SHAPES.reduce((result, shape) => result.replace(shape, lineBreaks), value)
    .replace(LABELED_PHONE, "$1$2")
    .replace(CUED_PHONE, (match: string, cue: string, words: string) =>
      YEAR_RANGE.test(match) ? match : cue + words + lineBreaks(match.slice(cue.length + words.length)));
}

/** What stays of removed text: only its line breaks, so that a list of lines keeps its length. */
const lineBreaks = (match: string) => match.replace(/[^\n]/g, "");

const EMAIL = /(?<![A-Z0-9._%+-])[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const AT = "(?:\\s*@\\s*|\\s*[\\[(]\\s*at\\s*[\\])]\\s*|\\s+at\\s+)";
const DOT = "(?:\\s*\\.\\s*|\\s*[\\[(]\\s*dot\\s*[\\])]\\s*|\\s+dot\\s+)";
/** "Engineer @ Example.com" is a job, so an address with spaces counts only after words that ask for a message. */
const CUED_EMAIL = /(?<!\p{L})((?:e-?mail|message|write|reach|contact)(?:[ \t:,-]+(?:me|us|to|at|via|by|on|address|is)(?!\p{L})){0,4}[ \t:,-]+)[A-Z0-9._%+-]+(?:\s*@\s+|\s+@\s*)[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/giu;
/** Letters in either case, for a pattern whose ending has to tell capitals apart. */
const anyCase = (words: string) => words.replace(/[a-z]/g, letter => `[${letter.toUpperCase()}${letter}]`);
const DOMAIN_ENDINGS = "com|org|net|edu|gov|info|biz|dev|app|test|example|io|co|me|us|uk|ca|au|nz|ie|in|de|fr|eu";
/**
 * The same, broken at a dot: "EMAIL: mara@example.", then "test". A capital after the gap starts a new
 * sentence, unless a common domain ending is all that its line holds. The ending may also
 * be missing, when the parser took its line for something else.
 */
const BROKEN_EMAIL = new RegExp(
  "(?<!\\p{L})((?:" + anyCase("e") + "-?" + anyCase("mail") + "|" + anyCase("message|write|reach|contact") + ")" +
  "(?:[ \\t:,-]+(?:" + anyCase("me|us|to|at|via|by|on|address|is") + ")(?!\\p{L})){0,4}[ \\t:,-]+)" +
  "[A-Za-z0-9._%+-]+\\s*@\\s*[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*(?:\\s*\\.\\s*$|(?:\\s+\\.\\s*|\\.\\s+)" +
  "(?:[a-z0-9-]+(?:\\.[a-z]{2,})*(?![\\p{L}\\p{N}])|(?:" + anyCase(DOMAIN_ENDINGS) + ")(?=[ \\t]*(?:[\\r\\n]|$))))", "gu");
/** "jane (at) example (dot) com" is never anything but an email address. */
const SPELLED_EMAIL = /(?<![A-Z0-9._%+-])[A-Z0-9._%+-]+\s*[[(]\s*at\s*[\])]\s*[A-Z0-9-]+(?:(?:\s*[[(]\s*dot\s*[\])]\s*|\.)[A-Z0-9-]+)+/gi;

const STREET_WORDS = [
  ["street", "st"], ["avenue", "ave", "av"], ["road", "rd"], ["drive", "dr"], ["lane", "ln"], ["court", "ct"],
  ["circle", "cir"], ["boulevard", "blvd"], ["place", "pl"], ["terrace", "ter"], ["trail", "trl"], ["parkway", "pkwy"],
  ["highway", "hwy"], ["square", "sq"], ["way"], ["loop"], ["apartment", "apt"], ["suite", "ste"],
  ["north", "n"], ["south", "s"], ["east", "e"], ["west", "w"],
] as const;
const STREET_ENDINGS = STREET_WORDS.slice(0, 16).flat().map(word => word[0]!.toUpperCase() + word.slice(1)).join("|");
/** A house number, a capitalised street name and its ending, with any flat, town, state and postcode after it. */
const STREET_ADDRESS = new RegExp(
  "(?<![\\p{L}\\p{N}$#.,/-])\\d{1,6}[A-Za-z]?\\s+(?:[NSEW]\\.?\\s+)?(?:\\p{Lu}[\\p{L}'.-]*\\s+|\\d{1,3}(?:st|nd|rd|th)\\s+){1,4}?(?:" + STREET_ENDINGS + ")(?![\\p{L}\\p{N}])\\.?" +
  "(?:,?\\s+(?:Apt|Apartment|Unit|Suite|Ste)\\.?\\s*#?\\w+)?" +
  "(?:,\\s*\\p{Lu}[\\p{L}.' -]*,\\s*[A-Z]{2}(?:\\s+\\d{5}(?:-\\d{4})?)?(?![\\p{L}\\p{N}])" +
  "|,?\\s+\\p{Lu}[\\p{L}.' -]*,?\\s+[A-Z]{2},?\\s+\\d{5}(?:-\\d{4})?(?!\\d))?", "gu");

const CITY = "(?:,\\s*\\p{L}[\\p{L}.'-]*(?:[ \\t]+\\p{L}[\\p{L}.'-]*){0,2}(?:,\\s*\\p{L}{2}(?!\\p{L})(?:\\s+\\d{5}(?:-\\d{4})?)?)?)?";
/** After "home address" and the like, an address counts in any spelling, and so does a post office box. */
const CUED_ADDRESS = new RegExp(
  "(?<!\\p{L})(?:(?:home|mailing|postal|residential|street|permanent|current|personal|my)\\s+address|address(?=\\s*:)|mail(?:\\s+me)?\\s+(?:to|at)|(?:I\\s+)?live\\s+at)" +
  "(?:\\s+is|\\s*[:,-])?\\s*((?:P\\.?\\s*O\\.?\\s*Box\\s+\\d+|\\d{1,6}[A-Z]?\\s+(?:[\\p{L}\\p{N}'.-]+\\s+){1,4}?(?:" + STREET_ENDINGS + ")(?![\\p{L}\\p{N}])\\.?" +
  "(?:,?\\s+(?:Apt|Apartment|Unit|Suite|Ste)\\.?\\s*#?\\w+)?)" + CITY + ")", "giu");

/** Every address that follows such words anywhere in the résumé. */
function cuedAddresses(resume: Resume): string[] {
  const found: string[] = [];
  JSON.stringify(resume, (_, value: unknown) => {
    const lines = Array.isArray(value) && value.every(item => typeof item === "string") ? value.join("\n") : value;
    if (typeof lines === "string") for (const match of lines.replace(INVISIBLE, "").matchAll(CUED_ADDRESS)) found.push(match[1]!);
    return value;
  });
  return found;
}

/** A headline is often the contact line, so removing a number can leave its separators behind. */
function tidyHeadline(value: string): string {
  return value.replace(/([|/•·])(?:\s*[|/•·])+/g, "$1").replace(/^[\s|/•·,;:-]+|[\s|/•·,;:-]+$/g, "");
}

function decodePossibleDisclosure(value: string): string {
  // Test encoded strings and link destinations without introducing decoded HTML into the output.
  let decoded = value;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(/^https?:[/][/]/i.test(decoded) ? decoded.replace(/\+/g, " ") : decoded);
      if (next === decoded) break;
      decoded = next;
    } catch { break; }
  }
  return decoded;
}

/** Characters that show nothing, which copying from a PDF can leave inside a number or an address. */
const INVISIBLE = /[\u00ad\u200b-\u200d\u2060\ufeff]/g;

/** "Street" also matches "St", and the other way round. */
function placeWord(word: string): string {
  const spellings = STREET_WORDS.find(words => (words as readonly string[]).includes(word.toLowerCase()));
  return spellings ? "(?:" + spellings.join("|") + ")" : escapeRegExp(word);
}

const CONTACT_LINE_GAP = /[\s,.;:|/•·]+/u;

export function sitePrivacyFilter(resume: Resume, options: Partial<SitePrivacy> = {}) {
  const privacy = { ...DEFAULT_SITE_PRIVACY, ...options };
  const known: string[] = [];
  if (!privacy.phone && resume.basics.contact.phone) known.push(resume.basics.contact.phone);
  if (!privacy.email && resume.basics.contact.email) known.push(resume.basics.contact.email);
  const contactLine = !privacy.location ? resume.basics.contact.location?.trim() ?? "" : "";
  // A bare city can also be a person's name, employer, school, role, email or URL.
  // Only a specific full contact line can be removed from prose, not identity fields or links.
  // A line with a number in it, such as a house number, P.O. box or postcode, is specific enough.
  const isStreetAddress = /\d/.test(contactLine) && contactLine.split(CONTACT_LINE_GAP).filter(Boolean).length > 1;
  const isCityRegion = /^[\p{L}][\p{L}\p{M} .'-]*(?:,\s*[\p{L}][\p{L}\p{M} .'-]*){1,2}(?:\s\d{5}(?:-\d{4})?)?$/u.test(contactLine);
  // The same words in the same order count, however they are spaced or punctuated: "Court,Fiction City" or "Court | Fiction City".
  const placePattern = (place: string) =>
    new RegExp("(?<![\\p{L}\\p{N}])" + place.split(CONTACT_LINE_GAP).filter(Boolean).map(placeWord).join(CONTACT_LINE_GAP.source) + "(?![\\p{L}\\p{N}])", "giu");
  const contactLinePattern = isStreetAddress || isCityRegion ? placePattern(contactLine) : null;
  // The street alone gives the address away too: "Studio at 1420 Maple Street".
  // An address the contact line missed is looked for in the lines about the person, never in their jobs.
  const personal = [resume.basics.name, resume.basics.headline, resume.basics.availability, resume.basics.summary.join("\n")];
  const found = privacy.location ? [] : [contactLine, ...personal].flatMap(value => value?.replace(INVISIBLE, "").match(STREET_ADDRESS) ?? []).concat(privacy.location ? [] : cuedAddresses(resume));
  const streets = [...new Set([contactLine, ...found].map(value => value.split(/\s*[,;|•·]\s*/)[0]!.trim()))]
    .filter(value => /^(?:\d+\S*\s+\S*\p{L}|p\.?\s*o\.?\s*box\s+\d)/iu.test(value));
  /** Specific enough to go from names, links and labels as well. */
  const addressPatterns = [...(isStreetAddress && contactLinePattern ? [contactLinePattern] : []), ...[...found, ...streets].sort((a, b) => b.length - a.length).map(placePattern)];
  const placePatterns = [...new Set([...(contactLinePattern ? [contactLinePattern] : []), ...addressPatterns])];
  const withoutPlaces = (value: string, places = placePatterns) => {
    const visible = value.replace(INVISIBLE, "");
    const shown = places.reduce((result, pattern) => result.replace(pattern, lineBreaks), visible);
    return shown === visible ? value : shown;
  };
  const patterns = [...new Set(known.map(value => value.trim()).filter(Boolean))]
    .sort((a,b) => b.length - a.length)
    .map(value => new RegExp("(?<![\\p{L}\\p{N}])" + escapeRegExp(value) + "(?![\\p{L}\\p{N}])", "giu"));
  // The same address with spaces, or with "at" and "dot" written out.
  const email = privacy.email ? "" : resume.basics.contact.email?.trim() ?? "";
  if (/^[^\s@]+@[^\s@]+$/.test(email)) {
    const [user, host] = email.split("@") as [string, string];
    const spaced = (part: string) => part.split(".").map(escapeRegExp).join(DOT);
    patterns.push(new RegExp("(?<![\\p{L}\\p{N}])" + spaced(user) + AT + spaced(host) + "(?![\\p{L}\\p{N}])", "giu"));
  }
  const digits = resume.basics.contact.phone?.replace(/\D/g, "") ?? "";
  if (!privacy.phone && digits.length >= 7) {
    // Recognized numbers with common punctuation differences, including a NANP number without its country code.
    const variants = [digits, ...(digits.length === 11 && digits.startsWith("1") ? [digits.slice(1)] : [])];
    for (const number of variants) {
      patterns.push(new RegExp("(?<!\\d)\\+?" + number.split("").join("[\\s()./-]*") + "(?!\\d)", "g"));
    }
  }

  // The same number inside a link or a longer digit run, with or without a country code or trunk 0:
  // wa.me/15550148291 for (555) 014-8291, wa.me/447700900123 for 07700 900123.
  const phoneTail = !privacy.phone && digits.length >= 7 ? digits.slice(-Math.min(digits.length, 9)) : "";
  const holdsPhone = (value: string) => {
    if (!phoneTail) return false;
    let decoded = value;
    try { decoded = decodeURIComponent(value); } catch { /* keep the written form */ }
    return decoded.replace(/\D/g, "").includes(phoneTail) || value.replace(/\D/g, "").includes(phoneTail);
  };
  const LINK_IN_TEXT = /(?:\bhttps?:\/\/|\bwww\.)[^\s<>"']+|\b[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+\/[^\s<>"']+/giu;
  const DIGIT_RUN = /\+?\d(?:[\s()./-]*\d){6,}/g;

  function removeSensitive(original: string): string {
    const visible = original.replace(INVISIBLE, "");
    const shown = removeVisible(visible);
    return shown === visible ? original : shown;
  }

  function removeVisible(value: string): string {
    let result = value;
    if (!privacy.email) result = result.replace(/\bmailto:[^\s<>"']+/gi, "").replace(EMAIL, "").replace(SPELLED_EMAIL, lineBreaks)
      .replace(BROKEN_EMAIL, (match: string, cue: string) => cue + lineBreaks(match.slice(cue.length)))
      .replace(CUED_EMAIL, (match: string, cue: string) => cue + lineBreaks(match.slice(cue.length)));
    if (!privacy.phone) result = result.replace(/\btel:[^\s<>"']+/gi, "");
    // Known values go first so that a recognized number is removed whole.
    for (const pattern of patterns) result = result.replace(pattern, lineBreaks);
    if (phoneTail) result = result.replace(LINK_IN_TEXT, link => holdsPhone(link) ? "" : link)
      .replace(DIGIT_RUN, run => holdsPhone(run) && run.replace(/\D/g, "").length <= digits.length + 3 ? lineBreaks(run) : run);
    return privacy.phone ? result : removePhoneShapes(result);
  }

  function text(value: string): string {
    const decoded = decodePossibleDisclosure(value);
    // When the text contains an encoded disclosure, omit it entirely rather than leaking
    // any encoded fragment. For ordinary text preserve unaffected surrounding words.
    if (decoded !== value && removeSensitive(decoded) !== decoded) return "";
    return removeSensitive(value);
  }

  function encodesPlace(value: string, places = placePatterns): boolean {
    const decoded = decodePossibleDisclosure(value);
    return decoded !== value && withoutPlaces(decoded, places) !== decoded;
  }

  /** Headlines and page titles are often contact lines, and both are repeated in the shared-link preview. */
  function heading(value: string): string {
    if (encodesPlace(value)) return "";
    let shown = text(value);
    if (!privacy.phone) shown = shown.replace(BARE_PHONE, "");
    shown = withoutPlaces(shown);
    return shown === value ? value : tidyHeadline(shown);
  }

  /** A person's name can be a city, so only a phone number or a street address is removed from it. */
  function personName(value: string): string {
    if (encodesPlace(value, addressPatterns)) return "";
    let shown = text(value);
    if (!privacy.phone) shown = shown.replace(BARE_PHONE, "");
    shown = withoutPlaces(shown, addressPatterns);
    return shown === value ? value : shown.replace(/^[\s|/•·,;:\u2013\u2014-]+|[\s|/•·,;:\u2013\u2014-]+$/g, "");
  }

  function destination(value: string): string {
    // Never create a broken or partially redacted clickable URL.
    if (withoutPlaces(value, addressPatterns) !== value || encodesPlace(value, addressPatterns)) return "";
    if (holdsPhone(value)) return "";
    return text(value) === value ? value : "";
  }

  function sanitizedResume(): Resume {
    // Resume is a JSON-compatible data structure. Rebuild without touching the editor/store.
    const copy = JSON.parse(JSON.stringify(resume, (key, value: unknown) => {
      if ((key === "phone" && !privacy.phone) || (key === "email" && !privacy.email) || (key === "location" && !privacy.location)) return null;
      if (typeof value !== "string") return value;
      if (key === "url" || key === "website") return destination(value);
      // A house number and street are specific enough to go from an employer or school as well.
      return encodesPlace(value, addressPatterns) ? "" : withoutPlaces(text(value), addressPatterns);
    })) as Resume;
    // A detail can also be split over two lines or bullets.
    const lines = (list: string[]) => {
      if (list.length < 2 || list.some(line => line.includes("\n"))) return list;
      const shown = withoutPlaces(removeSensitive(list.join("\n"))).split("\n");
      return shown.length === list.length ? shown : list;
    };
    if (resume.basics.headline) copy.basics.headline = heading(resume.basics.headline);
    if (resume.basics.name) copy.basics.name = personName(resume.basics.name);
    copy.basics.summary = lines(copy.basics.summary);
    for (const entry of [...copy.experience, ...copy.projects]) entry.highlights = lines(entry.highlights);
    for (const education of copy.education) education.details = lines(education.details);
    for (const extra of copy.extras) extra.items = lines(extra.items);
    if (placePatterns.length > 0) {
      const prose = (value: string) => encodesPlace(value) ? "" : withoutPlaces(value);
      const optionalProse = (value: string | null) => value === null ? null : prose(value);
      copy.basics.availability = optionalProse(copy.basics.availability);
      copy.basics.summary = copy.basics.summary.map(prose);
      for (const entry of copy.experience) {
        entry.summary = optionalProse(entry.summary);
        entry.highlights = entry.highlights.map(prose);
      }
      for (const project of copy.projects) {
        project.description = optionalProse(project.description);
        project.highlights = project.highlights.map(prose);
      }
      for (const education of copy.education) education.details = education.details.map(prose);
      for (const award of copy.awards) award.summary = optionalProse(award.summary);
      for (const extra of copy.extras) extra.items = extra.items.map(prose);
    }
    return copy;
  }
  return { privacy, text, heading, personName, sanitizedResume };
}
