import { normalizedLicenseKey, type LicenseAnswer, type LicenseFailure } from "./folio-license-contract";

export const LICENSE_STORAGE_KEY = "folio.website-license.v1";

export async function verifyWebsiteLicense(key: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<LicenseAnswer> {
  const normalized = normalizedLicenseKey(key);
  if (!normalized) return { valid: false, reason: "invalid" };
  try {
    const response = await fetcher("/api/folio/license", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ licenseKey: normalized }),
      cache: "no-store",
      signal,
    });
    const answer: unknown = await response.json();
    if (!answer || typeof answer !== "object") return { valid: false, reason: "unavailable" };
    const result = answer as { valid?: unknown; reason?: unknown };
    if (response.ok && result.valid === true) return { valid: true };
    const reasons: LicenseFailure[] = ["invalid", "disabled", "unavailable", "rate_limited"];
    if (result.valid === false && reasons.includes(result.reason as LicenseFailure)) {
      return { valid: false, reason: result.reason as LicenseFailure };
    }
  } catch { /* no raw provider/error details exposed */ }
  return { valid: false, reason: "unavailable" };
}
