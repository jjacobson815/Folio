import type { Metadata } from "next";
import { renderSite } from "@/export/site/render-site";
import { parseResume } from "@/parser";

export const SALES_TITLE = "Turn your résumé into a website you own";
export const SALES_DESCRIPTION = "Try Folio's free résumé preview, then download a standalone portfolio website for $19 once. Host the file wherever you choose.";

export function isSalesEnabled(flag: string | undefined): boolean {
  return flag === "true";
}

export function checkoutHref(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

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
    title: "Folio | Download your own portfolio website",
    description: SALES_DESCRIPTION,
    openGraph: { title: SALES_TITLE, description: SALES_DESCRIPTION, type: "website", images: [image] },
    twitter: { card: "summary_large_image", title: SALES_TITLE, description: SALES_DESCRIPTION, images: [image.url] },
  };
}

// Invented launch example. Both panels use this single source.
export const SAMPLE_RESUME = `Mara Vale
Backend Engineer

SUMMARY
Builds reliable services and tools that make deployments easier to recover.

EXPERIENCE
Backend Engineer | Northline Dispatch | 2022 – Present
- Designed repeatable batch imports and recovery checks.
- Built queue monitoring and clear deployment runbooks.

SKILLS
C#, .NET, PostgreSQL, Git

PROJECTS
Replay Ledger
A sample replay tool for resumable data imports.`;

export function sampleWebsite(): string {
  return renderSite(parseResume(SAMPLE_RESUME).resume, { documentTitle: "Mara Vale | Sample portfolio" });
}
