import { describe, expect, it } from "vitest";
import { parseResume } from "../../parser";
import { renderSite } from "./render-site";

const resumeWith = (phone: string, link: string) => parseResume(
  `Avery Sample\n${phone} | avery@example.com | ${link}\n\nSummary\nRegistered nurse.\n\nExperience\nNurse, Sample Hospital\nJan 2020 - Present\n- Cared for 20 patients\n\nProjects\nClinic chat line\n${link}\n- Message me: ${link}\n`,
).resume;
const digitsOf = (html: string) => html.replace(/<style>[\s\S]*?<\/style>/, "").replace(/\D/g, "");

describe("a hidden phone number is not kept inside a link", () => {
  it.each([
    ["(555) 014-8291", "https://wa.me/15550148291", "5550148291"],
    ["07700 900123", "https://wa.me/447700900123", "7700900123"],
    ["+44 7700 900123", "https://wa.me/07700900123", "7700900123"],
    ["555-014-8291", "https://api.whatsapp.com/send?phone=15550148291", "5550148291"],
    ["(555) 014-8291", "wa.me/15550148291", "5550148291"],
    ["(555) 014-8291", "https://t.me/+15550148291", "5550148291"],
    ["(555) 014-8291", "https://example.com/call?n=%2B1%20555%20014%208291", "5550148291"],
  ])("%s with %s", (phone, link, digits) => {
    const resume = resumeWith(phone, link);
    expect(digitsOf(renderSite(resume))).not.toContain(digits);
    expect(digitsOf(renderSite(resume, { privacy: { phone: true } }))).toContain(digits);
  });

  it("drops the same link from a JSON résumé's profiles", () => {
    const resume = resumeWith("(555) 014-8291", "https://example.com");
    resume.basics.contact.profiles = [...resume.basics.contact.profiles, { network: "WhatsApp", url: "https://wa.me/15550148291" } as never];
    expect(digitsOf(renderSite(resume))).not.toContain("5550148291");
  });

  it("keeps links that only share a few digits with the number", () => {
    const resume = resumeWith("(555) 014-8291", "https://example.com/portfolio/2024/8291");
    expect(renderSite(resume)).toContain("example.com/portfolio/2024/8291");
  });
});
