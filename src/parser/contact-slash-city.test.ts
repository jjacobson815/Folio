import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const jobs = "\n\nExperience\nCook, Oak Diner, 2019 - 2020\n- Cooked lunch\n";
const basics = (top: string) => parseResume(top + jobs).resume.basics;

describe("phone numbers written with a slash", () => {
  it.each([
    ["614/555-0133\ndana@example.test", "614/555-0133"],
    ["dana@example.test | 614/555/0133", "614/555/0133"],
    ["dana@example.test / 614-555-0133", "614-555-0133"],
    ["614 / 555-0133 / dana@example.test", "614 / 555-0133"],
    ["Cell: 614/555-0133  dana@example.test", "614/555-0133"],
  ])("%j", (lines, phone) => {
    expect(basics("Dana Whitlock\n" + lines).contact).toMatchObject({ phone, email: "dana@example.test" });
  });
});

describe("a city and state with no comma among the contact lines", () => {
  it.each(["Dayton OH", "East Wells ME", "Dayton Ohio", "Las Cruces New Mexico"])("%s", (place) => {
    for (const lines of [`${place}\n614-555-0133\ndana@example.test`, `dana@example.test | ${place} | 614-555-0133`]) {
      const { name, contact } = basics("Dana Whitlock\n" + lines);
      expect(name).toBe("Dana Whitlock");
      expect(contact.location).toBe(place);
    }
  });

  it("shares the name's line", () => {
    expect(basics("Dana Whitlock | Dayton OH | 614-555-0133\ndana@example.test")).toMatchObject({ name: "Dana Whitlock", contact: { location: "Dayton OH" } });
  });

  it.each([
    ["Dana Whitlock MD\ndana@example.test", "Dana Whitlock MD", ""],
    ["614-555-0133\nDana Washington\ndana@example.test", "Dana Washington", ""],
    ["Dana Whitlock\nPastry Cook PA\ndana@example.test", "Dana Whitlock", "Pastry Cook PA"],
  ])("does not take %j for a place", (top, name, headline) => {
    const parsed = basics(top);
    expect(parsed.contact.location).toBeNull();
    expect(parsed.name).toBe(name);
    if (headline) expect(parsed.headline).toBe(headline);
  });
});
