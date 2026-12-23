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
export type SiteAccent = (typeof SITE_ACCENTS | typeof GLASS_ACCENTS)[number]["id"];

export function siteAccentsForTheme(theme: ThemeId) {
  return theme === "glass" ? GLASS_ACCENTS : SITE_ACCENTS;
}

export function accentColor(accent: SiteAccent | undefined, theme: ThemeId = "minimal"): string {
  const choices = siteAccentsForTheme(theme);
  return choices.find(option => option.id === accent)?.color ?? choices[0].color;
}

export function defaultSiteAccent(theme: ThemeId): SiteAccent {
  return siteAccentsForTheme(theme)[0].id;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");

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

export function sitePrivacyFilter(resume: Resume, options: Partial<SitePrivacy> = {}) {
  const privacy = { ...DEFAULT_SITE_PRIVACY, ...options };
  const known: string[] = [];
  if (!privacy.phone && resume.basics.contact.phone) known.push(resume.basics.contact.phone);
  if (!privacy.email && resume.basics.contact.email) known.push(resume.basics.contact.email);
  const contactLine = !privacy.location ? resume.basics.contact.location?.trim() ?? "" : "";
  // A bare city can also be a person's name, employer, school, role, email or URL.
  // Only a specific full contact line can be removed from prose, not identity fields or links.
  const isStreetAddress = /^\d+\s+.+\b(?:street|st\.?|road|rd\.?|avenue|ave\.?|boulevard|blvd\.?|drive|dr\.?|lane|ln\.?|court|ct\.?|way|place|pl\.?|terrace|ter\.?)\b/i.test(contactLine);
  const isCityRegion = /^[\p{L}][\p{L}\p{M} .'-]*,\s*[\p{L}][\p{L}\p{M} .'-]*$/u.test(contactLine);
  const contactLinePattern = isStreetAddress || isCityRegion
    ? new RegExp("(?<![\\p{L}\\p{N}])" + escapeRegExp(contactLine) + "(?![\\p{L}\\p{N}])", "gu") : null;
  const patterns = [...new Set(known.map(value => value.trim()).filter(Boolean))]
    .sort((a,b) => b.length - a.length)
    .map(value => new RegExp("(?<![\\p{L}\\p{N}])" + escapeRegExp(value) + "(?![\\p{L}\\p{N}])", "giu"));
  const digits = resume.basics.contact.phone?.replace(/\D/g, "") ?? "";
  if (!privacy.phone && digits.length >= 7) {
    // Recognized numbers with common punctuation differences, including a NANP number without its country code.
    const variants = [digits, ...(digits.length === 11 && digits.startsWith("1") ? [digits.slice(1)] : [])];
    for (const number of variants) {
      patterns.push(new RegExp("(?<!\\d)\\+?" + number.split("").join("[\\s().-]*") + "(?!\\d)", "g"));
    }
  }

  function removeSensitive(value: string): string {
    let result = value;
    if (!privacy.email) result = result.replace(/\bmailto:[^\s<>"']+/gi, "").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "");
    if (!privacy.phone) result = result.replace(/\btel:[^\s<>"']+/gi, "");
    for (const pattern of patterns) result = result.replace(pattern, "");
    return result;
  }

  function text(value: string): string {
    const decoded = decodePossibleDisclosure(value);
    // When the text contains an encoded disclosure, omit it entirely rather than leaking
    // any encoded fragment. For ordinary text preserve unaffected surrounding words.
    if (decoded !== value && removeSensitive(decoded) !== decoded) return "";
    return removeSensitive(value);
  }

  function destination(value: string): string {
    // Never create a broken or partially redacted clickable URL.
    return text(value) === value ? value : "";
  }

  function sanitizedResume(): Resume {
    // Resume is a JSON-compatible data structure. Rebuild without touching the editor/store.
    const copy = JSON.parse(JSON.stringify(resume, (key, value: unknown) => {
      if ((key === "phone" && !privacy.phone) || (key === "email" && !privacy.email) || (key === "location" && !privacy.location)) return null;
      if (typeof value !== "string") return value;
      return key === "url" || key === "website" ? destination(value) : text(value);
    })) as Resume;
    if (contactLinePattern) {
      const prose = (value: string) => value.replace(contactLinePattern, "");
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
  return { privacy, text, sanitizedResume };
}
