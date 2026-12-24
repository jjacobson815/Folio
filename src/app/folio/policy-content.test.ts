import { describe, expect, it } from "vitest";
import { policyFor, POLICY_LINKS, supportEmail } from "./policy-content";

describe("D18 public policy pages", () => {
  it.each(["refunds", "privacy"] as const)("gates %s on the exact sales flag", kind => {
    for (const flag of [undefined,"","false","TRUE","1"]) expect(policyFor(kind,flag)).toBeNull();
    expect(policyFor(kind,"true")?.title).toBeTruthy();
  });
  it("links only the two real pages", () => {
    expect(POLICY_LINKS).toEqual([{label:"Refund policy",href:"/refunds"},{label:"Privacy note",href:"/privacy"}]);
  });
  it("does not expose a fallback address or unsafe mailto input", () => {
    for (const value of [undefined,"","  ","mailto:support@example.invalid","a@example.invalid?body=secret","a@example.invalid\ncc:b@example.invalid","a@-example.invalid","a@example..invalid"]) expect(supportEmail(value)).toBeNull();
    expect(supportEmail(" help+folio@example.invalid ")).toBe("help+folio@example.invalid");
  });
  it("describes refund rule, process, license disablement, and rights without promising remote deletion", () => {
    const policy=JSON.stringify(policyFor("refunds","true"));
    expect(policy).toMatch(/14 calendar days.*applicable law/);
    expect(policy).toContain("original payment processor");
    expect(policy).toContain("disables the purchase license");
    expect(policy).toContain("cannot be remotely removed");
    expect(policy).toContain("https://help.payhip.com/article/147-how-do-i-refund-a-transaction");
  });
  it("describes the actual local storage and verification paths, limiter retention and analytics", () => {
    const policy=JSON.stringify(policyFor("privacy","true"));
    for(const phrase of ["IndexedDB","local storage","forwarded over HTTPS to Payhip","Forget saved key","unsalted SHA-256","one-minute window","Expired entries may remain","Vercel Web Analytics","Speed Insights","https://payhip.com/privacy","https://stripe.com/privacy"]) expect(policy).toContain(phrase);
    expect(policy).toContain("We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key.");
    expect(policy).not.toMatch(/hash is deleted after one minute|no data ever leaves|we collect no data/i);
  });
});
