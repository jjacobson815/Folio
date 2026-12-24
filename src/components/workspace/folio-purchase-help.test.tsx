import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PurchaseRecoveryHelp, PurchaseSupport } from "./folio-purchase-help";

afterEach(() => vi.unstubAllEnvs());

describe("purchase help", () => {
  it("uses only the configured public support address and never prepopulates sensitive details", () => {
    const html = renderToStaticMarkup(<PurchaseSupport address=" help+folio@example.invalid " />);
    expect(html).toContain('href="mailto:help+folio@example.invalid"');
    expect(html).toContain("order reference and purchase email, not your license key");
    expect(html).not.toMatch(/mailto:[^"]+\?/);
  });
  it.each(["", "mailto:bad@example.invalid", "a@example.invalid?body=secret", "a@example.invalid\ncc:b@example.invalid"])("gives receipt fallback with missing or invalid address", address => {
    const html = renderToStaticMarkup(<PurchaseSupport address={address} />);
    expect(html).toContain("seller contact details in your purchase receipt");
    expect(html).not.toContain("mailto:");
  });
  it("offers receipt recovery and second-device instructions on the shared help surface", () => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL", "support@example.invalid");
    const html = renderToStaticMarkup(<PurchaseRecoveryHelp />);
    expect(html).toContain("<summary");
    expect(html).toContain("closed the checkout tab");
    expect(html).toContain("same active key");
    expect(html).toContain("not synced");
    expect(html).toContain("mailto:support@example.invalid");
  });
});
