export type LicenseFailure = "invalid" | "disabled" | "unavailable" | "rate_limited";
export type LicenseAnswer = { valid: true } | { valid: false; reason: LicenseFailure };

export function normalizedLicenseKey(input: unknown): string | null {
  if (typeof input !== "string") return null;
  // Keys copied from an email can carry invisible characters that a buyer cannot see or delete.
  const key = input.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").trim();
  return key && key.length <= 100 && !Array.from(key).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ? key : null;
}

export function licenseFailureMessage(reason: LicenseFailure): string {
  switch (reason) {
    case "invalid": return "That license key was not recognized. Copy the key exactly, including letter case, and try again.";
    case "disabled": return "This license has been disabled or refunded. Use an active license.";
    case "rate_limited": return "Too many attempts. Please wait a minute and try again.";
    case "unavailable": return "License verification is temporarily unavailable. Your website has not been downloaded. Try again later.";
  }
}
