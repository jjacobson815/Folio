import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { detailsFields, rewriteDetails } from "./details-edit";
import { addJob } from "./add-job";
import { jobFields } from "./job-edit";
import { SAMPLES } from "../lib/samples";

const source = "Robin Example\r\nCare professional\r\nEmail: robin@example.com\r\nPhone: 555-010-2020\r\nLocation: Dayton, OH\r\nWebsite: https://robin.example.com\r\nGitHub: https://github.com/robin-example\r\n\r\nEXPERIENCE\r\nNurse | Example Hospital | 2020 – 2024\r\n- Coordinated care\r\n\r\nCook | Harbor Grill | 2017 – 2020\r\n- Prepared meals\r\n";
const added = { role: "Assistant", company: "Example Clinic", location: "", start: "2019", end: "2020", highlights: ["Organized files"] };
describe("details and job insertion", () => {
  it.each(SAMPLES)("no-op $id", sample => {
    const fields = detailsFields(parseResume(sample.source).resume);
    expect(rewriteDetails(sample.source, "auto", fields)).toEqual({ ok: true, source: sample.source });
  });
  it.each([
    ["name","Rowan Example"], ["headline","Registered nurse"], ["location","Cincinnati, OH"], ["email","rowan@example.com"],
    ["phone","555-010-2030"], ["website","https://rowan.example.com"], ["links",["https://github.com/rowan-example"]]
  ] as const)("only changes %s", (key, value) => {
    const before = parseResume(source).resume;
    const fields = { ...detailsFields(before), [key]: Array.isArray(value) ? [...value] : value };
    const result = rewriteDetails(source, "auto", fields);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const after = parseResume(result.source).resume;
    expect(detailsFields(after)).toEqual(fields);
    expect(after.experience).toEqual(before.experience);
    expect(after.basics.summary).toEqual(before.basics.summary);
    expect(result.source.slice(result.source.indexOf("EXPERIENCE"))).toBe(source.slice(source.indexOf("EXPERIENCE")));
  });
  it("inserts dated job between older and newer, preserving other fields", () => {
    const before = parseResume(source).resume;
    const result = addJob(source,"auto",added);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (!result.ok) return;
    const after = parseResume(result.source).resume;
    expect(jobFields(after.experience[1]!)).toEqual(added);
    expect(jobFields(after.experience[0]!)).toEqual(jobFields(before.experience[0]!));
    expect(jobFields(after.experience[2]!)).toEqual(jobFields(before.experience[1]!));
  });
  it("adds an explicit experience section if none exists", () => {
    const input = "Robin Example\nCare professional\n\nSKILLS\nPlanning, Scheduling\n";
    const result = addJob(input,"auto",added);
    expect(result.ok, JSON.stringify(result)).toBe(true);
    if (result.ok) expect(jobFields(parseResume(result.source).resume.experience[0]!)).toEqual(added);
  });
  it("refuses unsafe inputs and doesn't touch other sections", () => {
    const fields = detailsFields(parseResume(source).resume);
    expect(rewriteDetails(source,"auto",{...fields,name:"Bad\nSKILLS"}).ok).toBe(false);
    expect(rewriteDetails(source,"auto",{...fields,website:"javascript:alert(1)"}).ok).toBe(false);
    expect(addJob(source,"auto",{...added,role:"Bad\nSKILLS"}).ok).toBe(false);
  });
});
