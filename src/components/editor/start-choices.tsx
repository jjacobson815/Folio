"use client";

import { ClipboardPaste, Eye, FileUp, LoaderCircle } from "lucide-react";
import { usePortfolioStore } from "@/store/portfolio-store";

/** One finished website rather than a second menu; other examples are in the Example menu and the empty preview. */
export function openStartExample() {
  const { loadSample, setMobilePane } = usePortfolioStore.getState();
  loadSample("nurse");
  setMobilePane("preview");
}

export interface StartChoicesProps {
  onPaste: () => void;
  onChooseFile: () => void;
  onExample: () => void;
  isImporting: boolean;
}

/** What the editor shows while the open résumé has no text. It covers the text box, which stays mounted beneath. */
export function StartChoices({ onPaste, onChooseFile, onExample, isImporting }: StartChoicesProps) {
  const choices = [
    { icon: ClipboardPaste, label: "Paste my résumé", hint: "Copy the text and put it here", onClick: onPaste },
    {
      icon: isImporting ? LoaderCircle : FileUp,
      label: "Choose a PDF or Word file",
      hint: isImporting ? "Reading your file…" : "Folio reads the text for you",
      onClick: onChooseFile,
      busy: isImporting,
    },
    { icon: Eye, label: "See an example", hint: "Look at a finished website first", onClick: onExample },
  ];
  return (
    <div className="absolute inset-0 grid overflow-y-auto bg-editor scrollbar-thin">
      <div className="m-auto w-full max-w-md px-4 py-5 sm:px-5">
        <h3 id="start-heading" className="text-xl font-semibold tracking-tight">Where is your résumé?</h3>
        <div role="group" aria-labelledby="start-heading" className="mt-4 grid gap-3">
          {choices.map(({ icon: Icon, label, hint, onClick, busy }, index) => (
            <button
              key={label}
              id={index === 0 ? "start-first-choice" : undefined}
              type="button"
              onClick={onClick}
              disabled={busy}
              className="flex min-h-18 items-center gap-4 rounded-xl border bg-card px-4 py-3 text-left shadow-xs transition-colors hover:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60"
            >
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                <Icon className={busy ? "size-5 animate-spin motion-reduce:animate-none" : "size-5"} />
              </span>
              <span className="min-w-0">
                <span className="block text-base font-semibold">{label}</span>
                <span className="block text-sm text-muted-foreground">{hint}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">Your résumé stays in this browser.</p>
      </div>
    </div>
  );
}
