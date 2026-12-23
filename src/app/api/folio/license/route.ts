import "server-only";
import { createPayhipProvider, handleLicenseRequest, LicenseAttemptLimiter, licenseClientBucket } from "@/lib/server/folio-license";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = new LicenseAttemptLimiter();

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.FOLIO_PAYHIP_PRODUCT_SECRET ?? "";
  return handleLicenseRequest(request, {
    enabled: process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT === "true",
    secretConfigured: Boolean(secret.trim()),
    provider: createPayhipProvider(secret),
    limiter,
    client: licenseClientBucket(request, process.env.VERCEL === "1"),
  });
}
