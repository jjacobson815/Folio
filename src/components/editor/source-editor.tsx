"use client";

import { FileUp } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/utils";
import { showPastedResume } from "@/store/import-action";
import { usePortfolioStore } from "@/store/portfolio-store";
import { focusWebsite } from "./see-website";
import { openStartExample, StartChoices } from "./start-choices";

const MIRRORED_PROPERTIES = [
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "padding-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "box-sizing",
  "white-space",
  "word-break",
  "overflow-wrap",
  "tab-size",
] as const;

/**
 * Selects a source line, or puts the cursor at its end, and scrolls it into view. Soft-wrapped lines make line-height math unreliable, so the
 * vertical offset is measured with an off-screen mirror textarea that shares the editor's metrics.
 */
function revealLine(textarea: HTMLTextAreaElement, lineNumber: number, cursor: "select" | "end") {
  const lines = textarea.value.split("\n");
  const index = Math.max(0, Math.min(lineNumber - 1, lines.length - 1));
  const start = lines.slice(0, index).reduce((offset, line) => offset + line.length + 1, 0);
  const end = start + (lines[index]?.length ?? 0);

  const mirror = document.createElement("textarea");
  const computed = window.getComputedStyle(textarea);
  for (const property of MIRRORED_PROPERTIES) mirror.style.setProperty(property, computed.getPropertyValue(property));
  Object.assign(mirror.style, { position: "absolute", visibility: "hidden", left: "-9999px", top: "0", height: "0", overflow: "hidden", width: `${textarea.clientWidth}px` });
  mirror.value = textarea.value.slice(0, start);
  document.body.appendChild(mirror);
  const offset = mirror.scrollHeight;
  mirror.remove();

  textarea.focus({ preventScroll: true });
  textarea.setSelectionRange(cursor === "end" ? end : start, end);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  textarea.scrollTo({ top: Math.max(0, offset - textarea.clientHeight / 3), behavior: reduce ? "auto" : "smooth" });
}

/** On a phone the text box has just been swapped for the website, so focus follows; side by side it stays put. */
function followPaste(before: string, after: string) {
  if (!showPastedResume(before, after)) return;
  requestAnimationFrame(() => {
    if (!document.getElementById("resume-source")?.getClientRects().length) focusWebsite();
  });
}

/** Fields and dialogs handle their own paste; anywhere else on the page, a paste is the visitor's résumé. */
const HANDLES_OWN_PASTE = "input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog]";

export function SourceEditor({ onImport, isImporting = false, onPasteSource, onEditSource }: { onImport: (file: File) => void; isImporting?: boolean; onPasteSource?: (source: string) => void; onEditSource?: (before: string, after: string) => void }) {
  const source = usePortfolioStore((state) => state.source);
  const setSource = usePortfolioStore((state) => state.setSource);
  const focusRequest = usePortfolioStore((state) => state.focusRequest);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dragDepth = useRef(0);
  /** What the text box will hold once the browser finishes the paste it just announced. */
  const pasteResult = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // Someone using the empty text box keeps it; otherwise an empty résumé shows the starting choices.
  const [writing, setWriting] = useState(false);
  const choosing = !source.trim() && !writing;

  useEffect(
    () =>
      usePortfolioStore.subscribe((next, previous) => {
        // Clearing, loading or switching (anything but typing) ends the visit to the text box.
        if (next.activeDocumentId !== previous.activeDocumentId || (next.source !== previous.source && !next.previewTyping)) setWriting(false);
      }),
    [],
  );

  useEffect(() => {
    if (!choosing) return;
    const onPagePaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || (event.target instanceof Element && event.target.closest(HANDLES_OWN_PASTE))) return;
      const pasted = event.clipboardData?.getData("text/plain").replace(/\r\n?/g, "\n");
      if (!pasted?.trim()) return;
      event.preventDefault();
      onPasteSource?.(pasted);
      setSource(pasted);
      textareaRef.current?.focus({ preventScroll: true });
      followPaste("", pasted);
    };
    document.addEventListener("paste", onPagePaste);
    return () => document.removeEventListener("paste", onPagePaste);
  }, [choosing, onPasteSource, setSource]);

  function showExample() {
    openStartExample();
    // The pressed button is gone: carry keyboard and screen reader users to the finished website.
    focusWebsite();
  }

  useEffect(() => {
    if (!focusRequest || !textareaRef.current) return;
    // Wait a frame so the editor pane is visible on mobile (focusLine also switches the active pane).
    const frame = requestAnimationFrame(() => textareaRef.current && revealLine(textareaRef.current, focusRequest.line, focusRequest.cursor));
    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);

  const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes("Files");

  return (
    <div
      className="relative min-h-0 flex-1"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) onImport(file);
      }}
    >
      <label htmlFor="resume-source" className="sr-only">
        Résumé source
      </label>
      <textarea
        id="resume-source"
        ref={textareaRef}
        value={source}
        // Covered by the choices, so not a Tab stop and not announced; focusing it any other way uncovers it.
        // Not `inert`: the choices, a page paste and the parse report all need to focus it.
        tabIndex={choosing ? -1 : undefined}
        aria-hidden={choosing || undefined}
        onFocus={() => setWriting(true)}
        onBlur={(event) => {
          // Leaving the browser (to copy the résumé) also blurs, but keeps this the page's active element.
          if (document.activeElement !== event.currentTarget) setWriting(false);
        }}
        onPaste={(event) => {
          const pasted = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
          if (!pasted.trim()) return;
          const field = event.currentTarget;
          const next = field.value.slice(0, field.selectionStart) + pasted + field.value.slice(field.selectionEnd);
          pasteResult.current = next;
          onPasteSource?.(next);
        }}
        onChange={(event) => {
          setWriting(true);
          onEditSource?.(source, event.target.value);
          setSource(event.target.value, true);
          const wasPasted = pasteResult.current === event.target.value;
          pasteResult.current = null;
          if (wasPasted) followPaste(source, event.target.value);
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        placeholder={"Paste your résumé here, or press Import to open a PDF or Word file.\n\nYour website appears in the preview as you go. You can fix anything that came out wrong."}
        className="absolute inset-0 size-full resize-none bg-transparent px-4 py-4 font-mono text-base leading-6 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset scrollbar-thin placeholder:text-muted-foreground/70 selection:bg-brand/25 sm:px-5 sm:text-[13px]"
      />
      {choosing ? (
        <StartChoices
          onPaste={() => textareaRef.current?.focus({ preventScroll: true })}
          onChooseFile={() => document.getElementById("resume-file")?.click()}
          onExample={showExample}
          isImporting={isImporting}
        />
      ) : null}
      <div
        aria-hidden={!dragging}
        className={cn(
          "pointer-events-none absolute inset-3 grid place-items-center rounded-xl border-2 border-dashed border-brand/60 bg-brand/5 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none",
          dragging ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="flex flex-col items-center gap-2 text-sm font-medium text-brand">
          <FileUp aria-hidden="true" className="size-6" />
          Drop to import .md, .txt, .json, .pdf or .docx
        </div>
      </div>
    </div>
  );
}
