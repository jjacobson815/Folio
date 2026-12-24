import { FOLIO_HOST_HEADER } from "@/lib/folio-host";
import { folioCrawlerResponse } from "@/lib/folio-crawler";

export const dynamic = "force-dynamic";
export function GET(request: Request) {
  // Proxy strips spoofed markers and sets this only after validating the configured Host.
  const host = request.headers.get(FOLIO_HOST_HEADER) ?? request.headers.get("host");
  return folioCrawlerResponse("sitemap", host, process.env.NEXT_PUBLIC_FOLIO_HOST, process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT, process.env.NEXT_PUBLIC_FOLIO_GUIDES);
}
