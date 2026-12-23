import type { Metadata } from "next";
import { FolioPolicyContent } from "@/app/folio/policy-page-content";

export const metadata: Metadata = { title: "Privacy note | Folio" };
export default function PrivacyPage() {
  return <FolioPolicyContent kind="privacy" />;
}
