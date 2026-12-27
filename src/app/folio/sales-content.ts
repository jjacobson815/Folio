import type { Metadata } from "next";
import { renderSite } from "@/export/site/render-site";
import { parseResume } from "@/parser";
import { checkoutHref } from "@/lib/folio-checkout";

export const SALES_TITLE = "A portfolio website you can keep.";
/** Shown with the owner's agreement; name only, no contact details. */
export const MAKER_LINE = "Folio is made by Jeremiah Jacobson, an independent developer.";
export const SALES_DESCRIPTION = "Turn your résumé into a portfolio you can preview for free. Download it as a standalone HTML file for a one-time price of $19, and host it wherever you choose.";

export function isSalesEnabled(flag: string | undefined): boolean {
  return flag === "true";
}

export { checkoutHref } from "@/lib/folio-checkout";

// Payhip confirms a unique key is issued with purchase, and a receipt links to the download page.
// It does not specify the exact location of the key in the receipt.
export const BUYER_STEPS = [
  "Buy through Payhip to receive your purchase license key. Keep the receipt and its link to your purchase.",
  "Open the Folio editor, paste your résumé and check the preview.",
  "Under the preview, press Download website. Enter your license key exactly as issued to save your file.",
] as const;

export { POLICY_LINKS } from "./policy-content";

/** The existing documented live host is the fallback for off-host builds and share crawlers. */
export function salesMetadataBase(configuredSiteUrl: string | undefined): URL {
  const configured = checkoutHref(configuredSiteUrl);
  return new URL(configured ? new URL(configured).origin : "https://folio-delta-pearl.vercel.app");
}

export function salesMetadata(productHost: string | null): Metadata {
  const image = { url: "/folio/opengraph-image", width: 1200, height: 630, alt: SALES_TITLE };
  return {
    metadataBase: productHost ? new URL("https://" + productHost) : salesMetadataBase(process.env.NEXT_PUBLIC_SITE_URL),
    alternates: { canonical: productHost ? "/" : "/folio" },
    title: "Folio | A portfolio website you can keep",
    description: SALES_DESCRIPTION,
    openGraph: { title: SALES_TITLE, description: SALES_DESCRIPTION, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: SALES_TITLE, description: SALES_DESCRIPTION, images: [image.url] },
  };
}

// Invented launch example. Both panels use this single source.
export const SAMPLE_RESUME = `Tilda Fernlow
Event Coordinator

SUMMARY
Plans friendly local events that start on time and run smoothly.
Brings vendors, volunteers and neighbors together.

EXPERIENCE
Event Coordinator | Maplewick Market Hall | March 2022 – Present
- Run weekend markets with 40 food and craft stalls.
- Book vendors, plan the layout and keep to the budget.
- Lead a team of 12 volunteers.

Events Assistant | Brambleford Town Events | June 2019 – February 2022
- Set up rooms, signs and supplies for community events.
- Answered questions from guests and vendors.

SKILLS
Vendor booking, Event schedules, Budgets, Volunteer teams, Floor plans, Customer service

PROJECTS
Winter Lantern Market
A two-day seasonal market with 60 stalls, live music and a craft table for children.`;

export function sampleWebsite(): string {
  const sample = parseResume(SAMPLE_RESUME);
  return renderSite(sample.resume, { documentTitle: "Tilda Fernlow | Sample portfolio", stats: sample.stats });
}

/**
 * The sample for an iframe `srcdoc`. A srcdoc document inherits the page's base URL, so its section links
 * ("#experience") would load the sales page inside the frame, which X-Frame-Options then blocks.
 * This base keeps them inside the sample. The downloaded file never needs it.
 */
export function sampleWebsiteFrame(): string {
  return sampleWebsite().replace("<head>", '<head><base href="about:srcdoc">');
}
