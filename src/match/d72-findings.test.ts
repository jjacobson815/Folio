import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { extractJobRequirements } from "./extract-ad";
import { compareResumeToJobAd } from "./compare";

function compare(source: string, ad: string) {
  return compareResumeToJobAd(parseResume(source).resume, ad, {sourceText:source, referenceYear:2026, referenceMonth:12});
}
describe("D72 independent static-review reproductions",()=>{
  it("8: retains credentials before a background check",()=>{
    const r=extractJobRequirements("Active RN license, BLS certification, and must pass background check");
    expect(r.requirements.map(x=>x.canonicalKey)).toEqual(expect.arrayContaining(["rn_license","bls_cert"]));
  });
  it("8: retains credential before semicolon benefits",()=>{
    const r=extractJobRequirements("EPA 608 Universal certification required; company van provided");
    expect(r.requirements.map(x=>x.canonicalKey)).toContain("epa_608");
  });
  it("10: retains a required license before supplied training",()=>{
    const r=extractJobRequirements("Active Ohio LPN license required — paid 10-week dialysis training provided");
    expect(r.requirements.map(x=>x.canonicalKey)).toContain("lpn_license");
  });
  it("11: does not treat the letters Art in Earth as a field",()=>{
    const r=compare("Mara Example\n\nEducation\nBS in Earth Science, Willow University, 2020","Bachelor's degree in Art");
    expect(r.requirements.find(x=>x.requirement.category==="education")?.status).not.toBe("shown");
  });
  it.each([
    ["MSW","Master's degree in Social Work"],
    ["MBA","Master's degree in Business"],
    ["MPH","Master's degree in Public Health"],
    ["JD","Doctorate in Law"],
  ])("11: recognizes written degree shorthand %s", (degree, ad)=>{
    const r=compare("Mara Example\n\nEducation\n"+degree+", Willow University, 2020",ad);
    expect(r.requirements.find(x=>x.requirement.category==="education")?.status).toBe("shown");
  });
  it("12: preserves explicit acceptable majors",()=>{
    const r=compare("Mara Example\n\nEducation\nBA in Psychology, Willow University, 2020","Bachelor's degree in Social Work, Psychology, or Human Services");
    expect(r.requirements.find(x=>x.requirement.category==="education")?.status).toBe("shown");
  });
  it("14: a single undated-end summer role isn't a complete year",()=>{
    const r=compare("Mara Example\n\nExperience\nSummer Camp Counselor, Willow Camp\n2024\n- Helped children.","1+ year of experience");
    expect(r.requirements.find(x=>x.requirement.category==="years")?.status).not.toBe("shown");
  });
});

describe("D72 controls preserve explicit requirements and defensible claims",()=>{
  it.each([
    "BLS certification required and background check required",
    "Paid time off, BLS certification required",
    "BLS certification required — full training provided",
  ])("keeps the credential in %s", ad=>{
    const r=extractJobRequirements(ad);
    expect(r.requirements.some(x=>x.canonicalKey==="bls_cert")).toBe(true);
    expect(r.ignoredLines.length).toBeGreaterThan(0);
  });
  it("does not turn benefits or excluded qualifications into requirements",()=>{
    expect(extractJobRequirements("Medical, dental, vision and 401(k)").requirements).toHaveLength(0);
    expect(extractJobRequirements("BLS certification not required; background check required").requirements.some(x=>x.canonicalKey==="bls_cert")).toBe(false);
  });
  it("does not accept an unrelated qualification from a comma clause as a major",()=>{
    const r=extractJobRequirements("Bachelor's degree in Nursing, valid RN license, or related experience");
    expect(r.requirements.find(x=>x.category==="education")?.educationField).toBe("Nursing");
  });
  it("keeps a genuinely named Art degree",()=>{
    expect(compare("Mara Example\n\nEducation\nBA in Art, Willow University, 2020","Bachelor's degree in Art").requirements.find(x=>x.requirement.category==="education")?.status).toBe("shown");
  });
  it.each(["Social Work","Human Services"])("retains explicitly acceptable %s",field=>{
    expect(compare("Mara Example\n\nEducation\nBA in "+field+", Willow University, 2020","Bachelor's degree in Social Work, Psychology, or Human Services").requirements.find(x=>x.requirement.category==="education")?.status).toBe("shown");
  });
  it("recognizes a complete year but does not round 11 months to a year",()=>{
    const source=(end:string)=>"Mara Example\n\nExperience\nOffice Assistant, Willow Office\nJan 2024 – "+end+"\n- Organized records.";
    const match=(end:string)=>compare(source(end),"1+ year of experience").requirements.find(x=>x.requirement.category==="years")?.status;
    expect(match("Nov 2024")).not.toBe("shown");
    expect(match("Dec 2024")).toBe("shown");
  });
  it("does not promote narrative credential wording to an unqualified Listed assertion",()=>{
    const r=compare("Mara Example\n\nSummary\nLicensed RN with active BLS certification working in cardiac telemetry.","BLS certification required");
    expect(r.requirements.find(x=>x.requirement.canonicalKey==="bls_cert")?.status).toBe("partly shown");
  });
});

it("does not round 13 completed months up to a 1.1-year threshold",()=>{
  const r=compare("Mara Example\n\nExperience\nOffice Assistant, Willow Office\nJan 2024 – Jan 2025\n- Organized records.","1.1 years of experience");
  const match=r.requirements.find(x=>x.requirement.category==="years");
  expect(match?.requirement.requiredYears).toBe(1.1);
  expect(match?.status).not.toBe("shown");
});
it("keeps an exact fractional threshold and a full matching duration",()=>{
  const r=compare("Mara Example\n\nExperience\nOffice Assistant, Willow Office\nJan 2024 – Jun 2025\n- Organized records.","1.5 years of experience");
  const match=r.requirements.find(x=>x.requirement.category==="years");
  expect(match?.requirement.requiredYears).toBe(1.5);
  expect(match?.status).toBe("shown");
});

describe("ROAD-89 degree list boundaries", () => {
  it("does not consume independent catalogue skills and credentials as majors", () => {
    const reqs=extractJobRequirements("Bachelor's degree in Nursing, CPR and Excel or Word").requirements;
    expect(reqs.find(r=>r.category==="education")?.educationField).toBe("Nursing");
    for(const key of ["cpr_cert","excel"]) expect(reqs.some(r=>r.canonicalKey===key)).toBe(true);
  });
  it.each([
    ["Bachelor's degree in Accounting, Finance or Economics", "Accounting, Finance or Economics"],
    ["Bachelor's degree in Social Work, Psychology, or related field", "Social Work, Psychology"],
  ])("preserves ordinary alternative fields: %s", (ad,field)=>{
    expect(extractJobRequirements(ad).requirements.find(r=>r.category==="education")?.educationField).toBe(field);
  });
});
