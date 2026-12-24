import { describe, expect, it } from "vitest";
import { parseResume } from "./index";

// PR #31 review: regressions where main reads these invented résumés correctly
// and the D39 branch (413ce35) does not. Expected to FAIL on 413ce35.
const id = "Morgan Example\nCare professional\nmorgan@example.com\n\nEXPERIENCE\n";
const b = "• Coordinated weekly schedules for the whole team.\n";
const jobs = (body: string) => parseResume(id + body).resume.experience;

describe("PR31 review: compound titles must not replace the employer", () => {
  it("slash title with an explicit 'at' employer", () => {
    const [job] = jobs("Engineer / Team Lead at Acme Corp | 2019 – 2021\n" + b);
    expect(job?.role).toBe("Engineer / Team Lead");
    expect(job?.company).toBe("Acme Corp");
  });
  it("slash title, comma employer and location on one line", () => {
    const [job] = jobs("Server / Bartender, The Blue Door, Austin, TX | 2018 – 2020\n" + b);
    expect(job?.role).toBe("Server / Bartender");
    expect(job?.company).toBe("The Blue Door");
  });
  it("dash-separated title and employer inside a pipe header", () => {
    const [job] = jobs("Senior Engineer – Acme Corp | Boston, MA | 2019 – 2021\n" + b);
    expect(job?.role).toBe("Senior Engineer");
    expect(job?.company).toBe("Acme Corp");
  });
  it("title-only slash header does not invent an employer", () => {
    const [job] = jobs("Mechanic / Shop Foreman | 2015 – 2019\n" + b);
    expect(job?.role).toBe("Mechanic / Shop Foreman");
    expect(job?.company).toBe("");
  });
});

describe("PR31 review: glyphless-bullet rule must not swallow headers", () => {
  it("keeps an unblanked next job whose title starts with -ed", () => {
    const result = jobs("Charge Nurse | Boston Medical Center | Jan 2020 – Present\n• Supervised a team of eight nurses on night shifts.\nRegistered Nurse, Massachusetts General Hospital, Boston\nJan 2018 – Dec 2019\n• Delivered patient care in a busy surgical unit.\n");
    expect(result).toHaveLength(2);
    expect(result[0]?.highlights).toHaveLength(1);
    expect(result[1]?.role).toBe("Registered Nurse");
    expect(result[1]?.company).toBe("Massachusetts General Hospital");
  });
  it("does not lose an unblanked next job whose title starts with -ing", () => {
    const result = jobs("Sales Lead | Contoso Ltd | 2020 – 2022\n• Grew regional sales by a third in one year.\nMarketing Coordinator, Leading Edge Advertising Partners Group\n2017 – 2020\n• Planned trade show booths.\n");
    expect(result).toHaveLength(2);
    expect(result[1]?.role).toBe("Marketing Coordinator");
  });
  it("keeps an indented employer line as the employer", () => {
    const [job] = jobs("Senior Accountant      Jan 2020 – Present\n    Consulting and Advisory Services Group of Ohio LLC\n• Prepared monthly statements for all clients.\n");
    expect(job?.company).toBe("Consulting and Advisory Services Group of Ohio LLC");
    expect(job?.highlights).toHaveLength(1);
  });
});

describe("PR31 review: keyword headings must not split experience", () => {
  it("an ALL-CAPS job title containing 'Education' stays a job", () => {
    const resume = parseResume(id + "EDUCATION COORDINATOR\nSpringfield Public Schools | 2018 – 2021\n" + b + "\nSCHOOL SECRETARY\nLincoln Elementary | 2015 – 2018\n" + b).resume;
    expect(resume.experience).toHaveLength(2);
    expect(resume.education).toHaveLength(0);
    expect(resume.experience[0]?.role).toBe("Education Coordinator");
  });
});
