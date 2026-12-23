import type { Metadata } from "next";
import { salesMetadata } from "./sales-content";
import { FolioSalesContent } from "./sales-page-content";

export const metadata: Metadata = salesMetadata(null);

export default function FolioSalesPage() {
  return <FolioSalesContent productHost={false} />;
}