import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractJobRequirements } from "./extract-ad";
import { compareResumeToJobAd } from "./compare";

const keys = (ad: string) => extractJobRequirements(ad).requirements.map(r => r.canonicalKey);
const match = (source: string, ad: string, key: string) => compareResumeToJobAd(parseResume(source).resume, ad, {
  sourceText: source, referenceYear: 2026, referenceMonth: 12,
}).requirements.find(r => r.requirement.canonicalKey === key)?.status;

describe("mandatory administrative screenings followed by a candidate qualification", () => {
  it.each([
    ["Must pass background check and drug screen and have Excel experience", "excel"],
    ["Must pass a background check and a drug screen and have Excel experience", "excel"],
    ["Candidates must successfully pass a criminal background check, a pre-employment drug test, and possess BLS certification", "bls_cert"],
    ["Must pass a background check and DOT drug screen and have QuickBooks experience", "quickbooks"],
    ["Must pass a background check, drug screening and demonstrate proficiency with QuickBooks", "quickbooks"],
    ["Must pass background check and drug screen and also have experience with Excel", "excel"],
    ["Must pass a drug screen and have QuickBooks experience", "quickbooks"],
    ["Must pass background check and drug screen and Excel experience required", "excel"],
    ["Must pass a background check and have experience supporting QuickBooks training", "quickbooks"],
    ["Must pass a background check and have completed QuickBooks training", "quickbooks"],
  ])("extracts only the actual qualification from %s", (ad, key) => {
    const r = extractJobRequirements(ad);
    expect(r.requirements.map(x => x.canonicalKey)).toEqual([key]);
    expect(r.ignoredLines.some(x => x.reason === "boilerplate" && /(?:background check|drug screen)/i.test(x.line))).toBe(true);
    expect(r.droppedCount).toBe(0);
  });

  it("does not lose a medical duty just because it mentions drug screening", () => {
    expect(keys("Responsibilities:\nPerform drug screening and document results with Excel")).toContain("excel");
  });
});

describe("access to employer training is not an existing qualification", () => {
  it.each([
    "Must pass a background check and have access to QuickBooks training",
    "Must pass a background check and have access to paid training in Excel",
    "Must pass a background check and have the opportunity to learn QuickBooks",
    "Must pass a background check and have an opportunity to learn Excel",
    "Must pass background check and have support with QuickBooks",
    "Must pass a background check and also have support with Excel",
    "Must pass background check and drug screen and have access to QuickBooks training",
    "Must pass a background check and have access to QuickBooks training and Excel training",
    "Must pass a background check and have the opportunity to learn QuickBooks and Excel",
    "Must pass a background check and have support with QuickBooks and Excel",
  ])("does not ask for supplied learning resources in %s", ad => {
    const r = extractJobRequirements(ad);
    expect(r.requirements).toEqual([]);
    expect(r.droppedCount).toBe(0);
  });

  it.each([
    ["Must pass a background check and have access to QuickBooks training; Excel experience required", "excel"],
    ["Must pass a background check and have the opportunity to learn QuickBooks, and Excel experience is required", "excel"],
    ["Must pass a background check and have support with QuickBooks; must have Excel experience", "excel"],
    ["Must pass a background check and have access to QuickBooks training and have Excel experience", "excel"],
    ["Must pass a background check and have Excel experience and have access to QuickBooks training", "excel"],
    ["Must pass a background check and have QuickBooks experience", "quickbooks"],
  ])("does not discard an independent qualification in %s", (ad, key) => {
    expect(keys(ad)).toEqual([key]);
  });

  it("keeps multiple real qualifications, both required and preferred", () => {
    const r = extractJobRequirements("Must pass background check & drug screen and have Excel and QuickBooks experience preferred");
    expect(r.requirements.map(x => x.canonicalKey).sort()).toEqual(["excel", "quickbooks"]);
    expect(r.requirements.every(x => x.optional)).toBe(true);
  });

  it.each([
    ["Must pass background check and drug screen and have access to QuickBooks training and have Excel experience", "excel"],
    ["Must pass a background check and have support with QuickBooks and have Excel experience", "excel"],
    ["Must pass a background check and have the opportunity to learn QuickBooks and possess BLS certification", "bls_cert"],
  ])("keeps the explicit separate positive verb after an offer: %s", (ad, key) => expect(keys(ad)).toEqual([key]));

  it.each([
    "Must pass background check and drug screen and have no prior QuickBooks experience required",
    "Must pass a background check and have access to QuickBooks and Excel training",
    "Must pass a drug screen and have the opportunity to learn Excel",
  ])("does not create an existing skill from %s", ad => expect(keys(ad)).toEqual([]));

  it("keeps strict Listed evidence, not planning or incidental support", () => {
    const ad = "Must pass background check and drug screen and have Excel experience";
    expect(match("Mara Example\n\nSKILLS\n- Excel", ad, "excel")).toBe("shown");
    expect(match("Mara Example\n\nSUMMARY\nI plan to learn Excel next year.", ad, "excel")).not.toBe("shown");
    expect(match("Mara Example\n\nSKILLS\n- Excel (learning only)", ad, "excel")).not.toBe("shown");
    expect(match("Mara Example\n\nSKILLS\n- QuickBooks", "Must pass a background check and have access to QuickBooks training", "quickbooks")).toBeUndefined();
  });
});
