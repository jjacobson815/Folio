import { describe, expect, it } from "vitest";
import { evaluateOwnerAccess, isOwnerGitHubId } from "./auth-policy";

describe("single-owner auth policy", () => {
  it("fails closed when ALLOWED_GITHUB_ID is unset or blank", () => {
    expect(isOwnerGitHubId("12345", undefined)).toBe(false);
    expect(isOwnerGitHubId("12345", "")).toBe(false);
    expect(isOwnerGitHubId("", "")).toBe(false);
    expect(isOwnerGitHubId("   ", "   ")).toBe(false);
  });

  it("matches exact trimmed GitHub numeric IDs only", () => {
    expect(isOwnerGitHubId(987654, "987654")).toBe(true);
    expect(isOwnerGitHubId("987654", " 987654 ")).toBe(true);
    expect(isOwnerGitHubId("987655", "987654")).toBe(false);
  });

  it("returns 401 when unauthenticated and 403 for non-owner or missing allowlist", () => {
    expect(evaluateOwnerAccess(null, "987654")).toEqual({
      ok: false,
      status: 401,
      error: "Authentication required",
    });
    expect(evaluateOwnerAccess({ user: { githubId: "111111" } }, "987654")).toEqual({
      ok: false,
      status: 403,
      error: "Forbidden",
    });
    expect(evaluateOwnerAccess({ user: { githubId: "987654" } }, "")).toEqual({
      ok: false,
      status: 403,
      error: "Forbidden",
    });
    expect(evaluateOwnerAccess({ user: { githubId: "987654" } }, "987654")).toEqual({
      ok: true,
      githubId: "987654",
    });
  });
});
