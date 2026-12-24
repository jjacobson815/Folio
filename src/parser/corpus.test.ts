import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { toIsoDate } from "./dates";
import { parseResume } from "./index";
import type { DateValue, Resume } from "./types";
import corpus from "./corpus.json";

// Exact remaining mismatch identities after D40, using the unchanged
// human-authored corpus. A change in either direction needs review.
import knownMismatches from "./corpus-known-mismatches.json";

const KNOWN_FAILURES: Readonly<Record<string, readonly string[]>> = knownMismatches;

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

function readResume(entry: CorpusEntry): Resume {
  const source = readFileSync(new URL("./corpus/" + entry.file, import.meta.url), "utf8");
  return parseResume(source).resume;
}

function normalizeDegree(value: string): string {
  // The parser stores the credential and field separately. Treat the conventional
  // "in" or comma separator as formatting, not a different qualification.
  return normalizeText(value).replace(/\s+in\s+|,\s+|\s+-\s+/g, " ");
}

function collectMismatches(entry: CorpusEntry, resume = readResume(entry)): string[] {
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
  }
  {
    for (let i = 0; i < Math.min(exp.education.length, resume.education.length); i++) {
      const actualEd = resume.education[i]!;
      const expectedEd = exp.education[i]!;
      if (normalizeText(actualEd.institution) !== normalizeText(expectedEd.institution)) {
        mismatches.push(
          `education ${i + 1} institution: expected ${JSON.stringify(expectedEd.institution)} got ${JSON.stringify(actualEd.institution)}`,
        );
      }
      const actualDegree = [actualEd.degree, actualEd.field].filter(Boolean).join(" ");
      if (normalizeDegree(actualDegree) !== normalizeDegree(expectedEd.degree)) {
        mismatches.push(`education ${i + 1} degree: expected ${JSON.stringify(expectedEd.degree)} got ${JSON.stringify(actualDegree)}`);
      }
      // Prefer an explicit end; a sole date is the only other defensible year.
      const date = actualEd.period?.end ?? actualEd.period?.start;
      const actualYear = date?.year == null || date.isPresent ? "" : String(date.year);
      if (normalizeText(actualYear) !== normalizeText(expectedEd.year)) {
        mismatches.push(`education ${i + 1} year: expected ${JSON.stringify(expectedEd.year)} got ${JSON.stringify(actualYear)}`);
      }
    }
  }

  const actualSkills = new Set(resume.skills.flatMap((group) => group.items).map((item) => normalizeText(item)));
  const expectedSkills = new Set(exp.skills.map(normalizeText));
  for (const skill of expectedSkills) {
    if (!actualSkills.has(skill)) mismatches.push(`skill missing: ${skill}`);
  }
  for (const skill of actualSkills) {
    if (!expectedSkills.has(skill)) mismatches.push(`skill unexpected: ${skill}`);
  }

  return mismatches;

}

function mismatchFields(mismatches: readonly string[]): string[] {
  return mismatches.map(detail => {
    if (detail.startsWith("skill ")) return detail;
    return detail.split(": expected ", 1)[0]!;
  }).sort();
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
    const fields = mismatchFields(mismatches);
    const known = KNOWN_FAILURES[entry.file] ?? [];
    expect(fields, `${entry.file}: mismatch details:\n${mismatches.join("\n")}`).toEqual(known);
  });
});

describe("known-failure comparator can detect regressions and improvements", () => {
  const entry = entries.find(row => row.id === "36")!;
  it("flags a second mismatching field, including on a known-failing résumé", () => {
    const resume = readResume(entry);
    const baseline = KNOWN_FAILURES[entry.file]!;
    expect(mismatchFields(collectMismatches(entry, resume))).toEqual(baseline);
    resume.basics.name = "Fictional Broken Name";
    expect(mismatchFields(collectMismatches(entry, resume))).toEqual([...baseline, "name"].sort());
  });
  it("flags improvement rather than silently accepting a stale known failure", () => {
    const resume = readResume(entry);
    resume.education[0]!.degree = entry.expected.education[0]!.degree;
    resume.education[0]!.field = null;
    expect(mismatchFields(collectMismatches(entry, resume))).toEqual([]);
  });
  it("records individual missing and unexpected skills, not only their count", () => {
    const resume = readResume(entry);
    const old = resume.skills[0]!.items[0]!;
    resume.skills[0]!.items[0] = "Fictional New Skill";
    expect(mismatchFields(collectMismatches(entry, resume))).toEqual([
      ...KNOWN_FAILURES[entry.file]!, "skill missing: " + normalizeText(old), "skill unexpected: fictional new skill",
    ].sort());
  });
});
