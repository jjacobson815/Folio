import { describe, expect, it } from "vitest";
import { parseResume } from "@/parser";
import { SAMPLES } from "@/lib/samples";
import { compareResumeToJobAd } from "./index";

const compare = (source: string, ad: string) =>
  compareResumeToJobAd(parseResume(source, "auto").resume, ad, { sourceText: source, referenceYear: 2026, referenceMonth: 12 }).requirements;
const withDegree = (degree: string) => `# Jo Doe\nEngineer\n\n## Education\n**${degree}** — Example University, 2017`;
const maya = SAMPLES.find((sample) => sample.source.includes("Maya Okafor"))!.source;

describe("degrees written with or without dots", () => {
  it.each(["B.Sc. Computer Science", "B.Sc Computer Science", "BSc Computer Science", "B.S. Computer Science", "BS Computer Science", "B.Eng. Computer Science", "BEng Computer Science", "B.Tech. Computer Science"])(
    "reads %s as a bachelor's degree",
    (degree) => {
      expect(compare(withDegree(degree), "Bachelor's degree in Computer Science required.")).toMatchObject([{ status: "shown" }]);
      expect(compare(withDegree(degree), "Master's degree in Computer Science required.")).toMatchObject([{ status: "partly shown" }]);
    },
  );

  it.each(["M.Sc. Computer Science", "MSc Computer Science", "M.Eng. Computer Science"])("reads %s as a master's degree", (degree) =>
    expect(compare(withDegree(degree), "Master's degree in Computer Science required.")).toMatchObject([{ status: "shown" }]),
  );

  it.each(["B.Sc. in Computer Science required.", "BSc in Computer Science required.", "B.S. in Computer Science required."])("reads the ad's %s", (ad) =>
    expect(compare(withDegree("B.Sc. Computer Science"), ad)).toMatchObject([{ requirement: { label: "Bachelor's degree in Computer Science" }, status: "shown" }]),
  );

  it("reads both degrees when the ad takes either", () => {
    expect(compare(maya, "BSc or MSc in Computer Science required.").map((match) => match.requirement.educationLevel).sort()).toEqual(["bachelor", "master"]);
  });

  it("finds the degree of the example résumé that visitors see first", () => {
    expect(compare(maya, "Requirements\n- Bachelor's degree in Computer Science or equivalent experience")).toMatchObject([{ status: "shown" }]);
  });
});

describe("the example nurse", () => {
  const elena = SAMPLES.find((sample) => sample.source.includes("Elena Vasquez"))!.source;
  it.each(["Active RN license required.", "BLS certification required.", "ACLS certification required.", "BSN required."])("has what the ad asks for: %s", (ad) =>
    expect(compare(elena, ad).map((match) => match.status)).toEqual(["shown"]),
  );
});

describe("years of experience in a field", () => {
  it.each([
    ["3+ years of experience in nursing", "nursing"],
    ["At least 5 years of experience in warehouse management", "warehouse management"],
    ["5+ years of experience with Kubernetes", "Kubernetes"],
    ["3 years of professional experience in accounting", "accounting"],
    ["3 years of experience working in nursing", "nursing"],
    ["3 years of experience working as a nurse", "nurse"],
    ["3+ years of experience working with children", "children"],
    ["2 years of experience working on a farm", "farm"],
    ["2 years of experience at a law firm", "law firm"],
    ["3 years of experience within healthcare", "healthcare"],
    ["3 years of paid experience working in child care", "child care"],
    ["5 years of hands-on experience operating forklifts", "forklifts"],
    ["3 years of experience managing warehouse staff", "managing warehouse staff"],
    ["Minimum 3 years experience teaching", "teaching"],
    ["3 years of proven experience in sales", "sales"],
    ["3 years of experience in the nursing field", "nursing"],
    ["3 years of experience in the construction industry", "construction"],
  ])("does not answer %j with years in another field", (ad, subject) => {
    const years = compare(maya, `Requirements\n- ${ad}`).filter((match) => match.requirement.category === "years");
    expect(years).toHaveLength(1);
    expect(years[0]!.requirement.yearsSubject).toBe(subject);
    expect(years[0]!.status).not.toBe("shown");
  });

  it.each(["5+ years of experience in a similar role", "3 years of experience in a related field", "3 years experience in the same or similar position"])("leaves it to the reader which jobs count for %j", (ad) => {
    const [years] = compare(maya, `Requirements\n- ${ad}`);
    expect(years!.status).toBe("partly shown");
    expect(years!.note).toContain("check which of these jobs count");
  });

  it("still adds up all jobs when the ad names no field", () => {
    expect(compare(maya, "Requirements\n- 5+ years of experience")).toMatchObject([{ status: "shown" }]);
    expect(compare(maya, "Requirements\n- 5+ years of professional experience")).toMatchObject([{ status: "shown" }]);
    expect(compare(maya, "Requirements\n- 5 years of full-time work experience")).toMatchObject([{ status: "shown" }]);
    expect(compare(maya, "Requirements\n- 5 years of experience or equivalent")).toMatchObject([{ status: "shown" }]);
  });
});
