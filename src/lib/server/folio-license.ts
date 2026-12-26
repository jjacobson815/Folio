import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { normalizedLicenseKey, type LicenseAnswer } from "@/lib/folio-license-contract";

export interface LicenseProvider {
  verify(key: string): Promise<LicenseAnswer>;
}

const denied = (reason: Extract<LicenseAnswer, { valid: false }>["reason"]): LicenseAnswer => ({ valid: false, reason });

/** Payhip product-secret verification only; never return or log the provider response. */
export function createPayhipProvider(secret: string, fetcher: typeof fetch = fetch, timeoutMs = 5000): LicenseProvider {
  return {
    async verify(key) {
      if (!secret.trim()) return denied("unavailable");
      const normalized = normalizedLicenseKey(key);
      if (!normalized) return denied("invalid");
      const url = new URL("https://payhip.com/api/v2/license/verify");
      url.searchParams.set("license_key", normalized);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetcher(url, {
          method: "GET",
          headers: { "product-secret-key": secret, accept: "application/json" },
          signal: controller.signal,
          redirect: "error",
          cache: "no-store",
        });
        if (response.status === 400 || response.status === 404) return denied("invalid");
        if (!response.ok) return denied("unavailable");
        const text = await response.text();
        if (!text.trim()) return denied("invalid");
        let result: unknown;
        try { result = JSON.parse(text); } catch { return denied("unavailable"); }
        if (!result || typeof result !== "object") return denied("invalid");
        const data = (result as { data?: unknown }).data;
        if (!data) return denied("invalid");
        if (typeof data !== "object") return denied("unavailable");
        const record = data as { enabled?: unknown; license_key?: unknown };
        if (record.enabled === false) return denied("disabled");
        if (record.enabled === true) {
          // Payhip's v2 guide shows an exact key echo, but does not promise case-insensitive keys.
          // A missing echo is a malformed reply; a different nonempty key is not confirmation.
          if (typeof record.license_key !== "string" || !record.license_key.trim()) return denied("unavailable");
          return record.license_key === normalized ? { valid: true } : denied("invalid");
        }
        return denied("unavailable");
      } catch {
        return denied("unavailable");
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

type WindowState = { count: number; until: number };

export class LicenseAttemptLimiter {
  private readonly clients = new Map<string, WindowState>();
  private global: WindowState = { count: 0, until: 0 };

  constructor(private readonly perClient = 8, private readonly overall = 120, private readonly windowMs = 60_000, private readonly maxClients = 512) {}

  allow(client: string, now = Date.now()): boolean {
    return this.allowClient(client, now) && this.allowGlobal(now);
  }

  allowClient(client: string, now = Date.now()): boolean {
    let entry = this.clients.get(client);
    if (!entry || now >= entry.until) {
      if (!entry && this.clients.size >= this.maxClients) {
        for (const [id, state] of this.clients) if (state.until <= now) this.clients.delete(id);
        // Still full: forget the longest-remembered client rather than turn a newcomer away,
        // so many addresses cannot lock everyone else out. The overall limit still applies.
        if (this.clients.size >= this.maxClients) this.clients.delete(this.clients.keys().next().value as string);
      }
      entry = { count: 0, until: now + this.windowMs };
      this.clients.set(client, entry);
    }
    if (entry.count >= this.perClient) return false;
    entry.count++;
    return true;
  }

  allowGlobal(now = Date.now()): boolean {
    if (now >= this.global.until) {
      this.global = { count: 0, until: now + this.windowMs };
    }
    if (this.global.count >= this.overall) return false;
    this.global.count++;
    return true;
  }
}

/** Only use a trusted platform-provided address when deployed on that platform.
 * Otherwise requests share a conservative anonymous bucket. No raw IP is retained.
 */
export function licenseClientBucket(request: Request, vercel: boolean): string {
  const address = vercel ? request.headers.get("x-vercel-forwarded-for")?.trim() : undefined;
  return address && isIP(address) ? createHash("sha256").update(address).digest("hex") : "anonymous";
}

interface LicenseHandlerConfig {
  enabled: boolean;
  secretConfigured: boolean;
  provider: LicenseProvider;
  limiter: LicenseAttemptLimiter;
  client: string;
}

const response = (answer: LicenseAnswer, status: number) =>
  Response.json(answer, { status, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } });

/** Bound request body size even if Content-Length was omitted. */
async function readLicense(request: Request): Promise<string | null> {
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null && (!/^\d+$/.test(lengthHeader) || Number(lengthHeader) > 1024)) return null;
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json" || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 1024) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const input: unknown = JSON.parse(text);
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 1 || !Object.hasOwn(input, "licenseKey")) return null;
    return normalizedLicenseKey((input as { licenseKey?: unknown }).licenseKey);
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function handleLicenseRequest(request: Request, config: LicenseHandlerConfig): Promise<Response> {
  if (!config.enabled) return response(denied("unavailable"), 404);
  if (!config.secretConfigured) return response(denied("unavailable"), 503);
  if (!config.limiter.allowClient(config.client)) return response(denied("rate_limited"), 429);
  const key = await readLicense(request);
  if (!key) return response(denied("invalid"), 400);
  if (!config.limiter.allowGlobal()) return response(denied("rate_limited"), 429);
  let answer: LicenseAnswer;
  try { answer = await config.provider.verify(key); } catch { answer = denied("unavailable"); }
  // Reconstruct a minimal answer, even if the provider's internal object ever changes.
  if (answer.valid === true) return response({ valid: true }, 200);
  const reason = answer.reason;
  if (reason === "invalid" || reason === "disabled") return response(denied(reason), 400);
  return response(denied("unavailable"), 503);
}
