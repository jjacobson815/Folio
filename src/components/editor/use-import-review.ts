"use client";

import { startTransition, useActionState, useCallback, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { isBuiltInSample } from "@/lib/samples";
import type { Diagnostic, ParseResult } from "@/parser";
import { reviewImportedResume } from "@/parser/import-review";
import { importIntoEditor, INITIAL_IMPORT_STATE, type ImportState } from "@/store/import-action";
import { usePortfolioStore } from "@/store/portfolio-store";

interface PasteReview { documentId: string | null; source: string; at: number; nonce: number }
export function reviewPaste(paste: Pick<PasteReview, "documentId" | "source"> | null, documentId: string | null, parsedSource: string): boolean {
  return !!paste && paste.documentId === documentId && paste.source === parsedSource && !!parsedSource.trim();
}

export interface ImportReview {
  importState: ImportState;
  importFile: (file: File) => void;
  isImporting: boolean;
  notePaste: (source: string) => void;
  noteEdit: (before: string, after: string) => void;
  /** Things worth checking in the text that was just pasted or imported. */
  items: Diagnostic[];
  /** False once dismissed, even though `items` stay in the report. */
  visible: boolean;
  dismiss: () => void;
  reportOpen: boolean;
  setReportOpen: (open: boolean) => void;
  /** Opens the report in the editor and moves focus to its first item, from either pane. */
  openReport: () => void;
}

/** Import and paste review for the open résumé. It lives above both panes so that either one can offer it. */
export function useImportReview({ result, parsedSource, isStale }: { result: ParseResult; parsedSource: string; isStale: boolean }): ImportReview {
  // React 19 action state: async file reads report pending/success/error without hand-rolled loading flags.
  const [importState, dispatchImport, isImporting] = useActionState(importIntoEditor, INITIAL_IMPORT_STATE);
  const importFile = useCallback((file: File) => startTransition(() => dispatchImport(file)), [dispatchImport]);

  const [reportOpen, setReportOpen] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<ReadonlyMap<string | null, string>>(() => new Map());
  const [pasteReview, setPasteReview] = useState<PasteReview | null>(null);
  const activeDocumentId = usePortfolioStore((state) => state.activeDocumentId);
  const showingExample = isBuiltInSample(usePortfolioStore((state) => state.source));
  const imported = importState.status === "success" && importState.documentId === activeDocumentId;
  const pasted = reviewPaste(pasteReview, activeDocumentId, parsedSource) && (!imported || pasteReview!.at >= importState.at);
  const reviewKey = pasted ? `paste:${pasteReview!.nonce}` : imported ? `import:${importState.at}` : null;
  const items = useMemo(() => reviewKey && !showingExample && !isStale && !isImporting
    ? reviewImportedResume(result, parsedSource) : [], [reviewKey, showingExample, isStale, isImporting, result, parsedSource]);

  return {
    importState,
    importFile,
    isImporting,
    notePaste: (source) => setPasteReview((old) => ({ documentId: activeDocumentId, source, at: Date.now(), nonce: (old?.nonce ?? 0) + 1 })),
    noteEdit: (before, after) => setPasteReview((old) => old?.documentId === activeDocumentId && old.source === before ? (after.trim() ? { ...old, source: after } : null) : old),
    items,
    visible: items.length > 0 && dismissedKeys.get(activeDocumentId) !== reviewKey,
    dismiss: () => { if (reviewKey) setDismissedKeys((old) => new Map(old).set(activeDocumentId, reviewKey)); },
    reportOpen,
    setReportOpen,
    openReport: () => {
      // Commit the visible pane and the open state before moving focus into the previously hidden, inert report.
      flushSync(() => {
        usePortfolioStore.getState().setMobilePane("editor");
        setReportOpen(true);
      });
      document.getElementById("import-review-first")?.focus({ preventScroll: true });
    },
  };
}
