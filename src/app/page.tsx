import type { Metadata } from "next";
import { headers } from "next/headers";
import { PortalShowcase } from "@/components/portal/portal-showcase";
import { getPublishedShowcaseData } from "@/lib/server/showcase-data";
import { FOLIO_HOST_HEADER, matchesFolioHost, normalizeFolioHost } from "@/lib/folio-host";
import { FolioSalesContent } from "./folio/sales-page-content";
import { salesMetadata } from "./folio/sales-content";

export const dynamic = "force-dynamic";

async function productHost(): Promise<string | null> {
  const requestHeaders = await headers();
  const configured = process.env.NEXT_PUBLIC_FOLIO_HOST;
  return matchesFolioHost(requestHeaders.get(FOLIO_HOST_HEADER), configured) ||
    matchesFolioHost(requestHeaders.get("host"), configured) ? normalizeFolioHost(configured) : null;
}

export async function generateMetadata(): Promise<Metadata> {
  const host = await productHost();
  return host ? salesMetadata(host) : {};
}

export default async function Home() {
  if (await productHost()) return <FolioSalesContent productHost />;
  const data = await getPublishedShowcaseData();
  return <PortalShowcase data={data} />;
}