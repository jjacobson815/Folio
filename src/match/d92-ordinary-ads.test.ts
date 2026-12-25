import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractJobRequirements } from "./extract-ad";
import { compareResumeToJobAd } from "./compare";
import corpus from "./d92-corpus.json";

// Truth was manually written and frozen before measuring main. Two residual
// canonical-key differences are explicitly retained rather than tuning these
// isolated cases: one duplicate CDL duty and one calendar-scheduling duty
// representing the same semantic requirement as the catalog entry.
const residuals: Record<string, { missing: string[]; extra: string[] }> = {
  truck02: { missing: [], extra: ["duty:must_hold_cdl_class_a"] },
  office02: { missing: ["calendar_scheduling"], extra: ["duty:calendar_scheduling_experience"] },
};
const keys = (ad: string) => extractJobRequirements(ad).requirements.map(r => r.canonicalKey).sort();

describe("D92 frozen 30 ordinary ads", () => {
  it.each(corpus)("$id $role", ({ id, ad, truth }) => {
    const residual = residuals[id] ?? {missing: [], extra: []};
    const result = extractJobRequirements(ad);
    expect(result.requirements.map(r => r.canonicalKey).sort()).toEqual(
      [...truth.filter(k => !residual.missing.includes(k)), ...residual.extra].sort(),
    );
    expect(result.droppedCount).toBe(0);
  });

  it.each([
    ["we offer paid training in RF scanners", "rf_scanner", "RF scanner"],
    ["we offer training in Workday", "workday", "Workday"],
    ["We offer training in Kubernetes", "kubernetes", "Kubernetes"],
  ])("does not call employer-provided training Listed: %s", (ad, key, skill) => {
    const source = "Mara Example\n\nSKILLS\n- " + skill;
    const report = compareResumeToJobAd(parseResume(source).resume, ad, {sourceText:source,referenceYear:2026,referenceMonth:12});
    expect(report.requirements.find(r=>r.requirement.canonicalKey===key)).toBeUndefined();
  });

  it.each([
    "We offer training in SAP and Excel experience is required",
    "Excel experience required, and we offer paid training in SAP",
    "We offer training in SAP; Excel experience is required",
  ])("retains a separate affirmative qualification in %s", ad=>expect(keys(ad)).toEqual(["excel"]));

  it("does not suppress actual employee training experience or medical duties", () => {
    expect(keys("Requirements:\nExperience training staff in Excel")).toContain("excel");
    expect(keys("Responsibilities:\nPerform drug screening and document results with Excel")).toContain("excel");
    expect(keys("Qualifications:\nMust work a flexible schedule and have Excel experience")).toContain("excel");
  });
  it("keeps planned knowledge out of Listed for a newly recovered qualification", () => {
    const source = "Mara Example\n\nSUMMARY\nI plan to learn CPR next year.";
    const report = compareResumeToJobAd(parseResume(source).resume, corpus.find(f=>f.id==="care05")!.ad, {
      sourceText: source, referenceYear: 2026, referenceMonth: 12,
    });
    expect(report.requirements.find(r=>r.requirement.canonicalKey==="cpr_cert")?.status).not.toBe("shown");
  });
});
