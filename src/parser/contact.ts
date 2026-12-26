import type { SourceLine } from "./lines";
import { roleScore } from "./roles";
import { hostOf, normalizeUrl, stripLeadingSymbols, stripInlineMarkdown, trimDecorations, uniqueBy, wordCount, type InlineLink } from "./text";
import type { ContactInfo, ProfileNetwork, SocialProfile } from "./types";

export const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const INTERNATIONAL_PHONE_RE = /\+\d{1,3}\s+\d{1,4}(?:[\s.-]+\d{2,4}){2,4}/;
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]?\d{2,4}){1,4}/;
/** "614/555-0133" and "614 / 555 / 0133". */
const SLASH_PHONE_RE = /(?<!\d)\(?\d{3}\)?\s*\/\s*\d{3}\s*[-./ ]\s*\d{4}(?!\d)/;
const YEAR_RANGE_RE = /^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/;
const AVAILABILITY_RE = /\b(open to|available for|available from|seeking|looking for|currently exploring|actively interviewing)\b/i;

const NETWORK_RULES: ReadonlyArray<{ network: ProfileNetwork; label: string; host: RegExp }> = [
  { network: "github", label: "GitHub", host: /(^|\.)github\.com$/ },
  { network: "gitlab", label: "GitLab", host: /(^|\.)gitlab\.com$/ },
  { network: "linkedin", label: "LinkedIn", host: /(^|\.)linkedin\.com$/ },
  { network: "x", label: "X", host: /(^|\.)(twitter|x)\.com$/ },
  { network: "dribbble", label: "Dribbble", host: /(^|\.)dribbble\.com$/ },
  { network: "behance", label: "Behance", host: /(^|\.)behance\.net$/ },
  { network: "medium", label: "Medium", host: /(^|\.)medium\.com$/ },
  { network: "devto", label: "DEV", host: /^dev\.to$/ },
  { network: "stackoverflow", label: "Stack Overflow", host: /(^|\.)stackoverflow\.com$/ },
  { network: "youtube", label: "YouTube", host: /(^|\.)(youtube\.com|youtu\.be)$/ },
  { network: "bluesky", label: "Bluesky", host: /(^|\.)bsky\.app$/ },
  { network: "mastodon", label: "Mastodon", host: /(^|\.)(mastodon\.social|hachyderm\.io|fosstodon\.org|mas\.to|mastodon\.online|infosec\.exchange)$/ },
  { network: "instagram", label: "Instagram", host: /(^|\.)instagram\.com$/ },
];

const NETWORK_BASE_URL: Partial<Record<ProfileNetwork, string>> = {
  github: "https://github.com/",
  gitlab: "https://gitlab.com/",
  linkedin: "https://www.linkedin.com/in/",
  x: "https://x.com/",
  dribbble: "https://dribbble.com/",
  behance: "https://www.behance.net/",
  medium: "https://medium.com/@",
  devto: "https://dev.to/",
  instagram: "https://instagram.com/",
  bluesky: "https://bsky.app/profile/",
};

const LABEL_TO_NETWORK: Record<string, ProfileNetwork> = {
  github: "github",
  gitlab: "gitlab",
  linkedin: "linkedin",
  twitter: "x",
  x: "x",
  dribbble: "dribbble",
  behance: "behance",
  medium: "medium",
  "dev.to": "devto",
  stackoverflow: "stackoverflow",
  "stack overflow": "stackoverflow",
  youtube: "youtube",
  bluesky: "bluesky",
  bsky: "bluesky",
  mastodon: "mastodon",
  instagram: "instagram",
};

const LABELED_RE =
  /^(e-?mail|mail|phone|tel(?:ephone)?|mobile|cell|location|address|based in|city|website|web|site|homepage|portfolio|blog|github|gitlab|linkedin|twitter|x|dribbble|behance|medium|dev\.to|mastodon|bluesky|bsky|youtube|stack\s?overflow|instagram|name|full name|title|role|headline|position|availability)\s*[:：]\s*(.+)$/i;

const US_REGIONS = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS NT NU ON PE QC SK YT".split(" "),
);
export const US_STATE_NAMES = new Set(["alabama","alaska","arizona","arkansas","california","colorado","connecticut","delaware","florida","georgia","hawaii","idaho","illinois","indiana","iowa","kansas","kentucky","louisiana","maine","maryland","massachusetts","michigan","minnesota","mississippi","missouri","montana","nebraska","nevada","new hampshire","new jersey","new mexico","new york","north carolina","north dakota","ohio","oklahoma","oregon","pennsylvania","rhode island","south carolina","south dakota","tennessee","texas","utah","vermont","virginia","washington","west virginia","wisconsin","wyoming"]);
/** "OH", "OH 45402", "Ohio" or "Canada": the part of a written place that proves it is one. */
export function isRegionName(input: string): boolean {
  const text = input.trim().replace(/\s+\d{5}(?:-\d{4})?$/, "");
  return US_REGIONS.has(text) || US_STATE_NAMES.has(text.toLowerCase()) || COUNTRIES.has(text.toLowerCase());
}

// When distinguishing employer names from locations, an explicit organization
// ending is evidence against a location, even if the first component is a city.
const ORGANIZATION_SUFFIX = /\b(?:inc(?:orporated)?|llc|l\.l\.c|ltd|limited|corp(?:oration)?|co|company|gmbh|ag|plc|pty|llp|lp|holdings?|partners|services|systems|solutions|group|enterprises|logistics)\.?$/i;
const COUNTRIES = new Set(
  [
    "usa", "us", "u.s.", "u.s.a.", "united states", "uk", "u.k.", "united kingdom", "england", "scotland", "wales", "ireland",
    "canada", "germany", "france", "spain", "portugal", "italy", "netherlands", "the netherlands", "belgium", "switzerland",
    "austria", "sweden", "norway", "denmark", "finland", "iceland", "poland", "czechia", "czech republic", "estonia",
    "lithuania", "latvia", "ukraine", "romania", "bulgaria", "greece", "turkey", "türkiye", "israel", "uae",
    "united arab emirates", "saudi arabia", "qatar", "egypt", "nigeria", "kenya", "ghana", "south africa", "morocco",
    "india", "pakistan", "bangladesh", "sri lanka", "nepal", "china", "hong kong", "taiwan", "japan", "south korea",
    "korea", "singapore", "malaysia", "indonesia", "philippines", "vietnam", "thailand", "australia", "new zealand",
    "mexico", "brazil", "argentina", "chile", "colombia", "peru", "uruguay", "costa rica", "europe", "eu", "emea",
    "apac", "latam", "north america",
  ],
);
const CITIES = new Set(
  [
    "new york", "new york city", "nyc", "san francisco", "sf", "bay area", "sf bay area", "san francisco bay area",
    "los angeles", "seattle", "austin", "boston", "chicago", "denver", "portland", "atlanta", "miami", "toronto",
    "vancouver", "montreal", "london", "birmingham", "berlin", "munich", "hamburg", "paris", "amsterdam", "dublin", "lisbon",
    "madrid", "barcelona", "stockholm", "copenhagen", "oslo", "helsinki", "zurich", "vienna", "prague", "warsaw",
    "tallinn", "tel aviv", "dubai", "lagos", "nairobi", "cape town", "bangalore", "bengaluru", "mumbai", "delhi",
    "new delhi", "hyderabad", "pune", "chennai", "tokyo", "seoul", "sydney", "melbourne", "auckland", "são paulo",
    "sao paulo", "mexico city", "buenos aires", "singapore", "hong kong", "brooklyn", "oakland", "palo alto",
    "mountain view", "cambridge", "washington", "washington dc", "philadelphia", "pittsburgh", "raleigh",
  ],
);

const ROLE_HINT = /\b(engineer|developer|designer|manager|lead|director|scientist|analyst|consultant|founder|architect|intern|officer|specialist)\b/i;

export function emptyContact(): ContactInfo {
  return { email: null, phone: null, location: null, website: null, profiles: [] };
}

/** Recognises "Berlin, Germany", "Austin, TX", "Remote (EU)", "San Francisco Bay Area" and similar. */
export function isLocationLike(input: string): boolean {
  return classifyLocation(input, false);
}

/** For employer identity and suffix parsing, avoid conflating legal names with places. */
export function isEmployerLocationLike(input: string): boolean {
  return classifyLocation(input, true);
}

const STREET_TYPE = String.raw`(?:st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|ct|court|pl|place|pkwy|parkway|hwy|highway|way|terrace|circle|cir|square|sq|trail|pike|route|rte)`;
const STREET_ADDRESS = new RegExp(String.raw`^\d{1,6}[a-z]?\s+(?:[\p{L}\d.'-]+\s+){1,4}?${STREET_TYPE}\b\.?(?=\s*(?:$|[,#]|\p{Lu}))`, "iu");

/** "44 W 3rd St" or "1200 Mill Road, Dayton, OH 45402". */
export function isStreetAddress(text: string): boolean {
  return STREET_ADDRESS.test(text.trim()) && text.length <= 80;
}

/** "Dayton, OH 45402" or "Dayton OH" on the line below "1200 Mill Road". */
export function isPlaceBelowStreet(address: string, text: string): boolean {
  return isStreetAddress(address) && !address.includes(",") && (isLocationLike(text) || isPostalAddress(text) || isCityState(text));
}

/** "Alder Foods, 44 W 3rd St, Dayton, OH" → the name and the address after it. */
export function peelStreetAddress(text: string): { value: string; location: string } | null {
  for (const match of text.matchAll(/[\s,(–-]+(?=\d)/g)) {
    const address = text.slice(match.index + match[0].length).replace(/\)$/, "");
    if (match.index > 1 && isStreetAddress(address)) return { value: text.slice(0, match.index), location: address };
  }
  return null;
}

function classifyLocation(input: string, disambiguateEmployer: boolean): boolean {
  const text = stripLeadingSymbols(input).replace(/\((?:remote|hybrid|on-?site)\)/i, "")
    // "Scranton, PA 18503": the ZIP code belongs to the place.
    .replace(/^(.*,\s*[A-Z]{2})\s+\d{5}(?:-\d{4})?$/, "$1").trim();
  if (!text || text.length > 64 || /\d{3,}|@|https?:/i.test(text) || ROLE_HINT.test(text)) return false;
  if (/^(?:fully\s+)?(?:remote|hybrid|on-?site|worldwide|anywhere|distributed)\b/i.test(text) && wordCount(text) <= 5) return true;
  const lower = text.toLowerCase().replace(/\s*\/\s*remote$/i, "");
  if (CITIES.has(lower) || COUNTRIES.has(lower)) return true;
  if (/^greater\s+[\p{L} ]+\s+area$/iu.test(text)) return true;
  const parts = lower.split(/\s*,\s*/);
  if (parts.length < 2 || parts.length > 3) return false;
  const [first = "", ...rest] = parts;
  if (!/^\p{L}[\p{L}.'\- ]{1,40}$/u.test(first) || wordCount(first) > 4) return false;
  const last = rest.at(-1) ?? "";
  const originalLast = text.split(/\s*,\s*/).at(-1) ?? "";
  if (/^[A-Z]{2}$/.test(originalLast) && US_REGIONS.has(originalLast)) return true;
  if (COUNTRIES.has(last) || US_STATE_NAMES.has(last)) return true;
  // Do not replace the existing city fallback with an incomplete region list:
  // places such as Munich, Bavaria or Mumbai, Maharashtra must remain valid.
  // Only refuse an employer suffix on positive organization evidence.
  if (disambiguateEmployer && ORGANIZATION_SUFFIX.test(last)) return false;
  return CITIES.has(first);
}

function handleFromUrl(network: ProfileNetwork, url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);
  if (network === "linkedin") {
    const index = segments.findIndex((segment) => segment === "in" || segment === "company");
    return decodeURIComponent(segments[index + 1] ?? segments[0] ?? "");
  }
  if (network === "medium" && !segments.length) return url.hostname.split(".")[0] ?? "";
  if (network === "bluesky" && segments[0] === "profile") return segments[1] ?? "";
  const first = segments[0] ?? "";
  return decodeURIComponent(first.replace(/^@/, ""));
}

/** Classifies a URL as a known social network, or as a personal website when the host is unknown. */
export function classifyUrl(input: string): SocialProfile {
  const url = normalizeUrl(input);
  const host = hostOf(url);
  for (const rule of NETWORK_RULES) {
    if (!rule.host.test(host)) continue;
    let handle = "";
    try {
      handle = handleFromUrl(rule.network, new URL(url));
    } catch {
      handle = "";
    }
    return { network: rule.network, label: rule.label, handle: handle || host, url };
  }
  return { network: "website", label: "Website", handle: host || url, url };
}

/** "GitHub: mayaokafor" → https://github.com/mayaokafor */
export function profileFromLabel(label: string, value: string): SocialProfile | null {
  const network = LABEL_TO_NETWORK[label.toLowerCase()];
  if (!network) return null;
  const trimmed = value.trim();
  if (/[./]/.test(trimmed) && /\.[a-z]{2,}/i.test(trimmed)) return classifyUrl(trimmed);
  const handle = trimmed.replace(/^@/, "").replace(/^in\//i, "");
  const base = NETWORK_BASE_URL[network];
  if (!base || !handle || /\s/.test(handle)) return null;
  const rule = NETWORK_RULES.find((entry) => entry.network === network);
  return { network, label: rule?.label ?? label, handle, url: `${base}${handle}` };
}

export function findPhone(text: string): string | null {
  const match = INTERNATIONAL_PHONE_RE.exec(text) ?? SLASH_PHONE_RE.exec(text) ?? PHONE_RE.exec(text);
  if (!match) return null;
  const candidate = match[0].trim();
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  if (YEAR_RANGE_RE.test(candidate) || /^(?:19|20)\d{2}$/.test(candidate)) return null;
  return candidate;
}

export interface ContactScan {
  contact: ContactInfo;
  /** Chunks of each line that were not contact data, in document order. */
  leftovers: Array<{ line: SourceLine; chunks: string[] }>;
  labeledName: string | null;
  labeledHeadline: string | null;
  availability: string | null;
}

const CHUNK_SPLIT = /\s+[|•·◦⋅∙]\s+|\s{3,}|\s+[–—]\s+|\s+\/\/\s+|\s*\|\s*/;

/** "12 Elm St, Dayton, OH 45402" or "Dayton OH 45402", which only a contact line writes this way. */
function isPostalAddress(text: string): boolean {
  const match = /^(?:\d+[\p{L}\d .#'-]*,\s*)?(?:[\p{L}\d .#'-]+,\s*)?\p{L}[\p{L} .'-]+,?\s+([A-Z]{2})(\s+\d{5}(?:-\d{4})?)?$/u.exec(text);
  return !!match && US_REGIONS.has(match[1]!) && (/^\d+\s.*,/.test(text) || !!match[2]);
}

/** "Dayton OH" or "Dayton Ohio". The words alone could be a name or a title, so only for a line among contact data. */
export function isCityState(text: string): boolean {
  const match = /^((?:\p{Lu}[\p{L}.'-]*\s+){1,3})(\p{Lu}[\p{L} ]+)$/u.exec(text);
  if (!match || roleScore(text)) return false;
  const words = text.split(/\s+/);
  return [1, 2].some(size => words.length > size && words.length - size <= 3 &&
    (size === 1 && US_REGIONS.has(words.at(-1)!) || US_STATE_NAMES.has(words.slice(-size).join(" ").toLowerCase())));
}

/** "columbus, oh" or "columbus oh 43004" from someone who types in lowercase. Only for a line among contact data. */
function isLowercasePlace(text: string): boolean {
  const match = /^(\p{Ll}[\p{Ll}.' -]{1,40}?)(,\s*|\s+)([a-z]{2})(\s+\d{5}(?:-\d{4})?)?$/u.exec(text);
  return !!match && US_REGIONS.has(match[3]!.toUpperCase()) && (match[2]!.startsWith(",") || !!match[4]) && wordCount(match[1]!) <= 3 && !roleScore(text);
}

/** "jo@site.dev - 555-010-2030 - Dayton, OH": a spaced hyphen separates fields when they are contact data. */
function splitDashedContact(text: string): string {
  const parts = text.split(/\s+-{1,2}\s+/);
  if (parts.length < 2) return text;
  const isContact = (part: string) => EMAIL_RE.exec(part)?.[0] === part || findPhone(part) === part || LABELED_RE.test(part) ||
    isLocationLike(part) || isPostalAddress(part) || /^(?:https?:\/\/|www\.)\S+$|^[\w-]+(?:\.[\w-]+)+(?:\/\S*)?$/i.test(part);
  return parts.filter(isContact).length >= 2 ? parts.join(" | ") : text;
}

function linkForChunk(chunk: string, links: readonly InlineLink[]): InlineLink | null {
  const lower = chunk.toLowerCase();
  return (
    links.find((link) => link.label.toLowerCase() === lower) ??
    links.find((link) => lower.includes(link.url.toLowerCase().replace(/^https?:\/\//, "").replace(/^mailto:/, ""))) ??
    null
  );
}

/**
 * Walks header / contact lines chunk by chunk ("maya@site.dev | (555) 010-2030 | Berlin, Germany | github.com/maya"),
 * collecting contact data and returning everything else as leftovers for name / headline / summary detection.
 */
export function scanContactLines(lines: readonly SourceLine[], seed: ContactInfo = emptyContact()): ContactScan {
  const contact: ContactInfo = { ...seed, profiles: [...seed.profiles] };
  const leftovers: ContactScan["leftovers"] = [];
  let labeledName: string | null = null;
  let labeledHeadline: string | null = null;
  let availability: string | null = null;

  const addUrl = (url: string) => {
    if (/^mailto:/i.test(url)) {
      contact.email ??= url.replace(/^mailto:/i, "");
      return;
    }
    if (/^tel:/i.test(url)) {
      contact.phone ??= url.replace(/^tel:/i, "");
      return;
    }
    const profile = classifyUrl(url);
    if (profile.network === "website") contact.website ??= profile.url;
    else contact.profiles.push(profile);
  };

  const content = lines.filter(line => line.kind !== "blank" && line.kind !== "rule");
  const hasContactData = (line: SourceLine | undefined) => !!line && (EMAIL_RE.test(line.text) || findPhone(line.text) !== null);
  for (const [position, line] of content.entries()) {
    const contactEvidence = hasContactData(line);
    // The name comes first, and "Dana Whitlock MD" is not a place.
    const amongContact = content.slice(0, position).some(above => !hasContactData(above)) &&
      (contactEvidence || hasContactData(content[position - 1]) || hasContactData(content[position + 1]));
    // Tokenization collapses tab/column whitespace; use raw text only on
    // contact-evidenced header lines, preserving commas inside City, Region.
    // PDF text extraction sometimes represents visually separated columns
    // with only two spaces. Accept those as separators only when the complete
    // line consists of independently recognizable contact fields.
    const tightParts = line.raw.trim().split(/[ \t]{2,}/).map(part => stripInlineMarkdown(part).text);
    const tightContact = tightParts.length >= 2 && tightParts.some(part => EMAIL_RE.exec(part)?.[0] === part) &&
      tightParts.some(part => findPhone(part) === part) &&
      tightParts.every(part => EMAIL_RE.exec(part)?.[0] === part || findPhone(part) === part || isLocationLike(part) ||
        /^(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s|]+$/i.test(part));
    const rawColumns = tightContact ? tightParts.join(" | ") : contactEvidence && /\S[ \t]{3,}\S/.test(line.raw)
      ? line.raw.trim().split(/[ \t]{3,}/).map(part => stripInlineMarkdown(part).text).join(" | ") : line.text;
    // A spaced slash divides fields, except inside "614 / 555-0133".
    const contactSeparated = contactEvidence
      ? rawColumns.replace(/\s*;\s*|(?<!\(?\d{3}\)?(?:\s*\/\s*\d{3})?)\s+\/\s+|\s+\/\s+(?!\s*\d)|,\s*(?=(?:\+?\d|\()|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi, " | ")
      : rawColumns;
    const chunks = (contactEvidence ? splitDashedContact(contactSeparated) : contactSeparated).split(CHUNK_SPLIT).map((chunk) => stripLeadingSymbols(chunk)).filter(Boolean);
    const rest: string[] = [];

    for (const rawChunk of chunks) {
      const chunk = rawChunk.trim();
      const labeled = LABELED_RE.exec(chunk);
      if (labeled) {
        const label = (labeled[1] ?? "").toLowerCase();
        const value = (labeled[2] ?? "").trim();
        if (/^(e-?mail|mail)$/.test(label)) contact.email ??= EMAIL_RE.exec(value)?.[0] ?? value;
        else if (/^(phone|tel|telephone|mobile|cell)$/.test(label)) {
          // A second field can follow in the same column.
          const email = EMAIL_RE.exec(value)?.[0];
          contact.phone ??= email ? findPhone(value) ?? value : value;
          if (email) contact.email ??= email;
        }
        else if (/^(location|address|based in|city)$/.test(label)) contact.location ??= value;
        else if (/^(website|web|site|homepage|portfolio|blog)$/.test(label)) {
          const link = linkForChunk(value, line.links);
          contact.website ??= normalizeUrl(link?.url ?? value);
        } else if (/^(name|full name)$/.test(label)) labeledName ??= value;
        else if (/^(title|role|headline|position)$/.test(label)) labeledHeadline ??= value;
        else if (label === "availability") availability ??= value;
        else {
          const link = linkForChunk(value, line.links);
          const profile = link ? classifyUrl(link.url) : profileFromLabel(label, value);
          if (profile) contact.profiles.push(profile);
        }
        continue;
      }

      const basedIn = /^based in\s+(.+)$/i.exec(chunk);
      if (basedIn) {
        contact.location ??= trimDecorations(basedIn[1] ?? "");
        continue;
      }

      const email = EMAIL_RE.exec(chunk);
      if (email) {
        contact.email ??= email[0];
        const remainder = chunk.replace(email[0], "").replace(/^(?:email|e-mail|mail)\b\s*(?:me)?\s*(?:at)?/i, "").trim();
        if (remainder.length > 2 && !/^[\s:()<>[\]-]+$/.test(remainder)) rest.push(remainder);
        continue;
      }

      const link = linkForChunk(chunk, line.links);
      if (link) {
        addUrl(link.url);
        continue;
      }

      if (isPostalAddress(chunk) || (amongContact || contactEvidence && rawChunk !== chunks[0]) && (isCityState(chunk) || isLowercasePlace(chunk))) {
        contact.location ??= chunk;
        continue;
      }

      const phone = findPhone(chunk);
      if (phone && chunk.replace(phone, "").replace(/[^\p{L}]/gu, "").length <= 6) {
        contact.phone ??= phone;
        continue;
      }

      // A decorated personal name can end in PE (also a region code).
      const credentialName = /,\s*(?:Ph\.D\.|M\.D\.|M\.Ed\.|CPhT|CPA|RN|BSN|MSN|PE|Jr\.|Sr\.)(?:\s*,|$)/i.test(chunk);
      if (!credentialName && isLocationLike(chunk)) {
        contact.location ??= chunk.replace(/^location\s*/i, "").trim();
        continue;
      }

      if (AVAILABILITY_RE.test(chunk) && wordCount(chunk) <= 18) {
        availability ??= chunk.replace(/[.!]$/, "");
        continue;
      }

      rest.push(chunk);
    }

    // Links the chunk walk did not consume (e.g. a link in the middle of a sentence).
    for (const link of line.links) {
      const url = link.url.toLowerCase();
      const known =
        contact.website?.toLowerCase().includes(url.replace(/^https?:\/\//, "")) ||
        contact.profiles.some((profile) => profile.url.toLowerCase().includes(url.replace(/^https?:\/\//, "")));
      if (!known && rest.some((chunk) => chunk.toLowerCase().includes(url.replace(/^https?:\/\//, "")))) addUrl(link.url);
    }

    if (rest.length) leftovers.push({ line, chunks: rest });
  }

  contact.profiles = uniqueBy(contact.profiles, (profile) => profile.url.toLowerCase().replace(/\/$/, ""));
  return { contact, leftovers, labeledName, labeledHeadline, availability };
}

export function mergeContact(primary: ContactInfo, secondary: ContactInfo): ContactInfo {
  return {
    email: primary.email ?? secondary.email,
    phone: primary.phone ?? secondary.phone,
    location: primary.location ?? secondary.location,
    website: primary.website ?? secondary.website,
    profiles: uniqueBy([...primary.profiles, ...secondary.profiles], (profile) => profile.url.toLowerCase().replace(/\/$/, "")),
  };
}
