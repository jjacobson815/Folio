"use client";

import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { parseResume, type ParseResult } from "@/parser";
import { usePortfolioStore } from "./portfolio-store";
import { bootWorkspace } from "./workspace";

export interface ResumeDocument {
  result: ParseResult;
  /** The source text `result` was parsed from (lags the editor while a newer keystroke is pending). */
  parsedSource: string;
  /** True while the preview is still showing the previous parse (a newer keystroke is pending). */
  isStale: boolean;
  /** Set while `result` still describes a different résumé than the text on screen. */
  pending: PendingText;
  /** True when the open document's cached name also belongs to the text that was just replaced. */
  nameIsStale: boolean;
}

export type PendingText = "reading" | "cleared" | null;

/**
 * Ordinary edits leave most of the text alone, so the previous parse still describes the same résumé. A paste,
 * import or switch replaces it: until the new parse arrives, the previous name and figures belong to other text.
 */
export function pendingText(parsedSource: string, source: string): PendingText {
  if (parsedSource === source) return null;
  if (!source.trim()) return parsedSource.trim() ? "cleared" : null;
  const shorter = Math.min(parsedSource.length, source.length);
  let start = 0;
  while (start < shorter && parsedSource[start] === source[start]) start += 1;
  let end = 0;
  while (end < shorter - start && parsedSource.at(-1 - end) === source.at(-1 - end)) end += 1;
  return !parsedSource.trim() || (start + end) * 2 < shorter ? "reading" : null;
}

// A short trailing window lets the browser present the urgent text input
// before a long parse/render competes for the main thread. The latest source
// is published once after a burst; the editor store changes immediately.
export const PREVIEW_SETTLE_MS = 200;
export function schedulePreviewSource(source: string, publish: (source: string) => void): () => void {
  const timer = setTimeout(() => publish(source), PREVIEW_SETTLE_MS);
  return () => clearTimeout(timer);
}

/**
 * Derives the typed resume from the raw editor text.
 *
 * `source` updates at urgent priority. A short trailing settle window gives
 * input a paint opportunity; `useDeferredValue` then hands the parse and
 * portfolio render to a background, interruptible render. The prior result
 * remains visible and explicitly stale until the latest parse catches up.
 */
export function useResumeDocument(): ResumeDocument {
  const source = usePortfolioStore((state) => state.source);
  const preference = usePortfolioStore((state) => state.formatPreference);
  const typing = usePortfolioStore((state) => state.previewTyping);
  const documentId = usePortfolioStore((state) => state.activeDocumentId);
  const [settledSource, setSettledSource] = useState(source);
  // Subscribe before the next user interaction. The callback cancels any
  // pending draft on document/programmatic changes or an explicit preview
  // switch; no synchronous setState in an effect and no obsolete timer.
  useLayoutEffect(() => {
    let cancel: (() => void) | undefined;
    const unsubscribe = usePortfolioStore.subscribe((next, previous) => {
      if (next.source === previous.source && next.previewTyping === previous.previewTyping) return;
      cancel?.();
      cancel = undefined;
      if (next.previewTyping) cancel = schedulePreviewSource(next.source, setSettledSource);
      else setSettledSource(next.source);
    });
    return () => { cancel?.(); unsubscribe(); };
  }, []);
  // Structured edits, imports, format changes, document switches and an
  // explicit tap on Preview do not wait for the typing window.
  const deferredSource = useDeferredValue(typing ? settledSource : source);
  const deferredPreference = useDeferredValue(preference);
  const deferredDocumentId = useDeferredValue(documentId);
  const result = useMemo(() => parseResume(deferredSource, deferredPreference), [deferredSource, deferredPreference]);
  const pending = useMemo(() => pendingText(deferredSource, source), [deferredSource, source]);
  return {
    result,
    parsedSource: deferredSource,
    isStale: deferredSource !== source || deferredPreference !== preference,
    pending,
    // After a switch the document list already has the right name.
    nameIsStale: pending !== null && deferredDocumentId === documentId,
  };
}

/**
 * Boots the workspace after the first client render and reports when it is ready. The server and the
 * client's hydration pass both render the loading state, so markup always matches. Boot falls back to
 * in-memory documents rather than failing; anything unexpected is rethrown here to reach the error boundary.
 */
export function useWorkspaceReady(): boolean {
  const ready = usePortfolioStore((state) => state.status === "ready");
  const [failure, setFailure] = useState<{ error: unknown } | null>(null);
  useEffect(() => {
    bootWorkspace().catch((error: unknown) => setFailure({ error }));
  }, []);
  if (failure) throw failure.error;
  return ready;
}
