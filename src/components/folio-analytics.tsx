"use client";

import { Analytics } from "@vercel/analytics/next";
import { sanitizeFolioAnalyticsEvent } from "@/lib/folio-funnel";

export function FolioAnalytics() {
  return <Analytics beforeSend={sanitizeFolioAnalyticsEvent} />;
}
