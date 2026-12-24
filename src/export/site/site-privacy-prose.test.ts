import { describe, expect, it } from "vitest";
import { parseResume } from "../../parser";
import type { Resume } from "../../parser/types";
import { sitePrivacyFilter } from "./site-options";
import { renderSite } from "./render-site";

const HIDE = { phone: false, email: false, location: false };
function resumeWith(change: (basics: Resume["basics"], resume: Resume) => void): Resume {
  const { resume } = parseResume("Jane Doe\njane@example.com\n\nSummary\nNurse.\n\nExperience\nNurse, Sample Hospital\nJan 2020 - Present\n- Cared for patients\n");
  change(resume.basics, resume);
  return resume;
}
const page = (resume: Resume, privacy = HIDE) => renderSite(resume, { privacy }).replace(/<style>[\s\S]*?<\/style>/, "");

describe("a hidden phone number inside a sentence", () => {
  it.each([
    "Call 5550148291 for references",
    "Cell 5550148291",
    "Call or text me at 5550148291 any time",
    "Direct line: 555-014\n8291",
    "Direct line: 555/014-8291",
    "Reach me on 555-\u200b014-\u200b8291",
  ])("is removed from %j", (line) => {
    const resume = resumeWith((basics) => { basics.summary = [line]; });
    expect(page(resume).replace(/\D/g, "")).not.toContain("0148291");
    expect(page(resume, { phone: true, email: true, location: true }).replace(/\D/g, "")).toContain("0148291");
  });

  it.each(["NPI 1234567890", "Texas teaching license 1234567890", "Contacted 1200 customers in 2019/2020 and 2021/2022", "Phone support for 25/7/365 desks, 2019-2020"])(
    "leaves %j alone",
    (line) => expect(sitePrivacyFilter(resumeWith(() => {}), HIDE).text(line)).toBe(line),
  );
});

describe("a hidden email address with invisible characters", () => {
  it("is removed", () => {
    expect(page(resumeWith((basics) => { basics.summary = ["Write to jane\u200b@example.com"]; }))).not.toContain("@example.com");
  });
  it("keeps invisible characters that belong to other text", () => {
    expect(sitePrivacyFilter(resumeWith(() => {}), HIDE).text("Team 👩‍⚕️ lead")).toBe("Team 👩‍⚕️ lead");
  });
});

describe("a hidden address", () => {
  it.each([
    ["1420 Oakwood Circle, Columbus, OH 43215", "Oakwood"],
    ["P.O. Box 412, Dayton, OH 45402", "Box 412"],
    ["77 Pike Trail Loop, Dayton, OH", "Pike Trail"],
    ["1420 Maple Street, Columbus, OH 43215", "Maple"],
  ])("%s goes from every place it is repeated in", (address, part) => {
    const resume = resumeWith((basics) => {
      basics.name = `Jane Doe — ${address}`;
      basics.headline = `Nurse | ${address}`;
      basics.summary = [`Home visits from ${address}.`, `Studio at ${address.split(",")[0]}`];
      basics.contact.location = address;
      basics.contact.website = `https://maps.example.com/?q=${encodeURIComponent(address).replace(/%20/g, "+")}`;
      basics.contact.profiles = [{ network: "website", label: `Office (${address})`, handle: "", url: "https://example.com" }] as Resume["basics"]["contact"]["profiles"];
    });
    const html = decodeURIComponent(renderSite(resume, { privacy: HIDE, documentTitle: `Jane Doe, ${address}` }).replace(/<style>[\s\S]*?<\/style>/, "").replace(/%(?![0-9A-F]{2})/gi, "")).replace(/\+/g, " ");
    expect(html).not.toContain(part);
    expect(html).toContain("Jane Doe");
    expect(sitePrivacyFilter(resume, HIDE).personName(resume.basics.name)).toBe("Jane Doe");
    expect(page(resume, { phone: true, email: true, location: true })).toContain(part);
  });

  it("does not take a hidden city out of a name, employer or link", () => {
    const resume = resumeWith((basics, all) => {
      basics.name = "Austin Doe";
      basics.contact.location = "Austin, TX";
      basics.contact.website = "https://austin.example.com";
      all.experience[0]!.company = "Austin Clinic";
    });
    const html = page(resume);
    expect(html).toContain("Austin Doe");
    expect(html).toContain("Austin Clinic");
    expect(html).toContain("https://austin.example.com");
  });
});

it("removes a hidden phone number from the name, title and file name", () => {
  const resume = resumeWith((basics) => { basics.name = "Jane Doe 5550148291"; });
  expect(page(resume)).not.toContain("5550148291");
  expect(sitePrivacyFilter(resume, HIDE).personName(resume.basics.name)).toBe("Jane Doe");
});
