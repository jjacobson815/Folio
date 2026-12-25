import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { omitReferenceText } from "./references";
import { renderSite } from "@/export/site/render-site";
import { THEME_IDS } from "@/lib/themes";
import { compareResumeToJobAd } from "@/match";

const header = "Mara Example\nmara@example.test\n\nEXPERIENCE\nDeveloper | Sample Studio\n2020 - 2024\n- Supported databases.";
const foreign = "Sample Referee\nref-boundary@example.test | 202-555-0199 | Dallas, TX\nKubernetes";
const later = [
  ["VOLUNTEER EXPERIENCE", "Community Garden | 2019 - 2020"],
  ["MILITARY SERVICE", "Logistics Corps | 2010 - 2014"],
  ["ADDITIONAL INFORMATION", "Available for evening shifts"],
  ["Volunteer Work", "Community Garden | 2019 - 2020"],
  ["Professional Memberships:", "Sample Engineering Guild"],
  ["HOBBIES", "Chess, hiking"],
] as const;

describe("D96 review: reference boundaries", () => {
  it.each(later)("preserves section %s with the same content as no references", (heading, content) => {
    const tail = `\n\n${heading}\n${content}`;
    const source = `${header}\n\nREFERENCES\n${foreign}${tail}`;
    expect(omitReferenceText(source)).toContain(tail.trim());
    const parsed = parseResume(source);
    expect(parsed.resume).toEqual(parseResume(header + tail).resume);
    for (const theme of THEME_IDS) {
      const html = renderSite(parsed.resume, { theme, stats: parsed.stats, privacy: { phone: true, email: true, location: true } });
      expect(html).not.toMatch(/ref-boundary@example\.test|555-0199|Sample Referee/i);
    }
  });
  it.each([
    "References: Available upon request",
    "References available on request",
    "References furnished upon request",
    "References: Sample Referee, Manager, 202-555-0199",
    "Professional references: Sample Referee, ref-boundary@example.test",
  ])("removes inline reference %s without losing the next section", (line) => {
    const tail = "\n\nSKILLS\nExcel, QuickBooks";
    const source = header + "\n\n" + line + tail;
    const parsed = parseResume(source);
    expect(parsed.resume).toEqual(parseResume(header + tail).resume);
    expect(parsed.diagnostics.filter(d => d.code === "references-omitted")).toHaveLength(1);
    for (const theme of THEME_IDS) {
      const html = renderSite(parsed.resume, { theme, stats: parsed.stats, privacy: { phone: true, email: true, location: true } });
      expect(html).not.toMatch(/Sample Referee|555-0199|ref-boundary@example\.test|available (?:upon|on) request/i);
    }
  });
  it("does not break out at a reference's Experience label", () => {
    const tail = "\n\nSKILLS\nExcel";
    const source = header + "\n\nREFERENCES\n" + foreign + "\nExperience: knows me 5 years\n202-555-0199\nKubernetes" + tail;
    const parsed = parseResume(source);
    expect(parsed.resume).toEqual(parseResume(header + tail).resume);
    const report = compareResumeToJobAd(parsed.resume, "Qualifications:\nKubernetes experience", { sourceText: source });
    expect(report.requirements.every(row => row.status === "not mentioned")).toBe(true);
  });
  it.each(["## Volunteer Work", "# Volunteer Work"])("ends Markdown references at same or higher %s, not deeper labels", (heading) => {
    const before = "# Mara Example\nmara@example.test\n\n## EXPERIENCE\nDeveloper | Sample Studio\n2020 - 2024";
    const tail = `\n\n${heading}\nCommunity Garden`;
    const source = before + "\n\n## REFERENCES\n### Sample Referee\n" + foreign + "\n### Experience\n202-555-0199" + tail;
    const parsed = parseResume(source);
    expect(parsed.resume).toEqual(parseResume(before + tail).resume);
    expect(parsed.resume.extras.some(section => section.items.includes("Community Garden"))).toBe(true);
  });
});
