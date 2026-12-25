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

describe("contact details written the way people type them", () => {
  const parsed = (header: string, summary: string, bullets = "- Cared for patients") =>
    parseResume(`# Jane Doe\n${header}\n\n## Summary\n${summary}\n\n## Experience\n### Nurse | Sample Hospital | Jan 2020 - Present\n${bullets}\n`).resume;
  const shown = (resume: Resume) => page(resume).replace(/\s+/g, " ");

  it.each([
    "Cell 202 5550147", "Call or text 202/5550147", "Direct line: 202555-0147", "Text me at (202) 5550147", "Call me on 1 202 555 0147",
    "Phone line 2025550147", "Mobile 202.5550147", "Direct line: 202-555\n0147", "Contact number is 202 55 50147",
  ])("removes the phone number from %j", (line) => {
    const resume = parsed("jane@example.test", line);
    expect(shown(resume).replace(/\D/g, "")).not.toContain("5550147");
    expect(page(resume, { phone: true, email: true, location: true }).replace(/\D/g, "")).toContain("5550147");
  });

  it.each([
    "Message me at jane @ example.test", "Reach me at jane@\nexample.test", "Write to jane (at) example (dot) test",
    "Jane at example dot test", "Email me at mara@example.\ntest", "EMAIL: mara@example.\ntest", "Email: mara@example.\nTEST", "E-MAIL ME AT mara@example .test", "Write to mara@example .test", "Email: other.person @ mail.example", "other.person [at] mail [dot] example",
  ])("removes the email address from %j", (line) => {
    expect(shown(parsed("jane@example.test", line))).not.toMatch(/example(?!\w)|other\.person/i);
  });

  it.each(["Email the team at Example.\nExcel and training", "Reach new clients @ Example.\nTest plans written"])("keeps %j", (line) => {
    const words = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
    const resume = parsed("jane@example.test", line);
    expect(words(shown(resume))).toContain(line.split("\n")[0]);
  });

  it.each([
    ["1420 Maple Street, Columbus, OH 43215", "Studio at 1420 Maple St."],
    ["1420 Maple St, Columbus, OH 43215", "Home: 1420 Maple\nStreet, Columbus, OH 43215"],
    ["1420 Maple Street Columbus OH 43215", "Studio at 1420 Maple Street"],
    ["jane@example.test", "Studio at 1420 Maple St."],
    ["jane@example.test", "Home address: 1420 maple street, Fiction City"],
    ["jane@example.test", "My address is 1420 maple\nst, fiction city, oh 43215"],
    ["jane@example.test", "Home: 1420 N. Maple\nStreet, Fiction City, OH 43215"],
    ["jane@example.test", "I work from 22 W 45th Street, Apt 4B, Fiction City, OH 43215 most days."],
  ])("with the header %j, removes the address from %j", (header, line) => {
    const resume = parsed(header, line);
    expect(shown(resume)).not.toMatch(/maple|45th|43215|fiction/i);
    expect(page(resume, { phone: true, email: true, location: true })).toMatch(/maple|45th/i);
  });

  it.each(["Mailing address: P.O. Box 412, Fiction City", "Mail to PO Box 412"])("removes the post office box from %j", (line) => {
    expect(shown(parsed("jane@example.test", line))).not.toMatch(/412|Fiction/);
    expect(shown(parsed("jane@example.test", "Nurse.", `- ${line}`))).not.toMatch(/412|Fiction/);
    expect(page(parsed("jane@example.test", line), { phone: true, email: true, location: true })).toContain("412");
  });

  it("removes a known street from an employer and from bullets", () => {
    const resume = parsed("1420 Maple Street, Columbus, OH 43215", "Nurse.", "- Ran the clinic at 1420 Maple St");
    resume.experience[0]!.company = "1420 Maple Street Studio";
    expect(shown(resume)).not.toContain("Maple");
    expect(shown(resume)).toContain("Studio");
  });

  it("removes a number and an address split over two lines", () => {
    const resume = resumeWith((basics, all) => {
      basics.contact.location = "1420 Maple Street, Columbus, OH 43215";
      basics.summary = ["Direct line: 202-555", "0147", "Studio: 1420 Maple", "Street"];
      all.experience[0]!.highlights = ["Call 202-555-", "0147", "Taught 30 nurses"];
    });
    expect(shown(resume)).not.toMatch(/0147|Maple/);
    expect(shown(resume)).toContain("Taught 30 nurses");
  });

  it.each([
    "Lead developer @ Example.com since 2019",
    "Contact centre lead 2019-2020 and 2021-2022",
    "Managed a budget of $1,250,000 and $1,005,201.50",
    "NPI 1234567890, licence RN 2025550147",
    "Reached 12 000 people in 2021 and 15 000 in 2022",
    "Published in Cell 2019 176 1234-1245.",
    "Worked at Oak Street Clinic and 5th Avenue Dental",
    "Trained 45 Main Street vendors in 2020",
    "Cut 30 Day Court backlog cases",
    "Met customers at 3 Park Way stores",
    "In 2019 Main Street Bank promoted me",
    "Set up the 10 Gigabit way for each IP address: 24 sites",
    "Managed 412 PO Box rentals at a post office",
    "Wrote the address book for 30 staff and mail to customers",
    "Email campaigns at Example.com. Results doubled",
  ])("keeps %j in a job", (line) => {
    const resume = parsed("jane@other.test", "Nurse.", `- ${line}`);
    expect(page(resume).replace(/&#39;/g, "'").replace(/&amp;/g, "&")).toContain(line);
  });

  it.each([["house numbers", "12 Main ".repeat(4000)], ["cue words", "call me ".repeat(6000) + "1"], ["dots", "a.".repeat(20000) + "@"], ["digits", "2".repeat(20000)]])(
    "stays fast on a very long line of %s", (_, line) => {
      const resume = resumeWith((basics) => { basics.summary = [line]; });
      const start = performance.now();
      page(resume);
      expect(performance.now() - start).toBeLessThan(2000);
    });
});
