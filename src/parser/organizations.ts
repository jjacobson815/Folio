import { isLocationLike } from "./contact";
import { isAllCaps, trimDecorations, wordCount } from "./text";
import type { EmploymentType } from "./types";

/** Header vocabulary shared by the per-job reader (interpret.ts) and the per-section one (job-pattern.ts). */

const PART_SEPARATOR = /\s+[|•·∙‧]\s+|\s+[—–]\s+|\s+-{1,2}\s+|\s{3,}|\s*\|\s*/;

export const COMPANY_HINTS =
  /\b(inc|llc|ltd|limited|corp|corporation|co|company|gmbh|ag|plc|pty|labs?|technologies|systems|solutions|software|studios?|group|holdings|ventures|capital|agency|consulting|bank|hospital|health|media|games|networks?|foundation|university|college|institute|ai|hq)\b\.?|\.(?:com|io|ai|dev|co)\b/i;

const EMPLOYMENT_TYPES: ReadonlyArray<[RegExp, EmploymentType]> = [
  [/^full[\s-]?time$/i, "Full-time"],
  [/^part[\s-]?time$/i, "Part-time"],
  [/^(?:contract|contractor|contract role)$/i, "Contract"],
  [/^(?:freelance|freelancer|self[\s-]employed)$/i, "Freelance"],
  [/^(?:internship|summer internship|co-?op)$/i, "Internship"],
];

export function companyScore(text: string): number {
  return (COMPANY_HINTS.test(text) ? 2 : 0) + (isAllCaps(text) && text.length > 2 ? 1 : 0);
}

// Only positive organization evidence permits an otherwise ambiguous split.
// Keep the role intact when the second fragment could merely be a specialty.
export const ORGANIZATION_ENDING = /\b(?:inc|llc|ltd|limited|corp|corporation|co|company|gmbh|plc|pty|group|hospital|schools?|university|college|institute|foundation|logistics|services|systems|solutions|technologies|studios?|interactive|healthcare IT|payments|credit union|bank|clinic|dental|plumbing|express|couriers|partners|agency|robotics|foods|diner|cent(?:er|re))\.?$/i;
export function looksLikeOrganization(text: string): boolean {
  const value = peelQualifier(text).value;
  return wordCount(value) >= 2 && ORGANIZATION_ENDING.test(value);
}

export function employmentTypeOf(text: string): EmploymentType | null {
  const trimmed = text.trim();
  for (const [pattern, type] of EMPLOYMENT_TYPES) if (pattern.test(trimmed)) return type;
  return null;
}

export function splitParts(text: string): string[] {
  return text.split(PART_SEPARATOR).map(trimDecorations).filter(Boolean);
}

/** Splits "Acme Corp (Remote)" into the organisation and a trailing location / employment-type qualifier. */
export function peelQualifier(part: string): { value: string; location: string | null; type: EmploymentType | null } {
  const match = /^(.*?)\s*\(([^()]+)\)\s*$/.exec(part);
  if (!match) return { value: part, location: null, type: null };
  const inner = (match[2] ?? "").trim();
  const type = employmentTypeOf(inner);
  if (type) return { value: (match[1] ?? "").trim(), location: null, type };
  if (isLocationLike(inner)) return { value: (match[1] ?? "").trim(), location: inner, type: null };
  return { value: part, location: null, type: null };
}
