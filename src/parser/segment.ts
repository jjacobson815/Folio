import { findDateRange, hasDateRange, hasAnyDate } from "./dates";
import { isContentLine, isShortCredentialCode, isKnownShortCredentialCode, isDecoratedCredentialCode, syntheticLine, type SourceLine } from "./lines";
import { classifySectionTitle, ENTRY_SECTIONS, isBilingualSectionTitle, isPublicationSectionTitle, isShortCustomSectionTitle, isPortfolioExtraSectionTitle, SECTION_TITLES, type SectionKind, type SectionMatch } from "./sections";
import { listsSpokenLanguages } from "./languages";
import { inferHeading, isLicenseTitle, kindOfLooseLine, namedParts } from "./headings";
import { isDegree, looksLikeInstitution } from "./interpret";
import { namesJob } from "./job-pattern";
import { isProse } from "./entries";
import { headsEntry, recoverPreamble } from "./preamble";
import { smartCase, wordCount } from "./text";
import { roleScore } from "./roles";
import { isEmployerLocationLike, isLocationLike } from "./contact";

export interface RawSection {
  kind: SectionKind;
  title: string;
  lines: SourceLine[];
  /** Markdown heading level that opened the section, or null for caps/colon/bold/inline headings. */
  level: number | null;
  /** 1-based line of the heading. */
  line: number;
}

export interface Outline {
  header: SourceLine[];
  sections: RawSection[];
  /** True when sections were inferred heuristically because the text had no recognisable headings. */
  inferred: boolean;
}

const INLINE_SECTION_RE = /^([^:]{2,40}):\s+(\S.*)$/;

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

  let anySkills: boolean | null = null;
  const skillsKnown = () => anySkills ??= lines.some(line => line.kind !== "bullet" && line.text.length <= 60 &&
    classifySectionTitle(INLINE_SECTION_RE.exec(line.text)?.[1] ?? line.text)?.kind === "skills");
  /** The kind of an unlisted heading, judged by its shape and by what follows it. */
  const unlistedHeading = (index: number, before: SourceLine | null, separated: boolean): SectionKind | null => {
    const identity = header.filter(isContentLine);
    // The first line is the name, whatever it looks like.
    if (!identity.length && !current) return null;
    return inferHeading(lines, index, {
      active: (current as RawSection | null)?.kind ?? null, separated, previous: before, skillsKnown,
      headlineSeen: identity.slice(1).some(l => l.kind !== "bullet" && !/@|\d{3}/.test(l.text) && !isLocationLike(l.text)),
    });
  };

  /** "TRAINING" can head schooling or a list of cards and courses; its content decides. */
  const trainingOrTitle = (match: SectionMatch | null, index: number, before: SourceLine | null, separated: boolean): SectionMatch | null =>
    match?.kind === "education" && match.strength === "weak" && isLicenseTitle(lines[index]!.text) && unlistedHeading(index, before, separated) === "certifications"
      ? { kind: "certifications", strength: "weak" } : match;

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
        if (match && acceptable && (opensSection(line, match, active, separated) || afterWorkEducation || afterEducationSkills)) {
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

      // Inline one-liner: "Skills: TypeScript, React" or "Summary: Product-minded engineer…"
      const inline = INLINE_SECTION_RE.exec(line.text);
      if (inline && line.kind === "text" && !line.links.some((link) => (inline[1] ?? "").includes(link.label))) {
        const label = inline[1] ?? "";
        const known = classifySectionTitle(label);
        const credentials = isLicenseTitle(label) && !(known?.kind === "education" && (isDegree(inline[2] ?? "") || looksLikeInstitution(inline[2] ?? "")));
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
    if (!previous || !isContentLine(previous) || previous.kind === "bullet" || wordCount(previous.text) > 10) break;
    start--;
  }
  if (start === 0) start = firstDated;

  const anchor = lines[start] ?? lines[0];
  if (!anchor) return { header: lines, sections: [], inferred: false };
  const { jobs, rest } = splitTail(lines.slice(start));
  return {
    header: lines.slice(0, start),
    sections: [{ kind: "experience", title: "Experience", lines: jobs, level: null, line: anchor.number }, ...rest],
    inferred: true,
  };
}

/**
 * A résumé without headings ends with its school, skills, licences and languages written straight below the
 * last job. The first line there that says what it is, after a gap or naming a school, closes the job list.
 */
function splitTail(lines: SourceLine[]): { jobs: SourceLine[]; rest: RawSection[] } {
  const isSchool = (line: SourceLine) => kindOfLooseLine(line) === "education";
  const lastJob = lines.findLastIndex(line => line.kind !== "bullet" && hasDateRange(line.text) && !isSchool(line));
  let at = -1;
  for (let i = lastJob + 1; i < lines.length && at < 0; i++) {
    const separated = !isContentLine(lines[i - 1] ?? lines[i]!);
    const nextLine = lines[i + 1];
    const kind = isContentLine(lines[i]!) ? kindOfLooseLine(lines[i]!) : null;
    // "Oak School District" straight below the last job's dates is its employer.
    if (kind && (separated || i > lastJob + 1 && (kind === "education" || lines[i - 1]!.kind === "bullet")) &&
        !(nextLine && isContentLine(nextLine) && roleScore(nextLine.text) > 0 && !separated)) at = i;
  }
  if (at < 0) return { jobs: lines, rest: [] };
  const rest: RawSection[] = [];
  for (const line of lines.slice(at)) {
    const kind = isContentLine(line) ? kindOfLooseLine(line, 2) : null;
    const section = rest.at(-1);
    if (section && (!kind || kind === section.kind)) section.lines.push(line);
    else if (kind) rest.push({ kind, title: SECTION_TITLES[kind], lines: [line], level: null, line: line.number });
  }
  return { jobs: lines.slice(0, at), rest };
}
