import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { findJobEdits, rewriteJob } from "./job-edit";
import { SAMPLES } from "../lib/samples";

const source = "Robin Example\r\nCare professional\r\n\r\nEXPERIENCE\r\nNurse | Example Hospital | Dayton, OH | 2020 – 2024\r\n- Coordinated patient care\r\n- Trained staff\r\n\r\nCook | Harbor Grill | 2017 – 2020\r\n- Prepared meals\r\n\r\nSKILLS\r\nPlanning, Scheduling\r\n";

describe("safe job source edits", () => {
  it.each(SAMPLES)("no change leaves $id sample byte-identical", sample => {
    const parsed = parseResume(sample.source);
    const edits = findJobEdits(sample.source, parsed);
    if (sample.id === "json") expect(edits).toEqual([]);
    else expect(edits.length).toBeGreaterThan(0);
    for (const edit of edits) expect(rewriteJob(sample.source, "auto", edit.index, edit.fields)).toEqual({ ok: true, source: sample.source });
  });
  it.each([
    ["role", "Charge Nurse"], ["company", "Example Clinic"], ["location", "Cincinnati, OH"],
    ["start", "2019"], ["end", "Present"], ["highlights", ["Trained staff", "Coordinated patient care", "Filed records"]]
  ] as const)("changes only %s and preserves surrounding bytes", (field, value) => {
    const before = parseResume(source);
    const edit = findJobEdits(source, before)[0]!;
    expect(edit).toBeDefined();
    const fields = { ...edit.fields, [field]: Array.isArray(value) ? [...value] : value };
    const result = rewriteJob(source, "auto", 0, fields);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    expect(result.source.startsWith("Robin Example\r\nCare professional\r\n\r\nEXPERIENCE\r\n")).toBe(true);
    expect(result.source.slice(result.source.indexOf("\r\n\r\nCook"))).toBe(source.slice(source.indexOf("\r\n\r\nCook")));
    const after = parseResume(result.source).resume;
    expect(findJobEdits(result.source, parseResume(result.source))[0]?.fields).toEqual(fields);
    expect(after.experience[1]).toEqual(before.resume.experience[1]);
    expect(after.basics).toEqual(before.resume.basics);
    expect(after.skills).toEqual(before.resume.skills);
  });
  it("rejects field injection, invalid dates, inferred and inline sections", () => {
    const edit = findJobEdits(source, parseResume(source))[0]!;
    expect(rewriteJob(source, "auto", 0, { ...edit.fields, role: "Nurse\nSKILLS" }).ok).toBe(false);
    expect(rewriteJob(source, "auto", 0, { ...edit.fields, start: "yesterday" }).ok).toBe(false);
    for (const s of ["Robin Example\nNurse | Hospital | 2020 – 2024", "Robin Example\nExperience: Nurse | Hospital | 2020 – 2024"]) {
      expect(findJobEdits(s, parseResume(s))).toEqual([]);
    }
  });
});
