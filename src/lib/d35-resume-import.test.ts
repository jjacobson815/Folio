import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractTextFromPdf } from "./document-import";

const normalBullets = ["Improved daily patient care.", "Coordinated shift schedules."];
const cases = [
  { file: "wrap", jobs: [["Nurse", "Sample Hospital", 2021, 2024, [
    "Managed the evening medication round for thirty two patients with zero missed doses while testing every medication against the chart and documenting the results",
    "Trained new graduate nurses on the ward computer system", "Won a team award"
  ]]] },
  { file: "page-break", jobs: [["Nurse", "Sample Hospital", 2021, 2024, normalBullets]], skills: ["Planning", "Scheduling"] },
  { file: "left-dates", jobs: [["Nurse", "Sample Hospital", 2021, 2024, normalBullets], ["Care Assistant", "Example Clinic", 2018, 2021, normalBullets]] },
  { file: "employer-city", jobs: [["Nurse", "Sample Hospital", 2021, 2024, normalBullets], ["Care Assistant", "Example Clinic", 2018, 2021, normalBullets]], locations: ["Dayton, OH", "Lebanon, OH"] },
  { file: "skills-grid", jobs: [["Nurse", "Sample Hospital", 2021, 2024, normalBullets]], skills: ["Patient care", "Triage", "Scheduling", "Planning", "Documentation", "Staff training"] },
];

describe("D35 Chromium resume layouts", () => {
  it.each(cases)("$file", async (fixture) => {
    const bytes = readFileSync(new URL("./fixtures/d35/" + fixture.file + ".pdf", import.meta.url));
    const source = await extractTextFromPdf(new Uint8Array(bytes).buffer);
    const { resume } = parseResume(source);
    const jobs = resume.experience.map(e => [e.role, e.company, e.period?.start?.year, e.period?.end?.year, e.highlights]);
    if (process.env.FOLIO_IMPORT_EVIDENCE === "1") console.log(JSON.stringify({ file: fixture.file, source, jobs, skills: resume.skills }));
    expect(resume.basics.name).toBe("Robin Sample");
    expect(jobs).toEqual(fixture.jobs);
    if (fixture.locations) expect(resume.experience.map(e => e.location)).toEqual(fixture.locations);
    if (fixture.skills) expect(resume.skills.flatMap(s => s.items).sort()).toEqual([...fixture.skills].sort());
  });
});
