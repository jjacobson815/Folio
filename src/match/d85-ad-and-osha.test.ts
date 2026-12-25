import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractJobRequirements } from "./extract-ad";
import { compareResumeToJobAd } from "./compare";

const compare = (source: string, ad: string) => compareResumeToJobAd(parseResume(source).resume, ad, {
  sourceText: source, referenceYear: 2026, referenceMonth: 12,
});
const cert = (line: string) => "Mara Example\n\nCERTIFICATIONS\n" + line;
const skills = (line: string) => "Mara Example\n\nSKILLS\n" + line;
const keys = (ad: string) => extractJobRequirements(ad).requirements.map(r => r.canonicalKey);
const match = (source: string, ad: string, key: string) => compare(source, ad).requirements.find(r => r.requirement.canonicalKey === key);

describe("background check is administrative, not an independent skills prerequisite", () => {
  it.each([
    ["Must pass a background check and have QuickBooks experience", "quickbooks"],
    ["Applicants must pass a criminal background check and have Excel experience", "excel"],
    ["Must successfully pass a background check and have experience with QuickBooks", "quickbooks"],
    ["Must pass background check and possess BLS certification", "bls_cert"],
    ["Must pass a background check and demonstrate proficiency with QuickBooks", "quickbooks"],
    ["Must pass a background check and hold an active RN license", "rn_license"],
    ["QuickBooks experience required and background check required", "quickbooks"],
  ])("extracts only the real requirement in %s", (ad, key) => {
    const r = extractJobRequirements(ad);
    expect(r.requirements.map(x => x.canonicalKey)).toEqual([key]);
    expect(r.ignoredLines.some(x => x.reason === "boilerplate" && /background check/i.test(x.line))).toBe(true);
    expect(r.droppedCount).toBe(0);
  });

  it.each([
    "Must pass a background check",
    "Background check and QuickBooks training provided",
    "We offer paid time off and QuickBooks training",
    "Must pass a background check and have no QuickBooks experience",
    "Must pass a background check and no QuickBooks experience required",
    "Must pass a background check and have training provided in QuickBooks",
  ])("does not manufacture a qualification in %s", ad => {
    expect(keys(ad)).not.toContain("quickbooks");
    expect(extractJobRequirements(ad).requirements.some(r=>/background check/i.test(r.label))).toBe(false);
  });

  it("preserves the same strict resume evidence rule for the recovered requirement", () => {
    const ad = "Must pass a background check and have QuickBooks experience";
    expect(match(skills("- QuickBooks"), ad, "quickbooks")?.status).toBe("shown");
    expect(match("Mara Example\n\nSummary\nI plan to learn QuickBooks next year.", ad, "quickbooks")?.status).not.toBe("shown");
    expect(match(skills("- QuickBooks (learning only)"), ad, "quickbooks")?.status).not.toBe("shown");
  });
});

describe("OSHA hours in either word order keep credential and industry specificity", () => {
  it.each([
    ["30-Hour OSHA Construction", "osha_30"],
    ["30 Hour OSHA Construction certification required", "osha_30"],
    ["30-Hour OSHA General Industry card preferred", "osha_30"],
    ["OSHA 30-hour Construction certification", "osha_30"],
    ["OSHA-30 preferred", "osha_30"],
    ["10-Hour OSHA Construction card required", "osha_10"],
    ["OSHA 10 General Industry", "osha_10"],
  ])("extracts the correct hours in %s", (ad, key) => {
    expect(keys(ad)).toEqual([key]);
  });

  it.each([
    ["30-Hour OSHA Construction", "OSHA 30 Construction card required", "osha_30"],
    ["OSHA 30 Construction", "30-Hour OSHA Construction", "osha_30"],
    ["30-Hour OSHA Construction", "30-Hour OSHA Construction", "osha_30"],
    ["30 Hour OSHA General Industry", "OSHA 30-hour General Industry certification required", "osha_30"],
    ["OSHA-30 General Industry", "30-Hour OSHA General Industry card", "osha_30"],
    ["10-Hour OSHA Construction", "OSHA 10 Construction card required", "osha_10"],
    ["OSHA 10 Construction", "10-Hour OSHA Construction", "osha_10"],
  ])("lists an exact plain certification %s for %s", (listed, ad, key) => {
    expect(match(cert("- "+listed), ad, key)?.status).toBe("shown");
  });

  it.each([
    ["OSHA 30 General Industry", "30-Hour OSHA Construction", "osha_30"],
    ["30-Hour OSHA Construction", "OSHA 30 General Industry certification required", "osha_30"],
    ["OSHA 30", "30-Hour OSHA Construction", "osha_30"],
    ["10-Hour OSHA Construction", "30-Hour OSHA Construction", "osha_30"],
    ["30-Hour OSHA Construction (expired)", "OSHA 30 Construction card required", "osha_30"],
    ["30-Hour OSHA Construction (planned)", "30-Hour OSHA Construction", "osha_30"],
  ])("does not overclaim %s for %s", (listed, ad, key) => {
    const r = match(cert("- "+listed), ad, key);
    expect(r).toBeDefined();
    expect(r?.status).not.toBe("shown");
  });
  it("does not treat a larger number as OSHA 30", () => {
    expect(keys("130-Hour OSHA workshop")).not.toContain("osha_30");
  });
});

describe("separate OSHA entries do not combine hours and industry", () => {
  it.each([
    "30-Hour OSHA General Industry, 10-Hour OSHA Construction",
    "OSHA 30 General Industry; OSHA 10 Construction",
    "30-Hour OSHA General Industry, OSHA 10 Construction",
  ])("does not borrow construction from another entry in %s", listed => {
    expect(match(cert("- "+listed), "30-Hour OSHA Construction", "osha_30")?.status).not.toBe("shown");
  });
  it.each([
    "30-Hour OSHA Construction, 10-Hour OSHA General Industry",
    "OSHA 30 Construction; OSHA 10 General Industry",
    "OSHA 30 (Construction)",
    "Construction OSHA 30",
  ])("still recognizes an explicit construction credential in %s", listed => {
    expect(match(cert("- "+listed), "OSHA 30 Construction card required", "osha_30")?.status).toBe("shown");
  });
});
