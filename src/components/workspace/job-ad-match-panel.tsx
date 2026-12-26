"use client";

import { ArrowUpRight, Copy, FileSearch, ShieldCheck } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { FOLIO_EVENTS, recordFolioEvent } from "@/lib/folio-funnel";
import { createComparisonRuns } from "@/match/comparison-runs";
import { findTargetLineForRequirement, suggestCopyTitle } from "@/match/jump-target";
import { loadComparisonEngine, type ComparisonEngine } from "@/match/lazy-compare";
import type { MatchStatus, RequirementCategory } from "@/match/types";
import type { ParseResult } from "@/parser";
import { documentLabel } from "@/storage/documents";
import { usePortfolioStore } from "@/store/portfolio-store";
import { clearSavedJobAd, copyDocument } from "@/store/workspace";

type FilterValue = "all" | MatchStatus;

const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  skill: "Skill",
  certificate: "Certificate",
  years: "Experience",
  education: "Education",
  duty: "Duty",
};

const STATUS_BADGE_CLASS: Record<MatchStatus, string> = {
  shown: "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  "partly shown": "border-amber-600/30 bg-amber-500/10 text-amber-800 dark:text-amber-300",
  "not mentioned": "border-border bg-muted text-muted-foreground",
};

export function canJumpToResume(status: MatchStatus): boolean {
  return status === "not mentioned" || status === "partly shown";
}

const STATUS_LABELS: Record<MatchStatus, string> = {
  shown: "Listed",
  "partly shown": "Check this",
  "not mentioned": "Not mentioned",
};

/** Keep a single live region mounted for the whole dialog so additional typing
 * does not announce the same waiting message again. */
export function ComparisonLoadNotice({ adText, ready, unavailable, onRetry }: {
  adText: string;
  ready: boolean;
  unavailable: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="min-h-5">
      <p role="status" aria-atomic="true" className="text-sm text-muted-foreground">
        {adText.trim() && !ready && !unavailable ? "Getting the comparison ready" : null}
      </p>
      {unavailable ? (
        <p role="alert" className="text-sm text-destructive">
          The comparison could not load. Reloading the page can help. Your résumé stays saved in this browser.{" "}
          <button type="button" className="font-medium underline underline-offset-2 focus-visible:outline-2" onClick={onRetry}>Try again</button>
        </p>
      ) : null}
    </div>
  );
}

export function JobAdMatchPanel({ result }: { result: ParseResult }) {
  const activeDocumentId = usePortfolioStore((state) => state.activeDocumentId);
  const documents = usePortfolioStore((state) => state.documents);
  const source = usePortfolioStore((state) => state.source);
  const savedJobAdText = usePortfolioStore((state) => state.savedJobAdText);
  const focusLine = usePortfolioStore((state) => state.focusLine);

  const activeDocument = documents.find((doc) => doc.id === activeDocumentId);
  const activeBaseLabel = activeDocument
    ? activeDocument.name.trim() || documentLabel(activeDocument)
    : "Résumé";

  const [open, setOpen] = useState(false);
  const [compare, setCompare] = useState<ComparisonEngine | null>(null);
  const [comparisonUnavailable, setComparisonUnavailable] = useState(false);
  const comparisonLoading = useRef(false);
  const requestComparison = () => {
    if (compare || comparisonLoading.current) return;
    comparisonLoading.current = true;
    setComparisonUnavailable(false);
    void loadComparisonEngine().then(engine => setCompare(() => engine), () => {
      setComparisonUnavailable(true);
    }).finally(() => { comparisonLoading.current = false; });
  };
  const [adText, setAdText] = useState(savedJobAdText ?? "");
  const [filter, setFilter] = useState<FilterValue>("all");
  const [showCopyForm, setShowCopyForm] = useState(false);
  const [copyTitle, setCopyTitle] = useState("");
  const [keepAdWithCopy, setKeepAdWithCopy] = useState(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const justCopiedRef = useRef(false);
  const textareaId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const goingToEditor = useRef(false);
  const copyInputId = useId();
  const keepAdCheckboxId = useId();

  // When switching résumés, load only the ad text explicitly kept with that résumé (or blank).
  // Pasted ad text is never saved automatically; creating a copy from here keeps the pasted ad in view.
  useEffect(() => {
    if (justCopiedRef.current) {
      justCopiedRef.current = false;
      return;
    }
    setAdText(savedJobAdText ?? "");
    setFilter("all");
    setShowCopyForm(false);
    setKeepAdWithCopy(false);
    setCopyStatus(null);
  }, [activeDocumentId, savedJobAdText]);

  const report = useMemo(() => {
    if (!compare || !adText.trim()) return null;
    return compare(result.resume, adText, { sourceText: source });
  }, [compare, result.resume, adText, source]);

  const [runs] = useState(() => createComparisonRuns(() => recordFolioEvent(FOLIO_EVENTS.comparisonRun)));
  useEffect(() => { runs.observe({ open, hasResults: report !== null }); }, [runs, open, report]);

  const visibleItems = useMemo(() => {
    if (!report) return [];
    if (filter === "all") return report.requirements;
    return report.requirements.filter((item) => item.status === filter);
  }, [report, filter]);

  const filterButtons: { value: FilterValue; label: string; count: number }[] = report
    ? [
        { value: "all", label: "All", count: report.requirements.length },
        { value: "shown", label: "Listed", count: report.counts.shown },
        { value: "partly shown", label: "Check this", count: report.counts.partlyShown },
        { value: "not mentioned", label: "Not mentioned", count: report.counts.notMentioned },
      ]
    : [];

  const openCopyForJob = () => {
    setCopyTitle(suggestCopyTitle(activeBaseLabel, adText));
    setKeepAdWithCopy(false);
    setCopyStatus(null);
    setShowCopyForm(true);
  };

  const handleCopyForJob = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const suggested = suggestCopyTitle(activeBaseLabel, adText);
    const finalTitle = copyTitle.trim() || suggested;
    justCopiedRef.current = true;
    const createdId = await copyDocument({
      title: finalTitle,
      jobAdText: keepAdWithCopy && adText.trim() ? adText : undefined,
    });
    if (createdId) {
      setShowCopyForm(false);
      const opened = usePortfolioStore.getState().activeDocumentId === createdId;
      setCopyStatus(`${opened ? "Working in copy" : "Saved the copy"} “${finalTitle}”. Your original résumé was not changed.`);
    } else {
      justCopiedRef.current = false;
    }
  };

  const handleJumpToResume = (category: RequirementCategory) => {
    const line = findTargetLineForRequirement(source, category);
    goingToEditor.current = true;
    setOpen(false);
    focusLine(line, "end");
  };

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-muted/30 px-3 py-1.5 text-xs sm:px-4 print:hidden">
        <span className="text-muted-foreground">
          Check what your résumé already shows against a job ad.
        </span>
        <Button
          ref={openButton}
          type="button"
          variant="outline"
          size="sm"
          onFocus={requestComparison}
          onPointerEnter={requestComparison}
          onClick={() => { requestComparison(); setOpen(true); }}
          aria-haspopup="dialog"
          aria-expanded={open}
        >
          <FileSearch aria-hidden="true" className="size-3.5" />
          Compare with a job ad
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // "Go to résumé" puts the cursor in the editor; everything else returns to the button.
            if (!goingToEditor.current) openButton.current?.focus();
            goingToEditor.current = false;
          }}
          className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 print:hidden sm:h-auto">
          <div className="shrink-0 space-y-2 border-b p-5">
            <DialogTitle>Compare your résumé with a job ad</DialogTitle>
            <DialogDescription>
              Paste a job ad to see what your résumé says about each requirement. This is a reading aid
              and can miss things, so check the ad itself too. Your résumé is never changed.
            </DialogDescription>
            <p className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0" />
              <span>
                The job ad stays on this device and is not saved unless you choose to keep it with a
                copy.
              </span>
            </p>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-5 [scrollbar-gutter:stable]">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={textareaId} className="text-sm font-medium">
                  Job ad text
                </label>
                <div className="flex items-center gap-3">
                  {savedJobAdText ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:rounded focus-visible:outline-2"
                      onClick={() => {
                        void clearSavedJobAd();
                        setAdText("");
                        setFilter("all");
                      }}
                    >
                      Remove saved ad
                    </button>
                  ) : null}
                  {adText ? (
                    <button
                      type="button"
                      className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:rounded focus-visible:outline-2"
                      onClick={() => {
                        setAdText("");
                        setFilter("all");
                        setShowCopyForm(false);
                      }}
                    >
                      Clear text
                    </button>
                  ) : null}
                </div>
              </div>
              <textarea
                ref={textareaRef}
                id={textareaId}
                rows={6}
                value={adText}
                onChange={(event) => {
                  setAdText(event.target.value);
                  setCopyStatus(null);
                }}
                onPaste={(event) => {
                  const { selectionStart, selectionEnd, value } = event.currentTarget;
                  if (selectionStart === 0 && selectionEnd === value.length) runs.adReplaced();
                }}
                placeholder="Paste the whole job ad here…"
                className="min-h-28 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              />
            </div>

            {activeDocument ? (
              <div className="rounded-lg border bg-muted/20 p-3">
                {showCopyForm ? (
                  <form onSubmit={(event) => void handleCopyForJob(event)} className="grid gap-3">
                    <div className="grid gap-1">
                      <label htmlFor={copyInputId} className="text-xs font-medium text-foreground">
                        Name for this copy
                      </label>
                      <input
                        id={copyInputId}
                        value={copyTitle}
                        onChange={(event) => setCopyTitle(event.target.value)}
                        onFocus={(event) => event.currentTarget.select()}
                        maxLength={80}
                        placeholder={`${activeBaseLabel}, Acme`}
                        className="h-9 rounded-md border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                    {adText.trim() ? (
                      <label
                        htmlFor={keepAdCheckboxId}
                        className="flex items-start gap-2 text-xs text-muted-foreground"
                      >
                        <input
                          id={keepAdCheckboxId}
                          type="checkbox"
                          checked={keepAdWithCopy}
                          onChange={(event) => setKeepAdWithCopy(event.target.checked)}
                          className="mt-0.5 rounded border-border"
                        />
                        <span>
                          Keep this job ad on this device with the copy (deleting the copy deletes
                          it too).
                        </span>
                      </label>
                    ) : null}
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowCopyForm(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm">
                        <Copy aria-hidden="true" className="size-3.5" />
                        Create copy
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Tailor a separate copy for this role without changing your original résumé.
                    </p>
                    <Button type="button" variant="outline" size="sm" onClick={openCopyForJob}>
                      <Copy aria-hidden="true" className="size-3.5" />
                      Make a copy for this job
                    </Button>
                  </div>
                )}
                {copyStatus ? (
                  <p className="mt-2 text-xs font-medium text-emerald-800 dark:text-emerald-300" role="status">
                    {copyStatus}
                  </p>
                ) : null}
              </div>
            ) : null}

            <ComparisonLoadNotice
              adText={adText}
              ready={compare !== null}
              unavailable={comparisonUnavailable}
              onRetry={() => { textareaRef.current?.focus(); requestComparison(); }}
            />

            {report ? (
              <section aria-label="Comparison results" className="space-y-3">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Listed</span>: named in your skills, certificates,
                  languages, education or job dates.{" "}
                  <span className="font-medium text-foreground">Check this</span>: a line may cover it, so read it and
                  decide. <span className="font-medium text-foreground">Not mentioned</span>: nothing found.
                </p>
                <div
                  role="group"
                  aria-label="Filter requirements by status"
                  className="flex flex-wrap gap-1.5"
                >
                  {filterButtons.map((btn) => (
                    <button
                      key={btn.value}
                      type="button"
                      aria-pressed={filter === btn.value}
                      onClick={() => setFilter(btn.value)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                        filter === btn.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-foreground hover:bg-accent"
                      }`}
                    >
                      <span>{btn.label}</span>
                      <span className="opacity-80">({btn.count})</span>
                    </button>
                  ))}
                </div>

                {visibleItems.length === 0 ? (
                  <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                    {report.requirements.length === 0
                      ? "No specific requirements were detected in this text yet. Try pasting the qualifications or responsibilities lines from the ad."
                      : "No items in this filter."}
                  </p>
                ) : (
                  <ul className="space-y-2.5" aria-live="polite">
                    {visibleItems.map((item) => (
                      <li
                        key={item.requirement.id}
                        className="rounded-lg border bg-card p-3 text-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-medium text-foreground">
                              {item.requirement.label}
                              {item.requirement.optional ? (
                                <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                  (preferred)
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {CATEGORY_LABELS[item.requirement.category]}
                            </p>
                            {item.requirement.sourceLine !== item.requirement.label ? (
                              <p className="text-xs text-muted-foreground">In the ad: “{item.requirement.sourceLine}”</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                            {canJumpToResume(item.status) ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => handleJumpToResume(item.requirement.category)}
                              >
                                Go to résumé
                                <ArrowUpRight aria-hidden="true" className="size-3" />
                              </Button>
                            ) : null}
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASS[item.status]}`}
                            >
                              {STATUS_LABELS[item.status]}
                            </span>
                          </div>
                        </div>

                        {item.note ? (
                          <p className="mt-1.5 text-xs text-muted-foreground">{item.note}</p>
                        ) : null}

                        {item.evidence.length > 0 ? (
                          <div className="mt-2 space-y-1 border-t pt-2">
                            <p className="text-xs font-medium text-muted-foreground">
                              From your résumé:
                            </p>
                            <ul className="space-y-1">
                              {item.evidence.map((ev, idx) => (
                                <li
                                  key={`${ev.section}-${idx}`}
                                  className="rounded bg-muted/50 px-2 py-1 text-xs leading-relaxed text-foreground"
                                >
                                  <span className="font-semibold text-muted-foreground">
                                    {ev.section}:{" "}
                                  </span>
                                  <span>{ev.line}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                {report.ignoredLines.length > 0 ? (
                  <details className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                    <summary className="cursor-pointer font-medium text-foreground focus-visible:rounded focus-visible:outline-2">
                      Skipped lines ({report.ignoredLines.length} non-requirement lines)
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {report.ignoredLines.map((ignored, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <span className="font-medium">[{ignored.reason}]</span> {ignored.line}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </section>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
