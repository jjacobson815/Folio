import type { Metadata } from "next";
import { FolioPolicyContent } from "@/app/folio/policy-page-content";

export const metadata: Metadata = { title: "Refund policy | Folio" };
export default function RefundsPage() {
  return <FolioPolicyContent kind="refunds" />;
}
