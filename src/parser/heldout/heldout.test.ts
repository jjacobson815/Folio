/**
 * Held-out scorecard. See README.md: never write a parser rule for one of these
 * résumés. Only the overall score is asserted, never an individual résumé.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { emptyResume, parseResume } from "../index";
import { scoreResume, type ExpectedResume, type Scorecard } from "./scorecard";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

const expected = (JSON.parse(read("./expected.json")) as { resumes: ExpectedResume[] }).resumes;
const { score: baseline } = JSON.parse(read("./baseline.json")) as { score: number };
const files = readdirSync(new URL("./resumes/", import.meta.url)).filter((file) => file.endsWith(".txt")).sort();

/** Fixture mistakes, so a typo in expected.json is not read as a parser failure. */
function fixtureProblems(entry: ExpectedResume, source: string): string[] {
  const quoted = [...entry.headings, ...entry.jobs.flatMap((job) => job.lines)];
  // A bullet may wrap over several source lines, so compare with whitespace collapsed.
  const flat = (text: string) => text.replace(/\s+/g, " ");
  const haystack = flat(source);
  const problems = entry.damaged ? [] : quoted.filter((text) => !haystack.includes(flat(text))).map((text) => `not in the source: ${JSON.stringify(text)}`);
  entry.jobs.forEach((job, i) => {
    if (job.lines.length !== job.bulletCount + job.descriptionLines) {
      problems.push(`job ${i + 1}: lines does not match bulletCount + descriptionLines`);
    }
  });
  return problems;
}

describe("held-out scorecard", () => {
  it("does not fall below the baseline", () => {
    const rows: (Scorecard & { file: string })[] = [];
    const unscored: string[] = [];
    for (const file of files) {
      const entry = expected.find((row) => row.file === file);
      if (!entry) {
        unscored.push(`${file}: no entry in expected.json`);
        continue;
      }
      const source = read(`./resumes/${file}`);
      const problems = fixtureProblems(entry, source);
      if (problems.length) {
        unscored.push(`${file}: ${problems.join("; ")}`);
        continue;
      }
      let resume;
      try {
        resume = parseResume(source).resume;
      } catch (error) {
        console.log(`${file}: parser threw: ${String(error)}`);
        resume = emptyResume();
      }
      rows.push({ file, ...scoreResume(entry, source, resume) });
    }
    for (const entry of expected) {
      if (!files.includes(entry.file)) unscored.push(`${entry.file}: in expected.json but not in resumes/`);
    }

    const right = rows.reduce((sum, row) => sum + row.right, 0);
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    const score = total ? Math.round((right / total) * 10000) / 100 : 0;
    const fullJobs = rows.filter((row) => row.jobsFullyCorrect).length;
    const wrong = (row: Scorecard) => row.checks.filter((c) => !c.ok);

    const width = Math.max(...rows.map((row) => row.file.length), 6);
    // Written straight to stdout so the reporter cannot hide it on a passing run.
    process.stdout.write(
      [
        `${"résumé".padEnd(width)}  right  wrong fields`,
        ...rows.map((row) => `${row.file.padEnd(width)}  ${`${row.right}/${row.total}`.padStart(5)}  ${wrong(row).map((c) => c.field).join(", ") || "-"}`),
        `overall: ${right}/${total} = ${score.toFixed(2)}% (baseline ${baseline.toFixed(2)}%)`,
        `résumés with a fully correct job section: ${fullJobs} of ${rows.length}`,
        ...unscored.map((note) => `NOT SCORED ${note}`),
      ].join("\n") + "\n",
    );

    if (process.env.HELDOUT_REPORT) {
      writeFileSync(
        process.env.HELDOUT_REPORT,
        JSON.stringify({ score, right, total, baseline, resumesWithCorrectJobs: fullJobs, resumes: rows, unscored }, null, 2),
      );
    }

    expect(score, "held-out score fell; fix the general cause, never a single résumé").toBeGreaterThanOrEqual(baseline);
  });
});
