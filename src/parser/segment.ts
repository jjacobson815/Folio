import { findDateRange, hasDateRange, hasAnyDate, removeDateText } from "./dates";
import { isContentLine, leavesJob, isShortCredentialCode, isKnownShortCredentialCode, isDecoratedCredentialCode, syntheticLine, type SourceLine } from "./lines";
import { sideKind } from "./side-sections";
import { classifySectionTitle, ENTRY_SECTIONS, isBilingualSectionTitle, isPublicationSectionTitle, isShortCustomSectionTitle, isPortfolioExtraSectionTitle, SECTION_TITLES, type SectionKind, type SectionMatch } from "./sections";
import { listsSpokenLanguages, namesSpokenLanguage, statesLanguages } from "./languages";
import { splitList } from "./text";
import { contentAgrees, describesJob, ENTRY_LABEL, isJobAtSchool, namesDegree, hasHeadingShape, inferHeading, isLicenseTitle, kindOfLabel, kindOfLooseLine, listsItems, namedParts, namesCourse } from "./headings";
import { isDegree, looksLikeInstitution } from "./interpret";
import { namesJob } from "./job-pattern";
import { describesWork, isProse, readsAsSentence } from "./entries";
import { headsEntry, recoverPreamble } from "./preamble";
import { smartCase, wordCount } from "./text";
import { endsLikeTitle, roleScore } from "./roles";
import { EMAIL_RE, findPhone, isCityState, isEmployerLocationLike, isLocationLike, peelStreetAddress } from "./contact";

export interface RawSection {
  kind: SectionKind;
  title: string;
  lines: SourceLine[];
  /** Markdown heading level that opened the section, or null for caps/colon/bold/inline headings. */
  level: number | null;
  /** 1-based line of the heading. */
  line: number;
  /** Opened by a "Label: value" line, so only that line is known to belong to it. */
  inline?: boolean;
}

export interface Outline {
  header: SourceLine[];
  sections: RawSection[];
  /** True when sections were inferred heuristically because the text had no recognisable headings. */
  inferred: boolean;
}

const INLINE_SECTION_RE = /^([^:]{2,40}):\s+(\S.*)$/;
/** "Skills - lifting, forklift": a dash does for a colon, but only after a known section title. */
const DASHED_SECTION_RE = /^([^:–—-]{2,40}?)\s+[-–—]+\s+(\S.*)$/;

function cleanTitle(text: string): string {
  return smartCase(text.replace(/:\s*$/, "").trim());
}

/**
 * Decides whether a text line styled like a heading should open a new section. Inside entry sections,
 * "Key projects:" or "Achievements:" directly under a bullet list are entry labels, so non-caps headings
 * there must be separated from the previous content by a blank line.
 */
function opensSection(line: SourceLine, match: SectionMatch, current: RawSection | null, separated: boolean): boolean {
  if (current && match.kind === current.kind) return match.strength === "strong" && ENTRY_SECTIONS.has(current.kind);
  // "Languages" under Skills is a category label, not the spoken-languages section.
  if (current?.kind === "skills" && match.kind === "languages") return false;
  if (current === null || line.style === "caps" || isBilingualSectionTitle(line.text)) return true;
  if (current.kind === "skills") return match.strength === "strong";
  if (ENTRY_SECTIONS.has(current.kind)) return match.strength === "strong" && separated;
  return true;
}

/** Whether a dated job header begins at this line: up to two lines above its dates, or the dates beside its name. */
function startsJob(lines: readonly SourceLine[], index: number): boolean {
  let named = 0;
  let role = false;
  for (const line of lines.slice(index, index + 3)) {
    if (line.kind !== "text" || isProse(line.text) || classifySectionTitle(line.text) || kindOfLooseLine(line) === "education" || namesDegree(line.text)) return false;
    named += namedParts(line);
    role ||= roleScore(line.text) > 0;
    if (hasDateRange(line.text)) return named >= 2 && (role || lines.slice(index + 3, index + 20).some(other => other.kind !== "bullet" && hasDateRange(other.text)));
  }
  return false;
}

/** Whether another dated entry comes before the next known heading or labelled line. */
function entryFollows(lines: readonly SourceLine[], index: number): boolean {
  for (let i = index + 1; i < lines.length; i++) {
    const line = lines[i]!;
    if (!isContentLine(line)) continue;
    if (line.kind !== "bullet" && classifySectionTitle(INLINE_SECTION_RE.exec(line.text)?.[1] ?? line.text)?.strength === "strong") return false;
    if (hasDateRange(line.text)) return true;
  }
  return false;
}

/**
 * Splits the token stream into a header zone (name, headline, contact) and typed sections.
 * Handles Markdown heading hierarchies, ALL-CAPS / underlined / "Title:" headings and inline
 * "Skills: React, Go" one-liners, while keeping entry-level labels ("Tools: …") inside their entry.
 */
export function segment(lines: readonly SourceLine[]): Outline {
  const taken = lines.filter(leavesJob);
  const own = taken.length ? lines.filter(line => !leavesJob(line)) : lines;
  const school = schoolBelowName(own);
  const read = outlineOf(school ? own.filter(line => line !== school) : own);
  if (school) addSchools(read.sections, [school]);
  const outline = settleJobs(read);
  if (!taken.length) return outline;
  addSideSections(outline, taken.filter(line => line.aside !== "skill"));
  const asides = taken.filter(line => line.aside === "skill");
  // Side-column items found inside the jobs go to the section they fell out of.
  for (const kind of ["skills", "languages"] as const) {
    const items = asides.filter(line => statesLanguages(line.text) === (kind === "languages"));
    if (!items.length) continue;
    const section = outline.sections.find(other => other.kind === kind);
    if (section) section.lines = [...items, ...section.lines];
    else outline.sections.push({ kind, title: SECTION_TITLES[kind], lines: items, level: null, line: items[0]!.number });
  }
  return outline;
}

/** "Pine High School, 2020" between the name and the contact line: from a side column, since no headline has a year. */
function schoolBelowName(lines: readonly SourceLine[]): SourceLine | null {
  const [name, school, contact] = lines.filter(isContentLine).slice(0, 3);
  if (!name || !school || !contact || !hasAnyDate(school.text) || hasDateRange(school.text) || /\d|@/.test(name.text) || roleScore(school.text.split(/,|\s[-–—]\s/)[0]!)) return null;
  return (EMAIL_RE.test(contact.text) || findPhone(contact.text) !== null) && !classifySectionTitle(name.text) && (looksLikeInstitution(school.text) || /\bhigh school\b/i.test(school.text)) &&
    kindOfLooseLine(school) === "education" && !isJobAtSchool(school) ? school : null;
}

/** Adds schools found elsewhere to the education section, which is made when there is none. */
function addSchools(sections: RawSection[], schools: readonly SourceLine[]): void {
  const lines = schools.flatMap(line => [blankFor(line), line]);
  const section = sections.find(other => other.kind === "education");
  if (section) section.lines = [...section.lines, ...lines];
  else sections.push({ kind: "education", title: SECTION_TITLES.education, lines: lines.slice(1), level: null, line: schools[0]!.number });
}

/** Sections of a side column that stood between or beside the lines of the main text, each a heading and its items. */
function addSideSections(outline: Outline, lines: readonly SourceLine[]): void {
  let section: RawSection | undefined;
  for (const line of lines) {
    if (line.aside !== "heading") {
      section?.lines.push(line);
      continue;
    }
    const named: SectionKind = sideKind(line.text, true) ?? (classifySectionTitle(line.text)?.kind === "summary" ? "summary" : "other"), below = lines.slice(lines.indexOf(line) + 1);
    const end = below.findIndex(item => item.aside === "heading"), own = end < 0 ? below : below.slice(0, end);
    // "Training" can head schooling or cards.
    const kind = named === "education" && isLicenseTitle(line.text) && !own.some(item => looksLikeInstitution(item.text) || namesDegree(item.text) || namesCourse(item.text)) ? "certifications" : named;
    section = outline.sections.find(other => other.kind === kind && (kind !== "other" || other.title === cleanTitle(line.text)));
    if (section) section.lines = [...section.lines, blankFor(line)];
    else outline.sections.push(section = { kind, title: cleanTitle(line.text), lines: [], level: null, line: line.number });
  }
}

/** A line that holds nothing but the only email address, or the only phone number, of the whole text. */
function isOwnContact(line: SourceLine, lines: readonly SourceLine[]): boolean {
  if (line.text.length > 60 || !/@|\d{4}/.test(line.text)) return false;
  const value = line.text.replace(/^(?:e-?mail|phone|tel|mobile|cell)\s*:\s*/i, "");
  if (EMAIL_RE.exec(value)?.[0] === value) return lines.every(other => other === line || !EMAIL_RE.test(other.text));
  return !hasAnyDate(value) && findPhone(value) === value && lines.every(other => other === line || hasAnyDate(other.text) || findPhone(other.text) === null);
}

/** The owner's contact line below the heading of a side column: nothing but contact data, before anything that is dated. */
function isContactRow(line: SourceLine, lines: readonly SourceLine[]): boolean {
  if (line.kind !== "text") return false;
  const email = EMAIL_RE.exec(line.text)?.[0];
  if (!email || lines.some(other => other !== line && EMAIL_RE.test(other.text))) return false;
  return line.text.split(/\s*[|•·]\s*/).every(part => part === email || findPhone(part) === part || isLocationLike(part) || isCityState(part) || /^(?:https?:\/\/|www\.)\S+$|^[\w-]+(?:\.[\w-]+)+(?:\/\S*)?$/i.test(part));
}

/** "dina.crowe@…" under Dina Crowe. */
function namesOwner(text: string, name: string): boolean {
  const plain = (value: string) => value.normalize("NFD").replace(/[^\p{L} ]/gu, "").toLowerCase();
  const local = plain(EMAIL_RE.exec(text)?.[0].split("@")[0] ?? "");
  return plain(name).split(" ").some(word => word.length >= 4 && local.includes(word));
}

/** "steam box, spoke shave": a few short things and no name, title or place. */
function isPlainList(line: SourceLine): boolean {
  const items = line.text.split(/\s*[,;]\s*/);
  return line.kind === "text" && items.length >= 2 && !/[.!?:|\d]/.test(line.text) && items.every(item => item && wordCount(item) <= 4) &&
    (items.length >= 3 || items.every(item => /^\p{Ll}/u.test(item))) && !roleScore(items[0]!) && !isEmployerLocationLike(items.slice(-2).join(", "));
}

function outlineOf(lines: readonly SourceLine[]): Outline {
  const header: SourceLine[] = [];
  const sections: RawSection[] = [];
  let current: RawSection | null = null;

  const open = (kind: SectionKind, title: string, line: SourceLine, level: number | null): RawSection => {
    const section: RawSection = { kind, title: cleanTitle(title), lines: [], level, line: line.number };
    sections.push(section);
    current = section;
    return section;
  };
  const push = (line: SourceLine) => {
    if (current) current.lines.push(line);
    else header.push(line);
  };

  let skillLines: number[] | null = null;
  /** Whether some other line than this one opens a skills section. */
  const skillsKnown = (except = -1) => (skillLines ??= lines.flatMap((line, i) => {
    if (line.kind === "bullet") return [];
    const label = INLINE_SECTION_RE.exec(line.text)?.[1];
    return (label || line.text.length <= 60) && classifySectionTitle(label ?? line.text)?.kind === "skills" ? [i] : [];
  })).some(i => i !== except);
  let work: boolean | null = null;
  /** Whether a job list is open, or some line announces one. */
  const workNamed = () => sections.some(section => section.kind === "experience") || (work ??= lines.some(line => line.kind !== "bullet" && line.text.length <= 60 &&
    classifySectionTitle(line.text, { allowKeywords: line.style !== null || line.kind === "heading" })?.kind === "experience"));
  /** The kind of an unlisted heading, judged by its shape and by what follows it. */
  const unlistedHeading = (index: number, before: SourceLine | null, separated: boolean): SectionKind | null => {
    const identity = header.filter(isContentLine);
    // The first line is the name, whatever it looks like.
    if (!identity.length && !current) return null;
    return inferHeading(lines, index, {
      active: (current as RawSection | null)?.kind ?? null, separated, previous: before, skillsKnown: () => skillsKnown(),
      headlineSeen: identity.slice(1).some(l => l.kind !== "bullet" && !/@|\d{3}/.test(l.text) && !isLocationLike(l.text)),
    });
  };

  /** The last line of a job or school that already says something, so what stands below it can be another matter. */
  const afterContent = (active: RawSection, before: SourceLine | null): boolean => {
    if (!before || !isContentLine(before)) return active.lines.some(isContentLine);
    return active.kind === "education" || before.kind === "bullet" || /[.!?]$/.test(before.text);
  };

  /** A "Label: value" line below the last job or school, and the section it makes. */
  const labelledSection = (line: SourceLine, index: number, active: RawSection, before: SourceLine | null, separated: boolean): { kind: SectionKind; title: string; value: string } | null => {
    if (line.links.length || !(ENTRY_SECTIONS.has(active.kind) || active.kind === "languages" || active.kind === "certifications" || active.inline)) return null;
    const colon = INLINE_SECTION_RE.exec(line.text);
    const dashed = colon ? null : DASHED_SECTION_RE.exec(line.text);
    const label = (colon ?? dashed)?.[1]?.trim() ?? "", value = (colon ?? dashed)?.[2] ?? "";
    const known = classifySectionTitle(label);
    if (!label || dashed && known?.strength !== "strong" || roleScore(label) && !known || entryFollows(lines, index)) return null;
    const own = ENTRY_SECTIONS.has(active.kind) ? active.lines : [];
    // Another job with the same label shows that it is a note about each job.
    const repeated = own.some(other => other.kind !== "blank" && other.text.toLowerCase().startsWith(label.toLowerCase() + ":"));
    if (repeated) return null;
    const kind = known?.kind ?? kindOfLabel(label);
    const flush = !separated && !active.inline;
    const agrees = kind === "skills" ? known?.strength !== "weak" || !flush && !skillsKnown(index)
      : kind === "education" ? (isDegree(value) || looksLikeInstitution(value) || /\bhigh school\b/i.test(value)) && active.kind !== "education"
      : kind === "certifications" ? active.kind !== "certifications"
      : kind === "languages" ? listsSpokenLanguages(value.split(/\s*[,;]\s*/)) || listsSpokenLanguages([value])
      : false;
    if (kind && agrees) {
      // Straight below a job's own header it could still be about that job, unless the résumé has no other such line.
      if (flush && kind === "skills" && active.kind === "experience" && skillsKnown(index)) return null;
      return { kind, title: label, value };
    }
    if (kind || known || ENTRY_LABEL.test(label) || wordCount(label) > 4 || hasAnyDate(line.text) || flush || !active.inline && !afterContent(active, before) || !listsItems(line)) return null;
    return { kind: "other", title: label, value };
  };

  /** "TRAINING" can head schooling or a list of cards and courses; its content decides. */
  const trainingOrTitle = (match: SectionMatch | null, index: number, before: SourceLine | null, separated: boolean): SectionMatch | null =>
    match?.kind === "education" && match.strength === "weak" && isLicenseTitle(lines[index]!.text) && unlistedHeading(index, before, separated) === "certifications"
      ? { kind: "certifications", strength: "weak" } : match;

  /** The lines of a side column alternate with those of the main one: the contact line stood below a side heading. */
  let dealt = false;
  let previous: SourceLine | null = null;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!;
    // Keyword-only labels require real heading styling and a nearby dated
    // entry (not a date in an accomplishment). Do not let a job title,
    // internal label or bullet split the section.
    const datedEntryFollows = (kind: SectionKind) => {
      let seen = 0;
      for (let i = index + 1; i < lines.length && seen < 3; i++) {
        const next = lines[i]!;
        if (!isContentLine(next)) continue;
        if (next.kind === "bullet" || (next.style !== null && classifySectionTitle(next.text))) break;
        seen++;
        if (kind === "experience" ? hasDateRange(next.text) : hasAnyDate(next.text)) return true;
      }
      return false;
    };
    const active = current as RawSection | null;
    if (active && line.kind === "text") {
      const firstIdentity = header.find(h => isContentLine(h) && !h.text.includes("@") && wordCount(h.text) >= 2)?.text;
      const headerEmail = header.map(h => h.text).join(" ").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0];
      const pageLabel = /\bpage\s+\d+\s+of\s+\d+\s*$/i.test(line.text);
      const repeatedIdentity = !!firstIdentity && line.text.toLowerCase().startsWith(firstIdentity.toLowerCase());
      const repeatedEmail = !!headerEmail && line.text.toLowerCase().includes(headerEmail.toLowerCase());
      if ((pageLabel && (/^page\s+\d+\s+of\s+\d+$/i.test(line.text) || repeatedIdentity && repeatedEmail)) ||
          (repeatedIdentity && /\b(?:resume|résumé|cv)\s*\(continued\)\s*$/i.test(line.text))) continue;
    }
    // From a sidebar pasted between the lines of a job: an email address is never part of one.
    if (active && active.kind !== "contact" && line.kind === "text" && isOwnContact(line, lines)) {
      header.push(line);
      continue;
    }
    // Straight below that heading, or with an address that is made of the name.
    if (active && active.kind !== "contact" && header.some(isContentLine) && (previous?.number === active.line || namesOwner(line.text, header.find(isContentLine)!.text)) && !header.some(other => EMAIL_RE.test(other.text)) && !sections.some(section => section.kind === "experience") && isContactRow(line, lines)) {
      header.push(line);
      dealt ||= active.kind !== "summary";
      continue;
    }
    // Then a bare list at the top of the summary or the jobs is the side column's too.
    if (dealt && active && (active.kind === "summary" || active.kind === "experience") && !active.lines.some(isContentLine) && isPlainList(line)) {
      const next = lines.slice(index + 1).find(isContentLine);
      if (next && (active.kind === "summary" ? next.kind === "text" && readsAsSentence(next.text) : next.kind === "text" && hasDateRange(lines.slice(index + 1, index + 3).map(other => other.text).join(" | ")) && namedParts(next) >= 2)) {
        const kind = statesLanguages(line.text) ? "languages" : "skills";
        const section = sections.find(other => other.kind === kind);
        if (section) section.lines.push(line);
        else sections.push({ kind, title: SECTION_TITLES[kind], lines: [line], level: null, line: line.number });
        continue;
      }
    }
    const before = previous;
    const separated = previous === null || !isContentLine(previous);
    previous = line;

    if (line.kind === "heading") {
      const deeper = active?.level != null && line.level > active.level;
      if (!deeper && active && isPortfolioExtraSectionTitle(line.text)) {
        open("other", line.text, line, line.level);
        continue;
      }
      const match = trainingOrTitle(classifySectionTitle(line.text, { allowKeywords: !deeper }), index, before, separated);
      if (match && !deeper && !(active && match.kind === active.kind && match.strength === "weak")) {
        open(match.kind, line.text, line, line.level);
        continue;
      }
      const unlisted = !match && !deeper ? unlistedHeading(index, before, separated) : null;
      if (unlisted) {
        open(unlisted, line.text, line, line.level);
        continue;
      }
      // Unknown heading at the same (or shallower) level as the active section starts a custom section.
      if (!match && active && !deeper && (active.level === null ? line.level <= 2 : line.level <= active.level)) {
        open("other", line.text, line, line.level);
        continue;
      }
      push(line);
      continue;
    }

    if (line.kind === "text") {
      if (active && isPublicationSectionTitle(line.text)) {
        open("other", line.text, line, null);
        continue;
      }
      if (active && isPortfolioExtraSectionTitle(line.text)) {
        // Plain-text custom labels inside a job or school are not section
        // boundaries. Require the paragraph break instead of guessing.
        // After an explicit skills list, a known standalone non-skill
        // heading is a boundary even when paste has removed the paragraph gap.
        const next = lines.slice(index + 1).find(isContentLine);
        const afterSkillsList = active.kind === "skills" && active.lines.some(isContentLine) &&
          next !== undefined && (next.kind === "text" || next.kind === "bullet") &&
          !classifySectionTitle(next.text) && !isPortfolioExtraSectionTitle(next.text);
        if (separated || afterSkillsList) open("other", line.text, line, null);
        else push(line);
        continue;
      }
      // In a LinkedIn-style sidebar, a separated spoken-language section follows
      // Top Skills. A skill-category label elsewhere must retain its old meaning.
      if (active?.kind === "skills" && active.title.toLowerCase() === "top skills" &&
          separated && /^languages$/i.test(line.text) &&
          /\b(?:native|bilingual|professional|elementary|limited working)\b/i.test(lines.slice(index + 1).find(isContentLine)?.text ?? "")) {
        open("languages", line.text, line, null);
        continue;
      }
      const headingLike = line.style !== null || (wordCount(line.text) <= 6 && !/[.,;]$/.test(line.text));
      if (headingLike) {
        const exact = trainingOrTitle(classifySectionTitle(line.text), index, before, separated);
        const keyword = !exact && line.style !== null ? classifySectionTitle(line.text, { allowKeywords: true }) : null;
        const headingText = line.text.replace(/[:\s]+$/, "").trim();
        const wholeHeading = /^(?:(?:clinical|driving|teaching|military & civilian|relevant industry|professional|related|additional|technical|selected)\s+experience|(?:education|training)\s+(?:&|and)\s+(?:education|training|qualifications|licensure|licenses|certifications))$/i.test(headingText);
        const guarded = keyword && wholeHeading && (keyword.kind === "experience" || keyword.kind === "education") &&
          datedEntryFollows(keyword.kind) && active?.kind !== keyword.kind ? keyword : null;
        const match = exact ?? guarded;
        const acceptable = match && (line.style !== null || match.strength === "strong");
        // Two compact transitions have independent evidence: a degree
        // and a school immediately after work bullets; or a dated school
        // followed by a literal Skills title and a list. Do not relax the
        // general in-entry heading rule (e.g. Activities).
        const nearby = lines.slice(index + 1, index + 4).filter(isContentLine);
        const educationEvidence = nearby.map(candidate => candidate.text).join(" ");
        const lastWork = active?.kind === "experience" ? active.lines.at(-1) : undefined;
        // A complete sentence after an explicit job period gives the same
        // boundary evidence as a bullet; a bare company/title does not.
        const afterDatedSentence = lastWork?.kind === "text" &&
          /[.!?]$/.test(lastWork.text) && /\s[a-z]/.test(lastWork.text) &&
          !hasDateRange(lastWork.text) &&
          active?.lines.some(candidate => hasDateRange(candidate.text));
        const afterWorkEducation = !separated && active?.kind === "experience" &&
          (lastWork?.kind === "bullet" || afterDatedSentence) && /^education$/i.test(headingText) &&
          /\b(?:university|college|school|institute)\b/i.test(educationEvidence) &&
          /(?:\b(?:bachelor|master|doctorate|diploma|associate)\b|\b[BM]\.?[AS]\.?\b|\bPh\.?D\b)/i.test(educationEvidence) &&
          nearby.some(candidate => hasAnyDate(candidate.text));
        const nextSkill = nearby[0];
        const afterEducationSkills = !separated && active?.kind === "education" &&
          /^skills$/i.test(headingText) && active.lines.some(candidate => hasAnyDate(candidate.text)) &&
          !!nextSkill && (nextSkill.kind === "bullet" || /[,;|•·]/.test(nextSkill.text));
        // "Education" on a line of its own with a school below it, whatever stands above. Inside a job the same
        // word over that job's own list has more jobs below it.
        const tight = !separated && !!match && match.strength === "strong" && !!active && ENTRY_SECTIONS.has(active.kind) && match.kind !== active.kind &&
          /^\p{Lu}/u.test(line.text) && active.lines.some(isContentLine) && contentAgrees(lines, index, match.kind);
        // "Languages" between the name and the contact line, over a list of them.
        const side = match && match.strength === "weak" && !active && line.style === null && header.filter(isContentLine).length === 1 && !!lines[index + 1] && isContactRow(lines[index + 1]!, lines) &&
          sideKind(line.text) === match.kind && contentAgrees(lines, index + 1, match.kind);
        if (side) {
          open(match.kind, line.text, line, null);
          continue;
        }
        // Two headings with nothing between them, one from each column: the jobs do not belong to "Education".
        const stacked = !!match && match.strength === "strong" && !!active && !active.lines.length && before !== null && before.number === active.line && match.kind !== active.kind;
        if (stacked && active.kind === "experience" && ["education", "skills", "certifications", "languages"].includes(match.kind) && startsJob(lines, index + 1)) {
          if (!sections.some(section => section.kind === match.kind)) sections.push({ kind: match.kind, title: cleanTitle(line.text), lines: [], level: null, line: line.number });
          continue;
        }
        if (stacked && active.kind === "education" && match.kind === "experience") {
          open(match.kind, line.text, line, null);
          continue;
        }
        if (match && acceptable && (opensSection(line, match, active, separated) || afterWorkEducation || afterEducationSkills || tight)) {
          open(match.kind, line.text, line, null);
          continue;
        }
        const unlisted = match?.strength !== "strong" && !isPortfolioExtraSectionTitle(line.text) ? unlistedHeading(index, before, separated) : null;
        if (unlisted) {
          open(unlisted, line.text, line, null);
          continue;
        }
        // The entry parser should never see a structurally separate custom
        // heading as an undated employer. Prefer real entry evidence over
        // typography: roles, organization suffixes, locations and nearby dates
        // can all belong to an employer or school written in capitals.
        if (!match && active && (ENTRY_SECTIONS.has(active.kind) || active.kind === "skills") &&
            separated && (line.style === "caps" || line.style === "colon" || line.style === "bold") &&
            !(active.kind === "experience" && describesJob(line.text)) &&
            !hasAnyDate(line.text) && !line.links.length && !isShortCredentialCode(line.text) &&
            !isKnownShortCredentialCode(line.text) && !isDecoratedCredentialCode(line.text) &&
            !isEmployerLocationLike(line.text) && !roleScore(line.text) &&
            !/\b(?:inc|llc|ltd|limited|corp|corporation|company|co|group|hospital|schools?|university|college|institute|logistics|services|systems|solutions|partners|agency|bank|clinic)\.?$/i.test(line.text) &&
            active.lines.some(isContentLine)) {
          const next = lines.slice(index + 1).find(isContentLine);
          // Employers in capitals, with this job's dates left out: "OAK LODGE / Front Desk".
          const first = active.lines.find(isContentLine);
          const capsEmployer = active.kind === "experience" && line.style === "caps" && first?.style === "caps" && next === lines[index + 1] &&
            isContentLine(lines[index + 2] ?? line) && !!lines[index + 2] && namesJob(cleanTitle(line.text), next!.text);
          if (next && !capsEmployer && !roleScore(next.text) && !datedEntryFollows(active.kind) &&
              !classifySectionTitle(next.text) && !hasAnyDate(next.text)) {
            open("other", line.text, line, null);
            continue;
          }
        }
        // Unknown ALL-CAPS heading outside entry context ("VOLUNTEERING") becomes a custom section.
        if (
          !match &&
          line.style === "caps" &&
          active &&
          !ENTRY_SECTIONS.has(active.kind) &&
          active.kind !== "skills" &&
          // In an explicit certifications block, a compact credential on its own
          // line is content, not a new custom section. Keep real headings intact.
          !(active.kind === "certifications" && !isShortCustomSectionTitle(line.text) &&
            (isKnownShortCredentialCode(line.text) || isDecoratedCredentialCode(line.text) || !separated && isShortCredentialCode(line.text))) &&
          wordCount(line.text) <= 4 &&
          !/\d/.test(line.text)
        ) {
          open("other", line.text, line, null);
          continue;
        }
      }

      const labelled = active && labelledSection(line, index, active, before, separated);
      if (labelled) {
        const section = open(labelled.kind, labelled.title, line, null);
        section.inline = true;
        section.lines.push(syntheticLine(line, labelled.value));
        continue;
      }
      // A line below a "Label: value" line that says what it is starts its own section.
      const loose = active?.inline ? kindOfLooseLine(line) : null;
      if (active && loose && loose !== active.kind && !(loose === "skills" && (!separated || skillsKnown())) && !entryFollows(lines, index)) {
        open(loose, SECTION_TITLES[loose], line, null).inline = true;
        push(line);
        continue;
      }

      // Skills or a school above a job list that nothing announces.
      if (active && (active.inline || active.kind === "education" || active.kind === "skills" || active.kind === "certifications" || active.kind === "languages") &&
          separated && !workNamed() && startsJob(lines, index)) {
        open("experience", SECTION_TITLES.experience, line, null);
        push(line);
        continue;
      }

      // Inline one-liner: "Skills: TypeScript, React" or "Summary: Product-minded engineer…"
      const dashed = DASHED_SECTION_RE.exec(line.text);
      const inline = INLINE_SECTION_RE.exec(line.text) ?? (dashed && before !== null && listsItems(line) && classifySectionTitle(dashed[1]!)?.kind === "skills" ? dashed : null);
      if (inline && line.kind === "text" && !line.links.some((link) => (inline[1] ?? "").includes(link.label))) {
        const label = inline[1] ?? "";
        // "Abilities: lifting, forklift" in a résumé with no headings.
        const known = classifySectionTitle(label) ?? (active === null && before !== null && listsItems(line) && !entryFollows(lines, index) && kindOfLabel(label) === "skills" ? { kind: "skills" as const, strength: "strong" as const } : null);
        const credentials = isLicenseTitle(label) && !(active?.kind === "education" && /\b(?:course|class)/i.test(label)) && !(known?.kind === "education" && (isDegree(inline[2] ?? "") || looksLikeInstitution(inline[2] ?? "")));
        const match = known && !(credentials && known.kind === "education") ? known :
          (active && (ENTRY_SECTIONS.has(active.kind) || active.kind === "languages") && credentials ? { kind: "certifications" as const, strength: "weak" as const } : known);
        const spoken = match?.kind === "languages" && active?.kind !== "languages" && listsSpokenLanguages([inline[2] ?? ""]);
        // Inside entries, "Stack: …" / "Achievements: …" are entry labels; only a blank-line-separated, strong,
        // non-skills alias ("Education: …") breaks out. Inside Skills, weak labels ("Languages:", "Tools:") stay put.
        const blocked =
          active !== null &&
          (active.kind === match?.kind ||
            (ENTRY_SECTIONS.has(active.kind) && !(match?.strength === "strong" && ((separated && match.kind !== "skills") || (active.kind === "education" && match.kind === "certifications")))) ||
            (active.kind === "skills" && match?.strength !== "strong"));
        // A separate "Skills: …" or "Licenses: …" line after the last entry is a section of its own. Above
        // another entry, or directly under a job, it describes that job.
        const ownSection = !!match && active !== null && ENTRY_SECTIONS.has(active.kind) &&
          (match.kind === "skills" && match.strength === "strong" || spoken || match.kind === "certifications" && isLicenseTitle(label)) &&
          (separated || active.kind === "education") && !entryFollows(lines, index);
        const allowed = match && (ownSection || !blocked) && (ownSection || match.strength === "strong" || active === null || active.kind !== "summary");
        if (match && allowed) {
          const section = open(match.kind, inline[1] ?? "", line, null);
          section.inline = true;
          section.lines.push(syntheticLine(line, inline[2] ?? ""));
          continue;
        }
      }
    }

    push(line);
  }

  // Compact resumes sometimes omit work/education labels before a "Skills:" line.
  // Recover only the trailing, explicitly dated comma-delimited entries, never the identity/contact header.
  if (sections[0]?.kind === "skills" && !sections.some(s => s.kind === "experience" || s.kind === "education")) {
    const whole = [...header];
    const compact = recoverCompactEntries(header);
    // Entries in another layout above the compact ones have to be read together with them.
    const partial = header.some((_, i) => i > 0 && headsEntry(header, i)) || header.at(-1)?.kind === "bullet";
    if (compact.length && partial) {
      const all = recoverPreamble(whole);
      if (all.length) return { header: whole, sections: [...all, ...sections], inferred: true };
    }
    if (compact.length) return { header, sections: [...compact, ...sections], inferred: true };
  }
  if (sections.length === 0) return inferSections(header);
  // Every section is a "Label: value" line, so nothing announces the jobs above them either.
  const firstJob = header.findIndex((line, i) => i > 0 && isContentLine(line) && line.kind !== "bullet" && hasDateRange(line.text));
  if (firstJob > 0 && sections.every(s => s.inline) && !sections.some(s => s.kind === "experience") &&
      !isProse(header[firstJob]!.text) && kindOfLooseLine(header[firstJob]!) !== "education") {
    const inferred = inferSections(header);
    if (inferred.sections.length) return { header: inferred.header, sections: [...inferred.sections, ...sections], inferred: true };
  }
  const above = recoverPreamble(header);
  if (!above.length && !sections.some(s => s.kind === "experience")) {
    // Only a "Skills:" line is labelled, and the jobs stand above it with nothing to announce them.
    const opening = header.findIndex((line, i) => i > 0 && isContentLine(line) && hasDateRange(line.text));
    const jobLine = header[opening];
    if (jobLine && !isProse(jobLine.text) && kindOfLooseLine(jobLine) !== "education" && namedParts(jobLine) >= 2) {
      const inferred = inferSections(header);
      if (inferred.sections.length) return { header: inferred.header, sections: [...inferred.sections, ...sections], inferred: true };
    }
  }
  sections.unshift(...above);
  return { header, sections, inferred: false };
}

function recoverCompactEntries(header: SourceLine[]): RawSection[] {
  const recovered: RawSection[] = [];
  let start = header.length;
  while (start > 0) {
    const tail = header[start - 1]!;
    if (tail.kind === "blank" || tail.kind === "rule") { start--; continue; }
    // A trailing block can contain explicit bullets owned by the preceding
    // dated job line. Walk back only over bullets; require independent
    // complete date and title evidence before recovering the block.
    let anchorIndex = start - 1;
    while (anchorIndex >= 0 && header[anchorIndex]!.kind === "bullet") anchorIndex--;
    const line = header[anchorIndex];
    const hasBullets = anchorIndex !== start - 1;
    if (!line || line.kind !== "text" || line.links.length || /@/.test(line.text)) break;
    const date = findDateRange(line.text);
    if (!date || date.index + date.text.length !== line.text.length) break;
    const prefix = line.text.slice(0, date.index).trim();
    if (!/^[^,]{2,80},\s*[^,]{2,100},$/.test(prefix)) break;
    const degree = /^(?:[BM]\.?(?:A|S|Sc|Eng|Tech)\.?|M\.?B\.?A\.?|Ph\.?\s?D\.?|Bachelors?|Masters?|Doctorate|Diploma)\s+/i.test(prefix);
    const institution = /\b(?:university|college|institute|school|academy|polytechnic|hochschule)\b/i.test(prefix);
    const kind = degree && institution ? "education" : hasDateRange(line.text) ? "experience" : null;
    if (!kind || (hasBullets && (kind !== "experience" || !prefix.split(",").some(part => roleScore(part) > 0)))) break;
    recovered.unshift({ kind, title: kind === "experience" ? "Experience" : "Education", lines: header.slice(anchorIndex, start), level: null, line: line.number });
    start = anchorIndex;
  }
  if (recovered.length) header.splice(start);
  return recovered;
}

/**
 * Fallback for unstructured text with no headings: the first date-bearing line marks the start of work history,
 * everything before it is treated as the header (name, headline, contact, summary).
 */
function inferSections(lines: SourceLine[]): Outline {
  const firstDated = lines.findIndex((line, index) => index > 0 && isContentLine(line) && hasDateRange(line.text));
  if (firstDated <= 0) return { header: lines, sections: [], inferred: false };

  // Walk back over up to two title lines that belong to the first entry ("Acme Corp" above "Engineer, 2019–2021").
  let start = firstDated;
  for (let step = 0; step < 2; step++) {
    const previous = lines[start - 1];
    // "Box maker for Alder Foods, 44 West Third Street, Dayton, OH": an address makes a header long.
    if (!previous || !isContentLine(previous) || previous.kind === "bullet" || EMAIL_RE.test(previous.text) ||
        wordCount(peelStreetAddress(previous.text)?.value ?? previous.text) > 10) break;
    start--;
  }
  if (start === 0) start = firstDated;

  const anchor = lines[start] ?? lines[0];
  if (!anchor) return { header: lines, sections: [], inferred: false };
  return {
    header: lines.slice(0, start),
    sections: [{ kind: "experience", title: "Experience", lines: lines.slice(start), level: null, line: anchor.number }],
    inferred: true,
  };
}

/** Life events that explain time without a job. Support only: the line also has to read as a remark. */
const AWAY = /\b(?:(?:career|employment|work)\s+(?:break|gap)|gap\s+in\s+(?:my\s+)?(?:employment|work)|(?:a|my)\s+break\s+from|(?:time|year|years|months?|break|took|taken|taking|leave|laid)\s+(?:some\s+time\s+|time\s+|a\s+year\s+)?(?:off|away)|out\s+of\s+(?:work|the\s+work\s?force)|between\s+jobs|not\s+working|unemployed|sabbatical|(?:family|medical|parental|maternity|paternity)\s+leave|(?:stayed|staying|stay|was|been|were)\s+(?:at\s+)?home|home\s+(?:with|raising|caring|taking))\b/i;
const FAMILY = /\b(?:family|mother|mom|father|dad|parents?|grand(?:mother|father|ma|pa|parents?)|child(?:ren)?|kids?|son|daughter|twins|baby|newborn|husband|wife|spouse|brother|sister|relative|aunt|uncle)\b/i;
const CARING = /\b(?:car(?:e|ed|ing)\s+(?:for|of)|look(?:ed|ing)\s+after|rais(?:e|ed|ing)|help(?:ed|ing)?|tak(?:e|ing)\s+care|took\s+care|care(?:giver|taker)|with)\b/i;

/** The same words with the years between them, or put another way. Only for a sentence that stands alone between two jobs. */
const AWAY_ALONE = /\b(?:(?:was|been|were|stayed)\s+(?:off|away)|(?:took|taken|taking)(?:\s+\p{L}+){0,2}\s+(?:off|away)|(?:put|placed)\s+(?:\p{L}+\s+){0,2}(?:work|career|job|jobs|employment)\s+on\s+(?:hold|pause)|(?:paused|stopped)\s+(?:\p{L}+\s+){0,2}(?:work|working|career|employment))\b/iu;
const RAISING = /\b(?:car(?:ed|ing)\s+for|look(?:ed|ing)\s+after|rais(?:ed|ing)|help(?:ed|ing)|took\s+care|taking\s+care)\b/i;
/** "from early 2021 until late 2022", with every word that belongs to the years. */
const YEARS = /\s*\b(?:(?:from|since|between|in|during|for|until|till|to|through|thru|and|by|the)\s+)*(?:(?:early|mid|late|spring|summer|fall|autumn|winter|end|start|beginning|jan\p{L}*|feb\p{L}*|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug\p{L}*|sep\p{L}*|oct\p{L}*|nov\p{L}*|dec\p{L}*)\.?(?:[\s-]+of)?[\s-]+)?(?:19|20)\d{2}\b(?:\s*[-–—]\s*(?=(?:19|20)\d{2}))?/giu;

/**
 * A whole sentence with years of its own, set apart between the text of one job and the header of the next. Years
 * that lie within the job above belong to it: "Looked after two children from 2019 to 2021" is a nanny's duty there.
 */
function explainsGapAlone(text: string, lines: readonly SourceLine[], from: number, end: number): boolean {
  const years = [...text.matchAll(/\b(?:19|20)\d{2}\b/g)].map(match => Number(match[0]));
  if (!years.length || !/^\p{Lu}.*[.!]$/u.test(text) || wordCount(text) > 40 || /[|:]/.test(text) || lines[from]!.kind !== "text") return false;
  const above = lines.slice(0, from).findLast(isContentLine), below = lines.slice(end).findIndex(isContentLine);
  const next = below < 0 ? [] : lines.slice(end + below, end + below + 3);
  if (!above || above === lines[from - 1] || below < 1 || above.kind !== "bullet" && !/[.!?]$/.test(above.text) || !next.some(line => line.kind !== "bullet" && hasDateRange(line.text))) return false;
  const job = lines.slice(0, from).findLast(line => line.kind !== "bullet" && hasDateRange(line.text));
  const period = job && findDateRange(job.text)?.range;
  const start = period?.start?.year, last = period?.end?.isPresent ? Infinity : period?.end?.year;
  if (start == null || last == null || Math.min(...years) >= start && Math.max(...years) <= last) return false;
  const words = text.replace(YEARS, "").replace(/\s+/g, " ");
  if (words.split(" ").filter(word => /^\p{Ll}/u.test(word)).length < 3 || roleScore(words.split(/[,|]/)[0]!)) return false;
  return AWAY.test(words) || AWAY_ALONE.test(words) || FAMILY.test(words) && RAISING.test(words);
}

/** "2019 to 2021: home caring for my mother": dated, but nobody's job. "Stay at Home Parent" is a title someone chose. */
function explainsGap(text: string): boolean {
  const dates = findDateRange(text);
  const words = (dates ? removeDateText(text, dates) : text).replace(/^[\s(|:,–—-]+|[\s)|:,–—-]+$/g, "");
  if (wordCount(words) > 40) return false;
  const remark = /\b(?:i|my|me|we|our)\b/i.test(words) || words.split(/\s+/).slice(1).some(word => /^\p{Ll}{3,}/u.test(word)) ;
  return remark && !/^stay[- ]at[- ]home\b/i.test(words) &&
    (AWAY.test(words) || FAMILY.test(words) && CARING.test(words) && /\b(?:i|my)\b/i.test(words) && !roleScore(words.split(/[,|]/)[0]!));
}

const EXTRA_TITLE = "Additional information";
const blankFor = (line: SourceLine): SourceLine => ({ ...line, raw: "", text: "", kind: "blank", style: null, level: 0, links: [] });

/**
 * Takes the remarks about time away from work out of a job list. They are dated, so they would be read as jobs
 * and counted as experience. The text is kept as its own section.
 */
function takeGapRemarks(section: RawSection): SourceLine[] {
  const taken: SourceLine[] = [];
  const { lines } = section;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.kind !== "text" && line.kind !== "bullet") continue;
    const above = lines[i - 1];
    // Mid-paragraph, a line belongs to what it continues.
    if (above?.kind === "text" && line.kind === "text" && !/[.!?)]$/.test(above.text) && !hasDateRange(line.text)) continue;
    let end = i + 1;
    const joined = () => lines.slice(i, end).map(part => part.text).join(" ");
    while (end < lines.length && end < i + 4 && lines[end]!.kind === "text" && !/[.!?)]$/.test(lines[end - 1]!.text) &&
      (/^[\p{Ll}\d]/u.test(lines[end]!.text) && (!hasDateRange(lines[end]!.text) || /^(?:from|since|until|between)\b/.test(lines[end]!.text)) || wordCount(lines[end - 1]!.text) > 9 && isProse(joined() + " " + lines[end]!.text) && !hasDateRange(lines[end]!.text))) end++;
    const text = joined();
    const alone = !above || !isContentLine(above) || above.kind === "bullet" || line.text.startsWith("(") || hasDateRange(line.text);
    if (!alone || !hasAnyDate(text) && !(line.kind === "text" && (!above || !isContentLine(above)) && !isContentLine(lines[end] ?? blankFor(line))) || !explainsGap(text) && !explainsGapAlone(text, lines, i, end)) continue;
    // Bullets under a dated job are that job's, even when one mentions leave.
    if (line.kind === "bullet" && !hasDateRange(text)) continue;
    const wrapped = end;
    // What is written about it straight below: sentences, not the next job's header.
    if (line.kind === "text") {
      while (end < lines.length && isContentLine(lines[end]!) && (lines[end]!.kind === "bullet" || /[.!?]$/.test(lines[end]!.text) && /\s\p{Ll}/u.test(lines[end]!.text)) &&
        !hasAnyDate(lines[end]!.text)) end++;
    }
    if (text !== line.text) lines[i] = { ...line, text, raw: text };
    for (let at = i; at < end; at++) {
      if (at === i || at >= wrapped) taken.push(lines[at]!);
      lines[at] = blankFor(lines[at]!);
    }
    i = end - 1;
  }
  return taken;
}

/** "Willing to relocate": a few words that name nothing, neither a title nor an employer. */
function namesNothing(text: string): boolean {
  const words = text.replace(/[.!]$/, "").split(/\s+/);
  return /^\p{Lu}/u.test(text) && words.length >= 3 && words.length <= 14 && !hasAnyDate(text) && !/[:|/]|\s[-–—]\s|\b(?:at|for)\s+\p{Lu}/u.test(text) && !(text.includes(",") && words.length < 7) &&
    words.slice(1).every(word => /^(?:\p{Ll}|I\b|\d|&)/u.test(word) || namesSpokenLanguage(word)) && roleScore(text.split(",")[0]!) === 0 && !looksLikeInstitution(text);
}

/** Remarks that stand alone below the last job, once that job has its own text, are not one more job. */
function takeClosingRemarks(section: RawSection): SourceLine[] {
  const { lines } = section;
  const lastJob = lines.findLastIndex(line => line.kind !== "bullet" && hasDateRange(line.text));
  if (lastJob < 0) return [];
  let start = lines.length;
  for (let i = lines.length - 1; i > lastJob; i--) {
    const line = lines[i]!;
    if (!isContentLine(line)) continue;
    if (line.kind !== "text" || isContentLine(lines[i - 1]!) || !namesNothing(line.text)) break;
    start = i;
  }
  if (!lines.slice(lastJob + 1, start).some(line => line.kind === "bullet" || readsAsSentence(line.text) || isProse(line.text))) return [];
  const taken = lines.slice(start).filter(isContentLine);
  section.lines = lines.slice(0, start);
  return taken;
}

/** Unpaid work in a résumé with no headings: nobody listed it under Experience, so it is not counted as a job. */
function takeVolunteering(section: RawSection): SourceLine[] {
  const taken: SourceLine[] = [];
  const { lines } = section;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (line.kind !== "text" || isContentLine(lines[i - 1] ?? blankFor(line)) || !/^(?:unpaid\b|volunteer(?:ed|ing)?\b)/i.test(line.text)) continue;
    let end = i;
    while (end < lines.length && isContentLine(lines[end]!)) end++;
    if (!lines.slice(i, Math.min(end, i + 3)).some(part => hasAnyDate(part.text))) continue;
    for (; i < end; i++) {
      taken.push(lines[i]!);
      lines[i] = blankFor(lines[i]!);
    }
  }
  return taken;
}

/** The parts of a line that names a school and a degree or certificate from there with one year, or null. */
function isSchoolRow(line: SourceLine, listed: boolean): boolean {
  if (line.kind !== "text" || line.links.length || !hasAnyDate(line.text) || hasDateRange(line.text) || isProse(line.text) || wordCount(line.text) > 16) return false;
  const parts = removeDateText(line.text, findDateRange(line.text)!).split(/\s*[|,(]\s*|\s+[-–—]\s+/).map(part => part.replace(/[\s,)]+$/, "")).filter(Boolean);
  // "Certificate Clerk" and "Certificate Office" are a job and a place.
  const isPaper = (part: string) => namesDegree(part) && !/^(?:certificate|diploma)s?\s+(?!in\b|of\b)/i.test(part);
  const isSchool = (part: string) => (looksLikeInstitution(part) || /\bhigh school\b/i.test(part)) && !/^high school diploma$/i.test(part);
  const paper = parts.findIndex(part => isPaper(part) && !isSchool(part)), school = parts.findIndex(isSchool);
  if (paper < 0 || paper > 1 || parts.some((part, i) => i !== paper && i !== school && roleScore(part) > 0)) return false;
  return school >= 0 && school <= 2 || listed && paper === 1 && wordCount(parts[0]!) >= 2 && !endsLikeTitle(parts[0]!.replace(/\bcent(?:er|re)$/i, ""));
}

/**
 * Takes the schools out that stand between two jobs or above the first, one to a line. Below the last job
 * `splitTail` finds them. `listed`: an Education heading stands somewhere with nothing below it.
 */
function takeSchools(section: RawSection, listed: boolean): SourceLine[] {
  const taken: SourceLine[] = [];
  const { lines } = section;
  const rows = new Set(lines.filter(line => isSchoolRow(line, listed)));
  if (!rows.size) return taken;
  lines.forEach((line, i) => {
    if (!rows.has(line)) return;
    const above = lines.slice(0, i).findLast(other => !rows.has(other));
    // "Cashier" straight above makes the school an employer.
    if (above && above.kind === "text" && !hasAnyDate(above.text) && !/[.!?]$/.test(above.text) && !isLocationLike(above.text) && lines[i - 1] === above) return;
    const next = lines[i + 1];
    if (next && (next.kind === "bullet" || next.kind === "text" && next.indent > line.indent && !rows.has(next))) return;
    const below = lines.slice(i + 1).filter(other => isContentLine(other) && !rows.has(other)).slice(0, 4), [head] = below;
    if (!head || head.kind === "bullet" || isProse(head.text) || readsAsSentence(head.text)) return;
    const duties = below.findIndex(other => other.kind === "bullet"), header = duties < 0 ? below : below.slice(0, duties);
    const dated = header.some(other => hasDateRange(other.text) && !kindOfLooseLine(other));
    const titled = head.text.split(/\s*[|,]\s*|\s+[-–—]\s+|\s(?:at|for)\s/).some(endsLikeTitle);
    if (!dated && !(titled && (duties > 0 || header.some(other => hasAnyDate(other.text))))) return;
    taken.push(line);
  });
  section.lines = lines.map(line => taken.includes(line) ? blankFor(line) : line);
  return taken;
}

/** Closes each job list where its jobs end, and keeps what is not a job in sections of its own. */
function settleJobs(outline: Outline): Outline {
  const sections: RawSection[] = [];
  const remarks: SourceLine[] = [];
  const unpaid: SourceLine[] = [];
  // A heading with nothing below it announces what stands somewhere else.
  const known = new Set(outline.sections.filter(section => section.lines.some(isContentLine)).map(section => section.kind));
  const listed = !known.has("education") && outline.sections.some(section => section.kind === "education");
  const schooling: SourceLine[] = [];
  for (const [index, section] of outline.sections.entries()) {
    sections.push(section);
    if (section.kind === "education" && !outline.sections.slice(index + 1).some(later => later.kind === "education")) {
      const { schools, rest } = splitSchoolTail(section.lines, known);
      section.lines = schools;
      sections.push(...rest);
    }
    if (section.kind !== "experience") continue;
    section.lines = [...section.lines];
    schooling.push(...takeSchools(section, listed));
    remarks.push(...takeGapRemarks(section));
    if (outline.inferred) unpaid.push(...takeVolunteering(section));
    // A job list that goes on in the next section has not ended.
    if (outline.sections.slice(index + 1).some(later => later.kind === "experience")) continue;
    const { jobs, rest } = splitTail(section.lines, outline.inferred ? null : known);
    section.lines = jobs;
    sections.push(...rest);
    remarks.push(...takeClosingRemarks(section));
  }
  const asExtra = (title: string, lines: SourceLine[]) => {
    if (lines.length) sections.push({ kind: "other", title, lines, level: null, line: lines[0]!.number });
  };
  if (schooling.length) addSchools(sections, schooling);
  asExtra("Volunteering", unpaid);
  asExtra(EXTRA_TITLE, remarks);
  return { ...outline, sections: sections.filter(section => section.kind !== "experience" || section.lines.some(isContentLine)) };
}

/**
 * A job list ends with the school, skills, licences and languages written straight below the last job, when
 * they have no heading. The first line there that says what it is, after a gap or naming a school, closes the
 * list. `headed` holds the sections the résumé does name: there a list is only taken for skills when no
 * section has them, and when the other jobs have no such list of their own.
 */
function splitTail(lines: SourceLine[], headed: ReadonlySet<SectionKind> | null): { jobs: SourceLine[]; rest: RawSection[] } {
  // "Deck hand, Oak High School, 2010 - 2015" is a job there.
  const isSchool = (line: SourceLine) => kindOfLooseLine(line) === "education" && !isJobAtSchool(line);
  // So is "Oak High School, 2010 - 2015" straight below "Cashier".
  const belowRole = (i: number) => lines[i - 1]?.kind === "text" && !hasAnyDate(lines[i - 1]!.text) && wordCount(lines[i - 1]!.text) <= 5 && roleScore(lines[i - 1]!.text) > 0;
  const lastJob = lines.findLastIndex((line, i) => line.kind !== "bullet" &&
    (hasDateRange(line.text) && (!isSchool(line) || belowRole(i) && !namesDegree(line.text)) || isJobAtSchool(line)));
  const gapAbove = (i: number) => !isContentLine(lines[i - 1] ?? lines[i]!);
  const isDated = (line: SourceLine) => line.kind !== "bullet" && hasAnyDate(line.text) && !kindOfLooseLine(line);
  // The kinds of line that the other jobs have too, set off in the same way.
  const usual = new Set(headed && lastJob > 0 ? lines.slice(0, lastJob).flatMap((line, i) => i > 0 && gapAbove(i) && isContentLine(line) ? [kindOfLooseLine(line)] : []) : []);
  // Every job is only a header, so there is no text of theirs to confuse with what follows.
  const bare = lines.slice(0, lastJob + 1).filter(line => line.kind !== "bullet" && hasDateRange(line.text)).length >= 2 &&
    !lines.slice(0, lastJob + 1).some(line => line.kind === "bullet" || isProse(line.text) || readsAsSentence(line.text));
  let at = -1;
  for (let i = lastJob + 1; i < lines.length && at < 0; i++) {
    const line = lines[i]!;
    const separated = gapAbove(i);
    const nextLine = lines[i + 1];
    const titled = isContentLine(line) ? kindUnderTitle(lines, i) : null;
    const kind = isContentLine(line) ? titled ?? kindOfLooseLine(line) : null;
    const text = nextLine?.kind === "text" && looksLikeInstitution(line.text) && isDegree(nextLine.text) ? `${line.text}, ${nextLine.text}` : line.text;
    // A year of its own or a degree: no employer's name is written that way.
    const above = lines[i - 1];
    // "Clerk" on the line above makes the school an employer.
    const underTitle = !separated && above?.kind === "text" && !hasAnyDate(above.text) && /^\p{Lu}/u.test(above.text) && !describesWork(above.text) && !/[.!?]$/.test(above.text);
    const schooling = !underTitle && !isJobAtSchool(line) && kind === "education" && /^\p{Lu}/u.test(text) && (looksLikeInstitution(text) || namesDegree(text)) && hasAnyDate(text) && !hasDateRange(line.text) && !roleScore(text.split(/[,|]/)[0]!);
    const belowBullet = /^\p{Lu}/u.test(line.text) && (lines[i - 1]?.kind === "bullet" && !/,$/.test(lines[i - 1]!.text) ||
      kind === "certifications" && hasAnyDate(line.text) && /[.!?]$/.test(lines[i - 1]?.text ?? "") ||
      bare && i === lastJob + 1 && (kind === "certifications" || kind === "languages") && !roleScore(line.text));
    if (headed && kind) {
      // Under a job without its dates, or above one, the line is that job's own.
      const below = lines.slice(i + 1).find(isContentLine);
      if (!separated && !schooling && !belowBullet || lastJob < 0 || usual.has(kind) || below?.kind === "bullet" || lines.slice(i + 1).some(isDated) ||
          kind === "skills" && (headed.has("skills") || roleScore(line.text.split(",")[0]!) > 0) ||
          kind === "education" && !titled && (headed.has("education") || !hasAnyDate(text) && !namesDegree(text)) ||
          // The job above has to be complete: a gap can also stand between its header and its text.
          !schooling && !lines.slice(lastJob + 1, i).some(isContentLine) && lines.slice(0, lastJob).some(other => other.kind === "bullet" || isProse(other.text))) continue;
    }
    // "Oak School District" straight below the last job's dates is its employer.
    if (kind && (separated || schooling || (headed || bare) && belowBullet || i > lastJob + 1 && (kind === "education" || lines[i - 1]!.kind === "bullet")) &&
        !(nextLine && isContentLine(nextLine) && roleScore(nextLine.text) > 0 && !separated)) at = i;
  }
  if (at < 0) return { jobs: lines, rest: [] };
  return { jobs: lines.slice(0, at), rest: sectionsOf(lines, at) };
}

/**
 * The kind of an unknown title standing over a line that says what it is: "Handy with" over a list, "Classroom
 * time" over a school. A title over a school could be a job there, so the school has to come with a degree.
 */
function kindUnderTitle(lines: readonly SourceLine[], index: number): Exclude<ReturnType<typeof kindOfLooseLine>, null> | null {
  const line = lines[index]!;
  if (!hasHeadingShape(line) || kindOfLooseLine(line) || hasAnyDate(line.text) || roleScore(line.text) || isContentLine(lines[index - 1] ?? line)) return null;
  const below = lines.findIndex((other, i) => i > index && isContentLine(other));
  if (below < 0 || below > index + 2) return null;
  const kind = kindOfLooseLine(lines[below]!);
  return kind === "education" && !namesDegree(lines[below]!.text) ? null : kind;
}

/** Skills, licences or languages written below the last school with no heading of their own. */
function splitSchoolTail(lines: SourceLine[], known: ReadonlySet<SectionKind>): { schools: SourceLine[]; rest: RawSection[] } {
  const keep = { schools: lines, rest: [] };
  const lastSchool = lines.findLastIndex(line => isContentLine(line) && (namesDegree(line.text) || looksLikeInstitution(line.text) || kindOfLooseLine(line) === "education"));
  if (lastSchool < 0) return keep;
  for (let i = lastSchool + 1; i < lines.length; i++) {
    const line = lines[i]!;
    const kind = isContentLine(line) ? kindOfLooseLine(line) : null;
    if (!kind || kind === "education" || known.has(kind) || /\b(?:honou?r|dean|award|member|club|team|gpa)/i.test(line.text)) continue;
    const separated = !isContentLine(lines[i - 1]!);
    if (!separated && (kind === "skills" || !/^\p{Lu}/u.test(line.text)) || !separated && !hasAnyDate(lines.slice(0, i).map(other => other.text).join(" "))) continue;
    if (lines.slice(i + 1).some(other => other.kind === "bullet" || hasAnyDate(other.text) && !kindOfLooseLine(other))) continue;
    return { schools: lines.slice(0, i), rest: sectionsOf(lines, i) };
  }
  return keep;
}

/** The lines from `at` on as sections of their own, each named for what its lines say. */
function sectionsOf(lines: readonly SourceLine[], at: number): RawSection[] {
  const rest: RawSection[] = [];
  const gapAbove = (i: number) => !isContentLine(lines[i - 1] ?? lines[i]!);
  const add = (kind: SectionKind, title: string, line: SourceLine) => rest.push({ kind, title, lines: [line], level: null, line: line.number });
  lines.slice(at).forEach((line, i) => {
    const titled = isContentLine(line) ? kindUnderTitle(lines, at + i) : null;
    if (titled) {
      rest.push({ kind: titled, title: cleanTitle(line.text), lines: [], level: null, line: line.number });
      return;
    }
    const kind = isContentLine(line) ? kindOfLooseLine(line, 2) : null;
    const section = rest.at(-1);
    // A sentence set apart from a list is not part of it.
    const remark = !kind && !!section && isContentLine(line) && line.kind === "text" && gapAbove(at + i) && section.kind !== "other" &&
      (readsAsSentence(line.text) || isProse(line.text) || section.kind === "languages");
    if (remark) add("other", EXTRA_TITLE, line);
    else if (kind === "skills" && line.kind === "text") {
      // "Safe servicing, key cutting, Somali": a bare language that closes the list.
      const items = splitList(line.text), spoken = items.slice(items.findLastIndex(item => !statesLanguages(item)) + 1);
      const own = spoken.length ? syntheticLine(line, items.slice(0, -spoken.length).join(", ")) : line;
      if (section?.kind === "skills") section.lines.push(own);
      else add("skills", SECTION_TITLES.skills, own);
      if (spoken.length) add("languages", SECTION_TITLES.languages, syntheticLine(line, spoken.join(", ")));
    } else if (section && (!kind || kind === section.kind)) section.lines.push(line);
    else if (kind) add(kind, SECTION_TITLES[kind], line);
  });
  return rest;
}
