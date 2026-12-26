import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** Minimal RFC 4180 reader: quoted fields may hold commas, line breaks and doubled quotes. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') { field += '"'; i += 1; }
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "," || char === "\n") {
      rows.at(-1)!.push(field);
      field = "";
      if (char === "\n") rows.push([]);
    } else field += char;
  }
  if (quoted) throw new Error("docs/test-cases.csv has an unclosed quote");
  if (field || rows.at(-1)!.length) rows.at(-1)!.push(field);
  return rows.filter((row) => row.length);
}

const text = readFileSync(new URL("../../docs/test-cases.csv", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const [header, ...cases] = readCsv(text);

it("keeps the columns the owner's sheet is filled from", () => {
  expect(header).toEqual(["ID", "Area", "Priority", "Where", "Test", "Steps", "What you should see", "Changed"]);
});

it("gives every manual test case a unique ID and complete, well-formed fields", () => {
  const problems = cases.flatMap((row) => {
    const [id = "", , priority = "", , , steps = "", , changed = ""] = row;
    const wrong = [
      row.length === 8 && row.every((value) => value.trim()) ? "" : "an empty or missing field",
      /^FOL-\d{2,}$/.test(id) ? "" : "an ID that is not FOL-<number>",
      ["Must", "Should", "Extra"].includes(priority) ? "" : "an unknown priority",
      steps.split("\n").every((step, index) => step.startsWith(`${index + 1}. `)) ? "" : "steps that are not numbered in order",
      /^\d{4}-\d{2}-\d{2}$/.test(changed) && !Number.isNaN(Date.parse(changed)) ? "" : "a Changed date that is not YYYY-MM-DD",
    ].filter(Boolean);
    return wrong.map((what) => `${id || "(no ID)"} has ${what}`);
  });
  expect(problems).toEqual([]);
  const ids = cases.map(([id]) => id);
  expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
});
