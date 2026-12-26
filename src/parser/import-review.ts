import { findDateRange } from "./dates";
import { interpretEntrySection, interpretExperience } from "./interpret";
import { isContentLine, readLines, tokenize } from "./lines";
import { omitReferenceLines } from "./references";
import { segment } from "./segment";
import { normalizeSource } from "./text";
import type { Diagnostic, ParseResult } from "./types";

const COMPANY_ABBREVIATION = /\b(?:inc|ltd|corp|co|llc|plc|jr|sr|st|mt|dr|mr|ms|mrs|eng|mgr|asst|dept|assoc|prof|ph\.d|m\.d|b\.s|m\.s)\.$/i;

/** Shared with the report, which offers to swap the two on this item. */
export const UNSURE_JOB_MESSAGE = "Check this job: Folio wasn't sure which part is the job title and which is the employer.";

function looksLikeSentence(value: string): boolean {
  const text = value.trim();
  return /[!?]$/.test(text) || (/\.$/.test(text) && !COMPANY_ABBREVIATION.test(text) && !/\b[A-Z]\.$/.test(text));
}

function looksLikePagination(value: string): boolean {
  const text = value.trim();
  if (/^page\s+\d+(?:\s+(?:of|\/)\s*\d+)?$/i.test(text)) return true;
  const fraction = /^(\d+)\s*(?:of|\/)\s*(\d+)$/i.exec(text);
  return Boolean(fraction && Number(fraction[1]) >= 1 && Number(fraction[1]) <= Number(fraction[2]));
}

function looksLikeDate(value: string): boolean {
  const text = value.trim();
  const match = findDateRange(text);
  return Boolean(match && match.index === 0 && match.text.length === text.length);
}

/** Local, non-blocking review of suspicious imported fields. Anchor missing values to the
 * relevant section/entry, not an invented source location. Does not change Resume or ParseResult. */
export function reviewImportedResume(result: ParseResult, source: string): Diagnostic[] {
  if (result.isEmpty || !source.trim()) return [];
  const lines = (result.format === "json" ? tokenize : readLines)(normalizeSource(source));
  const firstLine = lines.find(isContentLine)?.number ?? 1;
  const outline = result.format === "json" ? null : segment(omitReferenceLines(lines).lines);
  const workSections = outline?.sections.filter(section => section.kind === "experience") ?? [];
  const skillSections = outline?.sections.filter(section => section.kind === "skills") ?? [];
  // Match the same entry order/filter as the structured parser. JSON uses textual field anchors instead.
  const rawJobs = workSections.flatMap(section => interpretEntrySection(section, "experience"))
    .filter(entry => {
      const job = interpretExperience(entry);
      return Boolean(job.role || job.company || job.highlights.length || job.summary);
    });
  const warnings: Diagnostic[] = [];
  function warn(code: string, message: string, line: number) {
    warnings.push({ level: "warning", code, message, line });
  }

  const normalized = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();
  const findLine = (value: string, candidates = lines): number | undefined => {
    if (!value.trim()) return undefined;
    const needle = normalized(value);
    return candidates.find(line => normalized(line.text).includes(needle) || normalized(line.raw).includes(needle))?.number;
  };

  if (!result.resume.basics.name.trim() || result.diagnostics.some(d => d.code === "name-from-email")) {
    warn("import-review-name", "Check your name: Folio couldn't find it in the résumé.", firstLine);
  }

  // An unsure job gets one item: it already asks to check the title and employer.
  const unsureLines = new Set(result.diagnostics.filter(d => d.code === "job-title-employer-unsure").map(d => d.line));
  let previousJobLine = 0;
  const jobAnchor = (index: number, role: string, company: string): number => {
    if (rawJobs[index]) return rawJobs[index]!.line;
    const candidates = lines.filter(line => line.number >= previousJobLine);
    return findLine(role, candidates) ?? findLine(company, candidates) ?? workSections[0]?.line ?? firstLine;
  };
  result.resume.experience.forEach((job, index) => {
    const anchor = jobAnchor(index, job.role, job.company);
    previousJobLine = anchor + 1;
    const entry = rawJobs[index];
    // In JSON, the employer may precede the role. Prefer the closest matching field
    // to this entry instead of jumping to an earlier job with the same employer.
    const nearby = result.format === "json" ? [...lines].sort((a, b) => Math.abs(a.number - anchor) - Math.abs(b.number - anchor)) : [];
    const fieldLine = (value: string) => entry?.header.find(header => normalized(header.text).includes(normalized(value)))?.line ?? findLine(value, nearby) ?? anchor;
    const label = "Job " + (index + 1);
    if (!job.company.trim() && !unsureLines.has(anchor)) warn("import-review-employer", label + " has no employer. Check the job heading.", anchor);
    if (!job.period?.start?.year && !job.period?.end?.year && !job.period?.end?.isPresent) {
      warn("import-review-dates", label + " has no dates. Check when it started and ended.", anchor);
    }
    if (job.role.length > 80 || looksLikeSentence(job.role)) {
      warn("import-review-title", label + "'s title looks unusually long or like a sentence. Check the heading.", fieldLine(job.role));
    }
    if (job.company.length > 80 || looksLikeSentence(job.company)) {
      warn("import-review-company", label + "'s employer looks unusually long or like a sentence. Check the heading.", fieldLine(job.company));
    }
  });

  for (const { code, line } of result.diagnostics) {
    if (code === "job-title-employer-unsure") {
      warn("import-review-title", UNSURE_JOB_MESSAGE, line ?? firstLine);
    }
  }

  const skillLines = skillSections.flatMap(section => section.lines);
  for (const group of result.resume.skills) {
    for (const skill of group.items) {
      if (looksLikeDate(skill) || looksLikePagination(skill)) {
        warn("import-review-skill", "A skill looks like a date or page number. Check the skills section.",
          findLine(skill, skillLines) ?? findLine(skill) ?? skillSections[0]?.line ?? firstLine);
      }
    }
  }

  if (result.resume.experience.length && result.resume.experience.every(job => job.highlights.length === 0)) {
    const job = result.resume.experience[0]!;
    warn("import-review-bullets", "Folio found jobs but no bullet points. Check that your highlights came through.",
      rawJobs[0]?.line ?? findLine(job.role) ?? findLine(job.company) ?? workSections[0]?.line ?? firstLine);
  }
  return warnings;
}
