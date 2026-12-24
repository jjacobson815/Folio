import type { DateRange, Education, Resume } from "@/parser/types";
import { extractJobRequirements } from "./extract-ad";
import { findTermsInText, TERM_BY_KEY, textMatchesTerm, type TermEntry } from "./synonyms";
import type {
  CompareOptions,
  EducationLevel,
  JobRequirement,
  MatchReport,
  RequirementMatch,
  ResumeEvidence,
} from "./types";

interface IndexedResumeLine {
  section: string;
  line: string;
  /** True when the line comes from experience/projects/summary (useful for duties). */
  isWorkLine: boolean;
}

const EDUCATION_RANK: Record<EducationLevel, number> = {
  high_school: 1,
  associate: 2,
  bachelor: 3,
  master: 4,
  doctorate: 5,
};

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
  "in", "into", "is", "it", "its", "of", "on", "or", "our", "per", "that", "the",
  "their", "them", "they", "this", "to", "using", "with", "within", "work", "working",
  "ability", "able", "across", "all", "both", "daily", "ensure", "ensuring", "including",
  "must", "new", "other", "related", "required", "strong", "team", "teams", "through",
  "various", "well", "will", "your",
]);

function formatPeriod(period: DateRange | null): string {
  if (!period) return "";
  const start = period.start?.raw ?? "";
  const end = period.end?.isPresent ? "Present" : (period.end?.raw ?? "");
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

function indexResumeLines(resume: Resume): IndexedResumeLine[] {
  const lines: IndexedResumeLine[] = [];

  if (resume.basics.headline.trim()) {
    lines.push({ section: "Headline", line: resume.basics.headline.trim(), isWorkLine: true });
  }
  for (const s of resume.basics.summary) {
    if (s.trim()) {
      lines.push({ section: "Summary", line: s.trim(), isWorkLine: true });
    }
  }
  for (const group of resume.skills) {
    const items = group.items.map((item) => item.trim()).filter(Boolean);
    if (items.length === 0) continue;
    const prefix = group.category.trim() ? `${group.category.trim()}: ` : "";
    lines.push({
      section: "Skills",
      line: `${prefix}${items.join(", ")}`,
      isWorkLine: false,
    });
  }
  for (const exp of resume.experience) {
    const periodText = formatPeriod(exp.period);
    const headerParts = [exp.role.trim(), exp.company.trim() ? `at ${exp.company.trim()}` : ""].filter(Boolean);
    const header = periodText ? `${headerParts.join(" ")} (${periodText})` : headerParts.join(" ");
    if (header) {
      lines.push({ section: "Experience", line: header, isWorkLine: true });
    }
    if (exp.summary?.trim()) {
      lines.push({ section: "Experience", line: exp.summary.trim(), isWorkLine: true });
    }
    for (const h of exp.highlights) {
      if (h.trim()) {
        lines.push({ section: "Experience", line: h.trim(), isWorkLine: true });
      }
    }
    if (exp.technologies.length > 0) {
      lines.push({
        section: "Experience",
        line: `Technologies: ${exp.technologies.join(", ")}`,
        isWorkLine: false,
      });
    }
  }
  for (const proj of resume.projects) {
    const header = [proj.name.trim(), proj.role?.trim() ? `(${proj.role.trim()})` : ""].filter(Boolean).join(" ");
    if (header) {
      lines.push({ section: "Projects", line: header, isWorkLine: true });
    }
    if (proj.description?.trim()) {
      lines.push({ section: "Projects", line: proj.description.trim(), isWorkLine: true });
    }
    for (const h of proj.highlights) {
      if (h.trim()) {
        lines.push({ section: "Projects", line: h.trim(), isWorkLine: true });
      }
    }
    if (proj.technologies.length > 0) {
      lines.push({
        section: "Projects",
        line: `${proj.name.trim()} technologies: ${proj.technologies.join(", ")}`,
        isWorkLine: false,
      });
    }
  }
  for (const edu of resume.education) {
    const parts = [edu.degree, edu.field ? `in ${edu.field}` : null, edu.institution].filter(Boolean);
    if (parts.length > 0) {
      lines.push({ section: "Education", line: parts.join(", "), isWorkLine: false });
    }
    for (const d of edu.details) {
      if (d.trim()) {
        lines.push({ section: "Education", line: d.trim(), isWorkLine: false });
      }
    }
  }
  for (const cert of resume.certifications) {
    const parts = [cert.name.trim(), cert.issuer?.trim() ? `— ${cert.issuer.trim()}` : ""].filter(Boolean);
    if (parts.length > 0) {
      lines.push({ section: "Certifications", line: parts.join(" "), isWorkLine: false });
    }
  }
  for (const award of resume.awards) {
    if (award.title.trim()) {
      lines.push({ section: "Awards", line: award.title.trim(), isWorkLine: false });
    }
    if (award.summary?.trim()) {
      lines.push({ section: "Awards", line: award.summary.trim(), isWorkLine: false });
    }
  }
  for (const lang of resume.languages) {
    const line = lang.fluency ? `${lang.language} (${lang.fluency})` : lang.language;
    if (line.trim()) {
      lines.push({ section: "Languages", line: line.trim(), isWorkLine: false });
    }
  }
  for (const extra of resume.extras) {
    for (const item of extra.items) {
      if (item.trim()) {
        lines.push({ section: extra.title.trim() || "Additional", line: item.trim(), isWorkLine: true });
      }
    }
  }

  return lines;
}

function dedupeEvidence(items: ResumeEvidence[], maxItems = 3): ResumeEvidence[] {
  const seen = new Set<string>();
  const out: ResumeEvidence[] = [];
  for (const item of items) {
    const key = `${item.section}::${item.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= maxItems) break;
  }
  return out;
}

function matchSkillOrCert(
  req: JobRequirement,
  indexed: IndexedResumeLine[],
  fullResumeText: string,
): RequirementMatch {
  // Ambiguous short names (e.g. bare "AWS" with no cloud or welding context) must stay "not mentioned"
  if (req.ambiguous) {
    return {
      requirement: req,
      status: "not mentioned",
      evidence: [],
      note: "Unclear from the job ad whether this refers to Amazon Web Services or American Welding Society.",
    };
  }

  const entry = TERM_BY_KEY.get(req.canonicalKey);
  if (!entry) {
    return { requirement: req, status: "not mentioned", evidence: [] };
  }

  const directEvidence: ResumeEvidence[] = [];
  for (const row of indexed) {
    if (textMatchesTerm(row.line, entry, fullResumeText)) {
      directEvidence.push({ section: row.section, line: row.line });
    }
  }
  if (directEvidence.length > 0) {
    return {
      requirement: req,
      status: "shown",
      evidence: dedupeEvidence(directEvidence),
    };
  }

  // Check related canonical terms for "partly shown"
  const relatedKeys = entry.relatedKeys ?? [];
  const relatedEvidence: ResumeEvidence[] = [];
  const matchedRelatedLabels: string[] = [];

  for (const relKey of relatedKeys) {
    const relEntry: TermEntry | undefined = TERM_BY_KEY.get(relKey);
    if (!relEntry) continue;
    for (const row of indexed) {
      if (textMatchesTerm(row.line, relEntry, fullResumeText)) {
        relatedEvidence.push({ section: row.section, line: row.line });
        if (!matchedRelatedLabels.includes(relEntry.label)) {
          matchedRelatedLabels.push(relEntry.label);
        }
      }
    }
  }

  if (relatedEvidence.length > 0) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence(relatedEvidence),
      note: `Not named in your résumé. It does mention ${matchedRelatedLabels.join(", ")}.`,
    };
  }

  return { requirement: req, status: "not mentioned", evidence: [] };
}

function computeMergedMonths(ranges: readonly DateRange[], referenceYear: number, referenceMonth: number): number {
  const intervals: [number, number][] = [];
  for (const range of ranges) {
    const startYear = range.start?.year;
    if (!startYear) continue;
    const startMonth = range.start?.month ?? 1;
    const endYear = range.end?.isPresent ? referenceYear : (range.end?.year ?? startYear);
    const endMonth = range.end?.isPresent ? referenceMonth : (range.end?.month ?? 12);
    const startAbs = startYear * 12 + (startMonth - 1);
    const endAbs = Math.max(startAbs + 1, endYear * 12 + endMonth);
    intervals.push([startAbs, endAbs]);
  }
  if (intervals.length === 0) return 0;

  intervals.sort((a, b) => a[0] - b[0]);
  const first = intervals[0];
  if (!first) return 0;

  let curStart = first[0];
  let curEnd = first[1];
  let total = 0;

  for (let i = 1; i < intervals.length; i += 1) {
    const next = intervals[i];
    if (!next) continue;
    if (next[0] <= curEnd) {
      curEnd = Math.max(curEnd, next[1]);
    } else {
      total += curEnd - curStart;
      curStart = next[0];
      curEnd = next[1];
    }
  }
  total += curEnd - curStart;
  return total;
}

/** Words that say nothing about which kind of work the years were spent in. */
const GENERIC_SUBJECT_WORDS = new Set([
  "commercial", "professional", "development", "experience", "industry",
  "similar", "role", "field", "setting", "environment", "required", "preferred", "care",
]);

/** Whether a job says it was in the kind of work the ad counts years of, such as "nursing" for a Registered Nurse. */
function jobMentionsSubject(job: Resume["experience"][number], subject: string, fullResumeText: string): boolean {
  const text = [job.role, job.company, job.summary ?? "", ...job.highlights, ...job.technologies].join("\n");
  if (findTermsInText(subject, subject).some((term) => textMatchesTerm(text, term, fullResumeText))) return true;
  const words = text.toLowerCase().split(/[^a-z0-9+#]+/);
  return subject
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word) && !GENERIC_SUBJECT_WORDS.has(word))
    .some((word) => {
      const stem = word.slice(0, Math.max(4, Math.floor(word.length * 0.6)));
      return words.some((candidate) => candidate.startsWith(stem));
    });
}

function matchYearsRequirement(
  req: JobRequirement,
  resume: Resume,
  fullResumeText: string,
  referenceYear: number,
  referenceMonth: number,
): RequirementMatch {
  const requiredYears = req.requiredYears ?? 1;
  const allRanges: DateRange[] = [];
  const jobEvidence: ResumeEvidence[] = [];

  for (const exp of resume.experience) {
    if (exp.period) {
      allRanges.push(exp.period);
    }
    const periodText = formatPeriod(exp.period);
    const header = [
      exp.role.trim(),
      exp.company.trim() ? `at ${exp.company.trim()}` : "",
      periodText ? `(${periodText})` : "",
    ]
      .filter(Boolean)
      .join(" ");
    if (header) {
      jobEvidence.push({ section: "Experience", line: header });
    }
  }

  if (resume.experience.length === 0) {
    return { requirement: req, status: "not mentioned", evidence: [] };
  }

  const totalMonths = computeMergedMonths(allRanges, referenceYear, referenceMonth);
  const totalYears = Math.round((totalMonths / 12) * 10) / 10;

  if (totalMonths === 0) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence(jobEvidence),
      note: "Roles listed without full date ranges.",
    };
  }

  const subject = req.yearsSubject;
  if (subject) {
    const ranges = resume.experience
      .filter((job) => jobMentionsSubject(job, subject, fullResumeText))
      .flatMap((job) => (job.period ? [job.period] : []));
    const subjectYears = Math.round((computeMergedMonths(ranges, referenceYear, referenceMonth) / 12) * 10) / 10;
    if (subjectYears < requiredYears && totalYears >= requiredYears) {
      return {
        requirement: req,
        status: "partly shown",
        evidence: dedupeEvidence(jobEvidence),
        note: `About ${totalYears} years listed in all, ${subjectYears} of them in jobs that mention ${subject}.`,
      };
    }
  }

  if (totalYears >= requiredYears) {
    return {
      requirement: req,
      status: "shown",
      evidence: dedupeEvidence(jobEvidence),
      note: `About ${totalYears} years listed across experience entries.`,
    };
  }

  if (totalYears >= Math.max(1, requiredYears * 0.5)) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence(jobEvidence),
      note: `About ${totalYears} years listed (ad asks for ${requiredYears}+).`,
    };
  }

  return {
    requirement: req,
    status: "not mentioned",
    evidence: [],
  };
}

function inferEducationLevel(edu: Education): EducationLevel | null {
  const combined = [edu.degree ?? "", edu.field ?? "", edu.institution, ...edu.details].join(" ");
  if (/\b(?:ph\.?d\.?|doctorate|doctoral|dnp|pharmd|m\.d\.|j\.d\.|ed\.?d\.?)\b/i.test(combined)) return "doctorate";
  if (/\b(?:master|m\.s\.|m\.a\.|mba|msn|m\.ed\.?)\b/i.test(combined) || /\b(?:MS|MA|MSc|MEd|MPH|MSW|MPA)\b/.test(edu.degree ?? "")) return "master";
  if (/\b(?:bachelor|bsn|b\.s\.n\.?|b\.s\.|b\.a\.)\b/i.test(combined) || /\b(?:BS|BA|BSc|BBA|BFA)\b/.test(edu.degree ?? "")) return "bachelor";
  if (/\b(?:associate|adn|a\.s\.|a\.a\.s\.|a\.a\.)\b/i.test(combined) || /\b(?:AAS|AS|AA)\b/.test(edu.degree ?? "")) return "associate";
  if (/\b(?:high\s+school|ged|diploma)\b/i.test(combined)) return "high_school";
  return null;
}

function matchEducationRequirement(
  req: JobRequirement,
  resume: Resume,
): RequirementMatch {
  const requiredLevel = req.educationLevel;
  if (!requiredLevel || resume.education.length === 0) {
    return { requirement: req, status: "not mentioned", evidence: [] };
  }

  const reqRank = EDUCATION_RANK[requiredLevel];
  const reqField = req.educationField?.toLowerCase() ?? "";

  let bestStatus: "shown" | "partly shown" | "not mentioned" = "not mentioned";
  const evidence: ResumeEvidence[] = [];
  let note: string | undefined;

  for (const edu of resume.education) {
    const level = inferEducationLevel(edu);
    if (!level) continue;
    const rank = EDUCATION_RANK[level];
    const line = [edu.degree, edu.field ? `in ${edu.field}` : null, edu.institution]
      .filter(Boolean)
      .join(", ");
    const combinedLower = `${edu.degree ?? ""} ${edu.field ?? ""} ${edu.institution} ${edu.details.join(" ")}`
      .toLowerCase()
      .replace(/\b(?:bsn|b\.s\.n|adn|msn)\b/g, "$& nursing");

    if (rank >= reqRank) {
      if (!reqField || combinedLower.includes(reqField)) {
        bestStatus = "shown";
        evidence.push({ section: "Education", line });
      } else if (bestStatus !== "shown") {
        bestStatus = "partly shown";
        evidence.push({ section: "Education", line });
        note = `Degree level shown, but field "${req.educationField}" is not named.`;
      }
    } else if (rank >= reqRank - 1 && bestStatus === "not mentioned") {
      bestStatus = "partly shown";
      evidence.push({ section: "Education", line });
      note = "Lower degree level shown than requested.";
    }
  }

  return {
    requirement: req,
    status: bestStatus,
    evidence: bestStatus === "not mentioned" ? [] : dedupeEvidence(evidence),
    note: bestStatus === "partly shown" ? note : undefined,
  };
}

function tokenizeForDuty(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9+#/\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((tok) => (tok.length >= 3 || /^\d{2,3}$/.test(tok)) && !STOPWORDS.has(tok));

  // Light suffix normalization so "reconciling" matches "reconciled"/"reconciliation",
  // "lifted" matches "lift", "lbs"/"pounds" normalize to "lb", "patients" matches "patient"
  return raw.map((tok) => {
    if (tok === "lbs" || tok === "pounds" || tok === "pound") return "lb";
    if (tok.length > 6 && tok.endsWith("ing")) return tok.slice(0, -3);
    if (tok.length > 5 && tok.endsWith("ied")) return tok.slice(0, -3) + "y";
    if (tok.length > 5 && tok.endsWith("ed")) return tok.slice(0, -2);
    if (tok.length > 4 && tok.endsWith("es")) return tok.slice(0, -2);
    if (tok.length > 4 && tok.endsWith("s") && !tok.endsWith("ss")) return tok.slice(0, -1);
    return tok;
  });
}

function matchDutyRequirement(
  req: JobRequirement,
  indexed: IndexedResumeLine[],
): RequirementMatch {
  const dutyTokens = Array.from(new Set(tokenizeForDuty(req.label)));
  if (dutyTokens.length === 0) {
    return { requirement: req, status: "not mentioned", evidence: [] };
  }

  const workLines = indexed.filter((row) => row.isWorkLine);
  let bestScore = 0;
  let bestOverlapCount = 0;
  const matchedLines: { evidence: ResumeEvidence; count: number; ratio: number }[] = [];

  for (const row of workLines) {
    const lineTokenSet = new Set(tokenizeForDuty(row.line));
    let overlap = 0;
    for (const dt of dutyTokens) {
      if (lineTokenSet.has(dt)) {
        overlap += 1;
      } else {
        for (const lt of lineTokenSet) {
          if (dt.length >= 5 && lt.length >= 5 && (lt.startsWith(dt) || dt.startsWith(lt))) {
            overlap += 1;
            break;
          }
        }
      }
    }
    if (overlap >= 2) {
      const ratio = overlap / dutyTokens.length;
      matchedLines.push({
        evidence: { section: row.section, line: row.line },
        count: overlap,
        ratio,
      });
      if (overlap > bestOverlapCount || (overlap === bestOverlapCount && ratio > bestScore)) {
        bestOverlapCount = overlap;
        bestScore = ratio;
      }
    }
  }

  matchedLines.sort((a, b) => b.count - a.count || b.ratio - a.ratio);

  // Require at least 2 meaningful words in the same line for both "shown" and "partly shown"
  if (bestOverlapCount >= 2 && (bestScore >= 0.35 || bestOverlapCount >= 3)) {
    return {
      requirement: req,
      status: "shown",
      evidence: dedupeEvidence(matchedLines.map((m) => m.evidence)),
    };
  }

  if (bestOverlapCount >= 2) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence(matchedLines.slice(0, 2).map((m) => m.evidence)),
    };
  }

  return { requirement: req, status: "not mentioned", evidence: [] };
}

export function compareResumeToJobAd(
  resume: Resume,
  adText: string,
  options: CompareOptions = {},
): MatchReport {
  const now = new Date();
  const referenceYear = options.referenceYear ?? now.getFullYear();
  const referenceMonth = options.referenceMonth ?? (options.referenceYear === undefined ? now.getMonth() + 1 : 12);
  const { requirements, ignoredLines } = extractJobRequirements(adText);
  const indexed = indexResumeLines(resume);
  const known = indexed.map((row) => row.line.toLowerCase()).join("\n");
  for (const raw of (options.sourceText ?? "").split(/\r?\n/)) {
    const line = raw.replace(/^[\s#>*•·▪-]+/, "").trim();
    if (line && !known.includes(line.toLowerCase())) indexed.push({ section: "Résumé text", line, isWorkLine: false });
  }
  const fullResumeText = indexed.map((r) => r.line).join("\n");

  const results: RequirementMatch[] = [];
  let shown = 0;
  let partlyShown = 0;
  let notMentioned = 0;

  for (const req of requirements) {
    let match: RequirementMatch;
    switch (req.category) {
      case "skill":
      case "certificate":
        match = matchSkillOrCert(req, indexed, fullResumeText);
        break;
      case "years":
        match = matchYearsRequirement(req, resume, fullResumeText, referenceYear, referenceMonth);
        break;
      case "education":
        match = matchEducationRequirement(req, resume);
        break;
      case "duty":
        match = matchDutyRequirement(req, indexed);
        break;
    }

    if (match.status === "shown") shown += 1;
    else if (match.status === "partly shown") partlyShown += 1;
    else notMentioned += 1;

    results.push(match);
  }

  return {
    requirements: results,
    ignoredLines,
    counts: { shown, partlyShown, notMentioned },
  };
}
