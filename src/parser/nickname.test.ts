import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

const rest = "\ntamsin@example.test\n\nEXPERIENCE\nCashier, Gem Market\n2019 - 2023\n- Ran the register.";
const basics = (first: string) => parseResume(first + rest).resume.basics;

describe("names with a nickname or suffix", () => {
  it.each([
    'Patricia "Patty" Nowak', "Patricia “Patty” Nowak", "Patricia 'Patty' Nowak", "Patricia ‘Patty’ Nowak",
    "Robert (Bob) Hale", 'Robert ("Bob") Hale', 'Patricia Nowak "Patty"', "Robert (Bob) Hale Jr.", "James T. Kirk Jr.", "James T. Kirk, Jr.", "Siobhán O’Dell", "Robert (Bob) Baker",
  ])("%s", name => {
    expect(basics(name).name).toBe(name);
    expect(basics(name).summary).toEqual([]);
    expect(basics(`${name} | (208) 555-0110`).name).toBe(name);
  });

  it("leaves credentials out of the name", () => expect(basics('Patricia "Patty" Nowak, RN').name).toBe('Patricia "Patty" Nowak'));

  it.each([["PATRICIA \"PATTY\" NOWAK", 'Patricia "Patty" Nowak'], ["ROBERT (BOB) HALE III", "Robert (Bob) Hale III"]])(
    "%s in capitals", (written, name) => expect(basics(written).name).toBe(name));

  it.each(["Cashier (Portland) Clerk", "Shift Work (Remote)", "Gem Market (Cashier)"])("%s is not a name", line => {
    expect(basics(`${line}\nTamsin Vale`).name).toBe("Tamsin Vale");
  });
});
