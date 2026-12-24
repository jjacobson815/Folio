import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toIsoDate } from "./dates";
import { parseResume } from "./index";
import type { DateValue } from "./types";
import corpus from "./corpus.json";

/**
 * Known parser failures observed on Folio main at f277736 / 4852f27 (source read at 93962bd).
 *
 * Each entry maps a corpus filename to the real parser fault(s) currently causing mismatches.
 * When a parser fix (e.g., D39) resolves a résumé, this suite fails until its line is removed
 * from KNOWN_FAILURES so progress is tracked automatically and regressions cannot slip back in.
 */
const KNOWN_FAILURES: Readonly<Record<string, string>> = {
  "07-kenji-watanabe-embedded.txt": "Single-slash contact delimiter '/' not in CHUNK_SPLIT (contact.ts:175), losing phone/location and leaking contact text into headline.",
  "09-gavin-mccoy-security.txt": "Numbered headings '1. CERTIFICATIONS' tokenized as bullets (lines.ts:34,89) and '>' bullets missing from BULLET_RE; loses education, skills, and splits jobs wrongly.",
  "13-darius-okafor-gamedev.txt": "Slash delimiter '/' not in PART_SEPARATOR (interpret.ts:36), '◆' missing from BULLET_RE (lines.ts:34), and whitespace-aligned skills grid collapsed (text.ts:74).",
  "24-melissa-cho-fin-analyst.txt": "Spaces collapsed before splitParts (text.ts:74) glues city onto job 1 employer, and isLocationLike swallows job 2 ALL-CAPS employer+city (interpret.ts:217).",
  "35-dale-kemp-machinist.txt": "Plain-text ALL-CAPS 'TRADE SKILLS' fails heading match (segment.ts:94 lacks allowKeywords), losing all 8 skills.",
  "37-mateo-delgado-sous-chef.txt": "Combined 'EDUCATION & CERTIFICATIONS' heading parses unlabelled ServSafe certification line as a second education entry (interpret.ts:372-446).",
  "45-teresa-alvarado-sped.txt": "'M.Ed.' fails POST_NOMINAL_RE (structured.ts:34), dropping real headline; 'Paraprofessional' missing from ROLE_WORDS (interpret.ts:38-39) swaps job 2 title/employer.",
  "47-daniel-cho-multi-role-same-employer.txt": "LinkedIn grouped tenure overflows 4-line header cap (entries.ts:170), does not carry employer to sub-roles, and treats '3 yrs 1 mo' duration as employer.",
  "52-oliver-hartley-uk-dates.txt": "DD/MM/YYYY dates unsupported (dates.ts:17 only handles US MM/DD/YYYY), 'EDUCATION & QUALIFICATIONS' unrecognized (sections.ts:59-64), and Birmingham not peeled.",
  "56-jordan-ellis-two-col-pdf.txt": "Glyphless wrapped highlights from linearized 2-column PDF drop all bullets (entries.ts:135-177), and ALL-CAPS 'HTML & CSS' swallowed as skill category (interpret.ts:578).",
  "60-liam-oconnell-linkedin-pdf.txt": "LinkedIn Save-to-PDF sidebar-before-name empties outline.header (structured.ts:75), '+61 2 ...' fails 2-digit area code regex (contact.ts:6), 'Top Skills' unrecognized, and 'Page 2 of 2' inflates education.",
};

interface ExpectedJob {
  title: string;
  employer: string;
  start: string;
  end: string;
  startRaw: string;
  endRaw: string;
  bulletCount: number;
}

interface ExpectedEducation {
  institution: string;
  degree: string;
  year: string;
}

interface CorpusEntry {
  id: string;
  file: string;
  category: string;
  sourceOrigin: string;
  layoutStyle: string;
  notes: string;
  expected: {
    name: string;
    headline: string | null;
    email: string;
    phone: string;
    location: string;
    jobs: ExpectedJob[];
    education: ExpectedEducation[];
    skills: string[];
  };
}

const entries = corpus.resumes as readonly CorpusEntry[];

function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[–—―‒]/g, "-")
    .toLowerCase();
}

function formatExpectedDate(value: DateValue | null | undefined): string {
  if (!value) return "";
  if (value.isPresent) return "Present";
  return toIsoDate(value) ?? "";
}

function collectMismatches(entry: CorpusEntry): string[] {
  const source = readFileSync(new URL("./corpus/" + entry.file, import.meta.url), "utf8");
  const { resume } = parseResume(source);
  const exp = entry.expected;
  const mismatches: string[] = [];

  if (normalizeText(resume.basics.name) !== normalizeText(exp.name)) {
    mismatches.push(`name: expected ${JSON.stringify(exp.name)} got ${JSON.stringify(resume.basics.name)}`);
  }

  const expectedHeadline = exp.headline ?? "";
  if (normalizeText(resume.basics.headline) !== normalizeText(expectedHeadline)) {
    mismatches.push(`headline: expected ${JSON.stringify(exp.headline)} got ${JSON.stringify(resume.basics.headline)}`);
  }

  if (normalizeText(resume.basics.contact.email) !== normalizeText(exp.email)) {
    mismatches.push(`email: expected ${JSON.stringify(exp.email)} got ${JSON.stringify(resume.basics.contact.email ?? "")}`);
  }

  if (normalizeText(resume.basics.contact.phone) !== normalizeText(exp.phone)) {
    mismatches.push(`phone: expected ${JSON.stringify(exp.phone)} got ${JSON.stringify(resume.basics.contact.phone ?? "")}`);
  }

  if (normalizeText(resume.basics.contact.location) !== normalizeText(exp.location)) {
    mismatches.push(`location: expected ${JSON.stringify(exp.location)} got ${JSON.stringify(resume.basics.contact.location ?? "")}`);
  }

  if (resume.experience.length !== exp.jobs.length) {
    mismatches.push(`job count: expected ${exp.jobs.length} got ${resume.experience.length}`);
  }

  const pairedJobs = Math.min(resume.experience.length, exp.jobs.length);
  for (let i = 0; i < pairedJobs; i++) {
    const actualJob = resume.experience[i]!;
    const expectedJob = exp.jobs[i]!;
    const label = `job ${i + 1}`;

    if (normalizeText(actualJob.role) !== normalizeText(expectedJob.title)) {
      mismatches.push(`${label} title: expected ${JSON.stringify(expectedJob.title)} got ${JSON.stringify(actualJob.role)}`);
    }
    if (normalizeText(actualJob.company) !== normalizeText(expectedJob.employer)) {
      mismatches.push(`${label} employer: expected ${JSON.stringify(expectedJob.employer)} got ${JSON.stringify(actualJob.company)}`);
    }

    const actualStart = formatExpectedDate(actualJob.period?.start);
    if (normalizeText(actualStart) !== normalizeText(expectedJob.start)) {
      mismatches.push(`${label} start: expected ${JSON.stringify(expectedJob.start)} got ${JSON.stringify(actualStart)}`);
    }

    const actualEnd = formatExpectedDate(actualJob.period?.end);
    if (normalizeText(actualEnd) !== normalizeText(expectedJob.end)) {
      mismatches.push(`${label} end: expected ${JSON.stringify(expectedJob.end)} got ${JSON.stringify(actualEnd)}`);
    }

    if (actualJob.highlights.length !== expectedJob.bulletCount) {
      mismatches.push(`${label} bullets: expected ${expectedJob.bulletCount} got ${actualJob.highlights.length}`);
    }
  }

  if (resume.education.length !== exp.education.length) {
    mismatches.push(`education count: expected ${exp.education.length} got ${resume.education.length}`);
  } else {
    for (let i = 0; i < exp.education.length; i++) {
      const actualEd = resume.education[i]!;
      const expectedEd = exp.education[i]!;
      if (normalizeText(actualEd.institution) !== normalizeText(expectedEd.institution)) {
        mismatches.push(
          `education ${i + 1} institution: expected ${JSON.stringify(expectedEd.institution)} got ${JSON.stringify(actualEd.institution)}`,
        );
      }
    }
  }

  const actualSkills = new Set(resume.skills.flatMap((group) => group.items).map((item) => normalizeText(item)));
  const missingSkills = exp.skills.filter((skill) => !actualSkills.has(normalizeText(skill)));
  if (missingSkills.length > 0) {
    mismatches.push(`skills missing ${missingSkills.length}/${exp.skills.length}: ${missingSkills.join("; ")}`);
  }

  return mismatches;
}

describe("NEON-1 sixty-résumé corpus integrity", () => {
  it("contains 60 unique-layout résumés split evenly across all 4 categories", () => {
    expect(entries).toHaveLength(60);
    const counts: Record<string, number> = {};
    const layouts = new Set<string>();
    const files = new Set<string>();
    for (const entry of entries) {
      counts[entry.category] = (counts[entry.category] ?? 0) + 1;
      layouts.add(entry.layoutStyle);
      files.add(entry.file);
      expect(entry.expected.email.endsWith("@example.com")).toBe(true);
    }
    expect(counts).toEqual({
      software: 15,
      office: 15,
      "trades-health-service": 15,
      "hard-edge-cases": 15,
    });
    expect(layouts.size).toBe(60);
    expect(files.size).toBe(60);
  });

  it("has no stale entries in KNOWN_FAILURES", () => {
    const validFiles = new Set(entries.map((entry) => entry.file));
    for (const file of Object.keys(KNOWN_FAILURES)) {
      expect(validFiles.has(file), `Stale KNOWN_FAILURES key: ${file}`).toBe(true);
    }
  });
});

describe("NEON-1 sixty-résumé parser regression corpus", () => {
  it.each(entries)("$file", (entry) => {
    const mismatches = collectMismatches(entry);
    const knownReason = KNOWN_FAILURES[entry.file];

    if (knownReason) {
      expect(
        mismatches.length,
        `${entry.file} is listed in KNOWN_FAILURES (${knownReason}) but now matches completely! Remove its line from KNOWN_FAILURES.`,
      ).toBeGreaterThan(0);
    } else {
      expect(
        mismatches,
        `${entry.file} failed with ${mismatches.length} mismatch(es):\n${mismatches.map((line) => `  - ${line}`).join("\n")}`,
      ).toEqual([]);
    }
  });
});
