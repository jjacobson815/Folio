"use client";

import type { ReactNode } from "react";

import { startTransition, useActionState, useCallback, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { TriangleAlert, X } from "lucide-react";
import { reviewImportedResume } from "@/parser/import-review";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { JobEdit } from "@/parser/job-edit";
import type { EditJobControl } from "@/components/workspace/job-editor";
import type { ParseResult } from "@/parser";
import { importResumeFile, INITIAL_IMPORT_STATE } from "@/store/import-action";
import { EditorToolbar } from "./editor-toolbar";
import { SourceEditor } from "./source-editor";
import { StatusBar } from "./status-bar";

export function EditorPanel({ result, parsedSource, isStale, jobEdits, editJobControl, detailsControl }: { result: ParseResult; parsedSource: string; isStale: boolean; jobEdits: JobEdit[]; editJobControl: EditJobControl; detailsControl?: ReactNode }) {
  // React 19 action state: async file reads report pending/success/error without hand-rolled loading flags.
  const [importState, dispatchImport, isImporting] = useActionState(importResumeFile, INITIAL_IMPORT_STATE);
  const importFile = useCallback((file: File) => startTransition(() => dispatchImport(file)), [dispatchImport]);

  const [reportOpen, setReportOpen] = useState(false);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const activeDocumentId = usePortfolioStore(state => state.activeDocumentId);
  const review = useMemo(() => importState.status === "success" && importState.documentId === activeDocumentId && !isStale && !isImporting
    ? reviewImportedResume(result, parsedSource) : [], [importState, activeDocumentId, isStale, isImporting, result, parsedSource]);
  const showReview = review.length > 0 && dismissedAt !== importState.at;

  function openReview() {
    // Commit the open state before moving focus out of the previously inert report.
    flushSync(() => setReportOpen(true));
    document.getElementById("import-review-first")?.focus({ preventScroll: true });
  }

  return (
    <section aria-label="Résumé editor" className="@container/editor flex h-full min-h-0 w-full flex-col bg-editor print:hidden">
      <EditorToolbar result={result} onImport={importFile} isImporting={isImporting} />
      {showReview ? (
        <div className="flex min-h-10 shrink-0 items-center gap-2 border-b bg-warning/10 px-3 py-1 text-xs">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
          <span role="status" className="min-w-0 flex-1">
            <button type="button" onClick={openReview} aria-controls="parse-report" aria-expanded={reportOpen}
              className="rounded-sm text-left font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
              Check {review.length} {review.length === 1 ? "thing" : "things"} Folio wasn&apos;t sure about
            </button>
          </span>
          <button type="button" aria-label="Dismiss import review" onClick={() => setDismissedAt(importState.at)}
            className="shrink-0 rounded-md p-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}
      <SourceEditor onImport={importFile} />
      <StatusBar result={result} importState={importState} importReview={review} open={reportOpen} onOpenChange={setReportOpen} jobEdits={jobEdits} editJobControl={editJobControl} detailsControl={detailsControl} />
    </section>
  );
}
