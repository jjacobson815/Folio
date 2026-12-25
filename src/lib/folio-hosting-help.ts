// Shared short instructions for the buyer's download dialog and how-it-works FAQ.
// Sources checked 2026-12-25:
// https://docs.netlify.com/start/quickstarts/netlify-drop-quickstart/
// https://developers.cloudflare.com/pages/get-started/direct-upload/
import { normalizeFolioHost } from "./folio-host";

export const HOSTING_STEPS = [
  "Use a computer if you can. Open your downloaded file to check it first.",
  "Copy the file into its own folder and rename the copy to index.html.",
  "Sign in to a free host, such as Netlify Drop or Cloudflare Pages, before uploading the folder.",
  "Open the new address in a signed-out window before sharing it.",
] as const;

export const HOSTING_GUIDE_PATH = "/guides/host-single-html-portfolio-free" as const;
export const HOSTING_GUIDE_LABEL = "Read the step-by-step hosting guide";
export const HOSTING_NOTE = "Netlify protects uploads made before signing in with a temporary password. Free hosts have their own limits and terms.";


// The guide is product-host-only. In the personal demo, link to the configured
// product rather than creating a broken relative link. No automatic prefetch.
export function hostingGuideHref(salesFlag: string | undefined, guidesFlag: string | undefined, configuredHost: string | undefined, currentHost: string | undefined): string | null {
  const host = normalizeFolioHost(configuredHost);
  if (salesFlag !== "true" || guidesFlag !== "true" || !host) return null;
  return normalizeFolioHost(currentHost) === host ? HOSTING_GUIDE_PATH : `https://${host}${HOSTING_GUIDE_PATH}`;
}
