"use client";

import { useEffect } from "react";
import { FOLIO_EVENTS, recordFolioEvent } from "@/lib/folio-funnel";

/** A client-only listener keeps the existing sales page server-rendered.
 * The marker comes from fixed, authored links; only the two supported actions are recognized. */
export function FolioSalesEvents() {
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const action = event.target.closest("a[data-folio-funnel]")?.getAttribute("data-folio-funnel");
      if (action === "editor") recordFolioEvent(FOLIO_EVENTS.salesToEditor);
      else if (action === "buy") recordFolioEvent(FOLIO_EVENTS.buyPressed);
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);
  return null;
}
