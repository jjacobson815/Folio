import type { Metadata } from "next";
import { Workspace } from "@/components/workspace/workspace";

export const metadata: Metadata = {
  title: "Folio Demo — Résumé to portfolio, live",
};

/**
 * Interactive Folio résumé-to-portfolio builder preserved at /demos/folio.
 */
export default function FolioDemoPage() {
  return <Workspace />;
}
