/**
 * Draft launch copy. The owner must approve the refund rule, privacy disclosures and
 * support address before the sales feature is enabled. No sales setting is enabled here.
 */
type PolicyLink = { label: string; href: string };
type PolicySection = { heading: string; paragraphs: readonly string[]; links?: readonly PolicyLink[] };
type Policy = { title: string; intro: string; sections: readonly PolicySection[] };
export type PolicyKind = "refunds" | "privacy";

export const POLICY_LINKS = [
  { label: "Refund policy", href: "/refunds" },
  { label: "Privacy note", href: "/privacy" },
] as const;

const policies: Record<PolicyKind, Policy> = {
  refunds: {
    title: "Refund policy",
    intro: "Folio is a one-time purchase of the website download. You can try the preview before buying.",
    sections: [
      {
        heading: "A simple 14-day refund rule",
        paragraphs: [
          "Request a full refund within 14 calendar days of purchase, even if you have already downloaded your website. This rule does not limit any rights you have under applicable law.",
        ],
      },
      {
        heading: "How to ask for a refund",
        paragraphs: [
          "Contact the seller using the contact details in your Payhip purchase receipt. Include the order reference and the email used for the purchase so we can find the transaction. Please do not send card details or your résumé.",
          "The seller issues the refund through the original payment processor; Payhip reflects that refund in the order. The time for the money to reach you depends on the payment provider.",
        ],
        links: [
          { label: "Payhip: requesting a refund", href: "https://help.payhip.com/article/281-refund-request" },
          { label: "Payhip: refund process", href: "https://help.payhip.com/article/147-how-do-i-refund-a-transaction" },
        ],
      },
      {
        heading: "What happens to the license",
        paragraphs: [
          "A refund disables the purchase license, so it will no longer unlock new website downloads. A file you already saved is on your device and cannot be remotely removed by Folio.",
        ],
        links: [{ label: "Payhip: license keys", href: "https://help.payhip.com/article/317-software-license-keys-new" }],
      },
    ],
  },
  privacy: {
    title: "Privacy note",
    intro: "This note describes the public Folio résumé editor, website download and purchase verification.",
    sections: [
      {
        heading: "Your résumé stays in your browser",
        paragraphs: [
          "The public editor parses your résumé and renders your standalone HTML file locally. We do not send its contents to our server to create or verify a website download.",
          "Drafts are kept in this browser using IndexedDB, with a memory fallback when browser storage is unavailable. Local storage may also hold your preferences and a recovery copy of unsaved edits. Clearing this site's browser data removes locally saved drafts and preferences; save a backup first.",
          "The exported HTML has no scripts or tracking code. If you publish it or follow links, the hosting service and external sites have their own privacy practices. Review your file for personal information before making it public.",
        ],
      },
      {
        heading: "Purchase and license verification",
        paragraphs: [
          "Checkout takes place on Payhip. Payhip and its enabled payment processor, such as Stripe, handle payment and order details under their own privacy policies. The seller receives information needed to fulfill an order, such as your purchase email and transaction reference; Folio's editor does not ask for your card details.",
          "When you unlock a download, your license key is sent to Folio's server and forwarded over HTTPS to Payhip for verification. Payhip may return purchase information; the application uses the key and its status to confirm validity and sends only a minimal result back to the browser. The verification code does not store keys in a Folio database or intentionally log the provider response.",
          "If you choose to remember your verified key, it is saved in this browser's local storage. Use Forget saved key in the download dialog or clear site data to remove it. A key is verified again before each new download.",
        ],
        links: [
          { label: "Payhip privacy policy", href: "https://payhip.com/privacy" },
          { label: "Stripe privacy policy", href: "https://stripe.com/privacy" },
        ],
      },
      {
        heading: "Preventing too many license attempts",
        paragraphs: [
          "On Vercel, the license endpoint reads a valid platform-forwarded network address and converts it to an unsalted SHA-256 hash. If no valid address is available, requests share an anonymous bucket.",
          "The application keeps the hash, attempt count and expiry in per-server-instance memory for rate limiting: up to 8 attempts per bucket and 120 overall in a one-minute window. Expired entries may remain until reused, pruned when the map is full, or the instance restarts. The limiter does not save the raw address or persist its entries to a database. The hosting provider may process network or operational logs separately.",
        ],
        links: [{ label: "Vercel privacy notice", href: "https://vercel.com/legal/privacy-notice" }],
      },
      {
        heading: "Site traffic and performance",
        paragraphs: [
          "The site includes Vercel Web Analytics and Speed Insights. When enabled and available, Web Analytics measures visits, pages and referrers, country and device/browser/operating-system information. Vercel describes its analytics as cookie-free and uses daily-changing request hashes rather than tracking visitors across days or sites.",
          "We count steps, such as pressing Buy or Download or adding a first résumé, and the design you pick, but never your résumé text, name or license key.",
          "Speed Insights measures browser performance, including page load and responsiveness metrics and the page URL. Vercel uses a daily-changing device hash specific to the site. These integrations measure site use and performance, not the résumé text typed into the editor.",
        ],
        links: [
          { label: "Vercel Web Analytics privacy documentation", href: "https://vercel.com/docs/analytics/privacy-policy" },
          { label: "Vercel Speed Insights privacy documentation", href: "https://vercel.com/docs/speed-insights/privacy-policy" },
        ],
      },
      {
        heading: "Questions and choices",
        paragraphs: [
          "You can remove locally stored drafts and saved keys using the editor or browser site-data controls. For order questions, contact the seller listed in your Payhip receipt. If you ask for support, only share the details needed to resolve the problem; do not include your résumé or card details.",
        ],
      },
    ],
  },
};

export function policyFor(kind: PolicyKind, flag: string | undefined): Policy | null {
  return flag === "true" ? policies[kind] : null;
}

/** Public support address is owner-supplied. No fallback address or URL. */
export function supportEmail(value: string | undefined): string | null {
  const email = value?.trim();
  if (!email || email.length > 254) return null;
  return /^[A-Z0-9._+-]+@[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?)+$/i.test(email) ? email : null;
}
