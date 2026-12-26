"use client";

import { TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** "Check N things": the same line in the editor and, on a phone, above the website preview. */
export function ReviewLine({ count, onOpen, onDismiss, expanded, className }: {
  count: number;
  onOpen: () => void;
  onDismiss: () => void;
  /** Whether the report this line opens is showing; omit where the report is in the other pane. */
  expanded?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-10 shrink-0 items-center gap-2 border-b bg-warning/10 px-3 py-1 text-xs", className)}>
      <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
      {/* Announced on its own: a button does not belong inside a live region. */}
      <span role="status" className="sr-only">Check {count} {count === 1 ? "thing" : "things"} Folio wasn&apos;t sure about</span>
      <span className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} aria-controls={expanded === undefined ? undefined : "parse-report"} aria-expanded={expanded}
          className="rounded-sm text-left font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
          Check {count} {count === 1 ? "thing" : "things"} Folio wasn&apos;t sure about
        </button>
      </span>
      <button type="button" aria-label="Dismiss import review" onClick={onDismiss}
        className="shrink-0 rounded-md p-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}
