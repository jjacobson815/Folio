/**
 * Scores one parsed résumé against what a careful human reader would answer.
 * Pure: no I/O, no test framework, and no parser heuristics, so a parser change
 * cannot alter what it is judged by.
 */
import { toIsoDate } from "../dates";
import type { DateValue, Education, Resume, WorkExperience } from "../types";

export interface ExpectedJob {
  title: string;
  employer: string;
  /** Recorded for readers; not scored. */
  location: string | null;
  /** "YYYY-MM", "YYYY", "Present" or "" — the style corpus.json uses. */
  start: string;
  end: string;
  bulletCount: number;
  descriptionLines: number;
  /** The bullet and description lines under this job, bullet markers removed. */
  lines: string[];
}

export interface ExpectedEducation {
  institution: string;
  degree: string | null;
  field: string | null;
  year: string | null;
}

export interface ExpectedResume {
  file: string;
  name: string;
  email: string | null;
  phone: string | null;
  /** A list means any of these readings is right. */
  location: string | string[] | null;
  /** Section labels in the source, which need not appear in the parsed result. */
  headings: string[];
  jobs: ExpectedJob[];
  education: ExpectedEducation[];
  skills: string[];
  licenses: string[];
  languages: { language: string; fluency: string | null }[];
  /** Summary or objective text. */
  summary: string[];
}

export interface Check {
  field: string;
  ok: boolean;
  /** What differed; empty when correct. */
  detail: string;
}

export interface Scorecard {
  checks: Check[];
  right: number;
  total: number;
  /** Job count and every title, employer, dates and content check is correct. */
  jobsFullyCorrect: boolean;
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").replace(/[–—―‒]/g, "-").replace(/’/g, "'").toLowerCase();
}

// Same token rule as the D115 loss audit (its helper is local to that test file).
const STOPWORDS = new Set("a an and as at by for from in is it of on or the to with".split(" "));
function words(value: string): string[] {
  const folded = value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return (folded.match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !STOPWORDS.has(word));
}

function strings(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") {
    return Object.entries(value).filter(([key]) => key !== "id").flatMap(([, entry]) => strings(entry));
  }
  return [];
}

const wordSet = (values: unknown): Set<string> => new Set(strings(values).flatMap(words));
const missingFrom = (wanted: readonly string[], have: Set<string>): string[] =>
  [...new Set(wanted.flatMap(words))].filter((word) => !have.has(word));

function check(field: string, ok: boolean, detail: string): Check {
  return { field, ok, detail: ok ? "" : detail };
}

function same(field: string, expected: string | null | undefined, actual: string | null | undefined): Check {
  return check(field, normalize(expected) === normalize(actual), `expected ${JSON.stringify(expected ?? "")} got ${JSON.stringify(actual ?? "")}`);
}

function formatDate(value: DateValue | null | undefined): string {
  if (!value) return "";
  return value.isPresent ? "Present" : (toIsoDate(value) ?? "");
}

function jobChecks(expected: ExpectedJob, actual: WorkExperience | undefined, label: string): Check[] {
  const fields = ["title", "employer", "dates", "content"].map((name) => `${label} ${name}`);
  if (!actual) return fields.map((field) => check(field, false, "job not found"));
  const [title, employer, dates, content] = fields as [string, string, string, string];
  const start = formatDate(actual.period?.start);
  const end = formatDate(actual.period?.end);

  const kept = [...actual.highlights, actual.summary ?? ""];
  const lost = missingFrom(expected.lines, wordSet(kept));
  const swallowed = missingFrom(kept, wordSet(expected.lines));
  // Bullets must stay separate; description lines may be listed or joined into the summary.
  const bullets = actual.highlights.length;
  const bulletsOk = bullets >= expected.bulletCount && bullets <= expected.bulletCount + expected.descriptionLines;

  return [
    same(title, expected.title, actual.role),
    same(employer, expected.employer, actual.company),
    check(dates, start === expected.start && end === expected.end, `expected ${expected.start} to ${expected.end} got ${start} to ${end}`),
    check(content, !lost.length && !swallowed.length && bulletsOk,
      `lost [${lost.join(" ")}] added [${swallowed.join(" ")}] bullets ${bullets}, expected ${expected.bulletCount} plus ${expected.descriptionLines} plain lines`),
  ];
}

/**
 * Pairs expected and parsed entries in order, maximising correct fields, so one
 * missed or invented entry does not mark every later one wrong.
 */
function align<E, A>(expected: readonly E[], actual: readonly A[], score: (e: E, a: A) => number): (A | undefined)[] {
  const best = Array.from({ length: expected.length + 1 }, () => new Array<number>(actual.length + 1).fill(0));
  // A pairing is worth slightly more than none, so equal-length lists pair by position.
  const pair = (i: number, j: number) => score(expected[i]!, actual[j]!) + 0.001 + best[i + 1]![j + 1]!;
  for (let i = expected.length - 1; i >= 0; i--) {
    for (let j = actual.length - 1; j >= 0; j--) {
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, pair(i, j));
    }
  }
  const matched = new Array<A | undefined>(expected.length).fill(undefined);
  let i = 0;
  let j = 0;
  while (i < expected.length && j < actual.length) {
    if (best[i]![j] === pair(i, j)) matched[i++] = actual[j++];
    else if (best[i]![j] === best[i + 1]![j]) i++;
    else j++;
  }
  return matched;
}

// "B.S." + "Respiratory Therapy" equals "B.S. Respiratory Therapy" however it is split or ordered.
function credential(degree: string | null, field: string | null): string {
  const text = normalize(`${degree ?? ""} ${field ?? ""}`).replace(/\./g, "");
  return (text.match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word !== "in").sort().join(" ");
}

function educationChecks(expected: ExpectedEducation, actual: Education | undefined, label: string): Check[] {
  const fields = ["institution", "degree/field", "year"].map((name) => `${label} ${name}`);
  if (!actual) return fields.map((field) => check(field, false, "education entry not found"));
  const [institution, degree, year] = fields as [string, string, string];
  const date = actual.period?.end ?? actual.period?.start;
  const actualYear = date?.year == null || date.isPresent ? "" : String(date.year);
  const got = [actual.degree, actual.field].filter(Boolean).join(" ");
  return [
    same(institution, expected.institution, actual.institution),
    check(degree, credential(expected.degree, expected.field) === credential(actual.degree, actual.field),
      `expected ${JSON.stringify([expected.degree, expected.field].filter(Boolean).join(" "))} got ${JSON.stringify(got)}`),
    same(year, expected.year, actualYear),
  ];
}

/** Source lines (less section labels) with a word that appears nowhere in the result. */
function lostLines(source: string, headings: readonly string[], resume: Resume): string[] {
  const output = wordSet(resume);
  return source.split(/\r?\n/).map((line) => line.trim()).filter((line) => {
    if (!line || headings.includes(line)) return false;
    const label = headings.find((heading) => heading.endsWith(":") && line.startsWith(heading));
    return missingFrom([label ? line.slice(label.length) : line], output).length > 0;
  });
}

export function scoreResume(expected: ExpectedResume, source: string, resume: Resume): Scorecard {
  const { contact } = resume.basics;
  const digits = (value: string | null) => (value ?? "").replace(/\D/g, "");
  const locations = [expected.location ?? ""].flat();

  const checks: Check[] = [
    same("name", expected.name, resume.basics.name),
    same("email", expected.email, contact.email),
    check("phone", digits(expected.phone) === digits(contact.phone), `expected ${JSON.stringify(expected.phone ?? "")} got ${JSON.stringify(contact.phone ?? "")}`),
    check("location", locations.some((value) => normalize(value) === normalize(contact.location)),
      `expected ${JSON.stringify(locations[0])} got ${JSON.stringify(contact.location ?? "")}`),
    check("job count", resume.experience.length === expected.jobs.length, `expected ${expected.jobs.length} got ${resume.experience.length}`),
  ];

  const jobs = align(expected.jobs, resume.experience, (e, a) => jobChecks(e, a, "").filter((c) => c.ok).length);
  checks.push(...expected.jobs.flatMap((job, i) => jobChecks(job, jobs[i], `job ${i + 1}`)));
  const jobsFullyCorrect = checks.filter((c) => c.field.startsWith("job ")).every((c) => c.ok);

  checks.push(check("education count", resume.education.length === expected.education.length,
    `expected ${expected.education.length} got ${resume.education.length}`));
  const schools = align(expected.education, resume.education, (e, a) => educationChecks(e, a, "").filter((c) => c.ok).length);
  checks.push(...expected.education.flatMap((entry, i) => educationChecks(entry, schools[i], `education ${i + 1}`)));

  const actualSkills = new Set(resume.skills.flatMap((group) => group.items).map(normalize));
  const expectedSkills = new Set(expected.skills.map(normalize));
  const missing = [...expectedSkills].filter((skill) => !actualSkills.has(skill));
  const extra = [...actualSkills].filter((skill) => !expectedSkills.has(skill));
  checks.push(check("skills", !missing.length && !extra.length, `missing ${JSON.stringify(missing)} unexpected ${JSON.stringify(extra)}`));

  // Sections are scored only where the résumé has them.
  if (expected.licenses.length) {
    const places = [...resume.certifications, ...resume.extras].map((entry) => wordSet(entry));
    const absent = expected.licenses.filter((license) => !places.some((have) => !missingFrom([license], have).length));
    checks.push(check("licenses", !absent.length, `not under licenses or their own section: ${JSON.stringify(absent)}`));
  }
  if (expected.languages.length) {
    const key = (l: { language: string; fluency: string | null }) => `${normalize(l.language)} (${normalize(l.fluency)})`;
    const want = expected.languages.map(key).sort().join(", ");
    const got = resume.languages.map(key).sort().join(", ");
    checks.push(check("languages", want === got, `expected ${want} got ${got}`));
  }
  if (expected.summary.length) {
    const absent = missingFrom(expected.summary, wordSet(resume.basics.summary));
    checks.push(check("summary", !absent.length, `words not in the summary: ${absent.join(" ")}`));
  }

  const lost = lostLines(source, expected.headings, resume);
  checks.push(check("nothing lost", !lost.length, `lines with lost words: ${JSON.stringify(lost)}`));

  return { checks, right: checks.filter((c) => c.ok).length, total: checks.length, jobsFullyCorrect };
}
