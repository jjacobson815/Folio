import { plainDegreeNames } from "./degree-names";
import type { DateRange, Education, Resume } from "@/parser/types";
import { isLoneDate, seasonMonth } from "@/parser/dates";
import { comparisonSourceWithoutReferences } from "@/parser/json";
import { isReferenceHeading } from "@/parser/references";
import {
  findCounts,
  findQuantities,
  claimsSkill,
  isBareEntry,
  mayHaveLasted,
  meetsCount,
  meetsQuantity,
  readClaims,
  saysPersonHoldsIt,
  withoutQuantities,
  type LineClaims,
  type ReferenceDate,
} from "./claims";
import { extractJobRequirements, UNNAMED_FIELD } from "./extract-ad";
import { onlyPlainEntries } from "./listed";
import { qualifySpecificity } from "./specificity";
import { findTermsInText, matchesBoundaryTerm, TERM_BY_KEY, textMatchesTerm, type TermEntry } from "./synonyms";
import type {
  CompareOptions,
  EducationLevel,
  JobRequirement,
  MatchReport,
  RequirementMatch,
  ResumeEvidence,
} from "./types";

interface ResumeLine {
  section: string;
  /** The line as the person sees it. */
  line: string;
  /** The part that can prove something, when that is less than the line: a job header without the employer's name. */
  proof?: string;
  /** True for a job header, which names a role rather than a credential. */
  isTitle?: boolean;
  /** True for interests and goals, which say what somebody likes or wants, not what they can do. */
  isWish?: boolean;
  /** True when the line comes from experience/projects/summary (useful for duties). */
  isWorkLine: boolean;
}

interface IndexedResumeLine extends ResumeLine, LineClaims {
  /** The line's own words, before anything was left out. */
  raw: string;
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
  if (isLoneDate(period)) return start;
  const end = period.end?.isPresent ? "Present" : (period.end?.raw ?? "");
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

const WISH_HEADING = /\b(?:interests?|hobb(?:y|ies)|goals?|objectives?|wish|want|learn(?:ing)?|studying|upcoming|planned|future|next)\b/i;

/**
 * The technologies a job or project lists that its own sentences do not already name. The reader also picks names out of
 * those sentences, and "Recruited Python engineers" must be judged as a sentence, not as a listed technology.
 */
function listedTechnologies(technologies: readonly string[], sentences: readonly string[]): string[] {
  const text = sentences.join("\n");
  return technologies.filter((name) => {
    const terms = findTermsInText(name, text);
    return !matchesBoundaryTerm(text, name) && !terms.some((term) => textMatchesTerm(text, term, text));
  });
}

function indexResumeLines(resume: Resume): ResumeLine[] {
  const lines: ResumeLine[] = [];

  if (resume.basics.headline.trim()) {
    lines.push({ section: "Headline", line: resume.basics.headline.trim(), isWorkLine: true });
  }
  for (const s of resume.basics.summary) {
    if (s.trim()) {
      lines.push({ section: "Summary", line: s.trim(), isWorkLine: true });
    }
  }
  for (const group of resume.skills) {
    // Picked out of the sentences below, which are judged on their own.
    if (group.inferred) continue;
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
      lines.push({ section: "Experience", line: header, proof: exp.role, isWorkLine: true, isTitle: true });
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
        proof: listedTechnologies(exp.technologies, [exp.role, exp.company, exp.summary ?? "", ...exp.highlights]).join(", "),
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
        proof: listedTechnologies(proj.technologies, [proj.name, proj.description ?? "", ...proj.highlights]).join(", "),
        isWorkLine: false,
      });
    }
  }
  for (const edu of resume.education) {
    const parts = [edu.degree, edu.field ? `in ${edu.field}` : null, edu.institution].filter(Boolean);
    if (parts.length > 0) {
      lines.push({ section: "Education", line: parts.join(", "), proof: [edu.degree, edu.field].filter(Boolean).join(", ") || edu.institution, isWorkLine: false });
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
    if (isReferenceHeading(extra.title)) continue;
    for (const item of extra.items) {
      if (item.trim()) {
        lines.push({ section: extra.title.trim() || "Additional", line: item.trim(), isWorkLine: true, isWish: WISH_HEADING.test(extra.title) });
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

const RULED_OUT_NOTE = "Your résumé has a line that names this next to a word such as “no”, “not” or “expired”.";

/** Whether a line shows that the person holds a credential, not only that their work touched on it. */
function namesOwnCredential(row: IndexedResumeLine, entry: TermEntry, fullResumeText: string): boolean {
  if (row.isTitle) return false;
  if (!row.isWorkLine && row.section !== "Résumé text") return true;
  if (row.section === "Headline") return true;
  // A credential on a line of its own, such as "BLS", that the reader did not put under Certifications.
  if (row.section === "Résumé text" && isBareEntry(row.claimed)) return true;
  return row.claimed.split(/[.;](?=\s|$)/).some((sentence) => textMatchesTerm(sentence, entry, fullResumeText) && saysPersonHoldsIt(sentence));
}

/** Whether a line shows that the person has a skill, not only that the word appears in it. */
function namesOwnSkill(row: IndexedResumeLine, entry: TermEntry, fullResumeText: string): boolean {
  if (row.isTitle || row.section === "Headline") return true;
  if (!row.isWorkLine && row.section !== "Résumé text") return true;
  if (row.section === "Résumé text" && isBareEntry(row.claimed)) return true;
  if (row.section !== "Summary" && row.section !== "Résumé text" && row.section !== "Experience" && row.section !== "Projects" && isBareEntry(row.claimed)) return true;
  const isWorkBullet = row.section === "Experience" || row.section === "Projects";
  // Judged on the whole sentence, because what weakens it may already be left out of the claimed part.
  const whole = row.raw.split(/[.;!?](?=\s|$)/);
  return row.claimed.split(/[.;!?](?=\s|$)/).some((sentence, i) => textMatchesTerm(sentence, entry, fullResumeText) && claimsSkill(whole[i] ?? sentence, isWorkBullet));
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

  const found = { claimed: [] as ResumeEvidence[], mentioned: [] as ResumeEvidence[], ruledOut: false };
  // The reader drops remarks such as "(beginner)" from lists, so the line as it was written has the last word.
  const remarked = indexed.some(
    (row) =>
      row.section === "Résumé text" &&
      textMatchesTerm(row.mentioned, entry, fullResumeText) &&
      !textMatchesTerm(row.claimed, entry, fullResumeText),
  );
  for (const row of indexed) {
    const evidence = { section: row.section, line: row.line };
    const fromList = row.section === "Skills" || row.section === "Certifications";
    if (textMatchesTerm(row.claimed, entry, fullResumeText) && !(remarked && fromList) && (req.category === "certificate" ? namesOwnCredential(row, entry, fullResumeText) : namesOwnSkill(row, entry, fullResumeText))) {
      found.claimed.push(evidence);
    } else if (textMatchesTerm(row.mentioned, entry, fullResumeText)) {
      found.mentioned.push(evidence);
    } else if (textMatchesTerm(row.raw, entry, fullResumeText)) {
      found.ruledOut = true;
    }
  }
  if (found.claimed.length > 0 && !found.ruledOut) {
    return { requirement: req, status: "shown", evidence: dedupeEvidence(found.claimed) };
  }
  if (found.claimed.length > 0 || found.mentioned.length > 0) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence([...found.claimed, ...found.mentioned]),
      note: found.ruledOut
        ? RULED_OUT_NOTE
        : req.category === "certificate"
          ? "Your résumé names this, but does not clearly say that you hold it now."
          : "Your résumé touches on this, but does not clearly say that you have done it.",
    };
  }

  // Check related canonical terms for "partly shown"
  const relatedKeys = found.ruledOut ? [] : (entry.relatedKeys ?? []);
  const relatedEvidence: ResumeEvidence[] = [];
  const matchedRelatedLabels: string[] = [];

  for (const relKey of relatedKeys) {
    const relEntry: TermEntry | undefined = TERM_BY_KEY.get(relKey);
    if (!relEntry) continue;
    for (const row of indexed) {
      if (textMatchesTerm(row.claimed, relEntry, fullResumeText)) {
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

  return { requirement: req, status: "not mentioned", evidence: [], ...(found.ruledOut ? { note: RULED_OUT_NOTE } : {}) };
}

function computeMergedMonths(ranges: readonly DateRange[], referenceYear: number, referenceMonth: number): number {
  const intervals: [number, number][] = [];
  for (const range of ranges) {
    const startYear = range.start?.year;
    // A lone date does not establish a duration or a current position.
    if (!startYear || !range.end || (!range.end.isPresent && !range.end.year) || isLoneDate(range)) continue;
    const startMonth = range.start?.month ?? seasonMonth(range.start!) ?? 1;
    const endYear = range.end.isPresent ? referenceYear : range.end.year!;
    const endMonth = range.end?.isPresent ? referenceMonth : (range.end?.month ?? seasonMonth(range.end) ?? 12);
    const startAbs = startYear * 12 + (startMonth - 1);
    const endAbs = endYear * 12 + endMonth;
    if (endAbs > startAbs) intervals.push([startAbs, endAbs]);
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

/**
 * Whether a job says it was in the kind of work the ad counts years of, such as "nursing" for a Registered Nurse.
 * The employer's name is no proof, and every word of the subject has to appear.
 */
function jobMentionsSubject(
  job: Resume["experience"][number],
  subject: string,
  context: { adText: string; fullResumeText: string; now: ReferenceDate },
  need: "every" | "some" = "every",
): boolean {
  const { adText, fullResumeText, now } = context;
  const text = [job.role, job.summary ?? "", ...job.highlights, listedTechnologies(job.technologies, [job.role, job.summary ?? "", ...job.highlights]).join(", ")]
    .filter((line, i) => i === 0 || mayHaveLasted(line))
    .map((line) => readClaims(line, now).claimed)
    .join("\n");
  const terms = findTermsInText(subject, adText);
  if (terms.length > 0) return terms[need]((term) => textMatchesTerm(text, term, fullResumeText));
  const words = text.toLowerCase().split(/[^a-z0-9+#]+/);
  const wanted = subject
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((word) => word.length >= 4 && !STOPWORDS.has(word) && !GENERIC_SUBJECT_WORDS.has(word));
  return wanted.length > 0 && wanted[need]((word) => {
    const stem = word.slice(0, Math.max(4, Math.floor(word.length * 0.6)));
    return words.some((candidate) => candidate.startsWith(stem));
  });
}

/** "React or Vue" can be met by either; "React and TypeScript" needs the years in both. */
function subjectAlternatives(subject: string): string[][] {
  return subject.split(/\s+or\s+|\//i).map((option) => option.split(/\s+and\s+|\s*[,&]\s*/i).map((part) => part.trim()).filter(Boolean));
}

function matchYearsRequirement(
  req: JobRequirement,
  resume: Resume,
  context: { adText: string; fullResumeText: string; now: ReferenceDate },
  referenceYear: number,
  referenceMonth: number,
): RequirementMatch {
  const requiredYears = req.requiredYears ?? 1;
  const allRanges: DateRange[] = [];
  const jobEvidence: ResumeEvidence[] = [];
  /** The job behind each line of evidence. */
  const datedJobs: Resume["experience"][number][] = [];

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
      datedJobs.push(exp);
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
  if (subject && UNNAMED_FIELD.test(subject) && totalMonths >= requiredYears * 12) {
    return {
      requirement: req,
      status: "partly shown",
      evidence: dedupeEvidence(jobEvidence),
      note: `About ${totalYears} years listed in all. The ad asks for ${subject}, so check which of these jobs count.`,
    };
  }
  if (subject && !UNNAMED_FIELD.test(subject)) {
    const yearsIn = (part: string) => {
      const jobs = resume.experience.filter((job) => jobMentionsSubject(job, part, context));
      const months = computeMergedMonths(jobs.flatMap((job) => (job.period ? [job.period] : [])), referenceYear, referenceMonth);
      return { months, years: Math.round((months / 12) * 10) / 10, jobs };
    };
    // Each part of the best alternative needs the years, so its shortest part decides.
    const [best] = subjectAlternatives(subject)
      .map((parts) => parts.map(yearsIn).sort((a, b) => a.months - b.months)[0] ?? { months: 0, years: 0, jobs: [] })
      .sort((a, b) => b.months - a.months);
    const years = best?.years ?? 0;
    const subjectEvidence = jobEvidence.filter((_, i) => best?.jobs.includes(datedJobs[i]!));
    if ((best?.months ?? 0) >= requiredYears * 12) {
      return { requirement: req, status: "shown", evidence: dedupeEvidence(subjectEvidence), note: `About ${years} years in jobs that mention ${subject}.` };
    }
    const touched = resume.experience.some((job) => subjectAlternatives(subject).flat().some((part) => jobMentionsSubject(job, part, context, "some")));
    return touched
      ? {
          requirement: req,
          status: "partly shown",
          evidence: dedupeEvidence(subjectEvidence.length > 0 ? subjectEvidence : jobEvidence),
          note: `About ${totalYears} years listed in all, ${years} of them in jobs that clearly mention ${subject}.`,
        }
      : { requirement: req, status: "not mentioned", evidence: [], note: `About ${totalYears} years listed in all, none of them in jobs that mention ${subject}.` };
  }

  if (totalMonths >= requiredYears * 12) {
    return {
      requirement: req,
      status: "shown",
      evidence: dedupeEvidence(jobEvidence),
      note: `About ${totalYears} years listed across experience entries.`,
    };
  }

  if (totalMonths >= Math.max(1, requiredYears * 0.5) * 12) {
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
  // The school's name counts only when the reader found no degree and may have left it there.
  const degree = plainDegreeNames([edu.degree ?? "", edu.field ?? "", ...(edu.degree ? [] : [edu.institution, ...edu.details])].join(" "));
  if (/\b(?:ph\.?d\.?|doctorate|doctoral|dnp|pharmd|m\.d\.|j\.d\.|ed\.?d\.?)(?!\w)/i.test(degree) || /\bJD\b/.test(degree)) return "doctorate";
  if (/\b(?:master|m\.s\.|m\.a\.|mba|msn|m\.ed\.?)(?!\w)|\bmaster['’]?s\b/i.test(degree) || /\b(?:MS|MA|MSc|MEd|MPH|MSW|MPA|MEng|MTech|MFA)\b/.test(degree)) return "master";
  if (/\b(?:bachelor|bsn|b\.s\.n\.?|b\.s\.|b\.a\.)(?!\w)|\bbachelor['’]?s\b/i.test(degree) || /\b(?:BS|BA|BSc|BBA|BFA|BEng|BTech|BEd|BCom)\b/.test(degree)) return "bachelor";
  if (/\b(?:associate|adn|a\.s\.|a\.a\.s\.|a\.a\.)(?!\w)|\bassociate['’]?s\b/i.test(degree) || /\b(?:AAS|AS|AA)\b/.test(degree)) return "associate";
  if (/\b(?:high\s+school|secondary\s+school|ged)\b/i.test([degree, edu.institution, ...edu.details].join(" "))) return "high_school";
  return null;
}

/** Studied alongside the degree, so not the field it was awarded in. */
const SIDE_STUDIES = /\b(?:minor(?:ed|ing)?\b|coursework\b|courses?\b|electives?\b)[^.;\n]*/gi;

const UNFINISHED =
  /\b(?:(?:not|never)\s+(?:yet\s+)?(?:completed?|finish(?:ed)?|graduate[ds]?|awarded)|did\s*n[o'’]t\s+(?:complete|finish|graduate)|didn['’]t\s+(?:complete|finish|graduate)|incomplete|unfinished|in\s+progress|withdr[ae]w|dropped\s+out|left\s+(?:before|without)|expected|anticipated|pursuing|candidate|coursework\s+(?:toward|only)|credits?\s+(?:toward|earned|completed)|some\s+college|currently\s+enrolled|attended|no\s+degree|\d+\s+credits)\b/i;

function isUnfinished(edu: Education, now: ReferenceDate): boolean {
  if (UNFINISHED.test([edu.degree ?? "", edu.field ?? "", edu.institution, ...edu.details, edu.period?.end?.raw ?? ""].join("\n"))) return true;
  const end = edu.period?.end;
  if (!end) return false;
  if (end.isPresent) return true;
  return end.year !== null && (end.year > now.year || (end.year === now.year && (end.month ?? 0) > now.month));
}

function matchEducationRequirement(
  req: JobRequirement,
  resume: Resume,
  now: ReferenceDate,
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
    const line = [edu.degree, edu.field ? `in ${edu.field}` : null, edu.institution]
      .filter(Boolean)
      .join(", ");
    if (!level) {
      if (requiredLevel === "high_school" && bestStatus === "not mentioned" &&
          /\bdiploma\b/i.test([edu.degree, edu.field, edu.institution].join(" "))) {
        bestStatus = "partly shown";
        evidence.push({ section: "Education", line });
        note = "A diploma is listed, but high school or GED is not stated.";
      }
      continue;
    }
    const rank = EDUCATION_RANK[level];
    const combined = plainDegreeNames(`${edu.degree ?? ""} ${edu.field ?? ""} ${edu.degree ? "" : edu.institution} ${edu.field ? "" : edu.details.join("; ")}`)
      .replace(SIDE_STUDIES, " ");
    // Interpret standard credential shorthand only in this education entry.
    const combinedLower = combined.replace(/\b(?:MSW|MBA|MPH|JD)\b/g, abbr => ({
      MSW: "MSW social work", MBA: "MBA business administration", MPH: "MPH public health", JD: "JD law"
    }[abbr] ?? abbr)).toLowerCase()
      .replace(/\b(?:bsn|b\.s\.n|adn|msn)\b/g, "$& nursing")
      .replace(/\bj\.d\./g, "j.d. law");
    const fieldMatches = !reqField || reqField.split(/\s*,\s*|\s+or\s+/i)
      .map(field=>field.trim().replace(/^or\s+/i,"")).filter(Boolean)
      .some(field=>matchesBoundaryTerm(combinedLower,field));

    if (rank >= reqRank && isUnfinished(edu, now)) {
      if (bestStatus !== "shown") {
        bestStatus = "partly shown";
        evidence.push({ section: "Education", line });
        note = "Your résumé reads as if this degree is not finished.";
      }
    } else if (rank >= reqRank) {
      if (fieldMatches) {
        bestStatus = "shown";
        evidence.unshift({ section: "Education", line });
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

const IRREGULAR_VERBS: Readonly<Record<string, string>> = {
  stood: "stand", drove: "drive", driven: "drive", led: "lead", ran: "run", taught: "teach", built: "build", kept: "keep",
  held: "hold", wrote: "write", written: "write", bent: "bend", made: "make", sold: "sell", oversaw: "oversee", took: "take",
};

function tokenizeForDuty(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/[^a-z0-9+#/\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((tok) => (tok.length >= 3 || /^\d{2,3}$/.test(tok)) && !STOPWORDS.has(tok));

  // Light suffix normalization so "reconciling" matches "reconciled"/"reconciliation",
  // "lifted" matches "lift", "lbs"/"pounds" normalize to "lb", "patients" matches "patient"
  return raw.map((tok) => {
    const present = IRREGULAR_VERBS[tok];
    if (present) return present;
    if (tok === "lbs" || tok === "pounds" || tok === "pound") return "lb";
    if (tok.length > 6 && tok.endsWith("ing")) return tok.slice(0, -3);
    if (tok.length > 5 && tok.endsWith("ied")) return tok.slice(0, -3) + "y";
    if (tok.length > 5 && tok.endsWith("ed")) return tok.slice(0, -2);
    if (tok.length > 4 && tok.endsWith("es")) return tok.slice(0, -2);
    if (tok.length > 4 && tok.endsWith("s") && !tok.endsWith("ss")) return tok.slice(0, -1);
    return tok;
  });
}

/** How many of the duty's words a line has, and whether the first one, usually what is done, is among them. */
function dutyOverlap(dutyTokens: readonly string[], text: string): { count: number; hasAction: boolean } {
  const lineTokens = new Set(tokenizeForDuty(withoutQuantities(text)));
  const has = (token: string) =>
    lineTokens.has(token) ||
    (token.length >= 5 && [...lineTokens].some((other) => other.length >= 5 && (other.startsWith(token) || token.startsWith(other))));
  const matched = dutyTokens.map(has);
  return { count: matched.filter(Boolean).length, hasAction: matched[0] ?? false };
}

function matchDutyRequirement(
  req: JobRequirement,
  indexed: IndexedResumeLine[],
): RequirementMatch {
  const asked = findQuantities(req.label);
  // Counts are compared on their own: 12 employees are an answer to 10.
  const dutyTokens = Array.from(new Set(tokenizeForDuty(withoutQuantities(req.label)))).filter((token) => !/^\d+$/.test(token));
  if (dutyTokens.length === 0) {
    return { requirement: req, status: "not mentioned", evidence: [] };
  }

  const total = dutyTokens.length + asked.length;
  const matched: { evidence: ResumeEvidence; count: number; full: boolean; short: string | null }[] = [];
  for (const row of indexed.filter((line) => line.isWorkLine)) {
    const { count, hasAction } = dutyOverlap(dutyTokens, row.mentioned);
    const quantities = findQuantities(row.mentioned);
    const counts = findCounts(row.mentioned);
    const countsMet = findCounts(req.label).every((count) => meetsCount(counts, count));
    const met = asked.filter((quantity) => meetsQuantity(quantities, quantity)).length;
    const sameUnit = asked.filter((quantity) => quantities.some((shown) => shown.unit === quantity.unit)).length;
    // At least two things in common on one line, or nothing is claimed at all.
    if (count === 0 || count + sameUnit < 2) continue;
    const claimed = dutyOverlap(dutyTokens, row.claimed);
    matched.push({
      evidence: { section: row.section, line: row.line },
      count: count + met,
      full: hasAction && claimed.count === count && met === asked.length && countsMet && (count + met) / total >= 0.7,
      short: met < asked.length || !countsMet ? "The amount in the ad is not shown in your résumé." : null,
    });
  }
  matched.sort((a, b) => Number(b.full) - Number(a.full) || b.count - a.count);

  const best = matched[0];
  if (!best) return { requirement: req, status: "not mentioned", evidence: [] };
  if (best.full) {
    return {
      requirement: req,
      status: "shown",
      evidence: dedupeEvidence(matched.filter((m) => m.full).map((m) => m.evidence)),
    };
  }
  return {
    requirement: req,
    status: "partly shown",
    evidence: dedupeEvidence(matched.slice(0, 2).map((m) => m.evidence)),
    note: best.short ?? "Some of the same words appear in your résumé. Check whether it describes the same work.",
  };
}

export function compareResumeToJobAd(
  resume: Resume,
  adText: string,
  options: CompareOptions = {},
): MatchReport {
  const today = new Date();
  const referenceYear = options.referenceYear ?? today.getFullYear();
  const referenceMonth = options.referenceMonth ?? (options.referenceYear === undefined ? today.getMonth() + 1 : 12);
  const { requirements, ignoredLines } = extractJobRequirements(adText);
  const referenceDay = options.referenceDay ?? (options.referenceYear === undefined && options.referenceMonth === undefined ? today.getDate() : undefined);
  const now: ReferenceDate = { year: referenceYear, month: referenceMonth, ...(referenceDay === undefined ? {} : { day: referenceDay }) };
  const lines = indexResumeLines(resume);
  const known = lines.map((row) => row.line.toLowerCase()).join("\n");
  // Names of people, employers and schools prove nothing: "Java Coffee House" is not Java.
  const names = [resume.basics.name, ...resume.experience.map((job) => job.company), ...resume.education.map((edu) => edu.degree ? edu.institution : "")]
    .map((name) => name.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const withoutNames = (text: string, minWords: number) =>
    names.filter((name) => name.split(/\s+/).length >= minWords).reduce((rest, name) => rest.replaceAll(name, " "), text);
  const comparisonSource = comparisonSourceWithoutReferences(options.sourceText ?? "");
  for (const raw of comparisonSource.split(/\r?\n/)) {
    const line = raw.replace(/^[\s#>*•·▪-]+/, "").trim();
    if (line && !known.includes(line.toLowerCase())) lines.push({ section: "Résumé text", line, proof: withoutNames(line, 1), isWorkLine: false });
  }
  const indexed: IndexedResumeLine[] = lines.map((row) => {
    const raw = withoutNames(row.proof ?? row.line, 2);
    const claims = readClaims(raw, now);
    return { ...row, raw, ...claims, ...(row.isWish ? { claimed: "" } : {}) };
  });
  const fullResumeText = indexed.map((row) => row.raw).join("\n");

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
        match = matchYearsRequirement(req, resume, { adText, fullResumeText, now }, referenceYear, referenceMonth);
        break;
      case "education":
        match = matchEducationRequirement(req, resume, now);
        break;
      case "duty":
        match = matchDutyRequirement(req, indexed);
        break;
    }

    match = qualifySpecificity(onlyPlainEntries(match, resume, comparisonSource, referenceYear));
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
