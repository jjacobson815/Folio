"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { canEditDetails, detailsFields } from "@/parser/details-edit";
import { DetailsEditor, type OpenDetails } from "./details-editor";
import { findJobEdits, swapJob } from "@/parser/job-edit";
import { JobEditor, matchesDocument, structuredUndoMode, type OpenJob, type JobUndo, type SwapControl } from "./job-editor";
import { JOB_AD_MATCH_ENABLED } from "@/match/feature-flag";
import { JobAdMatchPanel } from "./job-ad-match-panel";
import { recordFirstResumeParsed } from "@/lib/folio-funnel";
import { designFromSearch } from "@/lib/folio-design-selection";
import { SAMPLES } from "@/lib/samples";
import { EditorPanel } from "@/components/editor/editor-panel";
import { ReviewLine } from "@/components/editor/review-line";
import { focusWebsite } from "@/components/editor/see-website";
import { useImportReview } from "@/components/editor/use-import-review";
import { PreviewPanel } from "@/components/preview/preview-panel";
import { TooltipProvider } from "@/components/ui/tooltip";
import { usePortfolioStore } from "@/store/portfolio-store";
import { useResumeDocument, useWorkspaceReady } from "@/store/use-resume-document";
import { DownloadWebsiteBar } from "./download-website-bar";
import type { WebsiteDownloadHandle } from "./export-menu";
import { SplitView } from "./split-view";
import { TopBar } from "./top-bar";
import { WorkspaceSkeleton } from "./workspace-skeleton";

function HydratedWorkspace() {
  // Preferences have already been restored. A gallery visit changes only the
  // selected theme; invalid/missing parameters preserve the stored preference.
  useEffect(() => {
    const design = designFromSearch(window.location.search);
    if (design) usePortfolioStore.getState().setTheme(design);
  }, []);
  // One parse per deferred source value; both panes receive the same immutable ParseResult.
  const { result, parsedSource, isStale, pending, nameIsStale } = useResumeDocument();
  const websiteDownload = useRef<WebsiteDownloadHandle>(null);
  const downloadBar = useMemo(() => <DownloadWebsiteBar onOpen={trigger => websiteDownload.current?.open(trigger)} />, []);
  const review = useImportReview({ result, parsedSource, isStale });
  const typing = usePortfolioStore((state) => state.previewTyping);
  // Someone typing their first words keeps the preview's opening screen until there is something to show.
  const previewPending = result.isEmpty && typing ? null : pending;
  const syncDocumentName = usePortfolioStore((state) => state.syncDocumentName);
  const activeDocumentId = usePortfolioStore(state => state.activeDocumentId);
  const preference = usePortfolioStore(state => state.formatPreference);
  const [openDetails, setOpenDetails] = useState<OpenDetails | null>(null);
  const [openJob, setOpenJob] = useState<OpenJob | null>(null);
  const [undo, setUndo] = useState<JobUndo | null>(null);
  const [confirmedUndoSource, setConfirmedUndoSource] = useState<string | null>(null);
  const undoMode = structuredUndoMode(undo, activeDocumentId, preference, parsedSource, isStale, confirmedUndoSource);
  const undoButton = useRef<HTMLButtonElement>(null);
  const focusUndo = useRef(false);
  const saveUndo = (snapshot: JobUndo) => { focusUndo.current = Boolean(snapshot.focusUndo); setUndo(snapshot); setConfirmedUndoSource(null); review.noteEdit(snapshot.source, snapshot.after); };
  useEffect(() => {
    if (focusUndo.current && undoMode !== "hidden" && undoButton.current) {
      focusUndo.current = false;
      undoButton.current.focus();
    }
  }, [undoMode, undo]);
  const restoreStructuredUndo = () => {
    if (!undo || isStale || !matchesDocument(undo, parsedSource)) return;
    if (parsedSource !== undo.after && confirmedUndoSource !== parsedSource) {
      setConfirmedUndoSource(parsedSource);
      return;
    }
    usePortfolioStore.getState().setSource(undo.source);
    review.noteEdit(parsedSource, undo.source);
    setUndo(null);
    setConfirmedUndoSource(null);
  };
  const edits = useMemo(() => findJobEdits(parsedSource, result), [parsedSource, result]);
  const editControl = useCallback((index: number) => {
    const edit = edits.find(job => job.index === index);
    if (isStale) return null;
    if (!edit) return null;
    return <button type="button" className="mt-2 inline-flex rounded-md border border-current px-2 py-1 text-xs font-semibold underline-offset-2 hover:underline focus-visible:outline-2 print:hidden"
      aria-label={`Edit this job: ${edit.fields.role || edit.fields.company || "Job " + (index + 1)}`}
      onClick={event => {
        const snapshot = { source: parsedSource, preference, documentId: activeDocumentId };
        if (matchesDocument(snapshot)) setOpenJob({ ...snapshot, edit, trigger: event.currentTarget });
      }}>Edit this job</button>;
  }, [edits, isStale, parsedSource, preference, activeDocumentId]);
  // A swap made in the report offers its Undo there, in the item's place, until the report closes or the text changes again.
  const swapDone = undoMode === "undo" && undo?.after === parsedSource && review.reportOpen ? undo.swap ?? null : null;
  const swapControl: SwapControl = {
    swap: (index, position) => {
      const snapshot = { source: parsedSource, preference, documentId: activeDocumentId };
      if (isStale || !matchesDocument(snapshot)) return false;
      const swapped = swapJob(parsedSource, preference, index);
      if (!swapped.ok || swapped.source === parsedSource) return false;
      usePortfolioStore.getState().setSource(swapped.source);
      saveUndo({ ...snapshot, after: swapped.source, swap: { index, position } });
      return true;
    },
    done: swapDone,
    undo: restoreStructuredUndo,
  };
  const controls = !isStale && canEditDetails(result);
  const detailsControl = controls ? <button type="button" className="mt-2 inline-flex rounded-md border border-current px-2 py-1 text-xs font-semibold hover:underline focus-visible:outline-2 print:hidden"
    onClick={event => { const snapshot = { source: parsedSource, preference, documentId: activeDocumentId }; if (matchesDocument(snapshot)) setOpenDetails({ ...snapshot, fields: detailsFields(result.resume), trigger: event.currentTarget }); }}>Edit your details</button> : null;
  const addControl = controls ? <button type="button" className="mt-4 inline-flex rounded-md border border-current px-2 py-1 text-xs font-semibold hover:underline focus-visible:outline-2 print:hidden"
    onClick={event => { const snapshot = { source: parsedSource, preference, documentId: activeDocumentId }; if (matchesDocument(snapshot)) setOpenJob({ ...snapshot, edit: null, trigger: event.currentTarget }); }}>Add a job</button> : null;
  // On a phone the editor's own line is behind the other pane; side by side it is already on screen.
  const reviewLine = review.visible ? (
    <ReviewLine count={review.items.length} onOpen={review.openReport} onDismiss={() => { review.dismiss(); focusWebsite(); }}
      className="bg-background/70 text-muted-foreground lg:hidden print:hidden" />
  ) : null;
  const name = result.resume.basics.name;
  const meaningfulParse = !result.isEmpty && Boolean(name || result.stats.sections);
  // A preloaded built-in sample is not a visitor résumé, and stale deferred results are not new parses.
  useEffect(() => {
    if (!isStale && meaningfulParse && !SAMPLES.some(sample => sample.source.trim() === parsedSource.trim())) {
      recordFirstResumeParsed();
    }
  }, [isStale, meaningfulParse, parsedSource]);


  // Cache the parsed name on the document so the document menu can label résumés that aren't open.
  useEffect(() => syncDocumentName(name, parsedSource), [name, parsedSource, syncDocumentName]);

  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={150}>
      <div className="flex h-dvh flex-col overflow-x-hidden overflow-y-auto print:block print:h-auto print:overflow-visible">
        <TopBar result={result} websiteDownload={websiteDownload} />
        {JOB_AD_MATCH_ENABLED ? <JobAdMatchPanel result={result} /> : null}
        {undoMode !== "hidden" && !swapDone ? (
          <div role="status" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-brand/10 px-4 py-2 text-sm print:hidden">
            <span>{undoMode === "confirm" ? "Restore the text before this edit? This also replaces later text edits." : "Résumé updated."}</span>
            <div className="flex flex-wrap gap-3">
              {undoMode === "confirm" ? <button className="font-semibold underline underline-offset-2 focus-visible:outline-2" type="button" onClick={() => setConfirmedUndoSource(null)}>Keep editing</button> : null}
              <button ref={undoButton} className="font-semibold underline underline-offset-2 focus-visible:outline-2" type="button" onClick={restoreStructuredUndo}>
                {undoMode === "confirm" ? "Restore original text" : "Undo this change"}
              </button>
            </div>
          </div>
        ) : null}
        <SplitView editor={<EditorPanel result={result} review={review} pending={pending} nameIsStale={nameIsStale} jobEdits={edits} editJobControl={editControl} swapControl={swapControl} detailsControl={detailsControl} />} preview={<PreviewPanel result={result} isStale={isStale} pending={previewPending} reviewLine={reviewLine} downloadBar={downloadBar} editJobControl={editControl} detailsControl={detailsControl} addControl={addControl} />} />
        {openDetails ? <DetailsEditor session={openDetails} onClose={() => setOpenDetails(null)} onSaved={saveUndo} /> : null}
        {openJob ? <JobEditor session={openJob} onClose={() => setOpenJob(null)} onSaved={saveUndo} /> : null}
      </div>
    </TooltipProvider>
  );
}

export function Workspace() {
  const ready = useWorkspaceReady();
  return ready ? <HydratedWorkspace /> : <WorkspaceSkeleton />;
}
