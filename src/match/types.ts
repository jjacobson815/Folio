/**
 * Plain TypeScript types for client-side résumé-to-job-ad comparison.
 * No React, no network calls, no AI calls, and no numeric scores.
 */

export type RequirementCategory =
  | "skill"
  | "certificate"
  | "years"
  | "education"
  | "duty";

export type MatchStatus = "shown" | "partly shown" | "not mentioned";

export type EducationLevel =
  | "high_school"
  | "associate"
  | "bachelor"
  | "master"
  | "doctorate";

export interface ResumeEvidence {
  /** Human-readable section name from the parsed résumé, e.g. "Skills", "Experience", "Certifications". */
  section: string;
  /** Exact line or entry text from the parsed résumé that supports the match. */
  line: string;
}

export interface JobRequirement {
  id: string;
  category: RequirementCategory;
  /** Clean display label for the requirement as found in the job ad. */
  label: string;
  /** Canonical key used for deduplication and matching. */
  canonicalKey: string;
  /** Exact source line from the job ad where this requirement appeared. */
  sourceLine: string;
  /** Minimum years requested when category === "years". */
  requiredYears?: number;
  /** Optional skill/domain focus for a years requirement, e.g. "nursing", "typescript". */
  yearsSubject?: string;
  /** Minimum education level when category === "education". */
  educationLevel?: EducationLevel;
  /** Optional field of study when category === "education". */
  educationField?: string;
  /** True when the ad marks the item as preferred, bonus, or nice to have. */
  optional?: boolean;
  /** True when a short ambiguous acronym (e.g. bare "AWS") could not be disambiguated from surrounding text. */
  ambiguous?: boolean;
}

export interface RequirementMatch {
  requirement: JobRequirement;
  status: MatchStatus;
  /** Exact résumé lines supporting a "shown" or "partly shown" status; empty for "not mentioned". */
  evidence: ResumeEvidence[];
  /** Optional brief plain-language explanation for "partly shown" or ambiguous matches. */
  note?: string;
}

export type IgnoredLineReason =
  | "negated"
  | "benefits"
  | "boilerplate"
  | "compensation"
  | "logistics"
  | "intro";

export interface IgnoredAdLine {
  line: string;
  reason: IgnoredLineReason;
}

export interface MatchSummaryCounts {
  shown: number;
  partlyShown: number;
  notMentioned: number;
}

export interface MatchReport {
  requirements: RequirementMatch[];
  ignoredLines: IgnoredAdLine[];
  counts: MatchSummaryCounts;
}

export interface CompareOptions {
  /**
   * Reference year used when an experience entry has `end.isPresent === true`.
   * Defaults to the current calendar year. Pass an explicit year in tests for determinism.
   */
  /** The résumé as typed or imported. Lines the reader left out still count as mentioned. */
  sourceText?: string;
  referenceYear?: number;
  /** Month (1-12) that goes with it. Defaults to the current month, or December when only a year is given. */
  referenceMonth?: number;
  referenceDay?: number;
}
