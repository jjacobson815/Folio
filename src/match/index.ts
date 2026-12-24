export { compareResumeToJobAd } from "./compare";
export { extractJobRequirements, type ExtractedAd } from "./extract-ad";
export { JOB_AD_MATCH_ENABLED } from "./feature-flag";
export { extractCompanyHintFromAd, findTargetLineForRequirement, suggestCopyTitle } from "./jump-target";
export { findTermsInText, matchesBoundaryTerm, TERM_CATALOG, type TermEntry } from "./synonyms";
export type {
  CompareOptions,
  EducationLevel,
  IgnoredAdLine,
  IgnoredLineReason,
  JobRequirement,
  MatchReport,
  MatchStatus,
  MatchSummaryCounts,
  RequirementCategory,
  RequirementMatch,
  ResumeEvidence,
} from "./types";
