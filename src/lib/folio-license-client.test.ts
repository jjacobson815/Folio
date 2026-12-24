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
  it("fails closed on invalid/disabled/unavailable and rate-limited replies, distinguishing connection failures", async () => {
    for (const reason of ["invalid","disabled","unavailable","rate_limited"]) {
      const fake = vi.fn(async () => Response.json({ valid: false, reason },{status:400}));
      expect(await verifyWebsiteLicense("SYNTHETIC",undefined,fake as unknown as typeof fetch)).toEqual({ valid:false,reason });
    }
    const failed = vi.fn(async () => { throw Error("synthetic network failure"); });
    expect(await verifyWebsiteLicense("SYNTHETIC",undefined,failed as unknown as typeof fetch)).toEqual({valid:false,reason:"connection"});
  });
  it("treats non-JSON service failures as unavailable, not a connection failure", async () => {
    const failure = vi.fn(async () => new Response("synthetic service down", { status: 503 }));
    expect(await verifyWebsiteLicense("SYNTHETIC", undefined, failure as unknown as typeof fetch)).toEqual({valid:false,reason:"unavailable"});
  });
  it("never sends malformed multiline keys; surrounding copy whitespace preserves exact case", async () => {
    const fake = vi.fn(async () => Response.json({ valid: true }));
    expect(await verifyWebsiteLicense("SYN-\nVALID", undefined, fake as unknown as typeof fetch)).toEqual({valid:false,reason:"invalid"});
    expect(fake).not.toHaveBeenCalled();
    expect(await verifyWebsiteLicense(" \r\nSyN-VALID\r\n ", undefined, fake as unknown as typeof fetch)).toEqual({valid:true});
    expect(JSON.parse(((fake.mock.calls as unknown[][])[0]![1] as RequestInit).body as string)).toEqual({ licenseKey: "SyN-VALID" });
  });
});
