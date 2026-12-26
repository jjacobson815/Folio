"use client";

import type { ReactNode } from "react";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isBuiltInSample } from "@/lib/samples";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { PendingText } from "@/store/use-resume-document";
import type { JobEdit } from "@/parser/job-edit";
import type { EditJobControl, SwapControl } from "@/components/workspace/job-editor";
import type { ParseResult } from "@/parser";
import { EditorToolbar } from "./editor-toolbar";
import { ReviewLine } from "./review-line";
import { SeeWebsiteBar } from "./see-website";
import { SourceEditor } from "./source-editor";
import { StatusBar } from "./status-bar";
import type { ImportReview } from "./use-import-review";

export { reviewPaste } from "./use-import-review";

export function EditorPanel({ result, review, pending = null, nameIsStale = false, jobEdits, editJobControl, swapControl, detailsControl }: { result: ParseResult; review: ImportReview; pending?: PendingText; nameIsStale?: boolean; jobEdits: JobEdit[]; editJobControl: EditJobControl; swapControl?: SwapControl; detailsControl?: ReactNode }) {
  const source = usePortfolioStore(state => state.source);
  const clearSource = usePortfolioStore(state => state.clearSource);
  const showingExample = isBuiltInSample(source);
  const { importFile, isImporting, reportOpen } = review;

  function replaceExampleWithOwn() {
    clearSource();
    requestAnimationFrame(() => {
      document.getElementById("start-first-choice")?.focus({ preventScroll: true });
    });
  }

  return (
    <section aria-label="Résumé editor" className="@container/editor flex h-full min-h-0 w-full flex-col bg-editor print:hidden">
      <EditorToolbar result={result} pending={pending} nameIsStale={nameIsStale} onImport={importFile} isImporting={isImporting} />
      {showingExample ? (
        <div
          role="note"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-brand/10 px-3 py-2 text-xs sm:px-4"
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
            <Sparkles aria-hidden="true" className="size-3.5 shrink-0 text-brand" />
            <span>Example résumé — replace it with your own.</span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={replaceExampleWithOwn}
            className="h-7 shrink-0 px-2.5 text-xs"
          >
            Use my résumé
          </Button>
        </div>
      ) : null}
      {review.visible ? <ReviewLine count={review.items.length} onOpen={review.openReport} onDismiss={review.dismiss} expanded={reportOpen} /> : null}
      <SourceEditor onImport={importFile} isImporting={isImporting} onPasteSource={review.notePaste} onEditSource={review.noteEdit} />
      {/* Someone reading the report needs the room to see the lines it points at. */}
      {reportOpen ? null : <SeeWebsiteBar result={result} />}
      <StatusBar result={result} pending={pending} importState={review.importState} importReview={review.items} open={reportOpen} onOpenChange={review.setReportOpen} jobEdits={jobEdits} editJobControl={editJobControl} swapControl={swapControl} detailsControl={detailsControl} />
    </section>
  );
}
