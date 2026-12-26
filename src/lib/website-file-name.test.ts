import { describe, expect, it } from "vitest";
import { documentLabel } from "@/storage/documents";
import { suggestCopyTitle } from "@/match/jump-target";
import { websiteFileBase } from "./website-file-name";

describe("website file name", () => {
  it.each([
    ["no title", ""],
    ["a blank title", "  "],
    ["a title without any letter a file name can hold", "履歴書"],
    ["the default title", documentLabel({ title: "", name: "" })],
    ["the person's own name", "maya  OKAFOR"],
  ])("keeps today's name for %s", (_what, title) => {
    expect(websiteFileBase("Maya Okafor", title)).toBe("maya-okafor-portfolio");
  });

  it("puts a copy's own title in the name, without repeating the person's name", () => {
    expect(websiteFileBase("Maya Okafor", "Night shift")).toBe("maya-okafor-night-shift");
    expect(websiteFileBase("Maya Okafor", suggestCopyTitle("Maya Okafor"))).toBe("maya-okafor-copy");
    expect(websiteFileBase("Maya Okafor", suggestCopyTitle("Maya Okafor", "Acme is hiring"))).toBe("maya-okafor-acme");
    expect(websiteFileBase("Zoë Núñez", "Zoë Núñez, Café & Co.")).toBe("zoe-nunez-cafe-co");
  });

  it("only treats whole words as the person's name", () => {
    expect(websiteFileBase("Jo", "Job at Acme")).toBe("jo-job-at-acme");
  });

  it("falls back to your-name when there is no public name", () => {
    expect(websiteFileBase("", "")).toBe("your-name-portfolio");
    expect(websiteFileBase("李", "Acme")).toBe("your-name-acme");
  });

  it("stops at 80 characters, between words when it can", () => {
    expect(websiteFileBase("Maya Okafor", "senior ".repeat(15))).toBe(`maya-okafor${"-senior".repeat(9)}`);
    expect(websiteFileBase("Maya Okafor", "x".repeat(200))).toBe(`maya-okafor-${"x".repeat(68)}`);
    expect(websiteFileBase("y".repeat(200), "")).toBe(`${"y".repeat(70)}-portfolio`);
  });

  it("never gives an empty, over-long or badly ended name", () => {
    const parts = ["", ".", "-", "Maya Okafor", "../../etc/passwd", "a.", "CV 2026.", "é".repeat(90), "a-".repeat(90), "x".repeat(79) + " y", "x".repeat(80) + " y", "ﷺ".repeat(80), "\u202Egnp.exe"];
    for (const name of parts) for (const title of parts) {
      const base = websiteFileBase(name, title);
      expect(base).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(base.length).toBeLessThanOrEqual(80);
    }
  });
});
