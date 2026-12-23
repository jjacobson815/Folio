import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

describe("explicit header name regressions (D13)", () => {
  it.each(["Acme Corp, LLC", "# Acme Corp, LLC", "Acme Corp."])("does not infer a person from a corporate header (%s)", (header) => {
    const result = parseResume(header + "\nSkills: React, SQL");
    expect(result.resume.basics.name).toBe("");
  });

  it("uses the full honorific and surname rather than deriving a name from email", () => {
    const result = parseResume([
      "DR. BARTHOLOMEW QUENTIN-HARGROVE, Ph.D., MBA, PMP, TOGAF, CISSP, ITILv4",
      "Senior Distinguished Principal Enterprise Systems Architect & Transformation Fellow",
      "Email: b.quentin-hargrove@example.invalid",
      "EXECUTIVE SUMMARY",
      "Designs robust distributed systems.",
    ].join("\n"));
    expect(result.resume.basics.name).toBe("Dr. Bartholomew Quentin-Hargrove");
    expect(result.resume.basics.headline).toBe("Senior Distinguished Principal Enterprise Systems Architect & Transformation Fellow");
    expect(result.diagnostics.some(d => d.code === "name-from-email")).toBe(false);
  });

  it("preserves the accented and alternate-script names on a bilingual line", () => {
    const result = parseResume([
      "François-René Müller / 佐藤花子 🇨🇭",
      "Senior Software Engineer",
      "Email: francois.muller@example.invalid",
      "Summary",
      "Builds multilingual applications.",
    ].join("\n"));
    expect(result.resume.basics.name).toBe("François-René Müller / 佐藤花子");
    expect(result.resume.basics.headline).toBe("Senior Software Engineer");
  });

  it("does not treat a job title with a certification or a location as a name", () => {
    const result = parseResume("Software Engineer, PMP\nBerlin, Germany\nEmail: sam.lee@example.invalid\nSkills: React, SQL");
    expect(result.resume.basics.name).toBe("Sam Lee");
    expect(result.resume.basics.contact.location).toBe("Berlin, Germany");
  });
});
