import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Workspace } from "@/components/workspace/workspace";
import { FOLIO_HOST_HEADER, matchesFolioHost } from "@/lib/folio-host";

export const metadata: Metadata = {
  title: "Create your Folio website",
  description: "Paste a résumé and see a portfolio preview.",
};

export default async function CreateFolioPage() {
  const requestHeaders = await headers();
  const configured = process.env.NEXT_PUBLIC_FOLIO_HOST;
  if (!matchesFolioHost(requestHeaders.get(FOLIO_HOST_HEADER), configured) &&
      !matchesFolioHost(requestHeaders.get("host"), configured)) notFound();
  return <Workspace />;
}
