import { findTermsInText, type TermEntry } from "./synonyms";
import type {
  EducationLevel,
  IgnoredAdLine,
  JobRequirement,
} from "./types";

type AdSection =
  | "general"
  | "requirements"
  | "preferred"
  | "duties"
  | "benefits"
  | "boilerplate";

export interface ExtractedAd {
  requirements: JobRequirement[];
  ignoredLines: IgnoredAdLine[];
}

const BENEFITS_HEADING =
  /^(?:benefits|perks|what we offer|compensation(?:\s*(?:&|and)\s*benefits)?|total rewards|why join us|why work (?:here|with us)|employee benefits|pay\s*(?:&|and)\s*benefits)\s*:?$/i;

const BOILERPLATE_HEADING =
  /^(?:about us|about the company|about\s+[A-Z][\w\s&.-]{1,40}|who we are|our company|our mission|equal opportunity(?:\s+employer)?|eeo(?:\s+statement)?|diversity(?:\s*(?:&|and)\s*inclusion)?|how to apply|application process)\s*:?$/i;

const DUTIES_HEADING =
  /^(?:responsibilities|key responsibilities|essential duties|duties|duties\s*(?:&|and)\s*responsibilities|what you(?:'ll| will) do|day[- ]to[- ]day|your role|job duties|primary duties|in this role)\s*:?$/i;

const PREFERRED_HEADING =
  /^(?:preferred(?:\s+qualifications|\s+skills|\s+experience)?|nice to have|bonus(?:\s+points)?|desired(?:\s+qualifications|\s+skills)?|a plus|not required but helpful)\s*:?$/i;

const REQUIREMENTS_HEADING =
  /^(?:requirements|qualifications|minimum qualifications|basic qualifications|required(?:\s+qualifications|\s+skills|\s+experience)?|what you(?:'ll)? bring|what we(?:'re| are) looking for|must[- ]have(?:s)?|skills(?:\s*(?:&|and)\s*(?:qualifications|experience|requirements))?|licenses?\s*(?:&|and)\s*certifications?|certifications?|education(?:\s*(?:&|and)\s*experience)?)\s*:?$/i;

const INLINE_BENEFITS_PATTERN =
  /\b(?:401\s*\(?k\)?|health insurance|medical,\s*dental|dental\s*(?:&|and)\s*vision|paid time off|\bpto\b|tuition reimbursement|employee discount|sign[- ]on bonus|wellness stipend|commuter benefits|parental leave|free lunch|gym membership|linkedin learning|coursera|udemy|company[- ]provided|we offer competitive|competitive pay|competitive salary|benefits include|benefits package|perks include|stipend for|self[- ]service portal|employee portal|referral bonus)\b/i;

const INLINE_BOILERPLATE_PATTERN =
  /\b(?:equal opportunity employer|without regard to race|drug[- ]free workplace|e[- ]verify|reasonable accommodation|background check|all qualified applicants|protected veteran|gender identity|sexual orientation|we are proud to be an equal)\b/i;

const NEGATION_PATTERN =
  /\b(?:no\s+(?:prior\s+)?(?:experience|background|knowledge)\s+(?:with|in|of)\b|no\s+[\w.+#/-]+(?:\s+[\w.+#/-]+){0,3}\s+(?:experience\s+)?(?:needed|required|necessary)\b|not\s+(?:needed|required|necessary)\b|none\s+required\b|don['’]t\s+need\b|do\s+not\s+need\b|no\s+need\s+(?:for|to\s+have)\b|without\s+(?:needing|requiring)\b|we\s+(?:will|provide)\s+(?:full\s+)?train(?:ing)?\b|training\s+(?:is\s+)?provided\b|no\s+(?:degree|diploma|cdl|license|certification|coding|programming)\s+(?:is\s+)?(?:needed|required|necessary)\b)\b/i;

const OPTIONAL_CUE_PATTERN =
  /\b(?:preferred|nice to have|a plus|is a plus|bonus|optional|helpful|ideal(?:ly)?|desired)\b/i;

const DUTY_ACTION_VERB =
  /^(?:manage|lead|coordinate|prepare|maintain|perform|install|repair|troubleshoot|diagnose|inspect|deliver|develop|design|build|implement|write|review|teach|instruct|assess|monitor|administer|document|chart|assist|support|schedule|reconcile|process|operate|drive|transport|supervise|collaborate|communicate|plan|create|update|verify|audit|resolve|handle|oversee|educate|chart|triage|evaluate|configure|test|deploy)\b/i;

function cleanLine(raw: string): string {
  return raw
    .replace(/^\s*(?:[-*•▪◦‣–—]|\d+[.)])\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function detectHeading(line: string): AdSection | null {
  const stripped = line.replace(/^#+\s*/, "").trim();
  if (stripped.length === 0 || stripped.length > 72) return null;
  if (BENEFITS_HEADING.test(stripped)) return "benefits";
  if (BOILERPLATE_HEADING.test(stripped)) return "boilerplate";
  if (DUTIES_HEADING.test(stripped)) return "duties";
  if (PREFERRED_HEADING.test(stripped)) return "preferred";
  if (REQUIREMENTS_HEADING.test(stripped)) return "requirements";
  return null;
}

/**
 * Split a line into clauses on semicolons or sentence boundaries so that
 * a line like "Strong TypeScript required; no Kubernetes experience needed."
 * keeps TypeScript and ignores the negated Kubernetes clause.
 */
function splitClauses(line: string): string[] {
  const parts = line
    .split(/(?:;\s+|\.\s+(?=[A-Z])|,\s+(?=no\s+(?:prior\s+)?(?:experience|[\w.+#/-]+\s+(?:needed|required))|not\s+(?:needed|required)|we\s+will\s+train|training\s+provided))/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  return parts.length > 0 ? parts : [line];
}

function isNegatedClause(clause: string): boolean {
  return NEGATION_PATTERN.test(clause);
}

interface YearsMatch {
  years: number;
  subject?: string;
  label: string;
}

function extractYears(clause: string): YearsMatch | null {
  // Exclude pay-per-year or school/fiscal year phrasing
  if (/(?:\/|\bper\s+)year\b|\b(?:fiscal|school|calendar|academic)\s+year\b|\byear[- ]round\b/i.test(clause)) {
    return null;
  }

  const patterns: RegExp[] = [
    /\b(?:at\s+least|minimum\s+(?:of\s+)?|min\.?\s+)?(\d{1,2})\s*(?:\+|to|-|–)\s*\d{0,2}\s*years?(?:\s+of)?(?:\s+(?:recent|relevant|direct|hands[- ]on|professional|clinical|commercial|related|prior))?\s+([A-Za-z][A-Za-z0-9.+#/\s-]{1,42}?)(?=\s*(?:experience|in\b|with\b|working\b|,|;|\.|\(|$))/i,
    /\b(?:at\s+least|minimum\s+(?:of\s+)?|min\.?\s+)?(\d{1,2})\+?\s+years?\s+(?:of\s+)?experience(?:\s+(?:in|with|as(?:\s+an?)?)\s+([A-Za-z][A-Za-z0-9.+#/\s-]{1,42}?))?(?=\s*(?:,|;|\.|\(|$))/i,
  ];

  for (const pat of patterns) {
    const m = pat.exec(clause);
    if (!m) continue;
    const rawNum = m[1];
    if (!rawNum) continue;
    const years = Number.parseInt(rawNum, 10);
    if (!Number.isFinite(years) || years <= 0 || years > 30) continue;

    let subject = (m[2] ?? "").trim().replace(/\s+(?:experience|required|preferred|minimum|or\s+more)$/i, "").trim();
    if (/^(?:experience|or\s+more|and\s+above|relevant|related|professional|recent|direct|work)$/i.test(subject)) {
      subject = "";
    }
    const label = subject
      ? `${years}+ years of ${subject} experience`
      : `${years}+ years of experience`;
    return { years, subject: subject || undefined, label };
  }
  return null;
}

interface EducationMatch {
  level: EducationLevel;
  field?: string;
  label: string;
}

const EDUCATION_PATTERNS: readonly {
  level: EducationLevel;
  display: string;
  regex: RegExp;
}[] = [
  {
    level: "doctorate",
    display: "Doctorate",
    regex: /\b(?:ph\.?d\.?|doctorate|doctoral\s+degree|dnp|pharmd|m\.d\.|j\.d\.)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,36}))?/i,
  },
  {
    level: "master",
    display: "Master's degree",
    regex: /\b(?:master(?:'s|s)?\s+degree|m\.s\.|m\.a\.|mba|msn|m\.ed\.?|master\s+of\s+[A-Za-z\s]{2,28})(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,36}))?/i,
  },
  {
    level: "bachelor",
    display: "Bachelor's degree",
    regex: /\b(?:bachelor(?:'s|s)?\s+degree|bsn|b\.s\.n\.?|b\.s\.|b\.a\.|bachelor\s+of\s+(?:science|arts|nursing|education|business)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,36}))?)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,36}))?/i,
  },
  {
    level: "associate",
    display: "Associate degree",
    regex: /\b(?:associate(?:'s|s)?\s+degree|adn|a\.s\.|a\.a\.s\.|a\.a\.)(?:\s+in\s+([A-Za-z][A-Za-z\s&/-]{2,36}))?/i,
  },
  {
    level: "high_school",
    display: "High school diploma or GED",
    regex: /\b(?:high\s+school\s+diploma(?:\s+or\s+ged)?|\bged\b)\b/i,
  },
];

function extractEducation(clause: string): EducationMatch | null {
  // Guard against "Master Electrician", "Master Plumber", "Master schedule"
  const scrubbed = clause
    .replace(/\bmaster\s+(?:electrician|plumber|technician|mechanic|schedule|calendar|class|key|plan)\b/gi, " ");

  for (const spec of EDUCATION_PATTERNS) {
    const m = spec.regex.exec(scrubbed);
    if (!m) continue;
    let field = (m[1] ?? m[2] ?? "").trim();
    // Handle BSN / ADN implicit nursing field
    if (!field && /\b(?:bsn|b\.s\.n\.?|adn|msn)\b/i.test(m[0])) {
      field = "Nursing";
    }
    if (!field && /\bm\.ed\.?\b/i.test(m[0])) {
      field = "Education";
    }
    field = field
      .replace(/\s+(?:or\s+related|or\s+equivalent|required|preferred|degree|from\s+an?\s+accredited).*$/i, "")
      .replace(/[.,;:\s]+$/, "")
      .trim();
    const label = field ? `${spec.display} in ${field}` : spec.display;
    return { level: spec.level, field: field || undefined, label };
  }
  return null;
}

function isDutyCandidate(clause: string, section: AdSection, foundTerms: TermEntry[]): boolean {
  if (clause.length < 22 || clause.length > 260) return false;
  if (section === "duties") return true;
  // In general or requirements sections, accept clear action-verb duty lines that aren't purely a short skill tag
  if (DUTY_ACTION_VERB.test(clause) && clause.split(/\s+/).length >= 5) {
    // Avoid duplicating a pure "Maintain active RN license" or "Hold valid EPA 608" line as a duty
    if (/^(?:hold|possess|maintain|have)\s+(?:an?\s+)?(?:active|valid|current)\b/i.test(clause) && foundTerms.length > 0) {
      return false;
    }
    return true;
  }
  return false;
}

export function extractJobRequirements(adText: string): ExtractedAd {
  const requirements: JobRequirement[] = [];
  const ignoredLines: IgnoredAdLine[] = [];
  const seenKeys = new Set<string>();

  let section: AdSection = "general";
  let reqSeq = 0;

  const addRequirement = (req: Omit<JobRequirement, "id">): void => {
    const dedupeKey = `${req.category}:${req.canonicalKey}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    reqSeq += 1;
    requirements.push({ id: `req-${reqSeq}`, ...req });
  };

  const rawLines = adText.replace(/\r\n?/g, "\n").split("\n");

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const detected = detectHeading(trimmed);
    if (detected !== null) {
      section = detected;
      continue;
    }

    const line = cleanLine(trimmed);
    if (!line) continue;

    if (section === "benefits") {
      ignoredLines.push({ line, reason: "benefits" });
      continue;
    }
    if (section === "boilerplate") {
      ignoredLines.push({ line, reason: "boilerplate" });
      continue;
    }

    const clauses = splitClauses(line);
    for (const clause of clauses) {
      if (INLINE_BOILERPLATE_PATTERN.test(clause)) {
        ignoredLines.push({ line: clause, reason: "boilerplate" });
        continue;
      }
      if (INLINE_BENEFITS_PATTERN.test(clause)) {
        ignoredLines.push({ line: clause, reason: "benefits" });
        continue;
      }
      if (isNegatedClause(clause)) {
        ignoredLines.push({ line: clause, reason: "negated" });
        continue;
      }

      const optional = section === "preferred" || OPTIONAL_CUE_PATTERN.test(clause);

      // 1. Years of experience
      const yearsMatch = extractYears(clause);
      if (yearsMatch) {
        const subjectKey = (yearsMatch.subject ?? "general").toLowerCase().replace(/[^a-z0-9]+/g, "_");
        addRequirement({
          category: "years",
          label: yearsMatch.label,
          canonicalKey: `years:${yearsMatch.years}:${subjectKey}`,
          sourceLine: clause,
          requiredYears: yearsMatch.years,
          yearsSubject: yearsMatch.subject,
          optional,
        });
      }

      // 2. Education
      const eduMatch = extractEducation(clause);
      if (eduMatch) {
        const fieldKey = (eduMatch.field ?? "any").toLowerCase().replace(/[^a-z0-9]+/g, "_");
        addRequirement({
          category: "education",
          label: eduMatch.label,
          canonicalKey: `edu:${eduMatch.level}:${fieldKey}`,
          sourceLine: clause,
          educationLevel: eduMatch.level,
          educationField: eduMatch.field,
          optional,
        });
      }

      // 3. Skills & Certificates
      const terms = findTermsInText(clause);
      for (const term of terms) {
        addRequirement({
          category: term.category,
          label: term.label,
          canonicalKey: term.key,
          sourceLine: clause,
          optional,
        });
      }

      // 4. Duties
      if (isDutyCandidate(clause, section, terms)) {
        const normDutyKey = clause
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 64);
        addRequirement({
          category: "duty",
          label: clause,
          canonicalKey: `duty:${normDutyKey}`,
          sourceLine: clause,
          optional,
        });
      }
    }
  }

  return { requirements, ignoredLines };
}
