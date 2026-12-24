"use client";

import { FileSearch, ShieldCheck } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  compareResumeToJobAd,
  type MatchStatus,
  type RequirementCategory,
} from "@/match";
import type { ParseResult } from "@/parser";
import { usePortfolioStore } from "@/store/portfolio-store";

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

const STATUS_LABELS: Record<MatchStatus, string> = {
  shown: "Listed",
  "partly shown": "Check this",
  "not mentioned": "Not mentioned",
};

export function JobAdMatchPanel({ result }: { result: ParseResult }) {
  const [open, setOpen] = useState(false);
  const [adText, setAdText] = useState("");
  const [filter, setFilter] = useState<FilterValue>("all");
  const textareaId = useId();
  const openButton = useRef<HTMLButtonElement>(null);
  const source = usePortfolioStore((state) => state.source);

  const report = useMemo(() => {
    if (!adText.trim()) return null;
    return compareResumeToJobAd(result.resume, adText, { sourceText: source });
  }, [result.resume, adText, source]);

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
          onClick={() => setOpen(true)}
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
            openButton.current?.focus();
          }}
          className="flex max-h-[calc(100dvh-2rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0 print:hidden">
          <div className="shrink-0 space-y-2 border-b p-5">
            <DialogTitle>Compare your résumé with a job ad</DialogTitle>
            <DialogDescription>
              Paste a job ad to see what your résumé says about each requirement. This is a reading aid
              and can miss things, so check the ad itself too. Your résumé is never changed.
            </DialogDescription>
            <p className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0" />
              <span>The job ad stays on this device. Nothing is sent over the network.</span>
            </p>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-5">
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={textareaId} className="text-sm font-medium">
                  Job ad text
                </label>
                {adText ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:rounded focus-visible:outline-2"
                    onClick={() => {
                      setAdText("");
                      setFilter("all");
                    }}
                  >
                    Clear text
                  </button>
                ) : null}
              </div>
              <textarea
                id={textareaId}
                rows={6}
                value={adText}
                onChange={(event) => setAdText(event.target.value)}
                placeholder="Paste the whole job ad here…"
                className="min-h-28 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              />
            </div>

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
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASS[item.status]}`}
                          >
                            {STATUS_LABELS[item.status]}
                          </span>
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
