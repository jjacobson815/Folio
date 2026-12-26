import { describe, expect, it } from "vitest";
import { findJobEdits, rewriteJob, swapJob } from "./job-edit";
import { parseResume, toJsonResume } from "./index";
import { renderSite } from "../export/site/render-site";

const resume = (...jobs: string[]) => `Robin Example\nrobin@example.test\n\nWORK HISTORY\n${jobs
  .map((heading, i) => `${heading}\n${2021 - i * 3} – ${2024 - i * 3}\n- Helped families every day`).join("\n\n")}\n\nSKILLS\nPlanning, Scheduling\n`;
const jobs = (source: string) => parseResume(source).resume.experience.map(job => [job.role, job.company]);
const unsure = (source: string) => parseResume(source).diagnostics.filter(d => d.code === "job-title-employer-unsure").length;
function swapped(source: string, index = 0): string {
  const result = swapJob(source, "auto", index);
  if (!result.ok) throw Error(result.reason);
  return result.source;
}

// Folio reads both of these the wrong way round, and says so.
const wrong = resume("Moonbeam\nDoula", "Quillfeather\nBirth Companion");

describe("swapping a job's title and employer", () => {
  it("exchanges the two, settles the job and leaves the others as they were", () => {
    expect([jobs(wrong), unsure(wrong)]).toEqual([[["Moonbeam", "Doula"], ["Quillfeather", "Birth Companion"]], 2]);
    const once = swapped(wrong);
    expect([jobs(once), unsure(once)]).toEqual([[["Doula", "Moonbeam"], ["Quillfeather", "Birth Companion"]], 1]);
    expect(once.slice(once.indexOf("- Helped"))).toBe(wrong.slice(wrong.indexOf("- Helped")));
    expect([jobs(swapped(once, 1))[1], unsure(swapped(once, 1))]).toEqual([["Birth Companion", "Quillfeather"], 0]);
  });
  it.each([
    ["an unsure job", wrong],
    ["a job whose words firmly say the opposite", resume("Baker | Corner Bakery")],
    ["a job with a place and a kind of work", resume("Baker | Corner Bakery | Dayton, OH | Part-time")],
    ["Markdown", "# Robin Example\n\n## Experience\n\n### Baker | Corner Bakery | 2020 – 2022\n- Baked bread\n"],
    ["a title with no employer", resume("Moonbeam Riser")],
  ])("swapping twice returns %s to where it started", (_, source) => {
    const once = swapped(source);
    expect(jobs(once)[0]).toEqual(jobs(source)[0]!.toReversed());
    expect(parseResume(swapped(once)).resume).toEqual(parseResume(source).resume);
  });
  it("keeps the order of neighbours that leaned on the swapped heading", () => {
    const source = resume("Corner Bakery | Baker", "Moonbeam | Dog Whisperer", "Quillfeather | Greeter");
    const before = jobs(source);
    expect(before[2]).toEqual(["Greeter", "Quillfeather"]);
    expect(jobs(swapped(source))).toEqual([["Corner Bakery", "Baker"], ...before.slice(1)]);
  });
  it.each([
    ["", resume("Moonbeam Riser")], [" beside a place", resume("Moonbeam Riser | Dayton, OH")],
  ])("moves a lone employer to the title%s, and an undated one too", (_, source) => {
    for (const text of [source, source.replace("\n2021 – 2024", "")]) {
      expect(jobs(text)).toEqual([["", "Moonbeam Riser"]]);
      expect(jobs(swapped(text))).toEqual([["Moonbeam Riser", ""]]);
    }
  });
  it("refuses, changing nothing, when a lone title could only be read as a title", () => {
    expect(jobs(resume("Baker"))).toEqual([["Baker", ""]]);
    expect(swapJob(resume("Baker"), "auto", 0)).toMatchObject({ ok: false });
  });
  it("survives edits to unrelated text and to the job itself", () => {
    const edited = swapped(wrong).replace("Planning, Scheduling", "Planning, Scheduling, First aid").replace("Helped families", "Supported families");
    expect(jobs(edited)[0]).toEqual(["Doula", "Moonbeam"]);
    const fields = findJobEdits(edited, parseResume(edited))[0]!.fields;
    const moved = rewriteJob(edited, "auto", 0, { ...fields, location: "Dayton, OH" });
    expect(moved.ok && jobs(moved.source)[0]).toEqual(["Doula", "Moonbeam"]);
  });
  it("moves the headline that comes from the job, and leaves a written one alone", () => {
    const headline = (source: string) => parseResume(source).resume.basics.headline;
    expect([headline(wrong), headline(swapped(wrong))]).toEqual(["Moonbeam", "Doula"]);
    const written = wrong.replace("Robin Example\n", "Robin Example\nBirth worker\n");
    expect([headline(written), headline(swapped(written))]).toEqual(["Birth worker", "Birth worker"]);
  });
  it("reaches the downloaded website and the exported data", () => {
    const { resume: data } = parseResume(swapped(wrong));
    expect(toJsonResume(data)).toMatchObject({ work: [{ position: "Doula", name: "Moonbeam" }, {}] });
    expect(renderSite(data)).toMatch(/Doula[\s\S]*Moonbeam/);
  });
});
