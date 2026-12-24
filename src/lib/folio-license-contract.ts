export type LicenseFailure = "invalid" | "disabled" | "unavailable" | "rate_limited";
export type LicenseAnswer = { valid: true } | { valid: false; reason: LicenseFailure };

export function normalizedLicenseKey(input: unknown): string | null {
  if (typeof input !== "string") return null;
  // Keys copied from an email can carry invisible characters that a buyer cannot see or delete.
  const key = input.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").trim();
  return key && key.length <= 100 && !Array.from(key).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ? key : null;
}

export type ClientLicenseFailure = LicenseFailure | "connection";

export function licenseFailureMessage(reason: ClientLicenseFailure): string {
  switch (reason) {
    case "invalid": return "That license key was not recognized. Copy just the key from your purchase, exactly as issued, including letter case. Remove extra spaces around it and try again.";
    case "disabled": return "This license has been disabled or refunded and cannot unlock a new download. If you did not expect that, contact support with your order reference.";
    case "rate_limited": return "Too many attempts. Wait at least a minute, then try your key again. There is no need to buy again.";
    case "connection": return "Could not connect to license verification. Check your internet connection, then try the same key again. You do not need to buy again.";
    case "unavailable": return "License verification is temporarily unavailable. No new download has been authorized. Try again in a few minutes using the same key; do not buy again.";
  }
}
