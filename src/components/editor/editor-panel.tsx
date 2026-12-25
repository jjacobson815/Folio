"use client";

import type { ReactNode } from "react";

import { startTransition, useActionState, useCallback, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Sparkles, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isBuiltInSample } from "@/lib/samples";
import { reviewImportedResume } from "@/parser/import-review";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { JobEdit } from "@/parser/job-edit";
import type { EditJobControl } from "@/components/workspace/job-editor";
import type { ParseResult } from "@/parser";
import { importIntoEditor, INITIAL_IMPORT_STATE } from "@/store/import-action";
import { EditorToolbar } from "./editor-toolbar";
import { SourceEditor } from "./source-editor";
import { StatusBar } from "./status-bar";

interface PasteReview { documentId: string | null; source: string; at: number; nonce: number }
export function reviewPaste(paste: Pick<PasteReview, "documentId" | "source"> | null, documentId: string | null, parsedSource: string): boolean {
  return !!paste && paste.documentId === documentId && paste.source === parsedSource && !!parsedSource.trim();
}

export function EditorPanel({ result, parsedSource, isStale, jobEdits, editJobControl, detailsControl }: { result: ParseResult; parsedSource: string; isStale: boolean; jobEdits: JobEdit[]; editJobControl: EditJobControl; detailsControl?: ReactNode }) {
  // React 19 action state: async file reads report pending/success/error without hand-rolled loading flags.
  const [importState, dispatchImport, isImporting] = useActionState(importIntoEditor, INITIAL_IMPORT_STATE);
  const importFile = useCallback((file: File) => startTransition(() => dispatchImport(file)), [dispatchImport]);

  const [reportOpen, setReportOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<ReadonlyMap<string | null, string>>(() => new Map());
  const [pasteReview, setPasteReview] = useState<PasteReview | null>(null);
  const activeDocumentId = usePortfolioStore(state => state.activeDocumentId);
  const source = usePortfolioStore(state => state.source);
  const clearSource = usePortfolioStore(state => state.clearSource);
  const showingExample = isBuiltInSample(source);
  const imported = importState.status === "success" && importState.documentId === activeDocumentId;
  const pasted = reviewPaste(pasteReview, activeDocumentId, parsedSource) && (!imported || pasteReview!.at >= importState.at);
  const reviewKey = pasted ? `paste:${pasteReview!.nonce}` : imported ? `import:${importState.at}` : null;
  const review = useMemo(() => reviewKey && !showingExample && !isStale && !isImporting
    ? reviewImportedResume(result, parsedSource) : [], [reviewKey, showingExample, isStale, isImporting, result, parsedSource]);
  const showReview = review.length > 0 && dismissedKeys.get(activeDocumentId) !== reviewKey;

  function openReview() {
    // Commit the open state before moving focus out of the previously inert report.
    flushSync(() => setReportOpen(true));
    document.getElementById("import-review-first")?.focus({ preventScroll: true });
  }

  function replaceExampleWithOwn() {
    clearSource();
    requestAnimationFrame(() => {
      document.getElementById("start-first-choice")?.focus({ preventScroll: true });
    });
  }

  return (
    <section aria-label="Résumé editor" className="@container/editor flex h-full min-h-0 w-full flex-col bg-editor print:hidden">
      <EditorToolbar result={result} onImport={importFile} isImporting={isImporting} />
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
      {showReview ? (
        <div className="flex min-h-10 shrink-0 items-center gap-2 border-b bg-warning/10 px-3 py-1 text-xs">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
          <span role="status" className="min-w-0 flex-1">
            <button type="button" onClick={openReview} aria-controls="parse-report" aria-expanded={reportOpen}
              className="rounded-sm text-left font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
              Check {review.length} {review.length === 1 ? "thing" : "things"} Folio wasn&apos;t sure about
            </button>
          </span>
          <button type="button" aria-label="Dismiss import review" onClick={() => { if (reviewKey) setDismissedKeys(old => new Map(old).set(activeDocumentId, reviewKey)); }}
            className="shrink-0 rounded-md p-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}
      <SourceEditor onImport={importFile} isImporting={isImporting}
        onPasteSource={next => setPasteReview(old => ({ documentId: activeDocumentId, source: next, at: Date.now(), nonce: (old?.nonce ?? 0) + 1 }))}
        onEditSource={(before, after) => setPasteReview(old => old?.documentId === activeDocumentId && old.source === before ? (after.trim() ? { ...old, source: after } : null) : old)} />
      <StatusBar result={result} importState={importState} importReview={review} open={reportOpen} onOpenChange={setReportOpen} jobEdits={jobEdits} editJobControl={editJobControl} detailsControl={detailsControl} />
    </section>
  );
}
