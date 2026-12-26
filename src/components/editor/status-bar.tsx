"use client";

import type { ReactNode } from "react";

import { ArrowLeftRight, CircleAlert, CircleCheck, CircleX, Info, Lightbulb, RotateCcw, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { UNSURE_JOB_MESSAGE } from "@/parser/import-review";
import { jobName, type JobEdit, type JobFields } from "@/parser/job-edit";
import type { EditJobControl, SwapControl } from "@/components/workspace/job-editor";
import type { Diagnostic, ParseResult } from "@/parser";
import type { ImportState } from "@/store/import-action";
import { usePortfolioStore } from "@/store/portfolio-store";
import type { PendingText } from "@/store/use-resume-document";
import { FORMAT_LABELS } from "./editor-toolbar";

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

const LEVEL_STYLES: Record<Diagnostic["level"], { icon: typeof Info; className: string }> = {
  error: { icon: CircleX, className: "text-destructive" },
  warning: { icon: TriangleAlert, className: "text-warning" },
  info: { icon: Info, className: "text-muted-foreground" },
};

/** Retain the replacement snapshot until explicitly resolved, but never silently replace newer work. */
function UndoBanner() {
  const undo = usePortfolioStore((state) => state.undo);
  const source = usePortfolioStore((state) => state.source);
  const format = usePortfolioStore((state) => state.formatPreference);
  const undoReplace = usePortfolioStore((state) => state.undoReplace);
  const dismissUndo = usePortfolioStore((state) => state.dismissUndo);
  const [confirm, setConfirm] = useState<{ snapshot: NonNullable<typeof undo>; source: string; format: typeof format } | null>(null);

  if (!undo) return null;
  const newerEdits = source !== undo.after || format !== "auto";
  const confirming = confirm?.snapshot === undo && confirm.source === source && confirm.format === format;
  function restore() {
    if (!undo) return;
    if (newerEdits && !confirming) {
      setConfirm({ snapshot: undo, source, format });
      return;
    }
    undoReplace();
    setConfirm(null);
  }

  return (
    <div role="status" className="flex min-h-10 flex-wrap items-center gap-2 border-b bg-brand/[0.07] px-3 py-1 text-xs sm:px-4">
      <span className="min-w-0 flex-1 font-medium">{confirming ? "Restore the previous résumé? This will replace your newer edits." : undo.label}</span>
      <button type="button" onClick={restore} className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-semibold text-brand hover:bg-brand/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
        <RotateCcw aria-hidden="true" className="size-3.5" />
        {confirming ? "Restore previous" : "Undo"}
      </button>
      {confirming ? <button type="button" onClick={() => setConfirm(null)} className="shrink-0 rounded-md p-1 underline focus-visible:ring-2 focus-visible:ring-ring">Keep edits</button> : null}
      <button type="button" onClick={dismissUndo} aria-label="Dismiss undo" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

/** Warns when edits aren't reaching browser storage: memory-only mode, or a failed save. */
function StorageNotice() {
  const storage = usePortfolioStore((state) => state.storage);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const message =
    storage.mode === "memory"
      ? `Changes aren't being saved because ${storage.problem ?? "browser storage is unavailable"}. They'll be lost when this tab closes, so use Export → Download source to keep a copy.`
      : storage.problem
        ? `Couldn't save your latest changes because ${storage.problem}. Folio retries on your next edit.`
        : null;

  if (!message || dismissed === message) return null;
  return (
    <div role="alert" className="flex min-h-10 items-start gap-2 border-b bg-warning/10 px-3 py-2 text-xs sm:px-4">
      <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-warning" />
      <span className="min-w-0 flex-1 leading-relaxed">{message}</span>
      <button type="button" onClick={() => setDismissed(message)} aria-label="Dismiss" className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

function ImportErrorBanner({ state }: { state: ImportState }) {
  const [dismissedAt, setDismissedAt] = useState(0);
  if (state.status !== "error" || state.at === dismissedAt) return null;
  return (
    <div role="alert" className="flex min-h-10 items-center gap-2 border-b bg-destructive/[0.07] px-3 py-2 text-xs text-destructive transition-opacity duration-300 starting:opacity-0 motion-reduce:transition-none sm:px-4">
      <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 break-words leading-relaxed">{state.message} {state.message && !/paste|upload|unlock|save it as/i.test(state.message) ? "Try another file or paste the résumé text here." : null}</span>
      <button type="button" onClick={() => setDismissedAt(state.at)} aria-label="Dismiss" className="rounded-md p-1 hover:bg-destructive/10">
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

/** A pressed button that leaves with its item hands focus to the control that takes its place, once that is there. */
function useFocusWhenShown(): (id: string) => void {
  const waiting = useRef<string | null>(null);
  useEffect(() => {
    const next = waiting.current && document.getElementById(waiting.current);
    if (!next) return;
    waiting.current = null;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
  });
  return (id) => { waiting.current = id; };
}

const reportButton = "inline-flex min-h-11 items-center gap-1.5 rounded-md border border-current px-3 text-xs font-semibold underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8";

function JobAsRead({ fields }: { fields: JobFields }) {
  return <p className="leading-relaxed break-words">Title: {fields.role || "none"} · Employer: {fields.company || "none"}</p>;
}

/** An unsure job as Folio read it, with the one-tap repair. */
export function UnsureJob({ job, failed, onSwap, children }: { job: JobEdit; failed: boolean; onSwap: () => void; children?: ReactNode }) {
  return (
    <div className="space-y-2 pr-2 pb-2 pl-7.5">
      <JobAsRead fields={job.fields} />
      <div className="flex flex-wrap items-center gap-2 [&>button]:mt-0">
        <button type="button" id={`swap-job-${job.index}`} onClick={onSwap} className={reportButton}
          aria-label={`Swap title and employer for ${jobName(job.fields, job.index)}`}>
          <ArrowLeftRight aria-hidden="true" className="size-3.5 shrink-0" />
          Swap title and employer
        </button>
        {children}
      </div>
      {failed ? <p role="alert" className="text-destructive">Folio couldn&apos;t swap these. Use “Edit this job” instead.</p> : null}
    </div>
  );
}

/** Takes the item's place once its title and employer are swapped. */
export function SwappedJob({ job, onUndo }: { job: JobEdit; onUndo: () => void }) {
  return (
    <li className="flex items-start gap-2 rounded-md px-2 py-1.5">
      <CircleCheck aria-hidden="true" className="mt-px size-3.5 shrink-0 text-success" />
      <div className="min-w-0 flex-1 space-y-2">
        <p className="leading-relaxed font-medium">Swapped.</p>
        <JobAsRead fields={job.fields} />
        <button type="button" id="undo-swap" onClick={onUndo} className={reportButton} aria-label={`Undo swap for ${jobName(job.fields, job.index)}`}>
          <RotateCcw aria-hidden="true" className="size-3.5 shrink-0" />
          Undo
        </button>
      </div>
    </li>
  );
}

export function StatusBar({ result, pending = null, importState, importReview, open, onOpenChange, jobEdits, editJobControl, swapControl, detailsControl }: { result: ParseResult; pending?: PendingText; importState: ImportState; importReview: Diagnostic[]; open: boolean; onOpenChange: (open: boolean) => void; jobEdits: JobEdit[]; editJobControl: EditJobControl; swapControl?: SwapControl; detailsControl?: ReactNode }) {
  // While new text is being read, nothing here may describe the résumé it replaced.
  const blank = result.isEmpty || pending !== null;
  const referencesNotice = pending ? undefined : result.diagnostics.find(diagnostic => diagnostic.code === "references-omitted");
  const diagnostics = pending ? [] : [...importReview, ...result.diagnostics.filter(diagnostic => diagnostic.code !== "references-omitted" && !(diagnostic.code === "job-title-employer-unsure" && importReview.some(item => item.code === "import-review-title" && item.line === diagnostic.line)))];
  const focusLine = usePortfolioStore((state) => state.focusLine);
  const problems = diagnostics.filter((diagnostic) => diagnostic.level !== "info");
  const suggestions = pending ? [] : result.completeness.checks.filter((check) => !check.passed);
  const hasError = problems.some((diagnostic) => diagnostic.level === "error");
  const skillCount = result.resume.skills.reduce((total, group) => total + group.items.length, 0);
  const swapped = swapControl?.done;
  const swappedJob = swapped && !blank ? jobEdits.find(edit => edit.index === swapped.index) : undefined;
  const [swapFailed, setSwapFailed] = useState<JobEdit | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const focusWhenShown = useFocusWhenShown();
  function swap(job: JobEdit, position: number) {
    if (!swapControl?.swap(job.index, position)) {
      setSwapFailed(job);
      return;
    }
    setSwapFailed(null);
    setAnnouncement(`Swapped. Title: ${job.fields.company || "none"}. Employer: ${job.fields.role || "none"}.`);
    focusWhenShown("undo-swap");
  }
  function undoSwap(job: JobEdit) {
    swapControl?.undo();
    setAnnouncement("Swap undone.");
    focusWhenShown(`swap-job-${job.index}`);
  }
  const StatusIcon = blank ? Info : hasError ? CircleX : problems.length ? TriangleAlert : CircleCheck;

  return (
    <footer className="shrink-0 border-t bg-background/60 print:hidden">
      <StorageNotice />
      <UndoBanner />
      <ImportErrorBanner state={importState} />
      {referencesNotice ? (
        <p role="status" className="border-b px-3 py-1.5 text-xs text-muted-foreground sm:px-4">{referencesNotice.message}</p>
      ) : null}
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-expanded={open}
        aria-controls="parse-report"
        className="flex h-10 w-full items-center gap-2.5 px-3 text-left text-xs outline-none hover:bg-accent/50 focus-visible:bg-accent/60 sm:px-4"
      >
        <StatusIcon aria-hidden="true" className={cn("size-3.5 shrink-0", blank ? "text-muted-foreground" : hasError ? "text-destructive" : problems.length ? "text-warning" : "text-success")} />
        <span className="truncate font-medium">
          {pending === "reading" ? "Reading your résumé…" : blank ? "No résumé yet" : `Parsed as ${FORMAT_LABELS[result.format]}`}
          {blank ? null : <span className="hidden font-normal text-muted-foreground lg:inline"> · {result.elapsedMs.toFixed(1)} ms</span>}
        </span>
        {!blank ? (
          <span className="hidden truncate text-muted-foreground @md/editor:inline">
            {plural(result.stats.roles, "role")} · {plural(result.stats.projects, "project")} · {plural(skillCount, "skill")}
          </span>
        ) : null}
        <span className="ml-auto flex shrink-0 items-center gap-2 text-muted-foreground">
          {problems.length ? <span className="tabular-nums">{plural(problems.length, "issue")}</span> : null}
          {blank ? null : suggestions.length ? (
            <span className="tabular-nums">{plural(suggestions.length, "optional improvement")}</span>
          ) : problems.length ? null : <span>Nothing to improve</span>}
          <svg viewBox="0 0 12 12" aria-hidden="true" className={cn("size-3 transition-transform duration-300 motion-reduce:transition-none", open && "rotate-180")}>
            <path d="M2.5 7.5 6 4l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      <div id="parse-report" inert={!open} aria-hidden={!open} className={cn("grid transition-[grid-template-rows] duration-300 ease-out-expo motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="min-h-0 overflow-hidden">
          <div className="relative max-h-[min(15rem,30dvh)] space-y-4 overflow-y-auto px-3 pt-1 pb-4 text-xs scrollbar-thin sm:px-4">
            <section>
              <h3 className="mb-2 font-semibold text-muted-foreground">Parser report</h3>
              <p role="status" className="sr-only">{announcement}</p>
              {blank ? (
                <p className="flex items-center gap-2 px-2 text-muted-foreground">
                  <Info aria-hidden="true" className="size-3.5" />
                  {pending === "reading" ? "Reading your résumé…" : "Paste or import your résumé above to check its sections."}
                </p>
              ) : diagnostics.length || swappedJob ? (
                <ul className="space-y-1">
                  {diagnostics.map((diagnostic, index) => {
                    const { icon: Icon, className } = LEVEL_STYLES[diagnostic.level];
                    const line = diagnostic.line;
                    const job = line !== null && /^(import-review-(employer|dates|title|company|bullets)|job-title-employer-unsure)$/.test(diagnostic.code)
                      ? jobEdits.find(edit => line >= edit.firstLine && line <= edit.lastLine) : undefined;
                    const unsure = swapControl && (diagnostic.code === "job-title-employer-unsure" || diagnostic.message === UNSURE_JOB_MESSAGE);
                    return (
                      <li key={`${diagnostic.code}-${index}`}>
                        <button
                          type="button"
                          id={index === 0 && importReview.length ? "import-review-first" : undefined}
                          disabled={line === null}
                          onClick={() => line !== null && focusLine(line)}
                          className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left enabled:hover:bg-accent disabled:cursor-default"
                        >
                          <Icon aria-hidden="true" className={cn("mt-px size-3.5 shrink-0", className)} />
                          <span className="min-w-0 flex-1 leading-relaxed">{diagnostic.message}</span>
                          {line !== null ? <span className="shrink-0 font-mono text-muted-foreground">L{line}</span> : null}
                        </button>
                        {job && unsure ? (
                          <UnsureJob job={job} failed={swapFailed === job} onSwap={() => swap(job, index)}>{editJobControl(job.index)}</UnsureJob>
                        ) : job ? <div className="px-8">{editJobControl(job.index)}</div> : null}
                        {diagnostic.code === "import-review-name" ? <div className="px-8">{detailsControl}</div> : null}
                      </li>
                    );
                  }).toSpliced(swapped?.position ?? 0, 0, ...(swappedJob ? [<SwappedJob key="swapped" job={swappedJob} onUndo={() => undoSwap(swappedJob)} />] : []))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 px-2 text-muted-foreground">
                  <CircleCheck aria-hidden="true" className="size-3.5 text-success" />
                  Every section was recognised.
                </p>
              )}
            </section>
            {suggestions.length ? (
              <section>
                <h3 className="mb-2 font-semibold text-muted-foreground">Optional improvements</h3>
                <ul className="space-y-1">
                  {suggestions.map((check) => (
                    <li key={check.id} className="flex items-start gap-2 px-2 py-1 leading-relaxed">
                      <Lightbulb aria-hidden="true" className="mt-px size-3.5 shrink-0 text-muted-foreground" />
                      <span>
                        <span className="font-medium">{check.label}:</span> {check.hint}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
