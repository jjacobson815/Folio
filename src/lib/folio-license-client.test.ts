import { describe, expect, it, vi } from "vitest";
import { verifyWebsiteLicense } from "./folio-license-client";

describe("browser license verification", () => {
  it("sends exactly the license key and never a résumé or provider info", async () => {
    const fake = vi.fn(async () => Response.json({ valid: true, buyer_email: "fake@example.invalid" }));
    expect(await verifyWebsiteLicense(" SYNTHETIC-KEY ", undefined, fake as unknown as typeof fetch)).toEqual({ valid: true });
    const [url, init] = (fake.mock.calls as unknown[][])[0]!;
    expect(url).toBe("/api/folio/license");
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({ licenseKey:"SYNTHETIC-KEY" });
  });
  it("ignores invisible characters copied along with the key", async () => {
    const fake = vi.fn(async () => Response.json({ valid: true }));
    await verifyWebsiteLicense("\uFEFFSYN\u200BTHETIC\u2060 ", undefined, fake as unknown as typeof fetch);
    expect(JSON.parse(((fake.mock.calls as unknown[][])[0]![1] as RequestInit).body as string)).toEqual({ licenseKey: "SYNTHETIC" });
  });
  it("fails closed on invalid/disabled/unavailable replies and network errors", async () => {
    for (const reason of ["invalid","disabled","unavailable","rate_limited"]) {
      const fake = vi.fn(async () => Response.json({ valid: false, reason },{status:400}));
      expect(await verifyWebsiteLicense("SYNTHETIC",undefined,fake as unknown as typeof fetch)).toEqual({ valid:false,reason });
    }
    const failed = vi.fn(async () => { throw Error("synthetic network failure"); });
    expect(await verifyWebsiteLicense("SYNTHETIC",undefined,failed as unknown as typeof fetch)).toEqual({valid:false,reason:"unavailable"});
  });
});
