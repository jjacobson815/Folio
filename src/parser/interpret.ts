import { isCityState, isEmployerLocationLike, isLocationLike, isPlaceBelowStreet, isStreetAddress, peelStreetAddress, US_STATE_NAMES } from "./contact";
import { columnText as datedColumns, findDateRange, removeDateText, splitNoDatesNote, wholePeriod, type DateMatch } from "./dates";
import { datedColumn, datedRoleColumn, describesWork, explodeBulletEntries, groupEntries, isProse, LINK_LINE_RE, META_LINE_RE, sectionItems, type EntryLine, type RawEntry } from "./entries";
import { isProviderAndCourse } from "./headings";
import { isLanguageLevel, languagePieces, namesSpokenLanguage, spokenLanguageIn, splitLeadingLevel } from "./languages";
import { decideJobPatterns, isJobPhrase, readHeaderSlots, type JobHeader } from "./job-pattern";
import { isContentLine, isShortCredentialCode, isKnownShortCredentialCode, isDecoratedCredentialCode, type SourceLine } from "./lines";
import { COMPANY_HINTS, companyScore, employmentTypeOf, looksLikeOrganization, peelQualifier, splitParts } from "./organizations";
import { endsLikeTitle, hasRoleEnding, isWholeKnownRole, roleScore } from "./roles";
import type { RawSection } from "./segment";
import { isPortfolioExtraSectionTitle } from "./sections";
import { canonicalizeSkill, detectTechnologies, groupByCategory, lookupTech, techRatio } from "./taxonomy";
import {
  collapseWhitespace,
  hostOf,
  isAllCaps,
  normalizeUrl,
  prettyUrl,
  smartCase,
  splitList,
  stripInlineMarkdown,
  toParagraphs,
  trimDecorations,
  uniqueBy,
  wordCount,
  type InlineLink,
} from "./text";
import type {
  Award,
  Certification,
  DateRange,
  DateValue,
  Education,
  EmploymentType,
  Project,
  ProjectLink,
  SkillGroup,
  SpokenLanguage,
  WorkExperience,
} from "./types";

type Draft<T> = Omit<T, "id">;

/** "Employer, City, ST" or "Employer, City, State name". */
const EMPLOYER_CITY_REGION = /^(.+?),\s*([^,]+,\s*([^,]+))$/;

function allLinks(entry: RawEntry): InlineLink[] {
  return [...entry.header, ...entry.body, ...entry.bullets].flatMap((line) => line.links);
}

/** Link labels that only describe the link ("Source", "Live demo") and add nothing to the surrounding text. */
const GENERIC_LINK_LABEL = /^(?:source(?: code)?|code|repo(?:sitory)?|github|gitlab|demo|live(?: demo| site)?|website|site|link|app|docs|documentation|npm|paper|video|slides|case study|read more|try it|visit)$/i;

function removeLinkText(text: string, links: readonly InlineLink[]): string {
  let result = text;
  for (const link of links) {
    if (link.label === link.url || /^(?:https?:\/\/|www\.)/i.test(link.label) || link.label.includes(".") || GENERIC_LINK_LABEL.test(link.label.trim())) {
      result = result.replace(link.label, " ");
    }
    result = result.replace(link.url, " ");
  }
  return trimDecorations(collapseWhitespace(result.replace(/(?:\s*[·•|]\s*){2,}/g, " · ")));
}

/** Splits "Acme Corp, Toronto, ON" or "Acme, Remote" into the organisation and its location. */
function peelLocationSuffix(part: string): { value: string; location: string | null } {
  const two = /^(.*?),\s*([^,]+,\s*[^,]+)$/.exec(part);
  if (two && (two[1] ?? "").trim() && isEmployerLocationLike(two[2] ?? "")) return { value: (two[1] ?? "").trim(), location: (two[2] ?? "").trim() };
  const one = /^(.*?),\s*([^,]+)$/.exec(part);
  if (one && (one[1] ?? "").trim() && (isLocationLike(one[2] ?? "") || /\s[A-Z]{2}(?:\s+\d{5})?$/.test(one[2]!) && isCityState(one[2]!.replace(/\s+\d{5}$/, "")))) return { value: (one[1] ?? "").trim(), location: (one[2] ?? "").trim() };
  return { value: part, location: null };
}

// A trailing LinkedIn duration is metadata only when the preceding text is a
// complete date range. Do not strip durations from ordinary role/company names.
const LINKEDIN_DURATION = /\s+·\s+((?:\d+\s+(?:yrs?|years?)(?:\s+\d+\s+(?:mos?|months?))?|\d+\s+(?:mos?|months?)))$/i;
function withoutLinkedInDuration(text: string): string | null {
  const duration = LINKEDIN_DURATION.exec(text) ??
    /\s+\((?:\d+\s+(?:yrs?|years?)(?:\s+\d+\s+(?:mos?|months?))?|\d+\s+(?:mos?|months?))\)$/.exec(text);
  if (!duration) return null;
  const prefix = text.slice(0, duration.index).trim();
  const found = findDateRange(prefix);
  return found?.range.start && found.range.end && found.index === 0 &&
    found.text.length === prefix.length ? prefix : null;
}

/** Pulls the first date range out of an entry's header lines and returns the remaining header text. */
function extractPeriod(lines: readonly EntryLine[], preserveColumns = false): { period: DateRange | null; texts: string[]; match: DateMatch | null } {
  let period: DateRange | null = null;
  let firstMatch: DateMatch | null = null;
  const texts: string[] = [];
  for (const line of lines) {
    const columnText = preserveColumns && line.raw && /\S[ \t]{3,}\S/.test(line.raw) && !line.links.length
      ? stripInlineMarkdown(line.raw.trim().replace(/[ \t]{3,}/g, " | ")).text : preserveColumns ? datedColumns(line) : line.text;
    let working = removeLinkText(columnText, line.links);
    // The note stays in the place of the dates it explains.
    const noted: { text: string; note: string } | null = preserveColumns && !period ? splitNoDatesNote(working) : null;
    if (noted) {
      working = noted.text;
      const value: DateValue = { raw: noted.note, year: null, month: null, isPresent: false };
      if (!lines.some(other => findDateRange(other.text))) period = { start: value, end: value };
    }
    if (preserveColumns) working = withoutLinkedInDuration(working) ?? working;
    if (!period) {
      const found = findDateRange(working);
      if (found) {
        period = found.range;
        firstMatch = found;
        working = removeDateText(working, found);
      }
    }
    if (working.trim()) texts.push(working);
  }
  return { period, texts, match: firstMatch };
}

function explicitTechnologies(lines: readonly EntryLine[]): string[] {
  const techs: string[] = [];
  for (const line of lines) {
    const match = META_LINE_RE.exec(line.text);
    if (match) techs.push(...splitList(match[2] ?? "").map(canonicalizeSkill));
  }
  return uniqueBy(techs, (tech) => tech.toLowerCase());
}

/** Prefer a unique whole recognized title over loose matches inside employers.
 * A second plausible compound title remains ambiguous: preserve old scoring.
 */
function uniqueWholeRole(parts: readonly string[]): number | null {
  const exact = parts.map((part, index) => isWholeKnownRole(part) ? index : -1).filter(index => index >= 0);
  if (exact.length !== 1) return null;
  const index = exact[0]!;
  const competitor = parts.some((part, i) => i !== index && hasRoleEnding(part) && !looksLikeOrganization(part));
  return competitor ? null : index;
}

function assignRoleAndCompany(parts: string[], datedComma: boolean): { role: string; company: string; unused?: string[] } {
  if (parts.length === 0) return { role: "", company: "" };
  if (parts.length === 1) {
    const only = parts[0] ?? "";
    const comma = /^(.+?),\s+(.+)$/.exec(only);
    if (comma && !/^(inc|llc|ltd|corp|gmbh|co)\.?$/i.test((comma[2] ?? "").trim())) {
      const left = (comma[1] ?? "").trim();
      const right = (comma[2] ?? "").trim();
      const whole = !right.includes(",") && roleScore(left) > 0 && roleScore(right) > 0
        ? uniqueWholeRole([left, right]) : null;
      if (whole !== null) return whole === 0 ? { role: left, company: right } : { role: right, company: left };
      // A two-part header whose date was on this same line is commonly "Title, Employer".
      // Keep company-first, suffix and location forms intact, and do not guess multi-comma entries.
      if (datedComma && !right.includes(",") && roleScore(left) > 0 && roleScore(right) > 0) {
        // A company word can also occur within a title (e.g. Software Engineer).
        // Use an explicit business name or trailing company noun to break role-score ties.
        const companyEnding = /\b(?:inc|llc|ltd|corp|corporation|company|systems|solutions|group|technologies)\.?$/i;
        if (companyEnding.test(left) && !companyEnding.test(right)) return { role: right, company: left };
        if (companyEnding.test(right) && !companyEnding.test(left)) return { role: left, company: right };
      }
      if (datedComma && !right.includes(",") && !COMPANY_HINTS.test(left) &&
          !isLocationLike(right) && (roleScore(left) > 0 || roleScore(right) === 0 || COMPANY_HINTS.test(right))) {
        return { role: left, company: right };
      }
      if (roleScore(left) > roleScore(right)) return { role: left, company: right };
      if (roleScore(right) > roleScore(left)) return { role: right, company: left };
    }
    return roleScore(only) > 0 ? { role: only, company: "" } : { role: "", company: only };
  }

  const scored = parts.map((part, index) => ({ part, index, role: roleScore(part), company: companyScore(part) }));
  const whole = uniqueWholeRole(parts);
  const roleCandidate = whole !== null ? scored[whole] :
    [...scored].filter((entry) => entry.role > 0).sort((a, b) => b.role - a.role || a.index - b.index)[0];
  if (roleCandidate) {
    const others = scored.filter((entry) => entry.index !== roleCandidate.index);
    const companyCandidate = others.toSorted((a, b) => b.company - a.company || a.index - b.index)[0];
    return { role: roleCandidate.part, company: companyCandidate?.part ?? "",
      unused: scored.filter(entry => entry !== roleCandidate && entry !== companyCandidate).map(entry => entry.part) };
  }
  const companyCandidate = scored.toSorted((a, b) => b.company - a.company || a.index - b.index)[0];
  if (companyCandidate && companyCandidate.company > 0) {
    const role = scored.find((entry) => entry.index !== companyCandidate.index);
    return { role: role?.part ?? "", company: companyCandidate.part,
      unused: scored.filter(entry => entry !== role && entry !== companyCandidate).map(entry => entry.part) };
  }
  return { role: parts[0] ?? "", company: parts[1] ?? "", unused: parts.slice(2) };
}

/** One header line's parts. Specializations stay inside pipe-delimited titles, but a
 * location, or an employer beside a title, after a dash on either side is separated. */
function headerParts(text: string): string[] {
  const pipeParts = text.includes("|") ? text.split(/\s*\|\s*/).map(trimDecorations).filter(Boolean) : null;
  if (!pipeParts || pipeParts.length < 2) return splitParts(text);
  return pipeParts.flatMap(value => {
    const dash = /^(.*?)\s+[-–—]\s+(.+)$/.exec(value);
    return dash && (isLocationLike(dash[2] ?? "") ||
      (roleScore(dash[1]!) > 0 && looksLikeOrganization(dash[2]!)) ||
      (looksLikeOrganization(dash[1]!) && roleScore(dash[2]!) > 0))
      ? [dash[1]!, dash[2]!] : [value];
  });
}

/** Everything a job's header lines say, before its body and bullets are added. */
export type JobReading = Pick<WorkExperience, "role" | "company" | "location" | "employmentType" | "period"> & { unused: string[] };

/** Reads one job's header on its own. `applyJobPatterns` then checks it against the rest of the section. */
function readJobHeader(entry: RawEntry, period: DateRange | null,
  headers: readonly (readonly string[])[]): JobReading {
  let role = "";
  let company = entry.groupedEmployer?.company ?? "";
  let location: string | null = entry.groupedEmployer?.location ?? null;
  let employmentType: EmploymentType | null = entry.groupedEmployer ? employmentTypeOf(entry.groupedEmployer.employmentType) : null;
  const parts = headers.flat();

  // A common résumé header writes organization, city, region, then title;
  // pipe layouts sometimes place organization on its own side of the pipe.
  // Require a validated explicit region and independently recognized title.
  // Do not split arbitrary comma-containing business names.
  const expanded = parts.flatMap(part => {
    const pieces = part.split(/\s*,\s*/).map(value => value.trim());
    const separateEmployer = pieces.length === 3 && parts.some(other => other !== part &&
      !isLocationLike(other) && !employmentTypeOf(other));
    if (pieces.length !== 4 && !separateEmployer) return [part];
    const offset = pieces.length === 4 ? 1 : 0;
    const city = pieces[offset]!, region = pieces[offset + 1]!, title = pieces[offset + 2]!;
    const place = city + ", " + region;
    if (!city || !title || !(/^[A-Z]{2}$/.test(region) || US_STATE_NAMES.has(region.toLowerCase())) ||
        !isEmployerLocationLike(place) || (!isWholeKnownRole(title) && !hasRoleEnding(title)) ||
        looksLikeOrganization(title)) return [part];
    const employer = offset ? pieces[0]! : null;
    if (offset && !employer) return [part];
    return employer ? [employer, place, title] : [place, title];
  });
  parts.splice(0, parts.length, ...expanded);

  const remaining: string[] = [];
  for (const part of parts) {
    const type = employmentTypeOf(part);
    if (type) {
      employmentType ??= type;
      continue;
    }
    if (!location && isStreetAddress(part)) {
      location = part;
      continue;
    }
    if (location && isPlaceBelowStreet(location, part)) {
      location = `${location}, ${part}`;
      continue;
    }
    const address = location ? null : peelStreetAddress(part);
    if (address && !isStreetAddress(address.value)) {
      location = address.location;
      remaining.push(address.value);
      continue;
    }
    // A separate title line followed by "Employer, City, ST" is not a three-part
    // location. Peel the city/region suffix before the whole-line location heuristic.
    const employerLocation: RegExpExecArray | null = !location ? EMPLOYER_CITY_REGION.exec(part) : null;
    const region = employerLocation?.[3]?.trim() ?? "";
    if (employerLocation && (/^[A-Z]{2}$/.test(region) || US_STATE_NAMES.has(region.toLowerCase())) && !/^[A-Z]{2},/.test(employerLocation[2] ?? "") && isLocationLike(employerLocation[2] ?? "")) {
      location = employerLocation[2]!.trim();
      remaining.push(employerLocation[1]!.trim());
      continue;
    }
    // A single comma before a known location can be an employer's suffix
    // when the other header identifies a role. Do not swallow the organisation
    // merely because its trailing state/city is recognized.
    const oneSuffix: RegExpExecArray | null = !location && parts.length === 2 && parts.some(other => other !== part && roleScore(other) > 0)
      ? /^(.+?),\s*([^,]+)$/.exec(part) : null;
    if (oneSuffix && isLocationLike(oneSuffix[2]!) && !isLocationLike(oneSuffix[1]!) &&
        !roleScore(oneSuffix[1]!) &&
        (COMPANY_HINTS.test(oneSuffix[1]!) || /\b(?:school|clinic|diner|foods|dental|robotics|church|store|cent(?:er|re)|association|services?)\b/i.test(oneSuffix[1]!))) {
      remaining.push(oneSuffix[1]!.trim());
      location = oneSuffix[2]!.trim();
      continue;
    }
    if (!location && isLocationLike(part)) {
      location = part;
      continue;
    }
    const peeled = peelQualifier(part);
    location ??= peeled.location;
    employmentType ??= peeled.type;
    const suffix: ReturnType<typeof peelLocationSuffix> = location ? { value: peeled.value, location: null } : peelLocationSuffix(peeled.value);
    location ??= suffix.location;
    remaining.push(suffix.value);
  }

  // "Cook at Riverside Diner" names both, even when other header lines follow it.
  // A later line counts only when it repeats an employer that already has a line of its own.
  const namedAt = remaining.length > 1
    ? remaining.map((part) => /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(part))
      .find((match, index) => match && (index === 0 || remaining.includes(match[2]!.trim()))) ?? null
    : null;
  if (namedAt && roleScore(namedAt[1]!) > 0) {
    role = trimDecorations(namedAt[1]!);
    const peeled = peelQualifier(trimDecorations(namedAt[2]!));
    company = peeled.value;
    location ??= peeled.location;
    employmentType ??= peeled.type;
  }

  // A compound title is opaque when another header already supplies the
  // employer. Only use the ambiguous separators for an otherwise single
  // header, after removing dates, locations and employment qualifiers.
  if (!company && remaining.length === 1) {
    const part = remaining[0]!;
    const strongAt = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(part);
    const explicit = /^(.+?)(?:\s+with\s+|\s+\/\s+|:\s+)(.+)$/i.exec(part);
    const parenthetical = /^(.+?)\s+\(([^()]+)\)$/.exec(part);
    const candidate = strongAt ?? explicit ?? parenthetical;
    if (candidate && roleScore(candidate[1]!) > 0) {
      const right = candidate[2]!;
      if (strongAt || (!roleScore(right) && !isLocationLike(right) && !employmentTypeOf(right) &&
          looksLikeOrganization(right))) {
        role = trimDecorations(candidate[1]!);
        const peeled = peelQualifier(trimDecorations(right));
        company = peeled.value;
        location ??= peeled.location;
        employmentType ??= peeled.type;
      }
    }
  }

  // "Self-employed - lawn care": nobody else employed them, so what is left is the work.
  if (!role && !company && remaining.length === 1 && employmentType === "Freelance" && !remaining[0]!.includes(",")) role = remaining.pop()!;

  let unusedHeader: string[] = [];
  if (!role && !company) {
    // Only a header with one part left can be "Title, Employer" with its date alongside.
    const datedComma = remaining.length === 1 && entry.header.some(line => {
      const noted = splitNoDatesNote(line.text) ??
        // The dates have the next line to themselves.
        (entry.header.length === 2 && !findDateRange(line.text) ? { text: line.text } : null);
      if (noted !== null) return /^[^,]+,\s*[^,]+$/.test(noted.text);
      const found = findDateRange(line.text);
      if (!found) return false;
      const withoutDate = trimDecorations(removeDateText(line.text, found));
      return /^[^,]+,\s*[^,]+$/.test(withoutDate);
    });
    const assigned = assignRoleAndCompany(remaining, datedComma);
    role = assigned.role;
    company = assigned.company;
    unusedHeader = assigned.unused ?? [];
  } else if (!company && remaining.length) {
    company = remaining[0] ?? "";
    unusedHeader = remaining.slice(1);
  } else if (!role && remaining.length) {
    role = remaining[0] ?? "";
    unusedHeader = remaining.slice(1);
  } else if (remaining.length > 1) {
    unusedHeader = remaining.filter(part => part !== namedAt?.[0] && part !== role && part !== company);
  }
  // Header splitting may yield extra pieces even on one physical line.
  // Once title, employer, date and other metadata have been assigned, keep
  // unassigned source text as narrative instead of silently discarding it.
  unusedHeader = unusedHeader.filter(part => part !== role && part !== company);
  return { role: trimDecorations(role), company: trimDecorations(company), location, employmentType, period, unused: unusedHeader };
}

const FIELD_LABEL = /^(?:(job title|title|position|role)|(company(?: name)?|employer|organi[sz]ation)|(dates?(?: (?:employed|of employment|worked))?|employed|period|location|place|city))\s*:\s*(\S.*)$/i;

/** "Job title: Trimmer" / "Company: Bixby Packing" on separate lines, without their labels and with the title first. */
function labelledFields(header: readonly EntryLine[]): { header: EntryLine[] } | null {
  const fields = header.map(line => FIELD_LABEL.exec(line.text));
  if (!fields.some(field => field?.[1]) || !fields.some(field => field?.[2])) return null;
  const plain = header.map((line, i) => fields[i] ? { ...line, text: fields[i]![4]!, raw: fields[i]![4]! } : line);
  return { header: plain.toSorted((a, b) => rank(a) - rank(b)) };
  function rank(line: EntryLine) {
    const field = fields[plain.indexOf(line)];
    return field?.[1] ? 0 : field?.[2] ? 1 : 2;
  }
}

/** "Library Page, Ashgrove Library" beside "Library Page": the title is written twice, and the employer once. */
function dropRepeatedTitle(lines: string[][]): void {
  const all = lines.flat();
  for (const line of lines) for (const [at, part] of line.entries()) {
    const title = all.find(other => other !== part && part.toLowerCase().startsWith(other.toLowerCase() + ", "));
    if (title && !isLocationLike(part) && !isLocationLike(title)) line[at] = part.slice(title.length + 1).trim();
  }
}

/** "Snowmaker (moved up to Slope Lead)": what became of the job, which is no part of its title. "(Night Shift)" is. */
export const MOVE_NOTE = /\s*\(((?:later\s+|since\s+)?(?:moved\s+(?:up|over|on)|promoted|advanced|transferred)\b[^()]*)\)/i;

/** `notes` are remarks taken out of the header, which the job keeps as text. */
function readHeaderOnly(entry: RawEntry): { reading: JobReading; parts: string[][]; notes: string[] } {
  const labels = labelledFields(entry.header);
  const extracted = extractPeriod(labels?.header ?? entry.header, true);
  const notes: string[] = [];
  extracted.texts = extracted.texts.map(text => {
    const note = MOVE_NOTE.exec(text);
    if (note) notes.push(note[1]!);
    return note ? text.replace(note[0], "") : text;
  }).filter(text => text.trim());
  // "Bixby Packing: Trimmer" on a line of its own; "Project Manager: Payments" is one title.
  const colon = extracted.texts.length === 1 ? /^([^:|]{2,60}):\s+([^:|]+)$/.exec(extracted.texts[0]!) : null;
  const parts = colon && !roleScore(colon[1]!) && !/\s[-–—]\s/.test(colon[0]) ? [colon.slice(1).map(trimDecorations)] : extracted.texts.map(headerParts);
  dropRepeatedTitle(parts);
  const reading = readJobHeader(entry, extracted.period && wholePeriod(extracted.period), parts);
  return { reading: { ...reading, unused: [...reading.unused, ...notes] }, parts, notes };
}

export function interpretExperience(entry: RawEntry): Draft<WorkExperience> {
  const { unused, ...header } = entry.reading ?? readHeaderOnly(entry).reading;
  const narrative = entry.body.filter((line) => !META_LINE_RE.test(line.text) && !LINK_LINE_RE.test(line.text));
  const highlights = entry.bullets.filter((line) => !META_LINE_RE.test(line.text)).map((line) => line.text);
  const explicit = explicitTechnologies([...entry.body, ...entry.bullets]);
  const narrativeText = [...unused, ...narrative.map(line => line.text)];
  const summary = narrativeText.length ? toParagraphs(narrativeText).join(" ") : null;
  const technologies = explicit.length ? explicit : detectTechnologies([summary ?? "", ...highlights].join("\n"), 8);
  const headerLink = entry.header.flatMap((line) => line.links).find((link) => !/^mailto:/i.test(link.url));

  return {
    ...header,
    url: headerLink ? normalizeUrl(headerLink.url) : null,
    summary,
    highlights,
    technologies,
  };
}

function classifyProjectLink(link: InlineLink): ProjectLink {
  const url = normalizeUrl(link.url);
  const host = hostOf(url);
  if (/(^|\.)(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org|sr\.ht)$/.test(host)) {
    return { kind: "repo", label: "Source", url };
  }
  const label = link.label && link.label !== link.url ? link.label : "";
  if (/demo|live|try|play/i.test(label)) return { kind: "live", label: "Live demo", url };
  if (/site|app|website|visit/i.test(label)) return { kind: "live", label: "Visit site", url };
  return { kind: "link", label: label && !label.includes(".") ? label : prettyUrl(url), url };
}

const NAME_DESCRIPTION_RE = /^(.{2,60}?)\s*(?::|—|–|\s-\s|\|)\s*(.{3,})$/;

export function interpretProject(entry: RawEntry): Draft<Project> {
  const { period, texts } = extractPeriod(entry.header);
  const [first = "", ...otherHeaders] = texts;
  let name = first;
  const description: string[] = [];
  let role: string | null = null;
  const technologies: string[] = [...explicitTechnologies([...entry.header, ...entry.body, ...entry.bullets])];

  const split = NAME_DESCRIPTION_RE.exec(first);
  if (split && wordCount(split[1] ?? "") <= 7) {
    name = split[1] ?? first;
    description.push((split[2] ?? "").trim());
  }

  // "Nebula (React, WebRTC)" → tech list in parentheses.
  const parenthetical = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(name);
  if (parenthetical) {
    const items = splitList(parenthetical[2] ?? "");
    if (items.length && techRatio(items) >= 0.5) {
      technologies.push(...items.map(canonicalizeSkill));
      name = parenthetical[1] ?? name;
    }
  }

  for (const text of otherHeaders) {
    const roleMatch = /^(?:role|position)\s*[:\-–—]\s*(.+)$/i.exec(text);
    if (roleMatch) {
      role = trimDecorations(roleMatch[1] ?? "");
      continue;
    }
    if (META_LINE_RE.test(text) || LINK_LINE_RE.test(text)) continue;
    const items = splitList(text);
    if (items.length >= 2 && techRatio(items) >= 0.5) {
      technologies.push(...items.map(canonicalizeSkill));
      continue;
    }
    description.push(text);
  }

  for (const line of entry.body) {
    if (META_LINE_RE.test(line.text) || LINK_LINE_RE.test(line.text)) continue;
    const cleaned = removeLinkText(line.text, line.links);
    if (cleaned) description.push(cleaned);
  }

  const highlights = entry.bullets.filter((line) => !META_LINE_RE.test(line.text)).map((line) => removeLinkText(line.text, line.links) || line.text);
  const descriptionText = description.length ? collapseWhitespace(description.join(" ")) : null;
  const detected = technologies.length ? [] : detectTechnologies([name, descriptionText ?? "", ...highlights].join("\n"), 6);
  const links = uniqueBy(allLinks(entry).filter((link) => !/^mailto:/i.test(link.url)).map(classifyProjectLink), (link) => link.url.toLowerCase());

  return {
    name: trimDecorations(name) || "Untitled project",
    role,
    description: descriptionText,
    highlights,
    technologies: uniqueBy([...technologies, ...detected], (tech) => tech.toLowerCase()),
    links,
    period,
  };
}

const DEGREE_RE =
  /(?<![A-Za-z])(?:ph\.?\s?d\.?|doctor(?:ate)?(?:\s+of\s+[a-z]+)?|master(?:'s)?(?:\s+of\s+(?:business\s+)?[a-z]+)?|bachelor(?:'s)?(?:\s+of\s+[a-z]+(?:\s+arts)?)?|associate(?:'s)?(?:\s+(?:of|in)\s+[a-z]+)?|a\.\s?(?:a\.(?:\s?[sbt]\.)?|s\.|d\.\s?n\.)|m\.?b\.?a\.?|b\.?\s?sc\.?|m\.?\s?sc\.?|b\.?\s?eng\.?|m\.?\s?eng\.?|b\.?\s?tech\.?|m\.?\s?tech\.?|b\.?\s?[as]\.|m\.?\s?[as]\.|b\.?f\.?a\.?|m\.?f\.?a\.?|b\.?b\.?a\.?|m\.?ed\.|j\.?d\.?|ll\.?[bm]\.?|high school diploma|diploma|certificate|ged|bootcamp|nanodegree)(?![A-Za-z])/i;
/** Bare abbreviations are matched case-sensitively so words like "be" or "me" never count as degrees. */
const DEGREE_ABBREVIATION_RE = /(?<![A-Za-z])(?:BS|BA|MS|MA|BE|ME|BSc|MSc|BEng|MEng|MBA|PhD|BFA|MFA|BBA|BSN|ADN|MSN|DNP|AA|AAS|AAB|DPT|MOT|MSW|BSEd|BM|MLIS)(?![A-Za-z])/;

export function isDegree(text: string): boolean {
  return DEGREE_RE.test(text) || DEGREE_ABBREVIATION_RE.test(text);
}

function degreeMatch(text: string): RegExpExecArray | null {
  return DEGREE_RE.exec(text) ?? DEGREE_ABBREVIATION_RE.exec(text);
}
const INSTITUTION_RE =
  /\b(universit(?:y|ies|é|ät|at|ad|à|y college)|college|institute|institut|school|academy|polytechnic|conservatory|seminary|bootcamp|école|ecole|hochschule|campus|coursera|udacity|recurse center|general assembly|hack reactor|app academy|(?:career|training|education|technology) cent(?:er|re)|JATC)\b/i;
const INSTITUTION_ACRONYM_RE = /\b(MIT|UCLA|UCSD|UCSB|UC Berkeley|UC Davis|NYU|CMU|ETH Zürich|ETH Zurich|ETH|EPFL|IIT\s?\w*|KTH|TU \w+|LSE|UBC|NUS|NTU|KAIST|UNSW|UW)\b/;
const GPA_RE = /\b(?:GPA|grade|cgpa)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?(?:\s*\/\s*[0-9]+(?:\.[0-9]+)?)?)/i;

export function looksLikeInstitution(text: string): boolean {
  return INSTITUTION_RE.test(text) || INSTITUTION_ACRONYM_RE.test(text);
}

function splitDegree(value: string): { degree: string; field: string | null } {
  const inMatch = /^(.*?)(?:\s+in\s+|,\s+)(.+)$/i.exec(value);
  if (inMatch && isDegree(inMatch[1] ?? "")) return { degree: (inMatch[1] ?? "").trim(), field: trimDecorations(inMatch[2] ?? "") || null };
  const found = degreeMatch(value);
  if (found && found.index === 0) {
    const rest = trimDecorations(value.slice(found[0].length));
    if (rest && !/^of\b/i.test(rest)) return { degree: found[0].trim(), field: rest };
  }
  return { degree: value.trim(), field: null };
}

/** Keeps "Duluth, MN" together when a comma list is divided. */
function joinPlaces(columns: readonly string[]): string[] {
  const joined: string[] = [];
  for (const column of columns) {
    const last = joined.at(-1);
    if (last && !looksLikeInstitution(last) && /^[A-Z]{2}$/.test(column) && isLocationLike(`${last}, ${column}`)) joined[joined.length - 1] = `${last}, ${column}`;
    else joined.push(column);
  }
  return joined;
}

/** Everyday words for something studied, and the endings of most subjects. */
const PROGRAM_RE = /\b(?:programs?|programme|course(?:s|work)?|class(?:es)?|stud(?:y|ies)|training|apprenticeship|licen[cs]es?|certifications?|credits?|credential|major(?:ed)?|minor|arts|sciences?|technology|management|administration)\b|(?:olog(?:y|ist)|ics|ment|[ts]ion|istry|onomy|ography)$/i;

/**
 * Whether a comma list naming one institution also names what was studied there. "University of California,
 * Berkeley" and "Ohio State University, College of Nursing" are names with a comma, so they stay whole.
 */
function namesProgram(columns: readonly string[]): boolean {
  const at = columns.findIndex(looksLikeInstitution);
  if (columns.filter(looksLikeInstitution).length !== 1) return false;
  const university = /\buniversit/i.test(columns[at]!);
  return columns.some((column, index) => index !== at && !isLocationLike(column) &&
    (index < at || PROGRAM_RE.test(column) || /^[ABM]\.(?:[A-Z][a-z]?\.)+/.test(column) || /^\p{Ll}/u.test(column) || !university && /\p{L}{3}ing$/u.test(column)));
}

/** A card, licence or code that an education or training section lists without any school. */
export function isCredentialEntry(entry: RawEntry, sectionTitle: string): boolean {
  if (entry.body.length || entry.bullets.length) return false;
  const { texts } = extractPeriod(entry.header);
  const text = trimDecorations(texts[0] ?? "");
  if (!text || texts.length > 1 || looksLikeInstitution(text) || isProse(text)) return false;
  if (isKnownShortCredentialCode(text)) return true;
  // "GED" and "MBA" are schooling, and under "Education" other initials can be a school's.
  if (isDegree(text.replace(/\bcertificates?\b/gi, ""))) return false;
  if (isShortCredentialCode(text) || isDecoratedCredentialCode(text)) return !/educat|school|academic|degree/i.test(sectionTitle);
  return !/\b(?:program(?:me)?s?|course(?:s|work)?|class(?:es)|diploma)\b/i.test(text) &&
    (/\b(?:licen[cs]e[ds]?|certificates?|certifications?|certified|permits?|endorsements?)\b/i.test(text) ||
      text.split(/\s*[,(|]\s*|\s+[-–—]\s+/).some(piece => /\bcards?\)?$/i.test(piece)));
}

const PROGRESS = /\b(?:in progress|on track|expect(?:ed|ing)|anticipat\w+|graduat\w+|finish\w*|complet\w+|currently|ongoing|pursuing|enrolled|attending|to go|left|remaining|due|done)\b/i;

/** "(on track to finish 2028)": a remark in brackets about when the study ends, taken out whole. A lone date is not one. */
function takeProgressNote(header: readonly EntryLine[]): { header: readonly EntryLine[]; note: string | null; bare: boolean } {
  let note: string | null = null, bare = false;
  const lines = header.map(line => {
    const match = note === null ? /\s*\(([^()]+)\)/.exec(line.text) : null;
    if (!match || !PROGRESS.test(match[1]!)) return line;
    const dates = findDateRange(match[1]!);
    // "expected May 2027" says no more than the date.
    note = match[1]!.trim();
    bare = dates !== null && wordCount(removeDateText(note, dates)) < 2;
    const text = (line.text.slice(0, match.index) + line.text.slice(match.index + match[0].length)).trim();
    return { ...line, text, raw: text };
  });
  return { header: lines, note, bare };
}

export function interpretEducation(entry: RawEntry): Draft<Education> {
  const { header, note, bare } = takeProgressNote(entry.header);
  const { period: own, texts } = extractPeriod(header, true);
  const found = own ?? (note ? findDateRange(note)?.range ?? null : null);
  // A single date on an education entry is almost always the graduation date.
  const period: DateRange | null = found && found.start && !found.end ? { start: null, end: found.start } : found;
  let institution = "";
  let degree: string | null = null;
  let field: string | null = null;
  let location: string | null = null;
  let score: string | null = null;
  const leftovers: string[] = [];
  const details: string[] = [];

  const candidates: string[] = [];
  const explicitDegreeFields = new Set<string>();
  for (const text of texts) {
    for (const part of splitParts(text)) {
      // Peel a trailing "City, ST" / "City, Country" before splitting on commas.
      const tail = /^(.*?),\s*([^,]+,\s*[^,]+)$/.exec(part);
      if (tail && isLocationLike(tail[2] ?? "")) {
        location ??= (tail[2] ?? "").trim();
        candidates.push(...(tail[1] ?? "").split(/,\s+/));
        continue;
      }
      // "B.S. Computer Science, Stanford University" → split the degree from the institution.
      if (part.includes(",") && looksLikeInstitution(part)) {
        const columns = joinPlaces(part.split(/,\s+/));
        // A bare degree, a field, and a separately named institution are
        // explicit columns. "School Counseling" is a field here, not a school.
        if (isDegree(part) && columns.length === 3 && degreeMatch(columns[0]!)?.[0] === columns[0] &&
            looksLikeInstitution(columns[2]!) && !isLocationLike(columns[1]!)) {
          const qualification = columns.slice(0, 2).join(", ");
          explicitDegreeFields.add(qualification);
          candidates.push(qualification, columns[2]!);
        } else if (isDegree(part) || namesProgram(columns)) candidates.push(...columns);
        else candidates.push(part);
      } else if (isProviderAndCourse(part.split(/,\s+/))) candidates.push(...part.split(/,\s+/));
      else candidates.push(part);
    }
  }

  for (const candidate of candidates.map(trimDecorations).filter(Boolean)) {
    const gpa = GPA_RE.exec(candidate);
    if (gpa) {
      score ??= (gpa[1] ?? "").replace(/\s+/g, "");
      const rest = trimDecorations(candidate.replace(gpa[0], ""));
      if (rest) leftovers.push(rest);
      continue;
    }
    const exactCredential = degreeMatch(candidate)?.[0] === candidate || explicitDegreeFields.has(candidate);
    if (!institution && looksLikeInstitution(candidate) && !exactCredential && !(isDegree(candidate) && !INSTITUTION_RE.test(candidate))) {
      const peeled = peelQualifier(candidate);
      institution = peeled.value;
      location ??= peeled.location;
      continue;
    }
    if (!degree && isDegree(candidate)) {
      const split = splitDegree(candidate);
      degree = split.degree;
      field = split.field;
      continue;
    }
    if (!location && isLocationLike(candidate)) {
      location = candidate;
      continue;
    }
    leftovers.push(candidate);
  }

  if (!institution && leftovers.length) institution = leftovers.shift() ?? "";
  if (!field && degree && leftovers.length && wordCount(leftovers[0] ?? "") <= 6) field = leftovers.shift() ?? null;
  if (!degree && leftovers.length && wordCount(leftovers[0] ?? "") <= 8) degree = leftovers.shift() ?? null;
  details.push(...leftovers, ...(note && !bare ? [note] : []));

  for (const line of [...entry.body, ...entry.bullets]) {
    const gpa = GPA_RE.exec(line.text);
    if (gpa && !score) {
      score = (gpa[1] ?? "").replace(/\s+/g, "");
      const rest = trimDecorations(line.text.replace(gpa[0], ""));
      if (rest) details.push(rest);
      continue;
    }
    details.push(line.text);
  }

  return { institution: trimDecorations(institution), degree, field, location, period, score, details };
}

const ISSUER_HINTS: ReadonlyArray<[RegExp, string]> = [
  [/\b(aws|amazon)\b/i, "Amazon Web Services"],
  [/\b(google|gcp)\b/i, "Google Cloud"],
  [/\b(azure|microsoft)\b/i, "Microsoft"],
  [/\b(cka|ckad|cks|kubernetes|cncf)\b/i, "Cloud Native Computing Foundation"],
  [/\b(terraform|hashicorp|vault)\b/i, "HashiCorp"],
  [/\b(csm|cspo|scrum)\b/i, "Scrum Alliance"],
  [/\b(pmp|capm)\b/i, "Project Management Institute"],
  [/\b(comptia|security\+|network\+|a\+)/i, "CompTIA"],
  [/\b(ccna|ccnp|cisco)\b/i, "Cisco"],
  [/\b(oracle|ocp)\b/i, "Oracle"],
];

const CERT_LEVEL_RE = /^(?:associate|professional|specialty|speciality|foundational|practitioner|expert|fundamentals|advanced|developer|administrator|architect)$/i;

function splitNameIssuer(text: string, fromPipeList = false): { name: string; issuer: string | null } {
  const parts = splitParts(text);
  // "AWS Certified Developer – Associate" keeps its level suffix as part of the name.
  while (parts.length >= 2 && CERT_LEVEL_RE.test(parts[1] ?? "")) parts.splice(0, 2, `${parts[0]} – ${parts[1]}`);
  if (parts.length >= 2) return { name: parts[0] ?? text, issuer: parts[1] ?? null };
  if (parts.length === 1 && parts[0] !== text) text = parts[0] ?? text;
  const byMatch = /^(.+?)\s+(?:by|from|issued by|—)\s+(.+)$/i.exec(text);
  if (byMatch) return { name: trimDecorations(byMatch[1] ?? ""), issuer: trimDecorations(byMatch[2] ?? "") };
  const paren = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(text);
  // A spelled-out acronym names the credential, not an issuing organization.
  if (fromPipeList && paren && /^[A-Z][A-Z0-9+&-]{2,14}$/.test(paren[1]!) &&
      paren[2]!.split(/\s+/).map(word => word[0]).join("").toUpperCase() === paren[1]) {
    return { name: text, issuer: null };
  }
  // Explicit licensing board with a trailing status (Active, etc.).
  const board = /^(.+?),\s*([^,]+\b(?:board|department|agency|association|commission|council|authority)\b[^,]*\((?:active|current|inactive|expired)\))$/i.exec(text);
  if (fromPipeList && board) return { name: trimDecorations(board[1]!), issuer: trimDecorations(board[2]!) };
  // "(CKAD)" is an acronym of the credential itself, not its issuer.
  if (paren && !/^[A-Z0-9+&-]{2,8}$/.test((paren[2] ?? "").trim())) {
    return { name: trimDecorations(paren[1] ?? ""), issuer: trimDecorations(paren[2] ?? "") };
  }
  const comma = /^(.+?),\s+([^,]+)$/.exec(text);
  if (comma && wordCount(comma[2] ?? "") <= 5) return { name: trimDecorations(comma[1] ?? ""), issuer: trimDecorations(comma[2] ?? "") };
  return { name: text, issuer: null };
}

export function interpretCertifications(section: RawSection): Array<Draft<Certification>> {
  const inlineCredentials = new Set(section.lines.filter(line => /^\s*(?:certifications|credentials)\s*:/i.test(line.raw)).map(line => line.number));
  return sectionItems(section.lines, line => isShortCredentialCode(line.text) || isKnownShortCredentialCode(line.text) || isDecoratedCredentialCode(line.text))
    .filter((item) => item.text.length > 1)
    .flatMap((item): Array<EntryLine & { fromPipeList?: boolean }> => {
      // A pipe-delimited list can name several independent credentials.
      // Require evidence in every piece, so "PMP | PMI | 2024" stays one credential.
      const pipePieces = item.text.split(/\s*\|\s*/).map(trimDecorations).filter(Boolean);
      const writtenCredential = (piece: string) => isKnownShortCredentialCode(piece) ||
        /\b(?:certified|certification|certificates?|licen[cs]e|endorsements?|registration|medical card|MVR|OSHA|NFPA|NATE|EPA)\b/i.test(piece) ||
        /\((?:RN|LPN|LVN|CNA|EMT)\)/.test(piece);
      if (!item.links.length && pipePieces.length >= 2 && pipePieces.every(writtenCredential)) {
        return pipePieces.map(text => ({ ...item, text, fromPipeList: true }));
      }
      // Split a clearly labelled list of three or more recognizable credentials, not
      // a single credential followed by its issuer, date or verification link.
      const pieces = item.text.split(/\s*,\s*/).map(trimDecorations).filter(Boolean);
      const credentialLike = (piece: string) => !findDateRange(piece) &&
        (/^[A-Z][A-Z0-9+&-]{1,14}(?:\s+v?\d{1,2})?$/.test(piece) ||
          (wordCount(piece) <= 8 && ISSUER_HINTS.some(([pattern]) => pattern.test(piece))));
      const standaloneCodes = pieces.length >= 2 && pieces.every(isKnownShortCredentialCode);
      if (item.links.length === 0 && (standaloneCodes || (inlineCredentials.has(item.line) && pieces.length >= 3 && pieces.every(credentialLike)))) {
        return pieces.map(text => ({ ...item, text }));
      }
      return [item];
    })
    .map((item) => {
      const found = findDateRange(item.text);
      const link = item.links[0];
      // "Confined Space Card - issued 2022 (does not lapse)": a remark, not an issuer in capitals. Taking the year out would leave the note without its sentence.
      if (found && !link && found.index > 0 && /^\s*\(\p{Ll}{2}[^()\p{Lu}\d]+\)$/u.test(item.text.slice(found.index + found.text.length))) {
        return { name: item.text, issuer: ISSUER_HINTS.find(([pattern]) => pattern.test(item.text))?.[1] ?? null, date: found.range.end ?? found.range.start, url: null };
      }
      const text = trimDecorations(found ? removeDateText(item.text, found) : item.text);
      const { name, issuer } = splitNameIssuer(removeLinkText(text, item.links) || text, item.fromPipeList);
      const inferred = issuer ?? ISSUER_HINTS.find(([pattern]) => pattern.test(name))?.[1] ?? null;
      return {
        name: trimDecorations(name),
        issuer: inferred,
        date: found ? (found.range.end ?? found.range.start) : null,
        url: link ? normalizeUrl(link.url) : null,
      };
    })
    .filter((certification) => certification.name.length > 1);
}

export function interpretAwards(section: RawSection): Array<Draft<Award>> {
  return sectionItems(section.lines)
    .filter((item) => item.text.length > 1)
    .map((item) => {
      const found = findDateRange(item.text);
      const text = trimDecorations(found ? removeDateText(item.text, found) : item.text);
      const parts = splitParts(text);
      if (parts.length === 1) {
        const comma = /^(.{3,60}?),\s+([A-Z].+)$/.exec(parts[0] ?? "");
        if (comma) parts.splice(0, 1, comma[1] ?? "", comma[2] ?? "");
      }
      if (parts.length >= 2) {
        const second = parts[1] ?? "";
        // Organisations are capitalised and short; lowercase or long fragments are details.
        const secondIsIssuer = /^[A-Z0-9]/.test(second) && wordCount(second) <= 7;
        return {
          title: parts[0] ?? text,
          issuer: secondIsIssuer ? second : null,
          date: found ? (found.range.end ?? found.range.start) : null,
          summary: (secondIsIssuer ? parts.slice(2) : parts.slice(1)).join(" · ") || null,
        };
      }
      const sentence = /^(.{3,80}?)[:.]\s+(.{12,})$/.exec(text);
      return {
        title: sentence ? (sentence[1] ?? text) : text,
        issuer: null,
        date: found ? (found.range.end ?? found.range.start) : null,
        summary: sentence ? (sentence[2] ?? null) : null,
      };
    });
}

export function interpretLanguages(section: RawSection): Array<Draft<SpokenLanguage>> {
  const results: Array<Draft<SpokenLanguage>> = [];
  for (const item of sectionItems(section.lines)) {
    const before = results.length;
    for (const piece of languagePieces(item.text)) {
      const leading = splitLeadingLevel(piece);
      if (leading) {
        results.push({ language: trimDecorations(leading.language), fluency: leading.fluency });
        continue;
      }
      // "Polish, fluent"
      const last = results.length > before ? results.at(-1) : undefined;
      if (last && !namesSpokenLanguage(piece) && (isLanguageLevel(piece) || last.fluency && namesSpokenLanguage(last.language))) {
        last.fluency = last.fluency ? `${last.fluency}, ${piece}` : piece;
        continue;
      }
      const match = /^(.+?)\s*(?:\(([^)]+)\)|[:\-–—]\s*(.+))$/.exec(piece);
      const language = trimDecorations(match ? (match[1] ?? piece) : piece);
      const fluency = match ? trimDecorations(match[2] ?? match[3] ?? "") || null : null;
      if (!language) continue;
      // A longer remark keeps its words beside the language it is about.
      const named = wordCount(language) > 4 ? spokenLanguageIn(language) : null;
      results.push(named ? { language: named, fluency: piece } : { language, fluency });
    }
  }
  return uniqueBy(results, (entry) => entry.language.toLowerCase());
}

const CATEGORY_LINE_RE = /^([^:]{2,40}):\s*(.+)$/;
const CATEGORY_DASH_RE = /^([A-Za-z][\w &/+#.-]{1,32}?)\s+[—–]\s+(.+)$/;

/** Parses a skills section into categorised groups; flat lists are auto-grouped with the taxonomy. */
export function interpretSkills(section: RawSection): Array<Draft<SkillGroup>> {
  const groups: Array<{ category: string | null; items: string[] }> = [];
  let currentCategory: string | null = null;
  const groupFor = (category: string | null) => {
    let group = groups.find((entry) => entry.category === category);
    if (!group) {
      group = { category, items: [] };
      groups.push(group);
    }
    return group;
  };

  for (const line of section.lines) {
    if (!isContentLine(line)) continue;
    const text = line.text;
    // The tokenizer collapses whitespace in line.text, but a pasted aligned
    // skills grid has multiple short cells separated by wide spaces in raw.
    // Split only a row with at least three short cells and no inline links.
    const columns = line.kind === "text" && !line.links.length
      ? line.raw.trim().split(/[ \t]{3,}/).map(cell => stripInlineMarkdown(cell).text) : [];
    const first = columns[0] ?? "";
    const headingCell = /^[^:]{2,40}:$/.test(first);
    const labeledCell = CATEGORY_LINE_RE.exec(first);
    const categoryCell = labeledCell && SKILL_GRID_CATEGORY_RE.test(labeledCell[1] ?? "");
    if ((columns.length >= 3 || columns.length === 2 &&
      (headingCell || categoryCell || SKILL_GRID_LEVEL_RE.test(columns[1] ?? ""))) &&
      columns.every(cell => cell.length > 0 && cell.length <= 40 && wordCount(cell) <= 5)) {
      // A grid can contain a row category, skill names, and separate proficiency
      // or duration cells. Only written skill values belong in the skill group.
      if (headingCell) {
        currentCategory = smartCase(trimDecorations(first.replace(/:$/, "")));
        columns.shift();
      } else if (categoryCell) {
        currentCategory = smartCase(trimDecorations(labeledCell[1] ?? ""));
        columns[0] = labeledCell[2] ?? "";
      }
      groupFor(currentCategory).items.push(...columns.filter(cell => !SKILL_GRID_LEVEL_RE.test(cell)).flatMap(splitList));
      continue;
    }
    const compound = text.split(/\s+(?:&|\/)\s+/);
    const explicitTech = lookupTech(text) !== null ||
      (compound.length > 1 && compound.every(item => lookupTech(item) !== null));
    const standaloneLabel =
      line.kind === "heading" || (line.kind === "text" && (line.style === "bold" || line.style === "colon" ||
        (line.style === "caps" && !explicitTech)) && !text.includes(","));
    if (standaloneLabel) {
      const label = trimDecorations(text.replace(/:$/, ""));
      currentCategory = smartCase(label);
      continue;
    }
    const labeled = CATEGORY_LINE_RE.exec(text) ?? (text.includes(",") ? CATEGORY_DASH_RE.exec(text) : null);
    if (labeled && !/^https?$/i.test(labeled[1] ?? "")) {
      const label = trimDecorations(labeled[1] ?? "");
      groupFor(smartCase(label)).items.push(...splitList(labeled[2] ?? ""));
      continue;
    }
    groupFor(currentCategory).items.push(...splitList(text));
  }

  return finalizeSkillGroups(groups, true);
}

const SKILL_GRID_CATEGORY_RE = /^(?:(?:programming|scripting|spoken) )?languages$|^(?:frameworks|libraries|databases|tools|platforms|technologies|cloud|devops|testing|frontend|backend|technical skills|soft skills|skills)$/i;
const SKILL_GRID_LEVEL_RE = /^(?:expert|advanced|proficient|intermediate|beginner|familiar|basic|native|fluent|novice|elementary|\d+(?:\.\d+)?\+?\s*(?:yrs?\.?|years?)(?:\s+experience)?)$/i;

const LEVEL_SUFFIX_RE =
  /\s*\((?:expert|advanced|proficient|intermediate|beginner|familiar|basic|native|fluent|\d+\+?\s*(?:yrs?|years?))\)$/i;

/**
 * Canonicalises and de-duplicates skill groups. Uncategorised lists of six or more skills are auto-grouped
 * with the taxonomy; shorter ones become a single "Skills" group.
 */
export function finalizeSkillGroups(groups: ReadonlyArray<{ category: string | null; items: string[] }>, preserveExplicit = false): Array<Draft<SkillGroup>> {
  // Preserve explicitly named versions of game engines/protocols and the
  // writer's research wording. Keep general taxonomy canonicalisation for
  // inferred skills and existing structured-input consumers.
  const explicitSkill = (item: string) => {
    const cleaned = collapseWhitespace(item).trim();
    return preserveExplicit && (/^(?:Godot|Unreal Engine|OAuth)\s+v?\d+(?:\.\d+)*$/i.test(cleaned) ||
      /^User Research$/i.test(cleaned)) ? cleaned : canonicalizeSkill(cleaned);
  };
  const cleaned = groups
    .map((group) => ({
      category: group.category,
      items: uniqueBy(
        group.items
          .map((item) => item.replace(LEVEL_SUFFIX_RE, ""))
          .map(explicitSkill)
          // What someone wrote under Skills stays, however long; only guesses are held to a skill's usual length.
          .filter((item) => item.length > 0 && (preserveExplicit || item.length <= 40 && wordCount(item) <= 5)),
        (item) => item.toLowerCase(),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const result: Array<Draft<SkillGroup>> = [];
  // Explicit categories and auto-grouped buckets share one namespace, so "Languages: Go" plus a flat list
  // containing Python yields a single "Languages" group rather than two.
  const addGroup = (category: string, items: string[]) => {
    const existing = result.find((entry) => entry.category.toLowerCase() === category.toLowerCase());
    if (existing) existing.items = uniqueBy([...existing.items, ...items], (item) => item.toLowerCase());
    else result.push({ category, items, inferred: false });
  };
  for (const group of cleaned) {
    if (group.category) addGroup(group.category, group.items);
    else if (group.items.length >= 6) for (const bucket of groupByCategory(group.items)) addGroup(bucket.category, bucket.items);
    else addGroup("Skills", group.items);
  }
  return result;
}

export function interpretSummary(section: RawSection): string[] {
  const texts: string[] = [];
  for (const line of section.lines) {
    if (line.kind === "blank" || line.kind === "rule") texts.push("");
    else if (line.kind === "bullet") texts.push("", line.text, "");
    else texts.push(line.text);
  }
  return toParagraphs(texts);
}

export function interpretCustom(section: RawSection): string[] {
  return sectionItems(section.lines, line => isPortfolioExtraSectionTitle(section.title) && /^\d/.test(line.text) && !!findDateRange(line.text))
    .map((item) => item.text)
    .filter(Boolean);
}

// LinkedIn text exports put an explicit employment-type / total-tenure
// line under a company, followed by individual role/date-duration records.
// Keep the inherited information separate from source ranges; stop at any
// record that has its own organisation or lacks the explicit date metadata.
function recoverLinkedInGroups(entries: RawEntry[]): void {
  let owner: RawEntry["groupedEmployer"];
  for (const entry of entries) {
    const first = entry.header[0];
    const tenure = entry.header[1] && LINKEDIN_DURATION.exec(entry.header[1].text);
    const type = tenure && entry.header[1]!.text.slice(0, tenure.index).trim();
    if (first && type && employmentTypeOf(type) && !findDateRange(first.text) && !isLocationLike(first.text)) {
      const header = entry.header.slice(2);
      const location = header[0] && isLocationLike(header[0].text) ? header.shift()!.text : null;
      const date = header[1] ?? entry.body[0];
      if (header[0] && roleScore(header[0].text) > 0 && date && withoutLinkedInDuration(date.text) &&
          (header.length === 1 || header.length === 2)) {
        owner = { company: first.text, location, employmentType: type };
        entry.groupedEmployer = owner;
        entry.header = [header[0], date];
        entry.body = entry.body.filter(line => line !== date);
        continue;
      }
    }
    if (owner && first && entry.header.length === 2 && roleScore(first.text) > 0 &&
        withoutLinkedInDuration(entry.header[1]!.text)) {
      entry.groupedEmployer = owner;
      continue;
    }
    owner = undefined;
  }
}

/**
 * "Rialto Inn / Bell captain, 2021 - 2023 / - Led the crew / Bellhop, 2019 - 2021": a title and dates written
 * straight below the text of a job with its employer on the line above belong to the same employer.
 */
function inheritEmployer(entries: readonly RawEntry[]): Map<RawEntry, RawEntry> {
  const titleAndDates = (line: EntryLine | undefined) => {
    const text = line ? datedColumns(line) : "";
    const dates = findDateRange(text);
    if (!dates || dates.index === 0 || dates.index + dates.text.length < text.replace(/\)$/, "").length) return false;
    const title = trimDecorations(removeDateText(text, dates));
    return headerParts(title).length === 1 && !/,\s|\s(?:at|for|@|with|\/)\s|:\s/i.test(title);
  };
  let owner: { company: string; location: string | null } | null = null;
  /** Each later job, with the one that names their employer. */
  const heirs = new Map<RawEntry, RawEntry>();
  let from: RawEntry | null = null;
  let lastLine = 0;
  for (const entry of entries) {
    const [first, second] = entry.header;
    if (entry.groupedEmployer) owner = null;
    else if (first && second && entry.header.length === 2 && !findDateRange(first.text) && titleAndDates(second)) {
      const { value, location } = peelLocationSuffix(first.text);
      owner = roleScore(peelStreetAddress(value)?.value ?? value) ? null : { company: value, location };
      from = entry;
    } else if (owner && first && entry.header.length === 1 && titleAndDates(first) && first.line === lastLine + 1 && !looksLikeOrganization(first.text)) {
      entry.groupedEmployer = { ...owner, employmentType: "" };
      heirs.set(entry, from!);
    } else owner = null;
    lastLine = Math.max(...[...entry.header, ...entry.body, ...entry.bullets].map(line => line.last ?? line.line));
  }
  return heirs;
}

/**
 * "Marram Canvas Co -- Loft Foreman (Astoria, OR)   2022 - Present" and, straight below its text, "Sail Stitcher
 * (Astoria, OR)   2019 - 2022": one name with the same place and its dates in the same column is a later title there.
 */
function inheritFromLine(entries: readonly RawEntry[]): void {
  entries.forEach((entry, index) => {
    const above = entries[index - 1], [line, more] = entry.header, owner = above?.header[0];
    if (!above?.reading || !entry.reading || !line || more || !owner || above.header.length > 1 || !datedColumn(line) || !datedColumn(owner)) return;
    const { role, company, location } = entry.reading, name = role || company;
    const last = Math.max(...[...above.header, ...above.body, ...above.bullets].map(part => part.last ?? part.line));
    if (role && company || !name || !location || location !== above.reading.location || !above.reading.role || !above.reading.company || line.line !== last + 1 || looksLikeOrganization(name)) return;
    const indent = (part: EntryLine) => part.raw!.length - part.raw!.trimStart().length;
    if (!endsLikeTitle(name) && indent(line) <= indent(owner)) return;
    entry.reading = { ...entry.reading, role: name, company: above.reading.company };
  });
}

/** "Promoted from Slip Steward" above the dates of the job before. */
const PROMOTED_FROM = /^promoted from\s+(\p{Lu}[^,|:.]*)$/iu;

/** A job headed only by those words, which ended when the one above it began, in the same place: an earlier title at the same employer. */
function inheritPromotion(entries: readonly RawEntry[]): void {
  entries.forEach((entry, index) => {
    const above = entries[index - 1]?.reading, title = PROMOTED_FROM.exec(entry.header[0]?.text ?? "")?.[1]?.trim();
    const began = above?.period?.start, ended = entry.reading?.period?.end;
    if (!title || wordCount(title) > 6 || !above?.company || entry.header.length !== 2 || !findDateRange(entry.header[1]!.text) || !began?.year || !ended?.year) return;
    const months = (began.year - ended.year) * 12 + (began.month && ended.month ? began.month - ended.month : 0);
    const { location, period, employmentType } = entry.reading!;
    if (months < 0 || months > (began.month && ended.month ? 2 : 12) || location && above.location && location !== above.location) return;
    entry.reading = { role: title, company: above.company, location: location ?? above.location, employmentType, period, unused: [] };
    entry.titleEmployerUnsure = false;
  });
}

export function interpretEntrySection(section: RawSection, mode: "experience" | "projects" | "education"): RawEntry[] {
  const inspectWorkHeader = mode === "experience" ? (entry: RawEntry) => {
    const { reading: job, parts } = readHeaderOnly(entry);
    if (!job.period?.start || !job.period.end) return null;
    if (!job.role || !job.company) {
      // "Bouncer for Rialto (2015 - 2016)" is whole, though only the other jobs can confirm how it divides.
      const only = entry.header.length === 1 && parts.length === 1 ? parts[0]! : [];
      const whole = only.length === 1 ? isJobPhrase(only[0]!) || readHeaderSlots(parts).slots.length > 1 : only.length > 1 && readHeaderSlots(parts).slots.length > 1;
      return whole ? { acceptsField: (text: string) => isLocationLike(text) || isStreetAddress(text) || looksLikeOrganization(text) || !isJobPhrase(only[0]!) && !describesWork(text) && wordCount(text) > 1 } : null;
    }
    return { acceptsField: (text: string) => !job.location && isStreetAddress(text) || splitParts(text).some(part =>
      (!job.location && isLocationLike(part)) || (!job.employmentType && employmentTypeOf(part) !== null)) };
  } : undefined;
  const entries = explodeBulletEntries(groupEntries(section.lines, mode, inspectWorkHeader), mode);
  if (mode === "experience") {
    recoverLinkedInGroups(entries);
    const heirs = inheritEmployer(entries);
    // An employer on its own line can own a series of indented, column-dated
    // roles. Require that physical layout, not merely a missing employer.
    let indentedOwner: { company: string; indent: number } | null = null;
    for (const [index, entry] of entries.entries()) {
      const [first, second] = entry.header;
      const indent = datedRoleColumn(second);
      const next = entries[index + 1];
      if (!entry.groupedEmployer && first && second && entry.header.length === 2 &&
          indent !== null && first.raw !== undefined && first.raw === first.raw.trim() &&
          !findDateRange(first.text) && !isLocationLike(first.text) &&
          next?.header.length === 1 && datedRoleColumn(next.header[0]) === indent) {
        indentedOwner = { company: first.text, indent };
        entry.groupedEmployer = { company: first.text, location: null, employmentType: "" };
        entry.header = [second];
      } else if (!entry.groupedEmployer && indentedOwner && entry.header.length === 1 &&
          datedRoleColumn(first) === indentedOwner.indent) {
        entry.groupedEmployer = { company: indentedOwner.company, location: null, employmentType: "" };
      } else {
        indentedOwner = null;
      }
    }
    // Column-aligned promotions under an explicit uppercase employer/city
    // heading: only inherit for a subsequent single dated role column.
    let owner: EntryLine | null = null;
    for (const entry of entries) {
      const first = entry.header[0];
      const org = first && /^([^,]+),\s*([^,]+,\s*[A-Z]{2})$/.exec(first.text);
      if (org && isAllCaps(org[1]!) && isLocationLike(org[2]!) && entry.header.length > 1 &&
          entry.header.slice(1).some(l => /\S[ \t]{3,}\S/.test(l.raw ?? "") && findDateRange(l.text))) {
        owner = first!;
      } else if (owner && first && entry.header.length === 1 && /\S[ \t]{3,}\S/.test(first.raw ?? "") &&
          findDateRange(first.text) && !readHeaderOnly(entry).reading.company) {
        entry.header.unshift(owner);
      } else owner = null;
    }
    applyJobPatterns(entries);
    inheritFromLine(entries);
    inheritPromotion(entries);
    // The first job's reading has set the address and place apart from the name they share.
    for (const [entry, { reading, header }] of heirs) {
      if (reading?.company && entry.reading && header[0]!.text.startsWith(reading.company)) entry.reading = { ...entry.reading, company: reading.company, location: entry.reading.location && !header[0]!.text.includes(entry.reading.location) ? entry.reading.location : reading.location };
    }
  }
  return entries;
}

/** Reads the title/employer order from all of a section's jobs together. */
function applyJobPatterns(entries: readonly RawEntry[]): void {
  // An earlier title that names no employer says nothing about how the others are written, and neither does
  // "Ashby Training Center - Advanced Ropework, 2022": a school with one year, among jobs with their own ranges.
  const apart = (entry: RawEntry) => {
    const [line, more] = entry.header;
    return PROMOTED_FROM.test(line?.text ?? "") || !!line && !more && !entry.body.length && !entry.bullets.length && !findDateRange(line.text)?.range.end && findDateRange(line.text) !== null &&
      looksLikeInstitution(line.text.split(/,|\s[-–—]\s/)[0]!) && entries.some(other => other !== entry && other.bullets.length > 0);
  };
  const jobs = entries.map((entry): JobHeader & { reading: JobReading; notes: string[] } => {
    const { reading, parts, notes } = readHeaderOnly(entry);
    // A shared employer heading already settles which part is which.
    return { reading, notes, current: reading, header: entry.groupedEmployer || apart(entry) ? null : readHeaderSlots(parts) };
  });
  const decisions = decideJobPatterns(jobs);
  entries.forEach((entry, index) => {
    if (apart(entry) && !entry.groupedEmployer) [decisions[index]] = decideJobPatterns([{ ...jobs[index]!, header: PROMOTED_FROM.test(entry.header[0]!.text) ? null : readHeaderSlots(readHeaderOnly(entry).parts) }]) as [typeof decisions[number]];
  });
  decisions.forEach(({ arrangement, unsure }, index) => {
    const entry = entries[index]!;
    const { reading, notes } = jobs[index]!;
    // Kept on the entry, so every later reader of this job sees the section's answer.
    entry.reading = arrangement
      ? { ...reading, ...arrangement, unused: [...arrangement.unused, ...notes], location: arrangement.location ?? reading.location } : reading;
    if (unsure) entry.titleEmployerUnsure = true;
  });
}

export function contactLines(section: RawSection): SourceLine[] {
  return section.lines.filter(isContentLine);
}
