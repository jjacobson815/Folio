import { describe, expect, it, vi } from "vitest";
import { createPayhipProvider, handleLicenseRequest, LicenseAttemptLimiter, licenseClientBucket } from "./folio-license";
import type { LicenseProvider } from "./folio-license";

const fakeKey = "SYNTHETIC-KEY-NOT-REAL";
const fakeSecret = "SYNTHETIC-SECRET-NOT-REAL";
const providerReply = { data: { enabled: true, product_link: "fake", license_key: fakeKey, buyer_email: "fake@example.invalid", uses: 0 } };
const request = (body: unknown) => new Request("http://localhost/api/folio/license", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
function config(provider: LicenseProvider, overrides = {}) {
  return { enabled: true, secretConfigured: true, provider, limiter: new LicenseAttemptLimiter(), client: "test", ...overrides };
}

describe("fake Payhip verification", () => {
  it("uses only fixed HTTPS endpoint, encoded key and server header and returns only validity", async () => {
    const fakeFetch = vi.fn(async () => Response.json(providerReply));
    const provider = createPayhipProvider(fakeSecret, fakeFetch as unknown as typeof fetch);
    const res = await handleLicenseRequest(request({ licenseKey: fakeKey }), config(provider));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ valid: true });
    expect(res.headers.get("cache-control")).toContain("no-store");
    const [url, init] = (fakeFetch.mock.calls as unknown[][])[0]!;
    expect((url as URL).origin + (url as URL).pathname).toBe("https://payhip.com/api/v2/license/verify");
    expect((url as URL).searchParams.get("license_key")).toBe(fakeKey);
    expect(init).toMatchObject({ method: "GET", redirect: "error", cache: "no-store", headers: { "product-secret-key": fakeSecret } });
  });

  it("rejects an empty or wrong-key reply", async () => {
    const provider = createPayhipProvider(fakeSecret, vi.fn(async () => new Response("")) as unknown as typeof fetch);
    expect(await provider.verify(fakeKey)).toEqual({ valid: false, reason: "invalid" });
    const mismatched = createPayhipProvider(fakeSecret, vi.fn(async () => Response.json({ data: { enabled: true, license_key: "OTHER" } })) as unknown as typeof fetch);
    expect((await mismatched.verify(fakeKey)).valid).toBe(false);
  });

  it("rejects a disabled/refunded key without exposing seller or buyer data", async () => {
    const provider = createPayhipProvider(fakeSecret, vi.fn(async () => Response.json({ data: { ...providerReply.data, enabled: false } })) as unknown as typeof fetch);
    const res = await handleLicenseRequest(request({ licenseKey: fakeKey }), config(provider));
    expect(await res.json()).toEqual({ valid: false, reason: "disabled" });
  });

  it("fails closed when the service is down or times out", async () => {
    const timeout = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true })));
    const provider = createPayhipProvider(fakeSecret, timeout as unknown as typeof fetch, 5);
    expect(await provider.verify(fakeKey)).toEqual({ valid: false, reason: "unavailable" });
    const down = createPayhipProvider(fakeSecret, vi.fn(async () => new Response("", { status: 503 })) as unknown as typeof fetch);
    expect(await down.verify(fakeKey)).toEqual({ valid: false, reason: "unavailable" });
  });

  it("never calls Payhip if the server secret is missing or the feature is off", async () => {
    const verify = vi.fn<LicenseProvider["verify"]>(async () => ({ valid: true }));
    const provider = { verify };
    const missing = await handleLicenseRequest(request({ licenseKey: fakeKey }), config(provider, { secretConfigured: false }));
    expect(missing.status).toBe(503);
    expect(await missing.json()).toEqual({ valid: false, reason: "unavailable" });
    const off = await handleLicenseRequest(request({ licenseKey: fakeKey }), config(provider, { enabled: false }));
    expect(off.status).toBe(404);
    expect(verify).not.toHaveBeenCalled();
    const fetcher = vi.fn(async () => Response.json(providerReply));
    expect(await createPayhipProvider("", fetcher as unknown as typeof fetch).verify(fakeKey)).toEqual({ valid: false, reason: "unavailable" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects unexpected résumé fields and oversized keys before verifying", async () => {
    const verify = vi.fn<LicenseProvider["verify"]>(async () => ({ valid: true }));
    const provider = { verify };
    for (const body of [{ licenseKey: fakeKey, resume: "not allowed" }, { licenseKey: "X".repeat(101) }, { licenseKey: "X".repeat(2000) }, { licenseKey: 123 }]) {
      const res = await handleLicenseRequest(request(body), config(provider));
      expect(res.status).toBe(400);
    }
    expect(verify).not.toHaveBeenCalled();
  });

  it("limits attempts per client and globally, with expiry", async () => {
    const limiter = new LicenseAttemptLimiter(2, 3, 1000, 4);
    expect(limiter.allow("a",0)).toBe(true);
    expect(limiter.allow("a",0)).toBe(true);
    expect(limiter.allow("a",0)).toBe(false);
    expect(limiter.allow("b",0)).toBe(true);
    expect(limiter.allow("c",0)).toBe(false);
    expect(limiter.allow("a",1000)).toBe(true);
    const verify = vi.fn<LicenseProvider["verify"]>(async () => ({ valid: true }));
    const r = await handleLicenseRequest(request({ licenseKey: fakeKey }), config({ verify }, { limiter: new LicenseAttemptLimiter(0) }));
    expect(r.status).toBe(429);
    expect(await r.json()).toEqual({ valid: false, reason: "rate_limited" });
    expect(verify).not.toHaveBeenCalled();
  });

  it("does not trust arbitrary forwarded client addresses on local deployments", () => {
    const req = new Request("http://localhost", { headers: {"x-vercel-forwarded-for":"192.0.2.1","x-forwarded-for":"192.0.2.2"} });
    expect(licenseClientBucket(req,false)).toBe("anonymous");
    expect(licenseClientBucket(req,true)).not.toBe("192.0.2.1");
    expect(licenseClientBucket(req,true)).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("D16 license and capacity edges", () => {
  it("rejects case-only mismatches without assuming case-insensitive Payhip keys", async () => {
    const reply = { data: { enabled: true, license_key: fakeKey.toLowerCase() } };
    const provider = createPayhipProvider(fakeSecret, vi.fn(async () => Response.json(reply)) as unknown as typeof fetch);
    expect(await provider.verify(fakeKey)).toEqual({ valid: false, reason: "invalid" });
    expect(await provider.verify(fakeKey.toLowerCase())).toEqual({ valid: true });
  });
  it("fails closed if an enabled response has no echoed license key", async () => {
    const provider = createPayhipProvider(fakeSecret, vi.fn(async () => Response.json({ data: { enabled: true } })) as unknown as typeof fetch);
    expect(await provider.verify(fakeKey)).toEqual({ valid: false, reason: "unavailable" });
  });
  it("at capacity admits a newcomer by forgetting the longest-remembered client; the overall limit still holds", () => {
    const limiter = new LicenseAttemptLimiter(2, 5, 1000, 2);
    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("b", 0)).toBe(true);
    expect(limiter.allow("b", 0)).toBe(true);
    expect(limiter.allow("c", 1)).toBe(true);
    expect(limiter.allow("b", 1)).toBe(false);
    expect(limiter.allow("d", 2)).toBe(true);
    expect(limiter.allowClient("f", 4)).toBe(true);
    expect(limiter.allow("e", 3)).toBe(false);
  });
});
describe("request admission", () => {
  it("bounds malformed requests per client without using shared capacity", async () => {
    const verify = vi.fn<LicenseProvider["verify"]>(async () => ({ valid: true }));
    const limiter = new LicenseAttemptLimiter(8, 120);
    for (let i = 0; i < 121; i++) {
      const response = await handleLicenseRequest(request({ invalid: true }), config({verify}, {limiter, client: "fictional-" + i}));
      expect(response.status).toBe(400);
    }
    expect((await handleLicenseRequest(request({licenseKey: fakeKey}), config({verify}, {limiter, client: "buyer"}))).status).toBe(200);
    for (let i=0;i<7;i++) expect((await handleLicenseRequest(request({invalid:true}), config({verify}, {limiter, client:"fictional-0"}))).status).toBe(400);
    expect((await handleLicenseRequest(request({licenseKey:fakeKey}), config({verify}, {limiter, client:"fictional-0"}))).status).toBe(429);
    expect(verify).toHaveBeenCalledTimes(1);
  });
  it("preserves the 120 valid-shape overall attempts and rejects further ones", async () => {
    const verify = vi.fn<LicenseProvider["verify"]>(async () => ({ valid: true }));
    const limiter = new LicenseAttemptLimiter();
    for (let i = 0; i < 120; i++) {
      expect((await handleLicenseRequest(request({licenseKey:fakeKey}), config({verify},{limiter,client:"buyer-"+i}))).status).toBe(200);
    }
    expect((await handleLicenseRequest(request({licenseKey:fakeKey}), config({verify},{limiter,client:"buyer-extra"}))).status).toBe(429);
    expect(verify).toHaveBeenCalledTimes(120);
  });
});

it("admits a mocked valid purchase while malformed requests are in flight", async () => {
  const verify=vi.fn<LicenseProvider["verify"]>(async () => ({valid:true}));
  const limiter=new LicenseAttemptLimiter();
  const junk=Array.from({length:150},(_,i)=>handleLicenseRequest(request({junk:true}),config({verify},{limiter,client:"junk-"+i})));
  const buyer=handleLicenseRequest(request({licenseKey:fakeKey}),config({verify},{limiter,client:"buyer"}));
  const results=await Promise.all([...junk,buyer]);
  expect(results.slice(0,-1).every(r=>r.status===400)).toBe(true);
  expect(results.at(-1)?.status).toBe(200);
  expect(verify).toHaveBeenCalledTimes(1);
});
